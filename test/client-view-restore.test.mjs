import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createFakeReact } from '../../dsh-composer/test/fake-react.mjs'

/**
 * The host keeps the selected main panel and the page's React state in memory.
 * A client hot-swap after an edit to client.js disposes the plugin (the layout
 * then drops the selection to the Conversation), and a page reload starts from
 * the same empty state. These probes pin the durable memory that puts the Duet
 * page and its open worker thread back.
 */
const react = createFakeReact()

function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let loaded
  const window = { __ModuleLoader__: { load(spec) { loaded = spec } } }
  const patched = source.replace(
    '    return {\n      inject:',
    '    return {\n'
      + '      __readLastPanel: readLastPanel,\n'
      + '      __writeLastPanel: writeLastPanel,\n'
      + '      __readOpenThread: readOpenThread,\n'
      + '      __writeOpenThread: writeOpenThread,\n'
      + '      __savedThreadChat: savedThreadChat,\n'
      + '      __restoreMainPanel: restoreMainPanel,\n'
      + '      inject:',
  )
  assert.notEqual(patched, source, 'the probe hook patch applies')
  const requireModule = id => {
    if (id === 'react') return react
    // client.js guards the optional composer package with try/catch.
    throw new Error(`unexpected require: ${id}`)
  }
  new Function('window', 'require', patched)(window, requireModule)
  assert.notEqual(loaded, undefined, 'client.js registers a module factory')
  return { module: loaded.factory(requireModule), source }
}

const { module, source } = loadClient()
const {
  __readLastPanel: readLastPanel,
  __writeLastPanel: writeLastPanel,
  __readOpenThread: readOpenThread,
  __writeOpenThread: writeOpenThread,
  __savedThreadChat: savedThreadChat,
} = module

function withStorage(initial, run) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map(Object.entries(initial ?? {}))
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => { store.set(key, String(value)) },
      removeItem: key => { store.delete(key) },
    },
  })
  try {
    return run(store)
  } finally {
    if (descriptor === undefined) delete globalThis.localStorage
    else Object.defineProperty(globalThis, 'localStorage', descriptor)
  }
}

/** A layout-store stand-in with the panel selection and its change source. */
function createLayout(active = null) {
  const listeners = new Set()
  const calls = []
  let selected = active
  return {
    calls,
    get active() { return selected },
    get listenerCount() { return listeners.size },
    panelInfo: {
      getSnapshot: () => ({ activePanelId: selected }),
      subscribe(listener) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    },
    selectPanel(id) {
      calls.push(id)
      selected = id
      for (const listener of [...listeners]) listener()
    },
    /** The host's retainMainPanels pass after the entry is unregistered. */
    retainDrop() {
      selected = null
      for (const listener of [...listeners]) listener()
    },
  }
}

/** The Cordis context surface apply() touches, plus teardown for a hot-swap. */
function createContext(layout) {
  const effects = []
  const injections = []
  let mainRegistered = false
  let mainDispose = () => {}
  const ctx = {
    layout,
    logger: { warn: () => {} },
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') effects.push(dispose)
      return dispose
    },
    locale: {
      register: () => () => {},
      bind: () => key => key,
    },
    slots: {
      inject(key, callback) {
        const dispose = callback()
        injections.push(typeof dispose === 'function' ? dispose : () => {})
        return injections[injections.length - 1]
      },
      register(options) {
        let disposed = false
        if (options.name === 'main') mainRegistered = true
        const dispose = () => {
          if (disposed) return
          disposed = true
          if (options.name !== 'main') return
          mainRegistered = false
          // Real host order: unregister, then retainMainPanels drops the id.
          layout.retainDrop()
        }
        if (options.name === 'main') mainDispose = dispose
        return dispose
      },
      entries(key) {
        return key === 'main' && mainRegistered ? [{ options: { key: 'duet' } }] : []
      },
    },
    dispose() {
      for (const dispose of [...injections].reverse()) dispose()
      for (const dispose of [...effects].reverse()) dispose()
    },
  }
  return { ctx, layout, get mainRegistered() { return mainRegistered }, unregisterMain: () => { mainDispose() } }
}

function applyTo(layout) {
  const fake = createContext(layout)
  module.apply(fake.ctx)
  return fake
}

test('the panel and thread memories round-trip and clear', () => {
  withStorage({}, store => {
    assert.equal(readLastPanel(), null, 'no memory means the host default')
    writeLastPanel('duet')
    assert.equal(store.get('dsh-duet.panel'), 'duet')
    assert.equal(readLastPanel(), 'duet')
    writeLastPanel(null)
    assert.equal(store.get('dsh-duet.panel'), 'conversation')
    assert.equal(readLastPanel(), 'conversation')

    assert.equal(readOpenThread(), '')
    writeOpenThread('chat_abc')
    assert.equal(store.get('dsh-duet.thread'), 'chat_abc')
    assert.equal(readOpenThread(), 'chat_abc')
    writeOpenThread('')
    assert.equal(store.has('dsh-duet.thread'), false, 'the list state clears the thread memory')
    assert.equal(readOpenThread(), '')
  })
})

test('a remembered thread resolves by thread id and by chat id only while listed', () => {
  const snapshot = {
    threads: [
      { id: 'thr_abc', chatId: 'chat_abc', title: 'Fix export' },
      { id: 'thr_xyz', chatId: 'chat_xyz', title: 'Other' },
    ],
  }
  assert.equal(savedThreadChat(snapshot, 'thr_abc'), 'chat_abc')
  assert.equal(savedThreadChat(snapshot, 'chat_abc'), 'chat_abc')
  assert.equal(savedThreadChat(snapshot, 'chat_gone'), '', 'a stale id restores nothing')
  assert.equal(savedThreadChat(snapshot, ''), '')
  assert.equal(savedThreadChat(null, 'chat_abc'), '')
})

test('the Duet panel returns when the last panel was Duet', () => {
  withStorage({ 'dsh-duet.panel': 'duet' }, () => {
    const layout = createLayout(null)
    const fake = applyTo(layout)
    assert.deepEqual(layout.calls, ['duet'], 'apply selects the registered Duet entry')
    assert.equal(layout.active, 'duet')
    assert.equal(fake.mainRegistered, true)
    assert.equal(layout.listenerCount, 1, 'the selection is observed while the plugin is live')
  })
})

test('a hot-swap does not overwrite the memory and the new bundle restores it', () => {
  withStorage({ 'dsh-duet.panel': 'duet' }, store => {
    const first = createLayout(null)
    const fake = applyTo(first)
    assert.equal(first.active, 'duet')

    // ClientEntries.replace() disposes the old fiber; Cordis may dispose the
    // registration effect before the injection effect. Even then, the retain
    // pass must not be recorded: our entry is gone, so it is host teardown.
    assert.equal(first.listenerCount, 1)
    fake.unregisterMain()
    assert.equal(first.active, null)
    assert.equal(store.get('dsh-duet.panel'), 'duet', 'teardown must not record the host reset')

    fake.ctx.dispose()
    assert.equal(first.listenerCount, 0, 'the subscription dies with the fiber')

    const second = createLayout(null)
    applyTo(second)
    assert.equal(second.active, 'duet', 'the rebuilt bundle puts the page back')
  })
})

test('navigating to the Conversation is remembered and is not undone on reload', () => {
  withStorage({ 'dsh-duet.panel': 'duet' }, store => {
    const layout = createLayout(null)
    const fake = applyTo(layout)
    assert.equal(layout.active, 'duet')
    layout.selectPanel(null)
    assert.equal(store.get('dsh-duet.panel'), 'conversation')
    fake.ctx.dispose()

    const next = createLayout(null)
    applyTo(next)
    assert.deepEqual(next.calls, [], 'the reload honours the later Conversation choice')
    assert.equal(next.active, null)
  })
})

test('another global panel keeps the frame and a corrupt memory is harmless', () => {
  withStorage({ 'dsh-duet.panel': 'duet' }, () => {
    const layout = createLayout('plugins')
    applyTo(layout)
    assert.deepEqual(layout.calls, [], 'restore never steals another global panel')
    assert.equal(layout.active, 'plugins')
  })
  withStorage({ 'dsh-duet.panel': 'nonsense' }, () => {
    const layout = createLayout(null)
    applyTo(layout)
    assert.deepEqual(layout.calls, [])
  })
})

test('the page reopens the remembered thread beside the project chat', () => {
  assert.equal(module.inject.includes('layout'), true, 'layout is a required service')
  assert.match(source, /const restoredThreadRef = React\.useRef\(false\)/)
  assert.match(source, /const saved = readOpenThread\(\)/)
  assert.match(source, /const chatId = savedThreadChat\(snapshot, saved\)/)
  assert.match(source, /openThreadInPanel\(chatId, \{ reveal: false \}\)/)
  assert.match(source, /const openThreadInPanel = React\.useCallback\(\(threadId, options = \{\}\)/)
  assert.match(source, /writeOpenThread\(target\)/, 'opening a thread is recorded')
  assert.match(source, /writeOpenThread\(''\)/, 'the list and a dead chat clear the record')
  assert.match(source, /if \(options\.reveal !== false\)/, 'restore does not reopen a collapsed column')
})

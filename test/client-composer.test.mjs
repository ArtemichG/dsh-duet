import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createFakeReact, loadClientModule, expand, findElement, findAll, findByPart,
} from '../../dsh-composer/test/fake-react.mjs'

/**
 * The Duet page is a browser module, not a Node export. Load client.js with the
 * same synchronous React probe and the real shared composer artifact, expose
 * the internal Composer, and pin the adapter: the shared dsh-composer surface
 * is in use, the Duet-only tool row is seated in it, send/Enter/IME/paste rules
 * hold, and the chip seats read the --ccd-* theme tokens.
 */
const react = createFakeReact()
const sharedComposer = loadClientModule(
  readFileSync(new URL('../../dsh-composer/lib/client.js', import.meta.url), 'utf8'),
  { id: 'dsh-composer', react },
)

function loadClient(options = {}) {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let loaded
  const window = { __ModuleLoader__: { load(spec) { loaded = spec } } }
  // The factory only returns apply/inject; the probe exposes the ported
  // composer and its stylesheet without changing what the browser receives.
  const patched = source.replace(
    '    return {\n      inject:',
    '    return {\n      __composer: Composer,\n      __composerFallback: ComposerFallback,\n      __sharedComposer: sharedComposer,\n      __threadSidebar: ThreadSidebar,\n      __messageAttachments: MessageAttachments,\n      __locales: locales,\n      __style: STYLE_TEXT,\n      inject:',
  )
  const requireModule = id => {
    if (id === 'react') return react
    if (id === 'dsh-composer' && options.shared !== false) return sharedComposer
    throw new Error(`unexpected require: ${id}`)
  }
  new Function('window', 'require', patched)(window, requireModule)
  assert.notEqual(loaded, undefined, 'client.js registers a module factory')
  return loaded.factory(requireModule)
}

const {
  __composer: Composer,
  __composerFallback: ComposerFallback,
  __sharedComposer: shared,
  __threadSidebar: ThreadSidebar,
  __messageAttachments: MessageAttachments,
  __locales: locales,
  __style: style,
} = loadClient()
const fallbackOnly = loadClient({ shared: false })

const t = (key, params) => (locales.ru[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => params?.[name] ?? match)

function render(props) {
  return expand(Composer({
    t,
    value: '',
    onChange: () => {},
    onSend: () => {},
    disabled: false,
    sending: false,
    placeholder: t('composer.project'),
    folder: '',
    model: null,
    attachments: [],
    ...props,
  }))
}

const byPart = part => element => element.props?.['data-dsh-composer-part'] === part
const findPart = (node, part) => findElement(node, byPart(part))
const findAllParts = (node, part) => findAll(node, byPart(part))

function find(node, className) {
  return findElement(node, element => element.props?.className === className)
}

function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node.type === 'symbol') return textOf(node.props?.children)
  if (typeof node.type === 'function') return textOf(node.type(node.props))
  return textOf(node.props?.children)
}

test('the composer is the shared dsh-composer surface, not a second bar', () => {
  const tree = render({})
  assert.equal(tree.props['data-dsh-composer'], '')
  assert.equal(tree.props['data-composer-variant'], 'project')
  assert.equal(render({ variant: 'thread' }).props['data-composer-variant'], 'thread')
  assert.equal(tree.props.className, 'dsh-composer dsh-duet-composer')
  const surface = findPart(tree, 'surface')
  assert.notEqual(surface, undefined)
  const input = findPart(surface, 'editor')
  assert.equal(input.type, 'textarea')
  assert.equal(input.props['aria-label'], t('composer.project'))
  assert.equal(input.props.enterKeyHint, 'send')
  const send = findPart(surface, 'send')
  assert.equal(send.type, 'button')
  assert.equal(send.props['aria-label'], t('composer.send'))
  assert.notEqual(findPart(send, 'send-icon'), undefined)
})

test('send is disabled without a draft and enabled with one', () => {
  assert.equal(findPart(render({}), 'send').props.disabled, true)
  assert.equal(findPart(render({ value: '   ' }), 'send').props.disabled, true)
  assert.equal(findPart(render({ value: 'hello' }), 'send').props.disabled, false)
  assert.equal(findPart(render({ value: 'hello', disabled: true }), 'send').props.disabled, true)
  assert.equal(findPart(render({ attachments: [{ id: 'a', previewUrl: 'blob:a' }] }), 'send').props.disabled, false)
})

test('Enter sends, Shift+Enter and composition do not', () => {
  let sent = 0
  let prevented = 0
  const onSend = () => { sent += 1 }
  const input = props => findPart(render({ value: 'hello', onSend, ...props }), 'editor')
  const key = (overrides = {}) => ({
    key: 'Enter',
    shiftKey: false,
    nativeEvent: { isComposing: false },
    preventDefault: () => { prevented += 1 },
    ...overrides,
  })
  input({}).props.onKeyDown(key())
  assert.equal(prevented, 1)
  assert.equal(sent, 1)
  input({}).props.onKeyDown(key({ shiftKey: true }))
  assert.equal(sent, 1)
  input({}).props.onKeyDown(key({ nativeEvent: { isComposing: true } }))
  assert.equal(sent, 1)
  input({ disabled: true }).props.onKeyDown(key())
  assert.equal(sent, 1)
  input({ value: '   ' }).props.onKeyDown(key())
  assert.equal(sent, 1)
})

test('sending disables the send action and marks it busy', () => {
  const send = findPart(render({ value: 'hello', sending: true }), 'send')
  assert.equal(send.props.disabled, true)
  assert.equal(send.props['aria-busy'], 'true')
  assert.equal(send.props['data-sending'], '')
  // A sending bar swaps the arrow for the spinner; the stable send part stays.
  assert.equal(send.props['data-composer-kind'], 'sending')
})

test('the Duet stylesheet is adapter-only and reads the Claude theme tokens', () => {
  // The bar's own geometry and ink moved to dsh-composer; Duet owns its seats.
  for (const name of ['dsh-duet-composer-action', 'dsh-duet-composer-folder', 'dsh-duet-composer-model', 'dsh-duet-composer-menu']) {
    assert.match(style, new RegExp(`\\.${name}(?![\\w-])`), `stylesheet defines .${name}`)
  }
  for (const stale of ['dsh-duet-composer-surface', 'dsh-duet-composer-input', 'dsh-duet-composer-send', 'dsh-duet-composer-attachments']) {
    assert.doesNotMatch(style, new RegExp(`\\.${stale}(?![\\w-])`), `stylesheet no longer defines .${stale}`)
  }
  for (const token of ['--ccd-composer-border', '--ccd-composer-shadow', '--ccd-hover', '--ccd-text', '--ccd-chip-radius', '--ccd-font-ui']) {
    assert.ok(style.includes(`var(${token}`), `stylesheet reads ${token}`)
  }
  assert.equal((style.match(/\{/g) ?? []).length, (style.match(/\}/g) ?? []).length)
  // The shared artifact owns the surface contract and exposes no hashed classes.
  assert.match(shared.COMPOSER_STYLE, /\[data-dsh-composer-part="surface"\]|\.dsh-composer__surface/)
  assert.doesNotMatch(shared.COMPOSER_STYLE, /_[A-Za-z0-9]{5,}_/)
  assert.doesNotMatch(shared.COMPOSER_STYLE, /dsh-duet-/)
})

test('the shared surface carries the theme variable bridge', () => {
  for (const variable of [
    '--dsh-composer-width', '--dsh-composer-radius', '--dsh-composer-min-height',
    '--dsh-composer-padding-block', '--dsh-composer-padding-inline', '--dsh-composer-send-size',
    '--dsh-composer-send-icon', '--dsh-composer-border', '--dsh-composer-fill',
    '--dsh-composer-text',
  ]) {
    assert.match(shared.COMPOSER_STYLE, new RegExp(`${variable}:`), `shared style declares ${variable}`)
  }
})

test('a text paste lands in the draft at the caret exactly once', () => {
  let prevented = 0
  let next = ''
  const input = findPart(render({ value: 'hello world', onChange: value => { next = value } }), 'editor')
  input.props.onPaste({
    clipboardData: {
      files: [],
      items: [],
      getData: type => (type === 'text/plain' ? ' brave' : ''),
    },
    preventDefault: () => { prevented += 1 },
  })
  assert.equal(prevented, 1)
  assert.equal(next, 'hello world brave')
})

test('pasting files is refused and leaves the draft untouched', () => {
  let prevented = 0
  const changes = []
  const input = findPart(render({ value: 'keep me', onChange: value => changes.push(value) }), 'editor')
  input.props.onPaste({
    clipboardData: {
      files: [{ name: 'screenshot.png' }],
      items: [],
      getData: () => 'ignored',
    },
    preventDefault: () => { prevented += 1 },
  })
  assert.equal(prevented, 1)
  assert.deepEqual(changes, [])
})

test('the composer draws the tool row under the surface', () => {
  const tree = render({
    value: 'hi',
    folder: '/Users/dana/Duet project',
    model: { provider: 'deepseek', model: 'deepseek-v4.1', reasoningEffort: 'high' },
  })
  const row = findPart(tree, 'row')
  assert.notEqual(row, undefined, 'row sits under the surface')
  const action = find(row, 'dsh-duet-composer-action')
  assert.equal(action.type, 'button')
  assert.equal(action.props['aria-haspopup'], 'menu')
  const folder = find(row, 'dsh-duet-composer-folder')
  assert.equal(folder.type, 'button')
  assert.equal(textOf(folder), 'Duet project')
  assert.match(folder.props.title, /Duet project/)
  const model = find(row, 'dsh-duet-composer-model')
  // The model is a read-only report of the DSH default, not a selector that
  // pretends to write a per-chat choice the durable layer cannot store.
  assert.equal(model.type, 'span')
  assert.match(model.props.title, /deepseek-v4\.1/)
  assert.equal(textOf(model), 'deepseek-v4.1high')
  assert.equal(textOf(find(row, 'dsh-duet-composer-model-name')), 'deepseek-v4.1')
  assert.equal(textOf(find(row, 'dsh-duet-composer-model-effort')), 'high')
  assert.notEqual(findPart(row, 'leading'), undefined)
  assert.notEqual(findPart(row, 'trailing'), undefined)
})

test('copying the folder path writes it to the clipboard', async () => {
  const copied = []
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: async value => { copied.push(value) }, readText: async () => '' } },
  })
  try {
    const folder = find(
      render({ folder: '/tmp/duet-workspace' }),
      'dsh-duet-composer-folder',
    )
    folder.props.onClick()
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.deepEqual(copied, ['/tmp/duet-workspace'])
  } finally {
    if (descriptor === undefined) delete globalThis.navigator
    else Object.defineProperty(globalThis, 'navigator', descriptor)
  }
})

test('the model chip falls back to the DSH default label', () => {
  const model = find(render({}), 'dsh-duet-composer-model')
  assert.equal(model.type, 'span')
  assert.equal(textOf(model), t('composer.modelDefault'))
})

test('pasted images go to the attachment handler, not the draft', () => {
  let prevented = 0
  let changed = 0
  const added = []
  const input = findPart(render({
    value: '',
    onChange: () => { changed += 1 },
    onAddFiles: files => added.push(...files),
  }), 'editor')
  const file = { name: 'shot.png', type: 'image/png', size: 1234 }
  input.props.onPaste({
    clipboardData: { files: [file], items: [], getData: () => '' },
    preventDefault: () => { prevented += 1 },
  })
  assert.equal(prevented, 1)
  assert.equal(changed, 0)
  assert.deepEqual(added, [file])
  assert.equal(findPart(render({}), 'file').props.accept, 'image/png,image/jpeg,image/webp,image/gif')
})

test('attachment previews render, and removing one reports its id', () => {
  const removed = []
  const tree = render({
    value: '',
    attachments: [{
      id: 'local_1', name: 'shot.png', mediaType: 'image/png', bytes: 12, data: 'abc', previewUrl: 'blob:shot',
    }],
    onRemoveAttachment: id => removed.push(id),
  })
  const card = findPart(tree, 'attachment')
  assert.notEqual(card, undefined)
  assert.equal(find(card, 'dsh-composer__attachment-thumb').props.src, 'blob:shot')
  findPart(card, 'attachment-remove').props.onClick()
  assert.deepEqual(removed, ['local_1'])
  assert.equal(findPart(tree, 'send').props.disabled, false)
})

test('the guard composer keeps the page usable when the shared package is missing', () => {
  const fallback = fallbackOnly.__composer
  assert.equal(fallbackOnly.__sharedComposer, null)
  const tree = expand(fallback({
    t,
    value: 'hello',
    onChange: () => {},
    onSend: () => {},
    disabled: false,
    sending: false,
    placeholder: t('composer.project'),
  }))
  assert.equal(tree.props.className, 'dsh-duet-composer-fallback')
  const input = find(tree, 'dsh-duet-composer-fallback-input')
  assert.equal(input.type, 'textarea')
  const send = find(tree, 'dsh-duet-composer-fallback-send')
  assert.equal(send.type, 'button')
  assert.equal(send.props.disabled, false)
})

test('the thread column lists worker threads only, never the project chat', () => {
  const thread = {
    id: 'thr_1',
    chatId: 'chat_1',
    title: 'Fix the export button',
    status: 'open',
    progress: '',
    parentMessageId: 'cmsg_1',
    replies: 2,
    createdAt: 1_700_000_000_000,
    lastMessageAt: 1_700_000_100_000,
    lastMessage: { sender: 'worker', content: 'On it.', createdAt: 1_700_000_000_000 },
    agent: { status: 'idle' },
  }
  const tree = ThreadSidebar({
    threads: [thread],
    activeChat: 'chat_project',
    t,
    onOpen: () => {},
  })
  const body = textOf(tree)
  assert.match(body, /Fix the export button/)
  assert.doesNotMatch(body, new RegExp(t('page.subtitle').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  assert.equal(find(tree, 'dsh-duet-side').type, 'aside')
})

test('message attachments render through the page route', () => {
  const tree = MessageAttachments({
    t,
    attachments: [{
      attachmentId: 'att_1', mediaType: 'image/png', bytes: 3, width: 4, height: 4, name: 'shot.png',
    }],
  })
  const image = find(tree, 'dsh-duet-message-image')
  assert.equal(image.props.src, 'api/dsh-duet?attachment=att_1')
  assert.equal(image.props.alt, 'shot.png')
  assert.equal(find(tree, 'dsh-duet-message-attachment').props.href, 'api/dsh-duet?attachment=att_1')
})

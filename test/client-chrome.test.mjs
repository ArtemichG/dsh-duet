import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createFakeReact, loadClientModule, expand, findElement, findAll,
} from '../../dsh-composer/test/fake-react.mjs'

/**
 * The Duet page's chrome is part of the page module, so this probe renders the
 * titlebar, its menu, and the composer row with the same synchronous React
 * harness the composer tests use. The assertions pin what the person sees:
 * the conversation-shaped titlebar, the thread-sidebar toggle in the corner,
 * the real stop action, and the page wiring that keeps those controls live.
 */
const react = createFakeReact()
const sharedComposer = loadClientModule(
  readFileSync(new URL('../../dsh-composer/lib/client.js', import.meta.url), 'utf8'),
  { id: 'dsh-composer', react },
)

function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let loaded
  const window = { __ModuleLoader__: { load(spec) { loaded = spec } } }
  const patched = source.replace(
    '    return {\n      inject:',
    '    return {\n      __pageHeader: PageHeader,\n      __headerMenu: HeaderMenu,\n      __composer: Composer,\n      __threadSplitter: ThreadSplitter,\n      __threadSidebar: ThreadSidebar,\n      __threadViewPanel: ThreadViewPanel,\n      __threadSortMenu: ThreadSortMenu,\n      __modelMenu: ModelMenu,\n      __permissionMenu: PermissionMenu,\n      __contextMeter: ContextMeter,\n      __messageItem: MessageItem,\n      __threadChatIdOf: threadChatIdOf,\n      __readDraft: readDraft,\n      __writeDraft: writeDraft,\n      __clampThreadsWidth: clampThreadsWidth,\n      __maxThreadsWidthFor: maxThreadsWidthFor,\n      __readThreadsWidth: readThreadsWidth,\n      __writeThreadsWidth: writeThreadsWidth,\n      __readThreadSort: readThreadSort,\n      __writeThreadSort: writeThreadSort,\n      __sortThreads: sortThreads,\n      __normalThreadSort: normalThreadSort,\n      __locales: locales,\n      __style: STYLE_TEXT,\n      inject:',
  )
  const requireModule = id => {
    if (id === 'react') return react
    if (id === 'dsh-composer') return sharedComposer
    throw new Error(`unexpected require: ${id}`)
  }
  new Function('window', 'require', patched)(window, requireModule)
  assert.notEqual(loaded, undefined, 'client.js registers a module factory')
  return { module: loaded.factory(requireModule), source }
}

const { module, source } = loadClient()
const {
  __pageHeader: PageHeader,
  __headerMenu: HeaderMenu,
  __composer: Composer,
  __threadSplitter: ThreadSplitter,
  __threadSidebar: ThreadSidebar,
  __threadViewPanel: ThreadViewPanel,
  __threadSortMenu: ThreadSortMenu,
  __modelMenu: ModelMenu,
  __permissionMenu: PermissionMenu,
  __contextMeter: ContextMeter,
  __messageItem: MessageItem,
  __threadChatIdOf: threadChatIdOf,
  __readDraft: readDraft,
  __writeDraft: writeDraft,
  __clampThreadsWidth: clampThreadsWidth,
  __maxThreadsWidthFor: maxThreadsWidthFor,
  __readThreadsWidth: readThreadsWidth,
  __writeThreadsWidth: writeThreadsWidth,
  __readThreadSort: readThreadSort,
  __writeThreadSort: writeThreadSort,
  __sortThreads: sortThreads,
  __normalThreadSort: normalThreadSort,
  __locales: locales,
  __style: style,
} = module
const t = (key, params) => (locales.ru[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => params?.[name] ?? match)

function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node.type === 'symbol') return textOf(node.props?.children)
  if (typeof node.type === 'function') return textOf(node.type(node.props))
  return textOf(node.props?.children)
}

const byClass = name => element => element.props?.className === name
const byText = text => element => {
  const collect = node => {
    if (node === null || node === undefined) return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(collect).join('')
    return collect(node.props?.children)
  }
  return collect(element) === text
}

function headerProps(overrides = {}) {
  return {
    t,
    chat: { title: 'Duet' },
    isThread: false,
    status: 'idle',
    threadsOpen: true,
    folder: '/tmp/duet',
    onBack: () => {},
    onToggleThreads: () => {},
    onCopyFolder: () => Promise.resolve(),
    onRefresh: () => {},
    ...overrides,
  }
}

test('the titlebar mirrors the chat header row and owns the window drag', () => {
  const tree = expand(PageHeader(headerProps()))
  const header = findElement(tree, element => element.type === 'header')
  assert.notEqual(header, undefined)
  assert.equal(header.props['data-window-drag'], '')
  assert.equal(header.props.className, 'dsh-duet-header')
  assert.equal(findElement(header, byClass('dsh-duet-header-title')).props.children.join(''), 'Duet')
  assert.notEqual(findElement(header, byClass('dsh-duet-header-icon')), undefined)
})

test('a thread titlebar carries a back control', () => {
  let backs = 0
  const tree = expand(PageHeader(headerProps({
    isThread: true,
    chat: { title: 'Fix export' },
    onBack: () => { backs += 1 },
  })))
  const back = findElement(tree, byClass('dsh-duet-header-back'))
  assert.notEqual(back, undefined)
  assert.equal(back.props['aria-label'], t('threads.back'))
  back.props.onClick()
  assert.equal(backs, 1)
  assert.equal(findElement(tree, byClass('dsh-duet-header-icon')), undefined)
})

test('the corner toggle is the thread-panel sidebar control', () => {
  let toggles = 0
  const tree = expand(PageHeader(headerProps({ threadsOpen: false, onToggleThreads: () => { toggles += 1 } })))
  const toggle = findElement(tree, element => element.props?.['data-threads-toggle'] === '')
  assert.notEqual(toggle, undefined)
  assert.equal(toggle.type, 'button')
  assert.equal(toggle.props['aria-pressed'], 'false')
  assert.equal(toggle.props['aria-label'], t('threads.showPanel'))
  toggle.props.onClick()
  assert.equal(toggles, 1)

  const shown = expand(PageHeader(headerProps({ threadsOpen: true })))
  const shownToggle = findElement(shown, element => element.props?.['data-threads-toggle'] === '')
  assert.equal(shownToggle.props['aria-pressed'], 'true')
  assert.equal(shownToggle.props['aria-label'], t('threads.hidePanel'))
})

test('the status word follows the active agent without a pill wrapper', () => {
  const idle = expand(PageHeader(headerProps({ status: 'idle' })))
  assert.equal(findElement(idle, byClass('dsh-duet-header-status')), undefined)
  const busy = expand(PageHeader(headerProps({ status: 'working' })))
  const status = findElement(busy, byClass('dsh-duet-header-status'))
  assert.notEqual(status, undefined)
  assert.match(status.props.children.map(String).join(' '), /Работает/)
})

test('the header more menu holds real page actions only', () => {
  let copied = 0
  let refreshed = 0
  let closed = 0
  const menu = expand(HeaderMenu({
    open: true,
    t,
    folder: '/tmp/duet',
    onCopyFolder: () => { copied += 1 },
    onRefresh: () => { refreshed += 1 },
    onClose: () => { closed += 1 },
  }))
  const items = findAll(menu, element => element.props?.role === 'menuitem')
  assert.deepEqual(items.map(item => item.props.children.join('')), [t('header.copyFolder'), t('header.refresh')])
  items[0].props.onClick()
  assert.equal(copied, 1)
  assert.equal(closed, 1)
  items[1].props.onClick()
  assert.equal(refreshed, 1)

  const empty = expand(HeaderMenu({ open: true, t, folder: '', onCopyFolder: () => {}, onRefresh: () => {}, onClose: () => {} }))
  assert.equal(findAll(empty, element => element.props?.role === 'menuitem')[0].props.disabled, true)
  assert.equal(expand(HeaderMenu({ open: false, t, folder: '', onCopyFolder: () => {}, onRefresh: () => {}, onClose: () => {} })), null)
})

function composerTree(overrides = {}) {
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
    busy: true,
    canStop: true,
    onStop: () => {},
    ...overrides,
  }))
}

const sendPart = tree => findElement(tree, element => element.props?.['data-dsh-composer-part'] === 'send')

test('an empty draft on a working agent shows the real Stop action', () => {
  let stops = 0
  const tree = composerTree({ onStop: () => { stops += 1 } })
  const primary = sendPart(tree)
  assert.equal(primary.props['data-composer-kind'], 'stop')
  assert.equal(primary.props['aria-label'], t('composer.stop'))
  assert.equal(primary.props.disabled, false)
  primary.props.onClick()
  assert.equal(stops, 1)
})

test('a draft keeps Send while the agent works, and Stop needs Host support', () => {
  assert.equal(sendPart(composerTree({ value: 'hello' })).props['data-composer-kind'], 'send')
  assert.equal(sendPart(composerTree({ busy: false })).props['data-composer-kind'], 'send')
  assert.equal(sendPart(composerTree({ canStop: false })).props['data-composer-kind'], 'send')
  const stopping = sendPart(composerTree({ stopping: true }))
  assert.equal(stopping.props['data-composer-kind'], 'stop')
  assert.equal(stopping.props.disabled, true)
})

test('the page wires the titlebar, the panel toggle, and the capability gate', () => {
  assert.match(source, /h\(PageHeader, \{/)
  assert.match(source, /'data-threads': threadsOpen \? 'open' : 'closed'/)
  assert.match(source, /onToggleThreads: toggleThreads/)
  assert.match(source, /h\(ThreadSidebar, \{/)
  assert.match(source, /sort: threadsSort/)
  assert.match(source, /const canStop = snapshot\?\.capabilities\?\.stop === true && agentStatus === 'working'/)
  assert.match(source, /const agentBusy = agentStatus === 'working' \|\| agentStatus === 'starting'/)
  assert.match(source, /busy: agentBusy \|\| stopping/)
})

test('the stylesheet carries the chat-shaped chrome and the collapsed column rule', () => {
  assert.match(style, /\.dsh-duet-header\s*\{[^}]*min-height: 50px/)
  assert.match(style, /\.dsh-duet-header\s*\{[^}]*dsh-frame-leading-clearance/)
  assert.match(style, /\.dsh-duet-header-toggle\s*\{[^}]*margin-right: -16px/)
  assert.match(style, /\.dsh-duet-side-head\s*\{[^}]*height: 50px/)
  assert.match(style, /\.dsh-duet-composer-menunote/)
})

test('thread width preferences clamp to the 240-640 range and the frame cap', () => {
  assert.equal(clampThreadsWidth(320), 320)
  assert.equal(clampThreadsWidth(100), 240)
  assert.equal(clampThreadsWidth(900), 640)
  assert.equal(clampThreadsWidth('nonsense'), 320)
  assert.equal(clampThreadsWidth(null), 240)
  assert.equal(clampThreadsWidth(500, 300), 300)
  assert.equal(clampThreadsWidth(500, 100), 240)
  assert.equal(maxThreadsWidthFor(0), 640)
  assert.equal(maxThreadsWidthFor(1200), 640)
  assert.equal(maxThreadsWidthFor(1000), 520)
  assert.equal(maxThreadsWidthFor(820), 340)
  assert.equal(maxThreadsWidthFor(700), 240)
})

test('the width preference round-trips through localStorage and clamps bad values', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => { store.set(key, String(value)) },
    },
  })
  try {
    assert.equal(readThreadsWidth(), 320, 'no stored preference uses the default')
    writeThreadsWidth(400)
    assert.equal(store.get('dsh-duet.threads-width'), '400')
    assert.equal(readThreadsWidth(), 400)
    writeThreadsWidth(9999)
    assert.equal(store.get('dsh-duet.threads-width'), '640', 'writes clamp to the absolute range')
    store.set('dsh-duet.threads-width', 'nonsense')
    assert.equal(readThreadsWidth(), 320, 'a malformed stored value falls back')
  } finally {
    if (descriptor === undefined) delete globalThis.localStorage
    else Object.defineProperty(globalThis, 'localStorage', descriptor)
  }
})

function splitterTree(overrides = {}) {
  return expand(ThreadSplitter({
    t,
    width: 320,
    min: 240,
    max: 640,
    onResize: () => {},
    onCommit: () => {},
    onReset: () => {},
    ...overrides,
  }))
}

function pointerEvent(overrides = {}) {
  const captured = []
  return {
    captured,
    event: {
      button: 0,
      pointerId: 4,
      clientX: 600,
      preventDefault: () => {},
      currentTarget: {
        setPointerCapture: id => { captured.push(id) },
        hasPointerCapture: () => true,
        releasePointerCapture: () => {},
      },
      ...overrides,
    },
  }
}

test('the splitter is a focusable vertical separator on the column boundary', () => {
  const tree = splitterTree({ width: 360 })
  assert.equal(tree.type, 'div')
  assert.equal(tree.props.className, 'dsh-duet-splitter')
  assert.equal(tree.props.role, 'separator')
  assert.equal(tree.props['aria-orientation'], 'vertical')
  assert.equal(tree.props['aria-label'], t('threads.resize'))
  assert.equal(tree.props['aria-valuemin'], 240)
  assert.equal(tree.props['aria-valuemax'], 640)
  assert.equal(tree.props['aria-valuenow'], 360)
  assert.equal(tree.props.tabIndex, 0)
  assert.equal(tree.props.style.right, 360)
})

test('pointer drag moves the boundary with clamping and commits once', () => {
  const widths = []
  const commits = []
  const tree = splitterTree({ onResize: width => widths.push(width), onCommit: width => commits.push(width) })
  const down = pointerEvent()
  tree.props.onPointerDown(down.event)
  assert.deepEqual(down.captured, [4])

  tree.props.onPointerMove(pointerEvent({ clientX: 520 }).event)
  assert.deepEqual(widths, [400], 'drag left by 80px widens the column')
  tree.props.onPointerMove(pointerEvent({ clientX: 520, pointerId: 9 }).event)
  assert.deepEqual(widths, [400], 'a second pointer is ignored')
  tree.props.onPointerMove(pointerEvent({ clientX: 2000 }).event)
  assert.equal(widths.at(-1), 240, 'the drag cannot cross the minimum')
  tree.props.onPointerUp(pointerEvent({ clientX: 2000 }).event)
  assert.deepEqual(commits, [240], 'the released gesture persists the last width')

  tree.props.onPointerMove(pointerEvent({ clientX: 0 }).event)
  assert.equal(widths.length, 2, 'moves after release do nothing')
})

test('keyboard and double-click also resize and commit', () => {
  const widths = []
  const commits = []
  const resets = []
  const tree = splitterTree({
    onResize: width => widths.push(width),
    onCommit: width => commits.push(width),
    onReset: () => resets.push(true),
  })
  tree.props.onKeyDown({ key: 'ArrowLeft', shiftKey: false, preventDefault: () => {} })
  assert.equal(widths.at(-1), 336)
  assert.equal(commits.at(-1), 336)
  tree.props.onKeyDown({ key: 'ArrowRight', shiftKey: true, preventDefault: () => {} })
  assert.equal(widths.at(-1), 272)
  tree.props.onKeyDown({ key: 'Home', preventDefault: () => {} })
  assert.equal(widths.at(-1), 240)
  tree.props.onKeyDown({ key: 'End', preventDefault: () => {} })
  assert.equal(widths.at(-1), 640)
  tree.props.onKeyDown({ key: 'PageUp', preventDefault: () => {} })
  assert.equal(widths.at(-1), 640, 'unrelated keys do not resize')
  tree.props.onDoubleClick({ preventDefault: () => {} })
  assert.deepEqual(resets, [true])
})

test('the page measures its box, renders the splitter, and persists the width', () => {
  assert.match(source, /const \[threadsWidth, setThreadsWidth\] = React\.useState\(\(\) => readThreadsWidth\(\)\)/)
  assert.match(source, /const \[rootNode, setRootNode\] = React\.useState\(null\)/)
  assert.match(source, /const maxThreadsWidth = maxThreadsWidthFor\(frameWidth\)/)
  assert.match(source, /const effectiveThreadsWidth = clampThreadsWidth\(threadsWidth, maxThreadsWidth\)/)
  assert.match(source, /ref: setRootNode/)
  assert.match(source, /new ResizeObserver\(measure\)/)
  assert.match(source, /gridTemplateColumns: `minmax\(0, 1fr\) \$\{effectiveThreadsWidth\}px`/)
  assert.match(source, /h\(ThreadSplitter, \{/)
  assert.match(source, /width: effectiveThreadsWidth/)
  assert.match(source, /writeThreadsWidth\(width\)/)
  assert.match(source, /readThreadsWidth\(\)/)
  assert.match(source, /dsh-duet\.threads-width/)
})

test('the splitter keeps the host resize-handle behaviour and disappears when stacked', () => {
  assert.match(style, /\.dsh-duet-splitter\s*\{[^}]*cursor: col-resize/)
  assert.match(style, /\.dsh-duet-splitter\s*\{[^}]*touch-action: none/)
  assert.match(style, /\.dsh-duet-splitter:is\(:hover, :focus-visible\)::after/)
  assert.match(style, /\.dsh-duet-splitter\[data-dragging\]::after/)
  assert.match(style, /@media \(max-width: 820px\)[\s\S]*\.dsh-duet-splitter \{ display: none; \}/)
})

function threadOf(chatId, title, status, createdAt, lastMessageAt) {
  return {
    id: `thr_${chatId}`,
    chatId,
    title,
    status,
    progress: '',
    parentMessageId: 'cmsg_1',
    replies: 1,
    createdAt,
    lastMessageAt,
    lastMessage: null,
    agent: { status: 'idle' },
  }
}

const sortableThreads = [
  threadOf('chat_1', 'Zebra', 'open', 3000, 1000),
  threadOf('chat_2', 'alpha', 'open', 1000, 3000),
  threadOf('chat_3', 'Beta', 'resolved', 2000, 2000),
  threadOf('chat_4', 'Gamma', 'open', 4000, null),
]

test('threads sort by activity, creation, or title without mutating the input', () => {
  const ids = order => order.map(thread => thread.chatId)
  assert.deepEqual(ids(sortThreads(sortableThreads, 'activity')), ['chat_4', 'chat_2', 'chat_3', 'chat_1'])
  assert.deepEqual(ids(sortThreads(sortableThreads, 'created')), ['chat_4', 'chat_1', 'chat_3', 'chat_2'])
  assert.deepEqual(ids(sortThreads(sortableThreads, 'title')), ['chat_2', 'chat_3', 'chat_4', 'chat_1'])
  assert.deepEqual(ids(sortThreads(sortableThreads, 'bogus')), ['chat_4', 'chat_2', 'chat_3', 'chat_1'])
  assert.deepEqual(ids(sortableThreads), ['chat_1', 'chat_2', 'chat_3', 'chat_4'], 'the caller array is untouched')
  assert.equal(normalThreadSort('title'), 'title')
  assert.equal(normalThreadSort('bogus'), 'activity')
  assert.equal(normalThreadSort(null), 'activity')
})

test('the sort preference round-trips through localStorage and rejects unknown values', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => { store.set(key, String(value)) },
    },
  })
  try {
    assert.equal(readThreadSort(), 'activity')
    writeThreadSort('title')
    assert.equal(store.get('dsh-duet.threads-sort'), 'title')
    assert.equal(readThreadSort(), 'title')
    writeThreadSort('bogus')
    assert.equal(store.get('dsh-duet.threads-sort'), 'activity')
    store.set('dsh-duet.threads-sort', 'nonsense')
    assert.equal(readThreadSort(), 'activity')
  } finally {
    if (descriptor === undefined) delete globalThis.localStorage
    else Object.defineProperty(globalThis, 'localStorage', descriptor)
  }
})

test('the sort menu exposes three radio rows and closes on selection', () => {
  const selected = []
  const closed = []
  const tree = expand(ThreadSortMenu({
    open: true,
    sort: 'created',
    t,
    onSelect: value => selected.push(value),
    onClose: () => closed.push(true),
  }))
  const items = findAll(tree, element => element.props?.role === 'menuitemradio')
  assert.deepEqual(items.map(item => item.props.children[0].props.children.join('')), [
    t('threads.sortActivity'), t('threads.sortCreated'), t('threads.sortTitle'),
  ])
  assert.deepEqual(items.map(item => item.props['aria-checked']), ['false', 'true', 'false'])
  assert.equal(items[1].props.children[1].props.children.join(''), '✓')
  items[2].props.onClick()
  assert.deepEqual(selected, ['title'])
  assert.deepEqual(closed, [true])
  assert.equal(expand(ThreadSortMenu({ open: false, sort: 'activity', t, onSelect: () => {}, onClose: () => {} })), null)
})

test('the sidebar applies the chosen order inside each status group and keeps the selection', () => {
  const tree = expand(ThreadSidebar({
    threads: sortableThreads,
    activeChat: 'chat_4',
    t,
    onOpen: () => {},
    sort: 'title',
    onSort: () => {},
  }))
  const rows = findAll(tree, element => element.props?.['data-thread-chat'] !== undefined)
  assert.deepEqual(rows.map(row => row.props['data-thread-chat']), ['chat_2', 'chat_4', 'chat_1', 'chat_3'])
  assert.equal(rows.find(row => row.props['data-thread-chat'] === 'chat_4').props['aria-current'], 'true')
  const sortButton = findElement(tree, element => element.props?.['data-threads-sort'] === '')
  assert.notEqual(sortButton, undefined)
  assert.equal(sortButton.props['aria-haspopup'], 'menu')
  assert.equal(sortButton.props['aria-expanded'], 'false')
  assert.equal(sortButton.props['aria-label'], t('threads.sortHint', { sort: t('threads.sortTitle') }))

  const byActivity = expand(ThreadSidebar({
    threads: sortableThreads, activeChat: '', t, onOpen: () => {}, sort: 'activity', onSort: () => {},
  }))
  const activityRows = findAll(byActivity, element => element.props?.['data-thread-chat'] !== undefined)
  assert.deepEqual(activityRows.map(row => row.props['data-thread-chat']), ['chat_4', 'chat_2', 'chat_1', 'chat_3'])
})

test('the page persists and wires the thread sort preference', () => {
  assert.match(source, /const \[threadsSort, setThreadsSort\] = React\.useState\(\(\) => readThreadSort\(\)\)/)
  assert.match(source, /const changeThreadsSort = React\.useCallback\(value => \{/)
  assert.match(source, /writeThreadSort\(next\)/)
  assert.match(source, /sort: threadsSort/)
  assert.match(source, /onSort: changeThreadsSort/)
  assert.match(source, /localStorage\.setItem\('dsh-duet\.threads-sort'/)
})

test('the sort control styles read the theme tokens', () => {
  assert.match(style, /\.dsh-duet-sort-button\s*\{[^}]*background: transparent/)
  assert.match(style, /\.dsh-duet-sort-button:is\(:hover, :focus-visible, \[aria-expanded="true"\]\)/)
  assert.match(style, /\.dsh-duet-sort-menu\s*\{[^}]*var\(--dsw-alias-border-l2\)/)
  assert.match(style, /\.dsh-duet-sort-item\[aria-checked="true"\]/)
  assert.match(style, /\.dsh-duet-sort-check\s*\{[^}]*var\(--dsw-alias-state-business-primary\)/)
})

function modelCatalogOf() {
  return {
    default: { provider: 'deepseek', model: 'deepseek-v4.1' },
    groups: [{
      id: 'deepseek',
      name: 'DeepSeek',
      models: [
        { id: 'deepseek-v4.1', name: 'DeepSeek V4.1', reasoning: { efforts: [{ id: 'high', name: 'High' }, { id: 'low', name: 'Low' }] } },
        { id: 'deepseek-chat', name: 'DeepSeek Chat' },
      ],
    }],
    failures: [],
  }
}

test('the model menu lists providers, drills into efforts, and picks a route', () => {
  const picks = []
  const steps = []
  const backs = []
  const tree = expand(ModelMenu({
    t,
    catalog: modelCatalogOf(),
    loading: false,
    error: '',
    selection: { provider: 'deepseek', model: 'deepseek-chat' },
    step: 'models',
    pending: null,
    onPick: selection => picks.push(selection),
    onStep: model => steps.push(model),
    onBack: () => backs.push(true),
  }))
  assert.match(textOf(tree), /DeepSeek/)
  const rows = findAll(tree, element => element.props?.role === 'menuitemradio')
  assert.equal(rows.length, 2)
  assert.deepEqual(rows.map(row => row.props['aria-checked']), ['false', 'true'])
  rows[0].props.onClick()
  assert.equal(steps.length, 1)
  assert.equal(steps[0].provider, 'deepseek')
  assert.equal(steps[0].model, 'deepseek-v4.1')
  assert.deepEqual(steps[0].efforts.map(effort => effort.id), ['high', 'low'])
  rows[1].props.onClick()
  assert.deepEqual(picks, [{ provider: 'deepseek', model: 'deepseek-chat' }])

  const efforts = expand(ModelMenu({
    t,
    catalog: modelCatalogOf(),
    loading: false,
    error: '',
    selection: { provider: 'deepseek', model: 'deepseek-v4.1', reasoningEffort: 'high' },
    step: 'efforts',
    pending: {
      provider: 'deepseek', model: 'deepseek-v4.1', name: 'DeepSeek V4.1',
      efforts: [{ id: 'high', name: 'High' }, { id: 'low', name: 'Low' }],
    },
    onPick: selection => picks.push(selection),
    onStep: () => {},
    onBack: () => backs.push(true),
  }))
  const effortRows = findAll(efforts, element => element.props?.role === 'menuitemradio')
  assert.equal(effortRows.length, 3, 'Auto plus one row per effort')
  assert.deepEqual(effortRows.map(row => row.props['aria-checked']), ['false', 'true', 'false'])
  effortRows[2].props.onClick()
  assert.deepEqual(picks.at(-1), { provider: 'deepseek', model: 'deepseek-v4.1', reasoningEffort: 'low' })
  findAll(efforts, element => element.props?.role === 'menuitem')[0].props.onClick()
  assert.deepEqual(backs, [true])

  const loading = expand(ModelMenu({
    t, catalog: null, loading: true, error: '', selection: null, step: 'models', pending: null,
    onPick: () => {}, onStep: () => {}, onBack: () => {},
  }))
  assert.match(textOf(loading), /Загружаю модели/)
  const failed = expand(ModelMenu({
    t, catalog: null, loading: false, error: 'timeout', selection: null, step: 'models', pending: null,
    onPick: () => {}, onStep: () => {}, onBack: () => {},
  }))
  assert.match(textOf(failed), /timeout/)
})

test('the permission menu shows descriptions and the current choice', () => {
  const picks = []
  const tree = expand(PermissionMenu({
    t,
    catalog: {
      options: [
        { value: 'workspace-write', name: 'Workspace write', description: 'Write inside the workspace.' },
        { value: 'danger-full-access', name: 'Full access' },
      ],
      defaultPreset: 'workspace-write',
    },
    loading: false,
    error: '',
    current: 'workspace-write',
    onPick: value => picks.push(value),
  }))
  const rows = findAll(tree, element => element.props?.role === 'menuitemradio')
  assert.equal(rows.length, 2)
  assert.deepEqual(rows.map(row => row.props['aria-checked']), ['true', 'false'])
  assert.match(textOf(rows[0]), /Workspace write/)
  assert.match(textOf(rows[0]), /Write inside the workspace/)
  rows[1].props.onClick()
  assert.deepEqual(picks, ['danger-full-access'])
})

test('the context meter renders the occupancy ring and hides without capacity', () => {
  const tree = expand(ContextMeter({
    t,
    context: {
      pressure: { projectedTokens: 500, contextWindow: 1000 },
      breakdown: { systemTokens: 100, toolsTokens: 50, messageTokens: 350 },
    },
  }))
  assert.equal(tree.props['data-duet-context'], '')
  const trigger = findElement(tree, element => element.props?.['data-duet-context-trigger'] === '')
  assert.notEqual(trigger, undefined)
  assert.equal(trigger.props['aria-label'], t('context.aria', { percent: 50 }))
  assert.equal(trigger.props['aria-expanded'], 'false')
  assert.match(textOf(trigger), /50%/)
  assert.equal(expand(ContextMeter({ t, context: null })), null)
  assert.equal(expand(ContextMeter({ t, context: { pressure: { projectedTokens: 10 } } })), null)
})

const fullSettings = {
  model: { provider: 'deepseek', model: 'deepseek-v4.1', reasoningEffort: 'high' },
  permission: 'workspace-write',
  plan: { active: true },
  context: {
    pressure: { projectedTokens: 500, contextWindow: 1000 },
    breakdown: { systemTokens: 100, toolsTokens: 50, messageTokens: 350 },
  },
}

const fullCapabilities = { stop: true, model: true, permission: true, plan: true, context: true }

test('the composer toolbar exposes the Host-backed model, permission, and plan controls', () => {
  const tree = composerTree({
    value: 'hello',
    model: fullSettings.model,
    settings: fullSettings,
    capabilities: fullCapabilities,
    call: async () => ({ catalog: null }),
    onSelectModel: () => {},
    onSelectPermission: () => {},
    onTogglePlan: () => {},
  })
  const permission = findElement(tree, element => element.props?.['data-composer-permission'] === '')
  assert.notEqual(permission, undefined)
  assert.equal(permission.type, 'button')
  assert.equal(permission.props['aria-haspopup'], 'menu')
  assert.equal(permission.props['aria-expanded'], 'false')
  assert.match(textOf(permission), /workspace-write/)
  const plan = findElement(tree, element => element.props?.['data-composer-plan'] === '')
  assert.notEqual(plan, undefined)
  assert.equal(plan.props['aria-pressed'], 'true')
  assert.equal(plan.props['data-plan-active'], '')
  const model = findElement(tree, element => element.props?.['data-composer-model'] === '')
  assert.notEqual(model, undefined)
  assert.equal(model.props['aria-haspopup'], 'menu')
  assert.equal(model.props['aria-expanded'], 'false')
  assert.match(textOf(model), /DeepSeek V4\.1|deepseek-v4\.1/)
  assert.match(textOf(model), /high/)
  const context = findElement(tree, element => element.props?.['data-duet-context'] === '')
  assert.notEqual(context, undefined)
})

test('without Host capabilities the bar keeps the read-only model and no dead selectors', () => {
  const tree = composerTree({ settings: null, capabilities: { stop: true } })
  assert.equal(findElement(tree, element => element.props?.['data-composer-permission']), undefined)
  assert.equal(findElement(tree, element => element.props?.['data-composer-plan']), undefined)
  assert.equal(findElement(tree, element => element.props?.['data-composer-model']), undefined)
  const model = findElement(tree, element => element.props?.className === 'dsh-duet-composer-model')
  assert.notEqual(model, undefined)
  assert.equal(model.type, 'span')
})

test('a busy agent turns the send action and row hint into queue semantics', () => {
  const tree = composerTree({ value: 'hello', busy: true, canStop: true })
  const send = sendPart(tree)
  assert.equal(send.props['data-composer-kind'], 'send')
  assert.equal(send.props['aria-label'], t('composer.queue'))
  const hint = findElement(tree, element => element.props?.['data-dsh-composer-part'] === 'hint')
  assert.notEqual(hint, undefined)
  assert.match(textOf(hint), /очередь/)

  const empty = composerTree({ value: '', busy: true, canStop: true })
  assert.equal(sendPart(empty).props['data-composer-kind'], 'stop')
  assert.equal(findElement(empty, element => element.props?.['data-dsh-composer-part'] === 'hint'), undefined)
})

test('drafts persist per chat and clear when the composer is emptied', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => { store.set(key, String(value)) },
      removeItem: key => { store.delete(key) },
    },
  })
  try {
    assert.equal(readDraft('chat_1'), '')
    writeDraft('chat_1', 'hello')
    assert.equal(store.get('dsh-duet.draft:chat_1'), 'hello')
    assert.equal(readDraft('chat_1'), 'hello')
    writeDraft('chat_1', '')
    assert.equal(store.has('dsh-duet.draft:chat_1'), false)
    assert.equal(readDraft('chat_1'), '')
  } finally {
    if (descriptor === undefined) delete globalThis.localStorage
    else Object.defineProperty(globalThis, 'localStorage', descriptor)
  }
})

test('the page wires both composers to Host settings and draft persistence', () => {
  assert.match(source, /settings: page\?\.settings \?\? null/)
  assert.match(source, /settings: threadPage\?\.settings \?\? null/)
  assert.match(source, /action: 'set-model'/)
  assert.match(source, /action: 'set-permission'/)
  assert.match(source, /action: 'set-plan'/)
  assert.match(source, /action: 'model-catalog'/)
  assert.match(source, /action: 'permission-catalog'/)
  assert.match(source, /readDraft\(next\.mainChatId\)/)
  assert.match(source, /writeDraft\(activeChat, draft\)/)
  assert.match(source, /writeDraft\(openThreadChat, threadDraft\)/)
  assert.match(source, /writeDraft\(openThreadRef\.current, threadDraftRef\.current\)/)
})

test('the prompt-bar styles cover the new controls and the drop state', () => {
  assert.match(style, /\.dsh-duet-composer-chip\s*\{/)
  assert.match(style, /\.dsh-duet-model-menu\s*\{/)
  assert.match(style, /\.dsh-duet-permission-menu\s*\{/)
  assert.match(style, /\.dsh-duet-context-panel\s*\{/)
  assert.match(style, /\.dsh-duet-composer--dropping \.dsh-composer__surface/)
  assert.match(style, /\.dsh-duet-thread-body \.dsh-duet-composer-folder \{ display: none; \}/)
})

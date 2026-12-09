import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createFakeReact, expand, findElement, findAll,
} from '../../dsh-composer/test/fake-react.mjs'

/**
 * The thread transcript shows coordinator instructions as their own muted
 * block: a disclosure header, Markdown bodies, one "View coordinator" link,
 * and no person bubble around any of it. These probes render the real
 * components with the synchronous React harness and pin the DOM and wiring the
 * thread view relies on.
 */
const react = createFakeReact()

function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let loaded
  const window = { __ModuleLoader__: { load(spec) { loaded = spec } } }
  const patched = source.replace(
    '    return {\n      inject:',
    '    return {\n      __coordinatorNotes: CoordinatorNotes,\n      __timeline: buildThreadTimeline,\n      __locales: locales,\n      inject:',
  )
  const requireModule = id => {
    if (id === 'react') return react
    throw new Error(`unexpected require: ${id}`)
  }
  new Function('window', 'require', patched)(window, requireModule)
  assert.notEqual(loaded, undefined, 'client.js registers a module factory')
  return { module: loaded.factory(requireModule), source }
}

const { module, source } = loadClient()
const { __coordinatorNotes: CoordinatorNotes, __timeline: buildThreadTimeline, __locales: locales } = module
const t = (key, params) => (locales.ru[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => params?.[name] ?? match)

const noteOf = (overrides = {}) => ({
  id: 'cmsg_note_1',
  chatId: 'chat_thread',
  sender: 'coordinator',
  author: 'coordinator',
  content: 'Начни с **Safari**, потом проверь диалог.',
  kind: 'directive',
  metadata: { to: 'worker', visibility: 'internal' },
  seq: 2,
  createdAt: 1_700_000_000_000,
  editedAt: null,
  reactions: [],
  ...overrides,
})

const messageOf = (overrides = {}) => ({
  id: 'cmsg_reply_1',
  chatId: 'chat_thread',
  sender: 'worker',
  author: 'worker',
  content: 'Готово.',
  kind: 'message',
  metadata: {},
  seq: 3,
  createdAt: 1_700_000_000_000,
  editedAt: null,
  reactions: [],
  ...overrides,
})

function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node.type === 'symbol') return textOf(node.props?.children)
  return textOf(node.props?.children)
}

function renderNotes(notes, overrides = {}) {
  return expand(CoordinatorNotes({
    notes,
    t,
    expanded: true,
    onToggle: () => {},
    onViewCoordinator: () => {},
    ...overrides,
  }))
}

test('a coordinator note is a labelled, Markdown block, not a person bubble', () => {
  const tree = renderNotes([noteOf()])
  const block = findElement(tree, element => element.props?.['data-coordinator-note'] !== undefined)
  assert.notEqual(block, undefined, 'the note block renders')
  assert.equal(block.props['data-sender'], 'coordinator')
  assert.equal(block.props['data-expanded'], 'true')
  assert.match(textOf(block), /От координатора/)
  assert.match(textOf(block), /Safari/)
  assert.match(textOf(block), /Открыть координатора/)
  assert.equal(findElement(tree, element => element.props?.['data-duet-bubble'] !== undefined), undefined,
    'the note never uses the person speech bubble')
  assert.equal(findElement(tree, element => element.props?.['data-message-bubble'] !== undefined), undefined)
  assert.equal(findAll(tree, element => element.props?.['data-coordinator-note-head'] !== undefined).length, 1)
  assert.equal(findAll(tree, element => element.props?.['data-view-coordinator'] !== undefined).length, 1)
  assert.match(textOf(findElement(tree, element => element.type === 'strong')), /Safari/,
    'its Markdown is rendered, not escaped')
})

test('several consecutive directives share one header and one link', () => {
  const tree = renderNotes([
    noteOf({ id: 'cmsg_note_1', content: 'Сначала Safari.' }),
    noteOf({ id: 'cmsg_note_2', content: 'Потом диалог.' }),
  ])
  const block = findElement(tree, element => element.props?.['data-coordinator-note'] !== undefined)
  assert.equal(block.props['data-coordinator-notes'], '2')
  assert.equal(findAll(tree, element => element.props?.['data-coordinator-note-head'] !== undefined).length, 1,
    'the header is not repeated for a burst of directives')
  assert.equal(findAll(tree, element => element.props?.['data-view-coordinator'] !== undefined).length, 1)
  const text = textOf(block)
  assert.match(text, /Сначала Safari\./)
  assert.match(text, /Потом диалог\./)
})

test('the disclosure header collapses and expands the note', () => {
  let toggles = 0
  const open = renderNotes([noteOf()], { onToggle: () => { toggles += 1 } })
  const head = findElement(open, element => element.props?.['data-coordinator-note-head'] !== undefined)
  assert.equal(head.props['aria-expanded'], 'true')
  assert.match(textOf(open), /Safari/)
  head.props.onClick({ preventDefault() {}, stopPropagation() {} })
  assert.equal(toggles, 1)

  const closed = renderNotes([noteOf()], { expanded: false })
  assert.equal(findElement(closed, element => element.props?.['data-coordinator-note'] !== undefined).props['data-expanded'], 'false')
  assert.equal(findAll(closed, element => element.props?.['data-coordinator-note-head'] !== undefined).length, 1,
    'the header stays visible when collapsed')
  assert.doesNotMatch(textOf(closed), /Safari/, 'collapsed text is hidden')
  assert.equal(findAll(closed, element => element.props?.['data-view-coordinator'] !== undefined).length, 0)
})

test('View coordinator calls back into the project chat', () => {
  let jumps = 0
  const tree = renderNotes([noteOf()], { onViewCoordinator: () => { jumps += 1 } })
  const link = findElement(tree, element => element.props?.['data-view-coordinator'] !== undefined)
  assert.equal(textOf(link), 'Открыть координатора')
  link.props.onClick({ preventDefault() {}, stopPropagation() {} })
  assert.equal(jumps, 1)
})

test('the timeline inserts notes by seq, keeps the root first, and groups neighbours', () => {
  const root = messageOf({ id: 'cmsg_root', sender: 'human', threadRoot: true, seq: 99, content: 'Почини экспорт.' })
  const reply = messageOf({ id: 'cmsg_reply_1', seq: 5 })
  const first = noteOf({ id: 'cmsg_note_1', seq: 2 })
  const second = noteOf({ id: 'cmsg_note_2', seq: 3 })
  const rows = buildThreadTimeline([root, reply], [first, second])

  assert.equal(rows[0].type, 'message')
  assert.equal(rows[0].message.id, root.id, 'the referenced root opens the line')
  assert.equal(rows[1].type, 'notes')
  assert.deepEqual(rows[1].notes.map(note => note.id), [first.id, second.id])
  assert.equal(rows[2].type, 'message')
  assert.equal(rows[2].message.id, reply.id)
})

test('worker directives and non-directive coordinator messages never become notes', () => {
  const root = messageOf({ id: 'cmsg_root', sender: 'human', threadRoot: true, seq: 1 })
  const workerDirective = noteOf({ id: 'cmsg_worker_note', sender: 'worker', kind: 'directive', seq: 2 })
  const coordinatorChat = noteOf({ id: 'cmsg_plain', kind: 'message', seq: 3 })
  const system = noteOf({ id: 'cmsg_system', sender: 'system', kind: 'directive', seq: 4 })
  const rows = buildThreadTimeline([root], [workerDirective, coordinatorChat, system])
  assert.deepEqual(rows.map(row => row.type), ['message'])
  assert.equal(rows[0].message.id, root.id)
})

test('the thread view consumes page.coordinatorNotes and passes the jump callback', () => {
  assert.match(source, /page\?\.coordinatorNotes/)
  assert.match(source, /onViewCoordinator: viewCoordinator/)
  assert.match(source, /layout\.selectPanel\('duet'\)/)
  assert.match(source, /message\.fromCoordinator/)
  assert.match(source, /message\.viewCoordinator/)
})

test('the note strings ship in both locale files', () => {
  const en = JSON.parse(readFileSync(new URL('../locale/en.json', import.meta.url), 'utf8'))
  const ru = JSON.parse(readFileSync(new URL('../locale/ru.json', import.meta.url), 'utf8'))
  for (const key of ['message.fromCoordinator', 'message.viewCoordinator', 'message.collapseCoordinator', 'message.expandCoordinator']) {
    assert.equal(typeof en[key], 'string', `en ${key}`)
    assert.equal(typeof ru[key], 'string', `ru ${key}`)
    assert.equal(typeof locales.ru[key], 'string', `inline ru ${key}`)
    assert.equal(typeof locales.en[key], 'string', `inline en ${key}`)
  }
  assert.equal(ru['message.fromCoordinator'], 'От координатора')
  assert.equal(ru['message.viewCoordinator'], 'Открыть координатора')
})

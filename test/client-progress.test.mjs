import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createFakeReact, expand, findElement, findAll } from '../../dsh-composer/test/fake-react.mjs'

/**
 * The live progress surface: the counter chip in the thread column and the
 * progress card in the thread view. Both derive their numbers from the
 * checklist text that the snapshot polls, so a step marked `[>]` must count
 * as started before it is finished.
 */
const react = createFakeReact()

function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let loaded
  const window = { __ModuleLoader__: { load(spec) { loaded = spec } } }
  const patched = source.replace(
    '    return {\n      inject:',
    '    return {\n      __checklistCounts: checklistCounts,\n      __parseChecklist: parseChecklist,\n      __threadRow: ThreadRow,\n      __progressCard: ProgressCard,\n      __locales: locales,\n      inject:',
  )
  const requireModule = id => {
    if (id === 'react') return react
    throw new Error(`unexpected require: ${id}`)
  }
  new Function('window', 'require', patched)(window, requireModule)
  assert.notEqual(loaded, undefined, 'client.js registers a module factory')
  return loaded.factory(requireModule)
}

const {
  __checklistCounts: checklistCounts,
  __parseChecklist: parseChecklist,
  __threadRow: ThreadRow,
  __progressCard: ProgressCard,
  __locales: locales,
} = loadClient()
const t = (key, params) => (locales.ru[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => params?.[name] ?? match)

function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node.type === 'symbol') return textOf(node.props?.children)
  if (typeof node.type === 'function') return textOf(node.type(node.props))
  return textOf(node.props?.children)
}

function threadWith(progress, status = 'working') {
  return {
    chatId: 'chat_fix_progress',
    title: 'Fix live progress updates',
    status: 'open',
    progress,
    agent: { status },
    lastMessage: null,
    lastMessageAt: null,
    createdAt: 1_798_000_000_000,
  }
}

test('counts treat an in-progress step as started progress', () => {
  assert.deepEqual(checklistCounts('[x] Разобрать\n[>] Клиент\n[ ] Тесты'), {
    done: 1,
    doing: 1,
    started: 2,
    total: 3,
  })
  assert.deepEqual(checklistCounts(''), { done: 0, doing: 0, started: 0, total: 0 })
})

test('the old glyph checklist still parses into statuses', () => {
  assert.deepEqual(parseChecklist('✓ Разобрать\n✱ Клиент\n○ Тесты'), [
    { status: 'done', label: 'Разобрать' },
    { status: 'doing', label: 'Клиент' },
    { status: 'todo', label: 'Тесты' },
  ])
})

test('the thread chip moves when a step starts, not only when it finishes', () => {
  const steps = [
    ['[ ] Разобрать\n[ ] Клиент\n[ ] Тесты', '0/3', '0/3'],
    ['[>] Разобрать\n[ ] Клиент\n[ ] Тесты', '◐ 1/3', '0/3'],
    ['[x] Разобрать\n[>] Клиент\n[ ] Тесты', '◐ 2/3', '1/3'],
    ['[x] Разобрать\n[x] Клиент\n[x] Тесты', '3/3', '3/3'],
  ]
  for (const [progress, label, done] of steps) {
    const tree = expand(ThreadRow({ thread: threadWith(progress), active: false, t, onOpen: () => {} }))
    const chip = findElement(tree, element => element.props?.['data-thread-progress'] !== undefined)
    assert.equal(textOf(chip), label, `chip for ${progress}`)
    assert.equal(chip.props['data-thread-progress'], done)
  }
})

test('the chip exposes the live step and a readable summary', () => {
  const tree = expand(ThreadRow({
    thread: threadWith('[x] Разобрать\n[>] Клиент\n[ ] Тесты'),
    active: false,
    t,
    onOpen: () => {},
  }))
  const chip = findElement(tree, element => element.props?.['data-thread-progress'] !== undefined)
  assert.equal(chip.props['data-thread-progress-doing'], '1')
  assert.match(chip.props.title, /1 в работе/)
  assert.equal(textOf(chip), '◐ 2/3')
})

test('no checklist means no chip', () => {
  const tree = expand(ThreadRow({ thread: threadWith(''), active: false, t, onOpen: () => {} }))
  assert.equal(findElement(tree, element => element.props?.['data-thread-progress'] !== undefined), undefined)
})

test('the progress card renders done, live and pending steps', () => {
  const tree = expand(ProgressCard({ progress: '[x] Разобрать\n[>] Клиент\n[ ] Тесты', t }))
  const card = findElement(tree, element => element.props?.['data-duet-progress'] !== undefined)
  assert.notEqual(card, undefined)
  assert.equal(card.props['data-progress-done'], '1')
  assert.equal(card.props['data-progress-doing'], '1')
  assert.equal(card.props['data-progress-total'], '3')
  assert.match(textOf(card), /2\/3/)

  const rows = findAll(card, element => element.props?.['data-progress-status'] !== undefined)
  assert.deepEqual(rows.map(row => row.props['data-progress-status']), ['done', 'doing', 'todo'])
  assert.deepEqual(rows.map(row => row.props['data-progress-step']), ['0', '1', '2'])
  assert.equal(rows[1].props['aria-current'], 'step')
  assert.equal(rows[0].props['aria-current'], undefined)
})

test('the compact card keeps the live step visible in a long checklist', () => {
  const progress = [
    '[x] Шаг 1', '[x] Шаг 2', '[x] Шаг 3', '[x] Шаг 4', '[x] Шаг 5', '[>] Шаг 6', '[ ] Шаг 7',
  ].join('\n')
  const tree = expand(ProgressCard({ progress, t, compact: true, limit: 4 }))
  const card = findElement(tree, element => element.props?.['data-duet-progress'] !== undefined)
  const rows = findAll(card, element => element.props?.['data-progress-status'] !== undefined)
  assert.equal(rows.length, 4)
  assert.ok(rows.some(row => row.props['data-progress-step'] === '5'), 'the live step is inside the window')
  assert.equal(rows.find(row => row.props['data-progress-step'] === '5').props['aria-current'], 'step')
})

test('an empty checklist renders no card', () => {
  assert.equal(ProgressCard({ progress: '', t }), null)
})

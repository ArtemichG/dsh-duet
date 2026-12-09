import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore, PROJECT_CHAT_ID } from '../lib/store.js'
import { DuetRuntime } from '../lib/runtime.js'
import { createToolRegistrar } from '../lib/tools.js'
import { normalizeChecklistItem, withCurrentStep } from '../lib/checklist.js'

/**
 * The person sees the checklist twice: as a counter in the thread column and
 * as a card in the thread view. Both read `chats.progress` from the snapshot on
 * every poll, so the stored text must move while the worker is still running,
 * not jump from the empty checklist straight to the finished one.
 */

function fakeCtx() {
  return {
    agents: { get: () => undefined },
    get: () => undefined,
    on: () => () => {},
    logger: { warn() {} },
  }
}

async function withRuntime(run) {
  const directory = mkdtempSync(join(tmpdir(), 'duet-progress-'))
  const store = openStore(join(directory, 'duet.sqlite'))
  store.ensureProject('Duet')
  const runtime = new DuetRuntime({
    ctx: fakeCtx(),
    store,
    prompts: { coordinator: 'coordinator', worker: 'worker' },
    folder: join(directory, 'workspace'),
    personName: 'dana',
    createUserMessage: input => input,
    registerTools: () => {},
    logger: { warn() {} },
  })
  try {
    await run({ runtime, store })
  } finally {
    await runtime.dispose()
    store.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

function workerTools(runtime, store, thread) {
  store.bindAgent(thread.id, 'worker', 'session-worker')
  const tools = {}
  const register = createToolRegistrar(spec => spec)
  register(
    { tools: { register: definition => { tools[definition.name] = definition } } },
    runtime,
    { role: 'worker', chatId: thread.id, sessionId: 'session-worker' },
  )
  return { tools, exec: { agent: { id: 'session-worker' } } }
}

test('the worker checklist names the live step while the work is unfinished', async () => withRuntime(async ({ runtime, store }) => {
  const root = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Please fix the export button.', wake: false })
  const thread = store.createThread({ title: 'Fix export', parentMessageId: root.id })
  const { tools, exec } = workerTools(runtime, store, thread)

  const started = await tools.update_progress_checklist.execute({
    items: ['Разобрать экспорт', 'Исправить кнопку', 'Прогнать тесты'],
  }, exec)
  assert.equal(started.progress, '[>] Разобрать экспорт\n[ ] Исправить кнопку\n[ ] Прогнать тесты')

  const snapshot = runtime.snapshot()
  const entry = snapshot.threads.find(item => item.chatId === thread.id)
  assert.equal(entry.progress, started.progress, 'the intermediate checklist is in the very next snapshot')
  assert.equal(runtime.chatPage(thread.id).chat.progress, started.progress, 'the thread page carries the same live checklist')

  const afterFirst = await tools.update_progress_checklist.execute({
    items: ['[x] Разобрать экспорт', 'Исправить кнопку', 'Прогнать тесты'],
  }, exec)
  assert.equal(afterFirst.progress, '[x] Разобрать экспорт\n[>] Исправить кнопку\n[ ] Прогнать тесты')

  const done = await tools.update_progress_checklist.execute({
    items: ['[x] Разобрать экспорт', '[x] Исправить кнопку', '[x] Прогнать тесты'],
  }, exec)
  assert.equal(done.progress, '[x] Разобрать экспорт\n[x] Исправить кнопку\n[x] Прогнать тесты', 'a finished checklist is left alone')
}))

test('an explicit live step wins over the automatic one', async () => withRuntime(async ({ runtime, store }) => {
  const root = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Look at the dialog too.', wake: false })
  const thread = store.createThread({ title: 'Fix dialog', parentMessageId: root.id })
  const { tools, exec } = workerTools(runtime, store, thread)

  const result = await tools.update_progress_checklist.execute({
    items: ['[ ] Разобрать', '[ ] Написать тест', '[>] Проверить в живом UI'],
  }, exec)
  assert.equal(result.progress, '[ ] Разобрать\n[ ] Написать тест\n[>] Проверить в живом UI')
}))

test('glyph and bullet items are stored in the bracketed format the UI reads', () => {
  assert.equal(normalizeChecklistItem('✓ Разобрать'), '[x] Разобрать')
  assert.equal(normalizeChecklistItem('✱ Исправить'), '[>] Исправить')
  assert.equal(normalizeChecklistItem('○ Тесты'), '[ ] Тесты')
  assert.equal(normalizeChecklistItem('- [x] Проверить'), '[x] Проверить')
  assert.equal(normalizeChecklistItem('Просто шаг'), '[ ] Просто шаг')
  assert.equal(normalizeChecklistItem('   '), '')
  assert.equal(withCurrentStep('[>] Разобрать\n[ ] Тесты'), '[>] Разобрать\n[ ] Тесты')
  assert.equal(withCurrentStep(''), '')
})

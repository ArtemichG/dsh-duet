import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore, isInternalMessage, PROJECT_CHAT_ID } from '../lib/store.js'
import { DuetRuntime } from '../lib/runtime.js'
import { createToolRegistrar } from '../lib/tools.js'

function fakeCtx() {
  const live = new Map()
  const followups = []
  const agents = {
    get: id => live.get(id),
    async create({ sessionId, setup }) {
      const agent = {
        id: sessionId,
        status: 'idle',
        followup(message) {
          followups.push({ sessionId, message })
        },
        cancel() {},
      }
      setup({ tools: { register() {} }, systemPrompt: { section() {}, context() {} } }, agent)
      live.set(sessionId, agent)
      return { agent, dispose: async () => live.delete(sessionId) }
    },
    async resume() {
      throw new Error('resume is not expected in this test')
    },
  }
  return {
    ctx: {
      agents,
      get: () => undefined,
      on: () => () => {},
      logger: { warn() {} },
    },
    followups,
  }
}

async function withRuntime(run) {
  const directory = mkdtempSync(join(tmpdir(), 'duet-forward-'))
  const store = openStore(join(directory, 'duet.sqlite'))
  const { ctx, followups } = fakeCtx()
  const runtime = new DuetRuntime({
    ctx,
    store,
    prompts: { coordinator: 'coordinator', worker: 'worker' },
    folder: join(directory, 'workspace'),
    personName: 'dana',
    createUserMessage: input => input,
    registerTools: () => {},
    logger: { warn() {} },
  })
  runtime.start()
  try {
    await run({ runtime, store, followups, ctx })
  } finally {
    await flush()
    await flush()
    await runtime.dispose()
    store.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

const flush = () => new Promise(resolve => setImmediate(resolve))

/** The wake text the fake agent received for one session, newest last. */
function wakesFor(followups, sessionId) {
  return followups.filter(entry => entry.sessionId === sessionId).map(entry => entry.message.content[0].text)
}

function workerSession(store, thread) {
  return store.agentBinding(thread.id)?.sessionId
}

test('an attached person message is published in the thread before the internal note', () => withRuntime(async ({ runtime, store, followups }) => {
  const root = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'The export button is broken.')
  const { thread } = runtime.createThread({ title: 'Fix export button', instructions: 'Start with Safari.', messageId: root.id })
  await flush()
  const followup = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Also make sure the dialog closes.')
  await flush()

  const directive = runtime.messageThread(thread.id, 'Cover the dialog closing.', { cited: [followup.id] })
  await flush()

  const stored = store.messages(thread.id)
  assert.equal(stored.length, 2, 'the forwarded message and the internal note')
  const [forwarded, note] = stored
  assert.equal(forwarded.sender, 'human')
  assert.equal(forwarded.author, 'dana')
  assert.equal(forwarded.content, followup.content)
  assert.equal(forwarded.kind, 'message')
  assert.equal(forwarded.metadata.forwardedFrom, followup.id)
  assert.equal(forwarded.metadata.forwardedFromChat, PROJECT_CHAT_ID)
  assert.equal(isInternalMessage(forwarded), false, 'a forwarded person message is visible')
  assert.equal(note.id, directive.id)
  assert.equal(note.kind, 'directive')
  assert.equal(isInternalMessage(note), true, 'the coordinator note stays internal')

  // The person's page shows the root first, then the forwarded message; the
  // note never appears.
  const page = runtime.chatPage(thread.id)
  assert.deepEqual(page.messages.map(message => message.id), [root.id, forwarded.id])
  assert.equal(page.messages[0].threadRoot, true)
  assert.equal(page.messages[1].sender, 'human')

  // The worker's wake carries the person's words first, then the note, and the
  // citation points at the thread's own visible copy.
  const sessionId = workerSession(store, thread)
  const wake = wakesFor(followups, sessionId).at(-1)
  assert.match(wake, /<wake reason="coordinator-message"/)
  const citedAt = wake.indexOf(`<cited author="user" id="${forwarded.id}">Also make sure the dialog closes.</cited>`)
  const noteAt = wake.indexOf('<note>Cover the dialog closing.</note>')
  assert.notEqual(citedAt, -1, 'the wake cites the forwarded thread message')
  assert.notEqual(noteAt, -1, 'the wake carries the instructions')
  assert.ok(citedAt < noteAt, 'the forwarded message arrives before the note')
}))

test('forwarding the same person message again never duplicates it', () => withRuntime(async ({ runtime, store, followups }) => {
  const root = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Please fix it.')
  const { thread } = runtime.createThread({ title: 'Fix it', instructions: 'Fix it.', messageId: root.id })
  await flush()
  const followup = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Add a test too.')

  runtime.messageThread(thread.id, 'Cover it with a test.', { cited: [followup.id] })
  const first = store.visibleMessages(thread.id)
  assert.equal(first.length, 1)
  const copy = first[0]

  runtime.messageThread(thread.id, 'Remember the test.', { cited: [followup.id, followup.id] })
  runtime.messageThread(thread.id, 'And the test again.', { cited: [followup.id] })
  await flush()

  assert.deepEqual(store.visibleMessages(thread.id).map(message => message.id), [copy.id])
  assert.equal(store.visibleMessages(thread.id).length, 1, 'only one visible copy')
  const sessionId = workerSession(store, thread)
  const wake = wakesFor(followups, sessionId).at(-1)
  // The queued notes may share one wake message; each note block cites the
  // visible copy once.
  const lastBlock = wake.slice(wake.lastIndexOf('<wake '))
  assert.equal((lastBlock.match(new RegExp(`id="${copy.id}"`, 'g')) ?? []).length, 1, 'one citation in the note block')
  assert.match(lastBlock, /<note>And the test again\.<\/note>/)
}))


test('citing the thread root or a message already in the thread adds nothing', () => withRuntime(async ({ runtime, store }) => {
  const root = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Please fix it.')
  const { thread } = runtime.createThread({
    title: 'Fix it',
    instructions: 'Fix it.',
    messageId: root.id,
    cited: [root.id],
  })
  await flush()

  const direct = await runtime.sendHumanMessage(thread.id, 'Sent from the thread composer.')
  const project = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'One more thing.')
  runtime.messageThread(thread.id, 'Handle both.', { cited: [root.id, direct.id, project.id] })
  await flush()

  const visible = store.visibleMessages(thread.id)
  assert.deepEqual(visible.map(message => message.content), ['Sent from the thread composer.', 'One more thing.'])
  assert.equal(visible.filter(message => message.content === root.content).length, 0, 'the root is not copied')
  assert.equal(visible.filter(message => message.content === direct.content).length, 1, 'a thread message is not copied')
  assert.equal(visible.filter(message => message.content === project.content).length, 1)
}))

test('start_thread publishes attached person messages after the root', () => withRuntime(async ({ runtime, store, followups }) => {
  const root = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'The export button is broken.')
  const detail = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'It happens on Safari only.')
  const { thread } = runtime.createThread({
    title: 'Fix export button',
    instructions: 'Start with the Safari path.',
    messageId: root.id,
    cited: [detail.id, root.id, detail.id],
  })
  await flush()

  const page = runtime.chatPage(thread.id)
  assert.deepEqual(page.messages.map(message => message.content), [root.content, detail.content], 'root first, then one forwarded detail')
  assert.equal(page.messages[0].threadRoot, true)
  assert.equal(page.messages[1].metadata.forwardedFrom, detail.id)

  const forwarded = page.messages[1]
  const sessionId = workerSession(store, thread)
  const wakes = wakesFor(followups, sessionId).filter(text => text.includes('<wake reason="thread-start"'))
  assert.equal(wakes.length, 1, 'forwarding does not add a second wake')
  const wake = wakes[0]
  assert.match(wake, new RegExp(`<cited author="user" id="${root.id}">${root.content}</cited>`))
  assert.match(wake, new RegExp(`<cited author="user" id="${forwarded.id}">${detail.content}</cited>`))
  assert.match(wake, /<note>Start with the Safari path\.<\/note>/)
}))

test('message_thread takes context_message_ids through its tool definition', () => withRuntime(async ({ runtime, store }) => {
  store.bindAgent(PROJECT_CHAT_ID, 'coordinator', 'session-coordinator', { hidden: true })
  const root = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Please fix the export.', wake: false })
  const followup = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'And the dialog.', wake: false })
  const tools = {}
  const register = createToolRegistrar(spec => spec)
  register(
    { tools: { register: definition => { tools[definition.name] = definition } } },
    runtime,
    { role: 'coordinator', chatId: PROJECT_CHAT_ID, sessionId: 'session-coordinator' },
  )
  const exec = { agent: { id: 'session-coordinator' } }

  const started = await tools.start_thread.execute({
    title: 'Fix export button',
    instructions: 'Fix it.',
    message_id: root.id,
  }, exec)
  await tools.message_thread.execute({
    thread_id: started.thread,
    message: 'Include the dialog.',
    context_message_ids: [followup.id],
  }, exec)
  await flush()

  const visible = store.visibleMessages(started.chat)
  assert.deepEqual(visible.map(message => message.content), ['And the dialog.'])
  assert.equal(store.message(visible[0].id).metadata.forwardedFrom, followup.id)
  assert.equal(store.message(visible[0].id).sender, 'human')
  assert.equal(store.message(visible[0].id).metadata.visibility, undefined, 'a forwarded message is not internal')
  assert.equal(runtime.chatPage(started.chat).messages.length, 2, 'root plus the forwarded message')
}))

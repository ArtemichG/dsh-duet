import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  openStore,
  wakeTargets,
  wakeReason,
  PROJECT_CHAT_ID,
  PROJECT_ID,
} from '../lib/store.js'

function withStore(run) {
  const directory = mkdtempSync(join(tmpdir(), 'duet-store-'))
  const store = openStore(join(directory, 'duet.sqlite'))
  try {
    return run(store, directory)
  } finally {
    store.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

test('the project and its project chat are created once', () => withStore(store => {
  const first = store.ensureProject('Duet')
  const second = store.ensureProject('Duet')
  assert.equal(first.id, PROJECT_ID)
  assert.equal(first.mainChatId, PROJECT_CHAT_ID)
  assert.equal(second.createdAt, first.createdAt)
  assert.equal(store.threads().length, 0)
  assert.deepEqual(store.participants(PROJECT_CHAT_ID).map(participant => participant.role), ['human', 'coordinator'])
}))

test('wake routing follows the chat semantics', () => {
  assert.deepEqual(wakeTargets('project', 'human'), ['coordinator'])
  assert.deepEqual(wakeTargets('project', 'coordinator'), [])
  assert.deepEqual(wakeTargets('thread', 'human'), ['worker', 'coordinator'])
  assert.deepEqual(wakeTargets('thread', 'worker'), ['coordinator'])
  assert.deepEqual(wakeTargets('thread', 'coordinator'), ['worker'])
  assert.deepEqual(wakeTargets('thread', 'system'), [])
  assert.equal(wakeReason('thread', 'worker', 'coordinator'), 'thread-activity')
  assert.equal(wakeReason('project', 'human', 'coordinator'), 'mention')
  assert.equal(wakeReason('thread', 'coordinator', 'worker'), 'coordinator-message')
})

test('a human message in the project chat wakes only the coordinator', () => withStore(store => {
  store.ensureProject()
  const message = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Fix the export button' })
  assert.match(message.id, /^cmsg_[0-9a-f]{12}$/)
  const events = store.pendingEvents(PROJECT_CHAT_ID)
  assert.equal(events.length, 1)
  assert.equal(events[0].role, 'coordinator')
  assert.equal(events[0].reason, 'mention')
  assert.equal(events[0].messageId, message.id)
}))

test('a human message in a thread wakes the worker and the coordinator', () => withStore(store => {
  store.ensureProject()
  const thread = store.createThread({ title: 'Fix Safari export button' })
  store.enqueueEvent({ targetChatId: thread.id, role: 'worker', chatId: thread.id, reason: 'thread-start', payload: { instructions: 'do it' } })
  store.claimEvents(thread.id, 'warmup')
  store.markEventsDelivered(store.pendingEvents(thread.id).map(event => event.id))
  store.postMessage({ chatId: thread.id, sender: 'human', author: 'dana', content: 'also add a test' })

  const workerEvents = store.pendingEvents(thread.id)
  assert.equal(workerEvents.length, 1)
  assert.equal(workerEvents[0].role, 'worker')
  const coordinatorEvents = store.pendingEvents(PROJECT_CHAT_ID)
  assert.equal(coordinatorEvents.length, 1)
  assert.equal(coordinatorEvents[0].role, 'coordinator')
  assert.equal(coordinatorEvents[0].reason, 'thread-activity')
}))

test('a worker message wakes the coordinator only', () => withStore(store => {
  store.ensureProject()
  const thread = store.createThread({ title: 'Fix Safari export button' })
  store.postMessage({ chatId: thread.id, sender: 'worker', author: 'worker', content: 'Done, the file is in the project folder.' })
  assert.equal(store.pendingEvents(thread.id).length, 0)
  const coordinatorEvents = store.pendingEvents(PROJECT_CHAT_ID)
  assert.equal(coordinatorEvents.length, 1)
  assert.equal(coordinatorEvents[0].reason, 'thread-activity')
}))

test('a coordinator message in a thread wakes only its worker', () => withStore(store => {
  store.ensureProject()
  const thread = store.createThread({ title: 'Fix Safari export button' })
  store.postMessage({ chatId: thread.id, sender: 'coordinator', author: 'coordinator', content: 'Start with the header.' })
  const workerEvents = store.pendingEvents(thread.id)
  assert.equal(workerEvents.length, 1)
  assert.equal(workerEvents[0].role, 'worker')
  assert.equal(workerEvents[0].reason, 'coordinator-message')
  assert.equal(store.pendingEvents(PROJECT_CHAT_ID).length, 0)
}))

test('claimed wakes survive a crash through the lease and can be re-claimed', () => withStore(store => {
  store.ensureProject()
  store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'hello' })
  const first = store.claimEvents(PROJECT_CHAT_ID, 'token-a', { leaseMs: -1 })
  assert.equal(first.events.length, 1)
  const second = store.claimEvents(PROJECT_CHAT_ID, 'token-b')
  assert.equal(second.events.length, 1, 'an expired lease is claimable again')
  store.markEventsDelivered(second.events.map(event => event.id))
  assert.equal(store.pendingEvents(PROJECT_CHAT_ID).length, 0)
}))

test('chats, messages, bindings, memory, and the queue survive a reopen', () => withStore((store, directory) => {
  store.ensureProject()
  const thread = store.createThread({ title: 'Fix Safari export button' })
  store.bindAgent(PROJECT_CHAT_ID, 'coordinator', 'session-coordinator')
  store.bindAgent(thread.id, 'worker', 'session-worker')
  store.postMessage({ chatId: thread.id, sender: 'human', author: 'dana', content: 'first' })
  store.updateMemory('The person prefers small diffs.', 0, { author: 'coordinator' })

  store.close()
  const reopened = openStore(join(directory, 'duet.sqlite'))
  try {
    assert.equal(reopened.threads().length, 1)
    assert.equal(reopened.messages(thread.id).length, 1)
    assert.equal(reopened.agentBinding(thread.id).sessionId, 'session-worker')
    assert.equal(reopened.bindingOfSession('session-coordinator').chatId, PROJECT_CHAT_ID)
    assert.equal(reopened.memory().content, 'The person prefers small diffs.')
    assert.equal(reopened.pendingEvents(PROJECT_CHAT_ID).length, 1)
  } finally {
    reopened.close()
  }
}))

test('bindings record whether their agent session is hidden from session lists', () => withStore(store => {
  store.ensureProject()
  store.bindAgent(PROJECT_CHAT_ID, 'coordinator', 'session-hidden', { hidden: true })
  assert.equal(store.agentBinding(PROJECT_CHAT_ID).hidden, true)
  assert.equal(store.legacyBindings().length, 0)

  const thread = store.createThread({ title: 'Legacy thread' })
  store.bindAgent(thread.id, 'worker', 'session-legacy')
  assert.equal(store.agentBinding(thread.id).hidden, false)
  const legacy = store.legacyBindings()
  assert.deepEqual(legacy.map(binding => binding.sessionId), ['session-legacy'])

  store.clearAgentBinding(thread.id)
  assert.equal(store.agentBinding(thread.id), undefined)
  assert.equal(store.legacyBindings().length, 0)
}))

test('a database created before the hidden column is migrated on open', () => {
  const directory = mkdtempSync(join(tmpdir(), 'duet-legacy-'))
  const file = join(directory, 'duet.sqlite')
  const db = new DatabaseSync(file)
  db.exec(`
    CREATE TABLE agent_bindings (
      chat_id TEXT PRIMARY KEY,
      role TEXT NOT NULL,
      session_id TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    INSERT INTO agent_bindings (chat_id, role, session_id, created_at, updated_at)
    VALUES ('chat_project', 'coordinator', 'session-old', 1, 1);
  `)
  db.close()
  const store = openStore(file)
  try {
    store.ensureProject()
    assert.equal(store.agentBinding('chat_project').hidden, false)
    assert.equal(store.legacyBindings().length, 1)
  } finally {
    store.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

test('memory revisions reject a stale replacement', () => withStore(store => {
  store.ensureProject()
  const first = store.updateMemory('one', 0)
  assert.equal(first.revision, 1)
  assert.throws(() => store.updateMemory('two', 0), /read it again/)
  const second = store.updateMemory('two', 1)
  assert.equal(second.revision, 2)
}))

test('edits keep the message and only the sender may edit', () => withStore(store => {
  store.ensureProject()
  const message = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'helo' })
  const edited = store.editMessage(message.id, 'hello', { actor: 'human' })
  assert.equal(edited.content, 'hello')
  assert.notEqual(edited.editedAt, null)
  assert.throws(() => store.editMessage(message.id, 'nope', { actor: 'coordinator' }), /only the sender/)
}))

test('threads rename and resolve without losing messages', () => withStore(store => {
  store.ensureProject()
  const thread = store.createThread({ title: 'Untitled' })
  store.postMessage({ chatId: thread.id, sender: 'worker', author: 'worker', content: 'status' })
  store.renameThread(thread.id, 'Fix Safari export button')
  const resolved = store.setThreadStatus(thread.id, 'resolved')
  assert.equal(resolved.status, 'resolved')
  assert.equal(store.messages(thread.id).length, 1)
  store.setThreadStatus(thread.id, 'open')
  assert.equal(store.threads()[0].title, 'Fix Safari export button')
}))


test('image references are stored with their message and resolved by id', () => withStore(store => {
  store.ensureProject()
  const ref = { attachmentId: 'att_1', mediaType: 'image/png', bytes: 12, width: 4, height: 4, name: 'shot.png' }
  const message = store.postMessage({
    chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: '', metadata: { attachments: [ref, ref] },
  })
  assert.equal(message.content, '')
  assert.deepEqual(message.metadata.attachments, [ref])
  const stored = store.attachment('att_1')
  assert.equal(stored.messageId, message.id)
  assert.equal(stored.chatId, PROJECT_CHAT_ID)
  assert.equal(stored.mediaType, 'image/png')
  assert.deepEqual(stored.ref, ref)
  assert.equal(store.attachment('att_missing'), undefined)
  assert.throws(
    () => store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: '' }),
    /cannot be empty/,
  )
  assert.throws(
    () => store.postMessage({
      chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: '',
      metadata: { attachments: [{ mediaType: 'image/png' }] },
    }),
    /cannot be empty/,
  )
}))

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore, isInternalMessage, PROJECT_CHAT_ID } from '../lib/store.js'
import { DuetRuntime } from '../lib/runtime.js'

function withStore(run) {
  const directory = mkdtempSync(join(tmpdir(), 'duet-thread-'))
  const store = openStore(join(directory, 'duet.sqlite'))
  try {
    store.ensureProject('Duet')
    return run(store, directory)
  } finally {
    store.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

function runtimeFor(store) {
  return new DuetRuntime({
    ctx: { agents: { get: () => undefined } },
    store,
    prompts: { coordinator: 'coordinator', worker: 'worker' },
    folder: '/tmp/duet',
    personName: 'dana',
    createUserMessage: () => ({}),
    registerTools: () => {},
    logger: { warn: () => {} },
  })
}

test('a thread is anchored to the person message it replies to', () => withStore(store => {
  const root = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'The export button does nothing.' })
  const thread = store.createThread({ title: 'Fix export button', parentMessageId: root.id })
  assert.equal(thread.parentMessageId, root.id)
  assert.equal(store.threadRoot(thread.id).content, root.content)
  assert.throws(() => store.createThread({ title: 'Broken', parentMessageId: 'cmsg_missing' }), /does not exist/)
}))

test('coordinator directives stay internal but the thread page returns them as notes', () => withStore(store => {
  const root = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Can you look?' })
  const thread = store.createThread({ title: 'Fix export button', parentMessageId: root.id })
  store.postMessage({ chatId: thread.id, sender: 'coordinator', author: 'coordinator', content: 'Start with the header.', kind: 'directive', metadata: { visibility: 'internal' } })
  store.postMessage({ chatId: thread.id, sender: 'worker', author: 'worker', content: 'Need a decision.', kind: 'directive', metadata: { to: 'coordinator', visibility: 'internal' } })
  store.postMessage({ chatId: thread.id, sender: 'worker', author: 'worker', content: 'On it.' })

  const visible = store.visibleMessages(thread.id)
  assert.deepEqual(visible.map(message => message.content), ['On it.'])
  assert.equal(store.lastVisibleMessage(thread.id).content, 'On it.')
  assert.equal(isInternalMessage(store.messages(thread.id)[0]), true)
  assert.deepEqual(store.coordinatorNotes(thread.id).map(message => message.content), ['Start with the header.'])

  const runtime = runtimeFor(store)
  const page = runtime.chatPage(thread.id)
  assert.deepEqual(page.messages.map(message => message.content), [root.content, 'On it.'])
  assert.equal(page.messages[0].threadRoot, true)
  assert.equal(page.chat.parentMessageId, root.id)
  assert.deepEqual(page.coordinatorNotes.map(message => message.content), ['Start with the header.'])
  assert.equal(page.coordinatorNotes[0].sender, 'coordinator')
  assert.equal(page.coordinatorNotes[0].seq < page.messages[1].seq, true, 'the note stays between the root and the reply')
  assert.deepEqual(runtime.chatPage(PROJECT_CHAT_ID).coordinatorNotes, [], 'the project chat has no worker notes')

  const snapshot = runtime.snapshot()
  assert.equal(snapshot.threads[0].parentMessageId, root.id)
  assert.equal(snapshot.threads[0].lastMessage.content, 'On it.')
}))

test('consecutive coordinator directives keep their order and are not replies', () => withStore(store => {
  const root = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Fix the export.' })
  const thread = store.createThread({ title: 'Fix export', parentMessageId: root.id })
  const first = store.postMessage({ chatId: thread.id, sender: 'coordinator', author: 'coordinator', content: 'Start with Safari.', kind: 'directive', metadata: { to: 'worker' } })
  const second = store.postMessage({ chatId: thread.id, sender: 'coordinator', author: 'coordinator', content: 'Then the dialog.', kind: 'directive', metadata: { to: 'worker' } })
  store.postMessage({ chatId: thread.id, sender: 'worker', author: 'worker', content: 'Done.' })

  assert.deepEqual(store.coordinatorNotes(thread.id).map(message => message.id), [first.id, second.id])
  assert.equal(store.visibleMessageCount(thread.id), 1)
  assert.equal(store.coordinatorNotes(thread.id).length, 2)
  assert.equal(store.messages(thread.id).length, 3)
}))

test('the chat page of an untouched thread begins with the person message', () => withStore(store => {
  const root = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Please fix it.' })
  const thread = store.createThread({ title: 'Fix it', parentMessageId: root.id })
  const page = runtimeFor(store).chatPage(thread.id)
  assert.equal(page.messages.length, 1)
  assert.equal(page.messages[0].id, root.id)
  assert.equal(page.messages[0].sender, 'human')
}))

test('a chats table created before the parent column is migrated on open', () => {
  const directory = mkdtempSync(join(tmpdir(), 'duet-legacy-chats-'))
  const file = join(directory, 'duet.sqlite')
  const db = new DatabaseSync(file)
  db.exec(`
    CREATE TABLE chats (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      progress TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      last_message_at INTEGER
    );
    INSERT INTO chats (id, project_id, kind, title, status, progress, created_at, updated_at, last_message_at)
    VALUES ('chat_legacy', 'proj_duet', 'thread', 'Old thread', 'open', '', 1, 1, NULL);
  `)
  db.close()
  const store = openStore(file)
  try {
    store.ensureProject()
    const chat = store.chat('chat_legacy')
    assert.equal(chat.parentMessageId, null)
  } finally {
    store.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

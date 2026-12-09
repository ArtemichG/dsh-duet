import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore, PROJECT_CHAT_ID } from '../lib/store.js'
import { formatWakeBatch, projectStateText, escapeXml } from '../lib/wake.js'

function withStore(run) {
  const directory = mkdtempSync(join(tmpdir(), 'duet-wake-'))
  const store = openStore(join(directory, 'duet.sqlite'))
  try {
    store.ensureProject('Duet')
    return run(store)
  } finally {
    store.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

function wakeFor(store, targetChatId) {
  return formatWakeBatch({
    events: store.pendingEvents(targetChatId),
    store,
    project: store.project(),
    personName: 'dana',
    now: Date.parse('2026-11-30T17:03:34Z'),
  })
}

test('a person message in the project chat produces a mention wake', () => withStore(store => {
  store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'The export button does nothing on Safari.' })
  const text = wakeFor(store, PROJECT_CHAT_ID)
  assert.match(text, /^<wake reason="mention" current-time="2026-11-30T17:03:34.000Z">/)
  assert.match(text, /<project id="proj_duet" type="project" title="Duet">/)
  assert.match(text, /<message trigger="true" from="human" trust="principal" author="dana" id="cmsg_[0-9a-f]{12}">The export button/)
  assert.doesNotMatch(text, /<thread/)
}))

test('a worker reply produces a thread-activity wake for the coordinator', () => withStore(store => {
  const thread = store.createThread({ title: 'Fix Safari export button' })
  store.postMessage({ chatId: thread.id, sender: 'worker', author: 'worker', content: 'Fixed. The file is in the project folder.' })
  const text = wakeFor(store, PROJECT_CHAT_ID)
  assert.match(text, /^<wake reason="thread-activity"/)
  assert.match(text, new RegExp(`<thread id="${thread.threadId}" title="Fix Safari export button" chat="${thread.id}">`))
  assert.match(text, /<message trigger="true" from="agent" trust="relay" author="worker"/)
}))

test('the first worker wake carries instructions and cited person messages', () => withStore(store => {
  const thread = store.createThread({ title: 'Fix Safari export button' })
  const cited = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Can you look?' })
  store.enqueueEvent({
    targetChatId: thread.id,
    role: 'worker',
    chatId: thread.id,
    reason: 'thread-start',
    payload: { instructions: 'Fix the export button, starting with the Safari path.', cited: [cited.id], threadId: thread.threadId },
  })
  const text = wakeFor(store, thread.id)
  assert.match(text, /^<wake reason="thread-start"/)
  assert.match(text, /<coordinator-relay>/)
  assert.match(text, /<relay from="coordinator">/)
  assert.match(text, new RegExp(`<cited author="user" id="${cited.id}">Can you look\\?</cited>`))
  assert.match(text, /<note>Fix the export button, starting with the Safari path.<\/note>/)
}))

test('a coordinator message to a thread arrives as a relay note', () => withStore(store => {
  const thread = store.createThread({ title: 'Fix Safari export button' })
  store.postMessage({ chatId: thread.id, sender: 'coordinator', author: 'coordinator', content: 'Start with the header, then the dialog.' })
  const text = wakeFor(store, thread.id)
  assert.match(text, /<wake reason="coordinator-message"/)
  assert.match(text, /<coordinator-relay>/)
  assert.match(text, /<note>Start with the header/)
}))

test('a busy agent receives every queued event in one wake message', () => withStore(store => {
  store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'one' })
  store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'two' })
  const text = wakeFor(store, PROJECT_CHAT_ID)
  assert.match(text, /^<system-note>This turn carries 2 queued events/)
  assert.equal((text.match(/<wake reason="mention"/g) ?? []).length, 2)
  assert.match(text, />one<\/message>/)
  assert.match(text, />two<\/message>/)
}))

test('wake text escapes markup in message bodies', () => withStore(store => {
  store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: '<script>alert("x")</script> & done' })
  const text = wakeFor(store, PROJECT_CHAT_ID)
  assert.match(text, /&lt;script&gt;alert\("x"\)&lt;\/script&gt; &amp; done/)
  assert.equal(escapeXml('a<b>c'), 'a&lt;b&gt;c')
}))

test('project state names the person, folder, memory, and every thread', () => withStore(store => {
  const thread = store.createThread({ title: 'Fix Safari export button' })
  store.setProgress(thread.id, '[x] reproduce\n[>] patch')
  store.updateMemory('Small diffs please.', 0)
  const coordinator = projectStateText({
    store,
    project: store.project(),
    chatId: PROJECT_CHAT_ID,
    role: 'coordinator',
    folder: '/tmp/duet',
    personName: 'dana',
  })
  assert.match(coordinator, /<person>dana<\/person>/)
  assert.match(coordinator, /<folder>\/tmp\/duet<\/folder>/)
  assert.match(coordinator, /<memory revision="1">Small diffs please.<\/memory>/)
  assert.match(coordinator, new RegExp(`<thread id="${thread.threadId}" chat="${thread.id}" title="Fix Safari export button" status="open"`))

  const worker = projectStateText({
    store,
    project: store.project(),
    chatId: thread.id,
    role: 'worker',
    folder: '/tmp/duet',
    personName: 'dana',
  })
  assert.match(worker, /<checklist>\[x\] reproduce\n\[&gt;\] patch<\/checklist>/)
  assert.doesNotMatch(worker, /<threads/)
}))

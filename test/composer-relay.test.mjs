import { test } from 'node:test'
import assert from 'node:assert/strict'
import { composerSessionId, createComposerRelay } from '../lib/composer-relay.js'

function setup() {
  const delivered = []
  const runtime = {
    project: () => ({ mainChatId: 'main' }),
    store: { threads: () => [{ id: 'worker' }] },
    async sendComposerMessage(chat, session, message) { delivered.push([chat, session, message.id]); return { id: message.id } },
  }
  return { relay: createComposerRelay(runtime), delivered }
}
const user = id => ({ id, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: id }] })
const next = () => (async function* () { yield { type: 'provider' } })()

test('relay targets the exact chat and preserves batched input order', async () => {
  const { relay, delivered } = setup()
  const sessionId = composerSessionId('worker')
  const messages = [user('a'), user('b')]
  const chunks = await Array.fromAsync(relay.stream({ sessionId, messages, tools: [{ name: 'duet_composer_relay' }] }, next))
  assert.deepEqual(JSON.parse(chunks[1].argumentsDelta), { messageIds: ['a', 'b'] })
  await relay.deliver(['a', 'b'], { id: sessionId, session: { deriveMessages: () => messages } })
  assert.deepEqual(delivered.map(x => [x[0], x[2]]), [['worker', 'a'], ['worker', 'b']])
})

test('other sessions pass through and tool results terminate', async () => {
  const { relay } = setup()
  assert.deepEqual(await Array.fromAsync(relay.stream({ sessionId: 'other' }, next)), [{ type: 'provider' }])
  assert.deepEqual(await Array.fromAsync(relay.stream({ sessionId: composerSessionId('main'), messages: [{ role: 'tool' }] }, next)), [{ type: 'finish', reason: { kind: 'stop' } }])
})

test('unrelated calls do not query or create Duet state', async () => {
  const relay = createComposerRelay({ project: () => { throw new Error('unexpected access') } })
  assert.deepEqual(await Array.fromAsync(relay.stream({ sessionId: 'other' }, next)), [{ type: 'provider' }])
})

test('unknown agent cannot deliver to a chat', async () => {
  const { relay } = setup()
  await assert.rejects(relay.deliver(['a'], { id: 'other' }), /not a Duet/)
})

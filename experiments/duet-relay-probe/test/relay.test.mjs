import { test } from 'node:test'
import assert from 'node:assert/strict'
import { probeStream } from '../relay.js'

const next = () => (async function* () { yield { type: 'sentinel' } })()
const run = async options => Array.fromAsync(probeStream(options, next, id => id === 'probe'))

test('unrelated and auxiliary calls pass through', async () => {
  assert.deepEqual(await run({ sessionId: 'other', messages: [] }), [{ type: 'sentinel' }])
  assert.deepEqual(await run({ sessionId: 'probe', purpose: 'title', messages: [] }), [{ type: 'sentinel' }])
})
test('a user message deterministically emits the declared tool', async () => {
  const chunks = await run({ sessionId: 'probe', messages: [{ role: 'user', id: 'm1', source: { kind: 'user' } }], tools: [{ name: 'duet_probe_relay' }] })
  assert.equal(chunks[1].name, 'duet_probe_relay')
  assert.deepEqual(JSON.parse(chunks[1].argumentsDelta), { messageId: 'm1' })
  assert.equal(chunks[3].reason.kind, 'tool-calls')
})
test('PTC executor receives properly escaped relay code', async () => {
  const id = 'x"\\n; throw Error()'
  const chunks = await run({ sessionId: 'probe', messages: [{ role: 'user', id, source: { kind: 'user' } }], tools: [{ name: 'run_code' }] })
  assert.equal(chunks[1].name, 'run_code')
  const args = JSON.parse(chunks[1].argumentsDelta)
  assert.equal(args.code, `return await tools.duet_probe_relay({ messageId: ${JSON.stringify(id)} })`)
})
test('tool result stops instead of triggering a relay loop', async () => {
  assert.deepEqual(await run({ sessionId: 'probe', messages: [{ role: 'tool' }] }), [{ type: 'finish', reason: { kind: 'stop' } }])
})
test('missing relay is explicit and never calls provider', async () => {
  const chunks = await run({ sessionId: 'probe', messages: [{ role: 'user', id: 'm1', source: { kind: 'user' } }], tools: [] })
  assert.match(chunks[1].text, /not delivered/)
})

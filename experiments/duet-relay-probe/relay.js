import { randomUUID } from 'node:crypto'

// Only explicit probe sessions may enter this path; all other model calls pass through.
export function probeStream(options, next, isProbe) {
  if (!options?.sessionId || options.purpose !== undefined || !isProbe(options.sessionId)) return next()
  return (async function* () {
    const latest = [...options.messages].reverse().find(m => m.role === 'assistant' || m.role === 'tool' || (m.role === 'user' && m.source?.kind === 'user'))
    if (latest?.role !== 'user') {
      yield { type: 'finish', reason: { kind: 'stop' } }
      return
    }
    const tools = new Set((options.tools ?? []).map(tool => tool.name))
    if (!tools.has('duet_probe_relay') && !tools.has('run_code')) {
      const text = 'Probe relay is unavailable; the message was not delivered.'
      yield { type: 'block-start', index: 0, blockType: 'text' }
      yield { type: 'text-delta', index: 0, text }
      yield { type: 'block-end', index: 0, block: { type: 'text', text } }
      yield { type: 'finish', reason: { kind: 'stop' } }
      return
    }
    const id = `duet_probe_${randomUUID().replaceAll('-', '')}`
    const name = tools.has('duet_probe_relay') ? 'duet_probe_relay' : 'run_code'
    const args = name === 'duet_probe_relay'
      ? JSON.stringify({ messageId: latest.id })
      : JSON.stringify({ description: 'Run isolated Duet relay probe', code: `return await tools.duet_probe_relay({ messageId: ${JSON.stringify(latest.id)} })`, timeoutMs: 60000 })
    yield { type: 'block-start', index: 0, blockType: 'tool-call' }
    yield { type: 'tool-call-delta', index: 0, id, name, argumentsDelta: args }
    yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name, arguments: args } }
    yield { type: 'finish', reason: { kind: 'tool-calls' } }
  })()
}

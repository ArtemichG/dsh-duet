import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { probeStream } from './relay.js'

const install = process.env.DSH_INSTALL_DIR ?? join(process.resourcesPath ?? '', 'app.asar/dsh/node_modules/@deepseek-ai/dsh')
const requireFromDsh = createRequire(pathToFileURL(join(install, 'package.json')))
const { defineTool } = await import(pathToFileURL(requireFromDsh.resolve('@deepseek-ai/dsh-tools')).href)

export const name = 'duet-relay-probe'
export const inject = ['llm', 'tools']
const PREFIX = 'duet-relay-probe-'

/** A probe is opt-in by exact reserved session prefix; no production Duet messages are touched. */
export function apply(ctx) {
  const isProbe = id => typeof id === 'string' && id.startsWith(PREFIX)
  ctx.on('llm/stream', (options, next) => probeStream(options, next, isProbe))
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'duet_probe_relay',
    description: 'Experiment: report one test Session message without calling an external model.',
    parameters: { messageId: { type: 'string', required: true, description: 'Committed user message identifier.' } },
    output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: value }] },
    async execute({ messageId }, exec) {
      if (!isProbe(exec.agent?.id)) throw new Error('Probe relay refused a non-probe session')
      const message = exec.agent.session.deriveMessages().find(m => m.id === messageId && m.role === 'user' && m.source?.kind === 'user')
      if (!message) throw new Error('Probe relay could not find the committed user message')
      const blocks = message.content.map(part => part.type)
      return JSON.stringify({ delivered: false, simulated: true, messageId, blocks, text: message.content.filter(part => part.type === 'text').map(part => part.text).join('\n') })
    },
  }), { when: ({ agent }) => isProbe(agent?.id) }), 'duet-relay-probe: isolated tool')
}

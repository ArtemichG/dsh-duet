import { createHash, randomUUID } from 'node:crypto'

export function composerSessionId(chatId) {
  return `duet-input-${createHash('sha256').update(chatId).digest('hex')}`
}

export function createComposerRelay(runtime) {
  const chatOf = id => typeof id === 'string' && id.startsWith('duet-input-')
    ? [runtime.project().mainChatId, ...runtime.store.threads().map(chat => chat.id)].find(chatId => composerSessionId(chatId) === id)
    : undefined
  return {
    chatOf,
    stream(options, next) {
      if (!options?.sessionId || options.purpose !== undefined || chatOf(options.sessionId) === undefined) return next()
      return (async function* () {
        const pending = []
        for (let i = options.messages.length - 1; i >= 0; i--) {
          const message = options.messages[i]
          if (message.role === 'assistant' || message.role === 'tool') break
          if (message.role === 'user' && message.source?.kind === 'user') pending.unshift(message)
        }
        if (pending.length === 0) { yield { type: 'finish', reason: { kind: 'stop' } }; return }
        const tools = new Set((options.tools ?? []).map(tool => tool.name))
        if (!tools.has('duet_composer_relay') && !tools.has('run_code')) {
          const text = 'Duet could not deliver this message: relay tool is unavailable. The text remains in the technical session history.'
          yield { type: 'block-start', index: 0, blockType: 'text' }
          yield { type: 'text-delta', index: 0, text }
          yield { type: 'block-end', index: 0, block: { type: 'text', text } }
          yield { type: 'finish', reason: { kind: 'stop' } }
          return
        }
        const id = `duet_relay_${randomUUID().replaceAll('-', '')}`
        const name = tools.has('duet_composer_relay') ? 'duet_composer_relay' : 'run_code'
        const messageIds = pending.map(message => message.id)
        const args = name === 'duet_composer_relay' ? JSON.stringify({ messageIds })
          : JSON.stringify({ description: 'Deliver messages to Duet', code: `return await tools.duet_composer_relay({ messageIds: ${JSON.stringify(messageIds)} })`, timeoutMs: 60000 })
        yield { type: 'block-start', index: 0, blockType: 'tool-call' }
        yield { type: 'tool-call-delta', index: 0, id, name, argumentsDelta: args }
        yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name, arguments: args } }
        yield { type: 'finish', reason: { kind: 'tool-calls' } }
      })()
    },
    async deliver(messageIds, agent) {
      const chatId = chatOf(agent?.id)
      if (!chatId) throw new Error('not a Duet composer session')
      if (!Array.isArray(messageIds) || !messageIds.length) throw new Error('no messages to deliver')
      const history = agent.session.deriveMessages()
      const delivered = []
      for (const id of messageIds) {
        const message = history.find(m => m.id === id && m.role === 'user' && m.source?.kind === 'user')
        if (!message) throw new Error(`committed message not found: ${id}`)
        const saved = await runtime.sendComposerMessage(chatId, agent.id, message)
        delivered.push(saved.id)
      }
      return `Delivered to Duet: ${delivered.join(', ')}`
    },
  }
}

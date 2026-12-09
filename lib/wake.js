/**
 * Wake and context text.
 *
 * A wake names exactly one published event per `<wake>` block, using the
 * vocabulary the mandatory Coordinator and Worker prompts describe. Nothing
 * here decides delivery; it only formats what already committed to the store.
 */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }

/** Escape text for an XML-ish element body or attribute. */
export function escapeXml(text) {
  return String(text ?? '').replace(/[&<>]/g, character => ESCAPES[character])
}

function attribute(name, value) {
  return value === undefined || value === null || value === '' ? '' : ` ${name}="${escapeXml(value)}"`
}

function element(name, attributes, body, { indent = '' } = {}) {
  const attrs = Object.entries(attributes)
    .map(([key, value]) => attribute(key, value))
    .join('')
  if (body === undefined || body === null || body === '') return `${indent}<${name}${attrs}/>`
  return `${indent}<${name}${attrs}>${escapeXml(body)}</${name}>`
}

function clockText(now) {
  return new Date(now).toISOString()
}

/**
 * One cited person message, copied by id into a coordinator or thread relay.
 * @param {ReturnType<import('./store.js').DuetStore['message']>} message
 */
function citedElement(message, indent) {
  if (message === undefined) return []
  return [element('cited', { author: 'user', id: message.id }, message.content, { indent })]
}

/**
 * Build the wake message an agent receives. One message may carry several
 * queued events; each is its own `<wake>` block in arrival order.
 *
 * @param {{
 *   events: ReturnType<import('./store.js').DuetStore['pendingEvents']>,
 *   store: import('./store.js').DuetStore,
 *   project: NonNullable<ReturnType<import('./store.js').DuetStore['project']>>,
 *   personName: string,
 *   now?: number,
 * }} input
 */
export function formatWakeBatch({ events, store, project, personName, now = Date.now() }) {
  const currentTime = clockText(now)
  const blocks = []
  for (const event of events) {
    const chat = store.chat(event.chatId)
    if (chat === undefined) continue
    const thread = chat.kind === 'thread' ? { id: chat.threadId, title: chat.title } : undefined
    const projectOpen = `<project id="${project.id}" type="project" title="${escapeXml(project.title)}">`
    const lines = []

    if (event.reason === 'project-activity') {
      lines.push(projectOpen)
      lines.push(buildProjectActivityBody(store, project, event, personName, '  '))
      lines.push('  </project>')
    } else if (event.reason === 'thread-start') {
      const instructions = String(event.payload?.instructions ?? '')
      const cited = Array.isArray(event.payload?.cited) ? event.payload.cited : []
      const relay = []
      relay.push(`      <relay from="coordinator"${attribute('session', event.payload?.sessionId)}>`)
      for (const messageId of cited) {
        const citedMessage = store.message(messageId)
        relay.push(...citedElement(citedMessage, '        '))
      }
      relay.push(element('note', {}, instructions, { indent: '        ' }))
      relay.push('      </relay>')
      lines.push(projectOpen)
      lines.push(`    <thread${attribute('id', thread?.id)}${attribute('title', thread?.title)}${attribute('chat', chat.id)}>`)
      lines.push('      <coordinator-relay>')
      lines.push(...relay)
      lines.push('      </coordinator-relay>')
      lines.push('    </thread>')
      lines.push('  </project>')
    } else {
      const message = event.messageId === null ? undefined : store.message(event.messageId)
      if (message === undefined) continue
      if (event.role === 'coordinator') {
        lines.push(projectOpen)
        if (chat.kind === 'thread') {
          lines.push(`    <thread${attribute('id', thread?.id)}${attribute('title', thread?.title)}${attribute('chat', chat.id)}>`)
          lines.push(element('message', {
            trigger: 'true',
            from: message.sender === 'human' ? 'human' : 'agent',
            trust: message.sender === 'human' ? 'principal' : 'relay',
            author: message.sender === 'human' ? personName : 'worker',
            id: message.id,
          }, message.content, { indent: '      ' }))
          lines.push('    </thread>')
        } else {
          lines.push(element('message', {
            trigger: 'true',
            from: 'human',
            trust: 'principal',
            author: personName,
            id: message.id,
          }, message.content, { indent: '    ' }))
        }
        lines.push('  </project>')
      } else {
        lines.push(projectOpen)
        lines.push(`    <thread${attribute('id', thread?.id)}${attribute('title', thread?.title)}${attribute('chat', chat.id)}>`)
        if (message.sender === 'human') {
          lines.push(element('message', {
            trigger: 'true',
            from: 'human',
            trust: 'principal',
            author: personName,
            id: message.id,
          }, message.content, { indent: '      ' }))
        } else {
          const cited = Array.isArray(event.payload?.cited) ? event.payload.cited : []
          lines.push('      <coordinator-relay>')
          lines.push('        <relay from="coordinator">')
          for (const messageId of cited) {
            if (messageId === message.id) continue
            lines.push(...citedElement(store.message(messageId), '          '))
          }
          lines.push(element('note', {}, message.content, { indent: '          ' }))
          lines.push('        </relay>')
          lines.push('      </coordinator-relay>')
        }
        lines.push('    </thread>')
        lines.push('  </project>')
      }
    }

    blocks.push([
      `<wake reason="${escapeXml(event.reason)}" current-time="${currentTime}">`,
      ...lines,
      '</wake>',
    ].join('\n'))
  }

  const preface = events.length > 1
    ? `<system-note>This turn carries ${events.length} queued events in arrival order. Each is delivered once. Process every event in this turn; read the chat history when you need more than the text below.</system-note>`
    : ''
  return [preface, ...blocks].filter(Boolean).join('\n\n')
}

/** The body of a `project-activity` wake for a fresh coordinator session. */
function buildProjectActivityBody(store, project, event, personName, indent) {
  const lines = []
  if (event.payload?.summary) lines.push(element('summary', {}, event.payload.summary, { indent: `${indent}  ` }))
  lines.push(`  <memory${attribute('revision', project.memoryRevision)}>${escapeXml(project.memory || '(empty)')}</memory>`)
  const threads = store.threads()
  lines.push(`  <threads count="${threads.length}">`)
  for (const thread of threads) {
    const last = store.lastVisibleMessage(thread.id)
    const summary = last === undefined ? '' : ` Last message: ${last.content.slice(0, 160)}`
    lines.push(`    <thread id="${thread.threadId}" chat="${thread.id}" title="${escapeXml(thread.title)}" status="${thread.status}">${escapeXml(summary.trim())}</thread>`)
  }
  lines.push('  </threads>')
  const recent = store.messages(project.mainChatId, { limit: 12 })
  lines.push('  <recent-messages>')
  for (const message of recent) {
    lines.push(element('message', { author: message.sender === 'human' ? personName : message.sender, id: message.id }, message.content, { indent: '    ' }))
  }
  lines.push('  </recent-messages>')
  lines.push('  <note>This is a fresh coordinator session for an existing project. Read the recent messages and threads, do not greet the person again or repost earlier messages, and answer the triggering event below.</note>')
  return lines.join('\n')
}

/**
 * Per-step project context for one agent. Registered as a system-prompt
 * context provider on the agent's own context, so it stays current without
 * being part of the chat history.
 *
 * @param {{
 *   store: import('./store.js').DuetStore,
 *   project: NonNullable<ReturnType<import('./store.js').DuetStore['project']>>,
 *   chatId: string,
 *   role: 'coordinator'|'worker',
 *   folder: string,
 *   personName: string,
 * }} input
 */
export function projectStateText({ store, project, chatId, role, folder, personName }) {
  const lines = [
    `<project-context project="${project.id}" title="${escapeXml(project.title)}">`,
    `  <person>${escapeXml(personName)}</person>`,
    `  <folder>${escapeXml(folder)}</folder>`,
    `  <memory revision="${project.memoryRevision}">${escapeXml(project.memory || '(empty)')}</memory>`,
  ]
  if (role === 'coordinator') {
    const threads = store.threads()
    lines.push(`  <threads count="${threads.length}">`)
    for (const thread of threads) {
      lines.push(`    <thread id="${thread.threadId}" chat="${thread.id}" title="${escapeXml(thread.title)}" status="${thread.status}"${thread.progress ? ` progress="${escapeXml(thread.progress.replace(/\s+/g, ' ').slice(0, 240))}"` : ''}/>`)
    }
    lines.push('  </threads>')
  } else {
    const thread = store.chat(chatId)
    lines.push(`  <thread id="${thread?.threadId}" chat="${chatId}" title="${escapeXml(thread?.title)}" status="${thread?.status}"/>`)
    if (thread?.progress) lines.push(`  <checklist>${escapeXml(thread.progress)}</checklist>`)
  }
  lines.push('</project-context>')
  return lines.join('\n')
}

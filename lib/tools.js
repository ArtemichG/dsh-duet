/**
 * The Duet tool surface.
 *
 * Tools are registered on each agent's own context, so they never appear in an
 * unrelated DSH session. Their signatures follow the mandatory Coordinator and
 * Worker prompts; the Coordinator's createThread/sendMessage equivalents are
 * `start_thread` and `message_thread`, and `listThreads`/`readThread` are
 * `list_threads`/`read_thread`.
 */

import { isInternalMessage } from './store.js'
import { normalizeChecklistItem, withCurrentStep } from './checklist.js'

const BODY_LIMIT = 8_000
const MAX_READ = 200

function requireAgent(exec) {
  if (exec?.agent === undefined) throw new Error('this tool needs a Duet agent session')
  return exec.agent
}

function membershipOf(runtime, exec) {
  const agent = requireAgent(exec)
  const binding = runtime.store.bindingOfSession(agent.id)
  if (binding === undefined) throw new Error('this session is not a participant of a Duet chat')
  return binding
}

function coordinatorMembership(runtime, exec) {
  const binding = membershipOf(runtime, exec)
  if (binding.role !== 'coordinator') throw new Error('this tool is only available to the Duet coordinator')
  return binding
}

function workerMembership(runtime, exec) {
  const binding = membershipOf(runtime, exec)
  if (binding.role !== 'worker') throw new Error('this tool is only available inside a Duet thread')
  return binding
}

/** Accept either `thr_…` or the underlying `chat_…` id. */
function threadChatOf(runtime, id) {
  const raw = String(id ?? '').trim()
  if (raw.length === 0) throw new Error('a thread id is required')
  const chat = raw.startsWith('chat_') ? runtime.store.chat(raw) : runtime.store.chat(`chat_${raw.replace(/^thr_/, '')}`)
  if (chat === undefined || chat.kind !== 'thread') throw new Error(`thread ${raw} does not exist`)
  return chat
}

/** A thread's published line: the person's root message first, then replies. */
function threadLine(runtime, chat, { limit, afterSeq }) {
  const replies = runtime.store.messages(chat.id, { limit, afterSeq })
  const root = afterSeq === undefined ? runtime.store.threadRoot(chat.id) : undefined
  return root === undefined ? replies : [Object.assign({}, root, { threadRoot: true }), ...replies]
}

function clipBody(text, fullBodies) {
  if (fullBodies === true || text.length <= BODY_LIMIT) return text
  return `${text.slice(0, BODY_LIMIT)}\n\n[truncated: ${text.length - BODY_LIMIT} more characters. Pass full_bodies: true for the whole message.]`
}

function publicMessage(runtime, message, fullBodies) {
  const reactions = runtime.store.reactionsFor([message.id])[message.id] ?? []
  const chat = runtime.store.chat(message.chatId)
  return {
    id: message.id,
    chat: message.chatId,
    thread: chat?.threadId ?? null,
    sender: message.sender,
    author: message.author,
    content: clipBody(message.content, fullBodies),
    kind: message.kind,
    at: new Date(message.createdAt).toISOString(),
    edited: message.editedAt !== null,
    ...(message.threadRoot ? { threadRoot: true } : {}),
    ...(isInternalMessage(message) ? { internal: true } : {}),
    ...(reactions.length === 0 ? {} : { reactions }),
  }
}

function jsonOutput() {
  return { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] }
}

/**
 * @param {typeof import('@deepseek-ai/dsh-tools').defineTool} defineTool
 * @returns {(agentCtx: object, runtime: import('./runtime.js').DuetRuntime, membership: { chatId: string, role: string, sessionId: string }) => void}
 */
export function createToolRegistrar(defineTool) {
  return function registerTools(agentCtx, runtime, membership) {
    const register = definition => agentCtx.tools.register(defineTool(definition))
    if (membership.role === 'coordinator') registerCoordinatorTools(register, runtime)
    else registerWorkerTools(register, runtime)
  }
}

function registerCoordinatorTools(register, runtime) {
  register({
    name: 'start_thread',
    description: 'Start a work thread as the reply line under one of the person\'s messages in the project chat. The thread begins with that message; attached person messages are published in the thread, and your instructions stay internal.',
    parameters: {
      title: { type: 'string', required: true, description: 'Thread title: three to six words, sentence case, leading with the verb of the goal.' },
      instructions: { type: 'string', required: true, description: 'The task the thread receives. Name the goal, the reading you chose for an ambiguous ask, and any project context or memory it needs. Do not restate messages you attach by id. The person never sees this.' },
      message_id: { type: 'string', required: true, description: 'The person message (cmsg_…) in the project chat this thread replies to. It becomes the first message of the thread.' },
      context_message_ids: { type: 'array', items: { type: 'string' }, description: 'Up to eight more person messages to attach by id. They are published in the thread for the person to see.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      coordinatorMembership(runtime, exec)
      const created = runtime.createThread({
        title: args.title,
        instructions: args.instructions,
        messageId: args.message_id,
        cited: args.context_message_ids ?? [],
      })
      return {
        thread: created.thread.threadId,
        chat: created.thread.id,
        title: created.thread.title,
        status: created.thread.status,
        root: created.thread.parentMessageId,
      }
    },
  })

  register({
    name: 'message_thread',
    description: 'Send an internal note to an existing thread\'s agent. It wakes the agent and appears in the thread as a muted "From coordinator" note the person can read, never as a chat message. Person messages attached by id are published in the thread first, as visible messages from the person; post to the project chat to say something to the person.',
    parameters: {
      thread_id: { type: 'string', required: true, description: 'Thread id from start_thread or list_threads.' },
      message: { type: 'string', required: true, description: 'Your instructions for the thread. Attach person messages by id instead of restating them.' },
      context_message_ids: { type: 'array', items: { type: 'string' }, description: 'Person messages to pass along by id. Each one is published in the thread before your note and is not duplicated if it is already there.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      coordinatorMembership(runtime, exec)
      const chat = threadChatOf(runtime, args.thread_id)
      const message = runtime.messageThread(chat.id, args.message, { cited: args.context_message_ids ?? [] })
      return { thread: chat.threadId, chat: chat.id, message: message.id }
    },
  })

  register({
    name: 'post_message',
    description: 'Post a message in the project chat. This is the only way your words reach the person.',
    parameters: {
      content: { type: 'string', required: true, description: 'What the person should see. One line when you can, a few lines at most.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = coordinatorMembership(runtime, exec)
      const message = runtime.postAsCoordinator(binding.chatId, args.content)
      return { message: message.id, chat: binding.chatId }
    },
  })

  register({
    name: 'edit_message',
    description: 'Replace the text of a message you posted. Editing does not notify anyone.',
    parameters: {
      message_id: { type: 'string', required: true, description: 'The cmsg_… id of your message.' },
      content: { type: 'string', required: true, description: 'The complete replacement text.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = coordinatorMembership(runtime, exec)
      const message = runtime.store.editMessage(args.message_id, args.content, { actor: binding.role })
      return publicMessage(runtime, message, true)
    },
  })

  register({
    name: 'react',
    description: 'Add an emoji reaction to a message. A reaction is the smallest visible response.',
    parameters: {
      message_id: { type: 'string', required: true, description: 'The message to react to.' },
      emoji: { type: 'string', required: true, description: 'The emoji itself, such as 👍 or ❤️.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = coordinatorMembership(runtime, exec)
      const reactions = runtime.store.addReaction(args.message_id, args.emoji, binding.role)
      return { message: args.message_id, reactions }
    },
  })

  register({
    name: 'list_threads',
    description: 'List this project\'s threads with their status, progress, and latest message.',
    parameters: {},
    output: jsonOutput(),
    async execute(_args, exec) {
      coordinatorMembership(runtime, exec)
      return {
        threads: runtime.store.threads().map(chat => {
          const last = runtime.store.lastVisibleMessage(chat.id)
          return {
            id: chat.threadId,
            chat: chat.id,
            title: chat.title,
            status: chat.status,
            progress: chat.progress,
            root: chat.parentMessageId,
            replies: runtime.store.visibleMessageCount(chat.id),
            lastMessage: last === undefined ? null : {
              from: last.sender,
              id: last.id,
              text: last.content.slice(0, 300),
              at: new Date(last.createdAt).toISOString(),
            },
          }
        }),
      }
    },
  })

  register({
    name: 'read_project_chat',
    description: 'Read published messages in the project chat, oldest first. This reads the chat, not any agent session.',
    parameters: {
      after: { type: 'integer', description: 'Return messages with a larger sequence number.' },
      limit: { type: 'integer', description: 'Maximum messages, 1 to 200. Defaults to 50.' },
      full_bodies: { type: 'boolean', description: 'Return whole bodies instead of clipping long messages.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = coordinatorMembership(runtime, exec)
      const limit = Math.min(Math.max(Number(args.limit ?? 50), 1), MAX_READ)
      const messages = runtime.store.messages(binding.chatId, { limit, afterSeq: args.after })
      return { chat: binding.chatId, messages: messages.map(message => publicMessage(runtime, message, args.full_bodies)) }
    },
  })

  register({
    name: 'read_thread',
    description: 'Read a thread\'s published line, oldest first: the person message it replies to, the person messages forwarded into it, then the worker\'s replies. Internal notes from the coordinator are included with internal: true. This reads the chat, not the agent session.',
    parameters: {
      thread_id: { type: 'string', required: true, description: 'Thread id from start_thread or list_threads.' },
      after: { type: 'integer', description: 'Return messages with a larger sequence number.' },
      limit: { type: 'integer', description: 'Maximum messages, 1 to 200. Defaults to 50.' },
      full_bodies: { type: 'boolean', description: 'Return whole bodies instead of clipping long messages.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      coordinatorMembership(runtime, exec)
      const chat = threadChatOf(runtime, args.thread_id)
      const limit = Math.min(Math.max(Number(args.limit ?? 50), 1), MAX_READ)
      const messages = threadLine(runtime, chat, { limit, afterSeq: args.after })
      return { thread: chat.threadId, chat: chat.id, messages: messages.map(message => publicMessage(runtime, message, args.full_bodies)) }
    },
  })

  register({
    name: 'read_messages_by_id',
    description: 'Read specific messages by id from anywhere in the project.',
    parameters: {
      message_ids: { type: 'array', items: { type: 'string' }, required: true, description: 'The cmsg_… ids to read.' },
      full_bodies: { type: 'boolean', description: 'Return whole bodies instead of clipping long messages.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      coordinatorMembership(runtime, exec)
      const ids = (args.message_ids ?? []).slice(0, 20)
      const messages = ids.map(id => runtime.store.message(id)).filter(message => message !== undefined)
      return { messages: messages.map(message => publicMessage(runtime, message, args.full_bodies)) }
    },
  })

  register({
    name: 'read_memory',
    description: 'Read project memory. It is shared by the coordinator and every thread.',
    parameters: {},
    output: jsonOutput(),
    async execute(_args, exec) {
      coordinatorMembership(runtime, exec)
      const memory = runtime.store.memory()
      return { content: memory.content, revision: memory.revision }
    },
  })

  register({
    name: 'update_memory',
    description: 'Replace project memory. Read it first and keep every line you are not changing. A stale revision is rejected.',
    parameters: {
      content: { type: 'string', required: true, description: 'The complete memory text. An empty string clears it.' },
      revision: { type: 'integer', description: 'The revision you last read. Omit only when writing the first memory.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      coordinatorMembership(runtime, exec)
      const updated = runtime.store.updateMemory(args.content, args.revision, { author: 'coordinator' })
      return updated
    },
  })

  register({
    name: 'rename_thread',
    description: 'Change a thread\'s title.',
    parameters: {
      thread_id: { type: 'string', required: true, description: 'Thread id.' },
      title: { type: 'string', required: true, description: 'The new title.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      coordinatorMembership(runtime, exec)
      const chat = threadChatOf(runtime, args.thread_id)
      const renamed = runtime.store.renameThread(chat.id, args.title)
      return { thread: renamed.threadId, title: renamed.title }
    },
  })

  register({
    name: 'set_thread_resolved',
    description: 'Resolve or reopen a thread. Resolve only when nothing is left for you or the person to do.',
    parameters: {
      thread_id: { type: 'string', required: true, description: 'Thread id.' },
      resolved: { type: 'boolean', required: true, description: 'true resolves, false reopens.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      coordinatorMembership(runtime, exec)
      const chat = threadChatOf(runtime, args.thread_id)
      const updated = runtime.store.setThreadStatus(chat.id, args.resolved === true ? 'resolved' : 'open')
      return { thread: updated.threadId, status: updated.status }
    },
  })

  register({
    name: 'no_reply_needed',
    description: 'End this wake without posting anything. Use it when thread activity needs no project-chat message.',
    parameters: {
      reason: { type: 'string', description: 'A short private reason. It is not posted anywhere.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      coordinatorMembership(runtime, exec)
      return { posted: false, reason: String(args.reason ?? '') }
    },
  })
}

function registerWorkerTools(register, runtime) {
  register({
    name: 'post_message',
    description: 'Post a message in this thread. This is the only way your words reach the person.',
    parameters: {
      content: { type: 'string', required: true, description: 'The reply, result, blocker, or question for the person.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const message = runtime.postAsWorker(binding.chatId, args.content)
      return { message: message.id, thread: runtime.store.chat(binding.chatId)?.threadId }
    },
  })

  register({
    name: 'message_coordinator',
    description: 'Ask the coordinator for something this thread cannot do, such as a separate thread. The coordinator is woken with your message.',
    parameters: {
      message: { type: 'string', required: true, description: 'What you need from the coordinator.' },
      context_message_ids: { type: 'array', items: { type: 'string' }, description: 'Person messages to pass along by id.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const cited = (args.context_message_ids ?? []).filter(messageId => runtime.store.message(messageId) !== undefined)
      const message = runtime.postAsWorker(binding.chatId, args.message, {
        kind: 'directive',
        metadata: { to: 'coordinator', visibility: 'internal', cited },
      })
      return { message: message.id, thread: runtime.store.chat(binding.chatId)?.threadId }
    },
  })

  register({
    name: 'edit_message',
    description: 'Replace the text of a message you posted in this thread.',
    parameters: {
      message_id: { type: 'string', required: true, description: 'The cmsg_… id of your message.' },
      content: { type: 'string', required: true, description: 'The complete replacement text.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const message = runtime.store.editMessage(args.message_id, args.content, { actor: binding.role })
      return publicMessage(runtime, message, true)
    },
  })

  register({
    name: 'react',
    description: 'Add an emoji reaction to a message in this thread.',
    parameters: {
      message_id: { type: 'string', required: true, description: 'The message to react to.' },
      emoji: { type: 'string', required: true, description: 'The emoji itself, such as 👀.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const reactions = runtime.store.addReaction(args.message_id, args.emoji, binding.role)
      return { message: args.message_id, reactions }
    },
  })

  register({
    name: 'unreact',
    description: 'Remove a reaction you added.',
    parameters: {
      message_id: { type: 'string', required: true, description: 'The message to unreact to.' },
      emoji: { type: 'string', required: true, description: 'The emoji you added.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const reactions = runtime.store.removeReaction(args.message_id, args.emoji, binding.role)
      return { message: args.message_id, reactions }
    },
  })

  register({
    name: 'read_thread',
    description: 'Read this thread\'s published line, oldest first: the person message you are replying to, the person messages forwarded into the thread, then the replies. This reads the chat, not your own session.',
    parameters: {
      after: { type: 'integer', description: 'Return messages with a larger sequence number.' },
      limit: { type: 'integer', description: 'Maximum messages, 1 to 200. Defaults to 50.' },
      full_bodies: { type: 'boolean', description: 'Return whole bodies instead of clipping long messages.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const limit = Math.min(Math.max(Number(args.limit ?? 50), 1), MAX_READ)
      const chat = runtime.store.chat(binding.chatId)
      const messages = threadLine(runtime, chat, { limit, afterSeq: args.after })
      return {
        thread: chat?.threadId,
        chat: binding.chatId,
        messages: messages.map(message => publicMessage(runtime, message, args.full_bodies)),
      }
    },
  })

  register({
    name: 'read_memory',
    description: 'Read project memory. The coordinator and every thread share it.',
    parameters: {},
    output: jsonOutput(),
    async execute(_args, exec) {
      workerMembership(runtime, exec)
      const memory = runtime.store.memory()
      return { content: memory.content, revision: memory.revision }
    },
  })

  register({
    name: 'update_memory',
    description: 'Replace project memory. Read it first and keep every line you are not changing. A stale revision is rejected.',
    parameters: {
      content: { type: 'string', required: true, description: 'The complete memory text. An empty string clears it.' },
      revision: { type: 'integer', description: 'The revision you last read.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      workerMembership(runtime, exec)
      return runtime.store.updateMemory(args.content, args.revision, { author: 'worker' })
    },
  })

  register({
    name: 'update_progress_checklist',
    description: 'Replace this thread\'s progress checklist. Each item is one step; prefix a step with [x] for done, [>] for in progress, or [ ] for not started. The checklist always names a live step: when no item is in progress, the first unfinished step is marked [>]. Call it at every step boundary so the person sees the counter move, not only at the end.',
    parameters: {
      items: { type: 'array', items: { type: 'string' }, required: true, description: 'The complete checklist, one step per item, in order.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const items = (args.items ?? []).map(normalizeChecklistItem).filter(item => item.length > 0)
      if (items.length === 0) throw new Error('a checklist needs at least one step')
      const progress = withCurrentStep(items.join('\n')).slice(0, 8_000)
      runtime.store.setProgress(binding.chatId, progress)
      return { thread: runtime.store.chat(binding.chatId)?.threadId, items: progress.split('\n'), progress }
    },
  })

  register({
    name: 'request_decision',
    description: 'Put a choice in front of the person as a decision card. Use it when the choice changes their goal, not for reversible steps.',
    parameters: {
      question: { type: 'string', required: true, description: 'The question, in one or two sentences.' },
      options: { type: 'array', items: { type: 'string' }, required: true, description: 'Two or more concrete options, the recommended one first.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const options = (args.options ?? []).map(option => String(option).trim()).filter(option => option.length > 0)
      if (options.length < 2) throw new Error('a decision needs at least two options')
      const message = runtime.postAsWorker(binding.chatId, args.question, {
        kind: 'decision',
        metadata: { options: options.map(label => ({ label })) },
      })
      return { message: message.id, options }
    },
  })

  register({
    name: 'rename_thread',
    description: 'Rename this thread when the goal changed or the title no longer says what the thread is working on.',
    parameters: {
      title: { type: 'string', required: true, description: 'The new title.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const renamed = runtime.store.renameThread(binding.chatId, args.title)
      return { thread: renamed.threadId, title: renamed.title }
    },
  })

  register({
    name: 'set_thread_resolved',
    description: 'Resolve this thread when the work has ended, or reopen it. Resolve only when nothing is left for you or the person to do.',
    parameters: {
      resolved: { type: 'boolean', required: true, description: 'true resolves, false reopens.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      const binding = workerMembership(runtime, exec)
      const updated = runtime.store.setThreadStatus(binding.chatId, args.resolved === true ? 'resolved' : 'open')
      return { thread: updated.threadId, status: updated.status }
    },
  })

  register({
    name: 'no_reply_needed',
    description: 'End this wake without posting anything, when the event needs no visible reply.',
    parameters: {
      reason: { type: 'string', description: 'A short private reason. It is not posted anywhere.' },
    },
    output: jsonOutput(),
    async execute(args, exec) {
      workerMembership(runtime, exec)
      return { posted: false, reason: String(args.reason ?? '') }
    },
  })
}

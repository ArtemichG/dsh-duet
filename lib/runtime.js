/**
 * Duet runtime: the bridge between the durable chat layer and native DSH
 * agent sessions.
 *
 * An agent session is a participant of a chat, never the chat itself. Chat
 * lifetime is the store's; an agent can be created, resumed, compacted,
 * replaced or disposed without touching a single published message.
 */

import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { formatWakeBatch, projectStateText } from './wake.js'

const WAKE_FAILURE_COOLDOWN_MS = 15_000

/** A user-correctable settings refusal; the HTTP route answers 400. */
function settingError(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

/** Keep only the exact provider/model/effort shape the Agent model API takes. */
function normalizeModelSelection(value) {
  if (value === null || typeof value !== 'object') return null
  if (typeof value.provider !== 'string' || value.provider === '') return null
  if (typeof value.model !== 'string' || value.model === '') return null
  return {
    provider: value.provider,
    model: value.model,
    ...(typeof value.reasoningEffort === 'string' && value.reasoningEffort !== ''
      ? { reasoningEffort: value.reasoningEffort }
      : {}),
  }
}

/**
 * @param {{
 *   ctx: import('@deepseek-ai/cordis').Context,
 *   store: import('./store.js').DuetStore,
 *   prompts: { coordinator: string, worker: string },
 *   folder: string,
 *   personName: string,
 *   createUserMessage: (input: object) => object,
 *   registerTools: (agentCtx: object, runtime: DuetRuntime, membership: { chatId: string, role: 'coordinator'|'worker', sessionId: string }) => void,
 *   logger?: { warn: (message: string) => void },
 * }} options
 */
export class DuetRuntime {
  constructor({ ctx, store, prompts, folder, personName, agentPreset, createUserMessage, registerTools, logger }) {
    this.ctx = ctx
    this.store = store
    this.prompts = prompts
    this.folder = folder
    this.personName = personName
    this.agentPreset = typeof agentPreset === 'string' ? agentPreset.trim() : ''
    this.createUserMessage = createUserMessage
    this.registerTools = registerTools
    this.logger = logger ?? { warn: message => console.warn(`dsh-duet: ${message}`) }
    /** @type {Map<string, { dispose: () => Promise<void> }>} */
    this.handles = new Map()
    /** @type {Map<string, Promise<unknown>>} */
    this.creating = new Map()
    /** @type {Set<string>} */
    this.delivering = new Set()
    /** @type {Map<string, number>} */
    this.lastFailure = new Map()
    this.disposed = false
    this.disposers = []
  }

  // ------------------------------------------------------------- lifecycle

  start() {
    this.store.ensureProject('Duet')
    mkdirSync(this.folder, { recursive: true })
    this.disposers.push(this.ctx.on('agent/status', payload => {
      if (payload?.status !== 'idle') return
      const binding = this.store.bindingOfSession(payload.agent?.id ?? '')
      if (binding !== undefined) this.kick(binding.chatId)
    }))
    void this.migrateLegacyBindings()
    const timer = setTimeout(() => {
      this.pump()
    }, 1_200)
    timer.unref?.()
    this.disposers.push(() => clearTimeout(timer))
  }

  async dispose() {
    this.disposed = true
    for (const dispose of this.disposers.splice(0)) {
      try {
        dispose()
      } catch {
        /* ignore */
      }
    }
    for (const [sessionId, handle] of this.handles) {
      this.handles.delete(sessionId)
      try {
        await handle.dispose()
      } catch (error) {
        this.logger.warn(`agent ${sessionId} did not dispose cleanly: ${String(error)}`)
      }
    }
  }

  project() {
    return this.store.ensureProject('Duet')
  }

  // ----------------------------------------------------------- agent layer

  roleOf(chatId) {
    return chatId === this.project().mainChatId ? 'coordinator' : 'worker'
  }

  /**
   * Return the live agent bound to a chat, creating or resuming its session
   * lazily. The chat exists whether or not this ever succeeds.
   * @param {string} chatId
   */
  async ensureAgent(chatId) {
    const chat = this.store.chat(chatId)
    if (chat === undefined) throw new Error(`chat ${chatId} does not exist`)
    const inFlight = this.creating.get(chatId)
    if (inFlight !== undefined) return inFlight
    const existing = this.store.agentBinding(chatId)
    if (existing !== undefined) {
      const live = this.ctx.agents.get(existing.sessionId)
      if (live !== undefined) return live
    }
    const creation = this.createOrResume(chat).finally(() => this.creating.delete(chatId))
    this.creating.set(chatId, creation)
    return creation
  }

  async createOrResume(chat) {
    const role = this.roleOf(chat.id)
    mkdirSync(this.folder, { recursive: true })
    let binding = this.store.agentBinding(chat.id)
    if (binding !== undefined && binding.hidden !== true) {
      // A session created before Duet hid its agents would sit in the session
      // sidebar. Park it in the archive set and start a hidden replacement.
      await this.retireLegacyBinding(chat.id, binding)
      binding = undefined
    }
    if (binding !== undefined) {
      try {
        const resumed = await this.ctx.agents.resume({
          resumeSessionId: binding.sessionId,
          setup: (agentCtx, agent) => this.compose(agentCtx, agent, { chatId: chat.id, role, sessionId: binding.sessionId }),
        })
        this.handles.set(binding.sessionId, resumed)
        // A stored per-chat choice is authoritative across agent replacements;
        // an unavailable model falls back to the resumed Session's own route.
        await this.applyStoredSettings(chat.id, resumed.agent)
        return resumed.agent
      } catch (error) {
        this.logger.warn(`session ${binding.sessionId} could not be resumed, starting a fresh one: ${String(error)}`)
        this.store.clearAgentBinding(chat.id)
      }
    }
    const sessionId = randomUUID()
    this.store.bindAgent(chat.id, role, sessionId, { hidden: true })
    try {
      const defaultModel = this.ctx.get('agentDefaultModel')
      const fallbackSelection = typeof defaultModel?.currentSelection === 'function' ? defaultModel.currentSelection() : undefined
      const stored = this.readChatSettings(chat.id)
      const storedSelection = stored.model !== null && await this.modelSelectionAvailable(stored.model)
        ? stored.model
        : undefined
      const selection = storedSelection ?? fallbackSelection
      const presetId = (await this.presetChoice(this.ctx.get('agentPresets'))).id
      const handle = await this.ctx.agents.create({
        sessionId,
        meta: {
          cwd: this.folder,
          // A Duet agent is an internal participant of a chat, not a session the
          // person browses. Subagent origin keeps it out of every session list
          // while remaining an ordinary native DSH agent.
          origin: 'subagent',
          ...(presetId === undefined ? {} : { agentPreset: presetId }),
        },
        ...(selection === undefined ? {} : { agentOptions: selection }),
        setup: (agentCtx, agent) => this.compose(agentCtx, agent, { chatId: chat.id, role, sessionId }),
      })
      this.handles.set(sessionId, handle)
      await this.applyStoredSettings(chat.id, handle.agent)
      this.queueFreshContext(chat, role)
      return handle.agent
    } catch (error) {
      // Keep the chat and its history; the failed binding is replaced on the
      // next attempt instead of wedging the chat permanently.
      this.store.clearAgentBinding(chat.id)
      throw error
    }
  }

  /** Archive a session created before agents became hidden from session lists. */
  async retireLegacyBinding(chatId, binding) {
    const handle = this.handles.get(binding.sessionId)
    if (handle !== undefined) {
      this.handles.delete(binding.sessionId)
      try {
        await handle.dispose()
      } catch (error) {
        this.logger.warn(`legacy session ${binding.sessionId} did not dispose cleanly: ${String(error)}`)
      }
    }
    const registry = this.ctx.get('workspaceRegistry')
    try {
      await registry?.archiveSession?.(binding.sessionId, { stopActivity: true })
    } catch (error) {
      this.logger.warn(`legacy session ${binding.sessionId} could not be archived: ${String(error)}`)
    }
    this.store.clearAgentBinding(chatId)
  }

  async migrateLegacyBindings() {
    for (const binding of this.store.legacyBindings()) {
      try {
        await this.retireLegacyBinding(binding.chatId, binding)
      } catch (error) {
        this.logger.warn(`legacy binding for ${binding.chatId} was left in place: ${String(error)}`)
      }
    }
  }

  /**
   * A fresh session for a chat that already has published history starts with
   * one context wake, so replacing an agent never loses the project thread.
   */
  queueFreshContext(chat, role) {
    const messages = this.store.messageCount(chat.id)
    if (chat.kind === 'thread' ? messages === 0 : messages <= 1) return
    if (role === 'coordinator') {
      this.store.enqueueEvent({
        targetChatId: chat.id,
        role,
        chatId: chat.id,
        reason: 'project-activity',
        payload: { summary: 'A fresh coordinator session resumed an existing project.' },
      })
      return
    }
    if (this.store.pendingEvents(chat.id).some(event => event.reason === 'thread-start')) return
    const stored = this.store.getMeta(`instructions:${chat.id}`)
    const instructions = stored === undefined || stored.trim().length === 0
      ? 'Continue the existing work in this thread.'
      : stored
    this.store.enqueueEvent({
      targetChatId: chat.id,
      role,
      chatId: chat.id,
      reason: 'thread-start',
      payload: {
        instructions: `${instructions}\n\nThis thread already has published history. Call read_thread before acting.`,
        cited: [],
        threadId: chat.threadId,
        resumed: true,
      },
    })
  }

  /**
   * Resolve the agent preset for a Duet session. An explicitly configured
   * preset (for example `ptc`, which carries the plugin/PTC tool bridge) wins
   * over the session's recorded/default preset; an unavailable configured id
   * falls back to the normal DSH choice instead of wedging the chat.
   * @param {object | undefined} presets
   * @param {object} [session]
   * @param {{ ignoreConfigured?: boolean }} [options]
   * @returns {Promise<{ id: string | undefined, configured: boolean }>}
   */
  async presetChoice(presets, session, { ignoreConfigured = false } = {}) {
    if (presets === undefined || presets === null) return { id: undefined, configured: false }
    let roster
    if (typeof presets.list === 'function') {
      try {
        roster = await presets.list()
      } catch {
        roster = undefined
      }
    }
    if (!ignoreConfigured && this.agentPreset !== '') {
      const available = roster === undefined || !Array.isArray(roster)
        || roster.some(preset => preset.id === this.agentPreset)
      if (available) return { id: this.agentPreset, configured: true }
      this.logger.warn(`agent preset "${this.agentPreset}" is not available; using the DSH default`)
    }
    const recorded = typeof presets.presetForSession === 'function' && session !== undefined
      ? presets.presetForSession(session)
      : undefined
    const fallback = recorded ?? presets.defaultId
    return { id: fallback, configured: false }
  }

  async compose(agentCtx, agent, membership) {
    // Compose the same agent preset a normal new session gets, so threads have
    // a real toolset (files, shell, search, skills, subagents) rather than only
    // the communication tools this plugin owns. The configured preset can add
    // plugin/PTC tools (for example Computer Use) without changing the session
    // origin, so threads stay out of the main sidebar.
    const presets = this.ctx.get('agentPresets')
    if (presets !== undefined) {
      const preferred = await this.presetChoice(presets, agent.session)
      let mounted = preferred.id
      try {
        await presets.mount(agentCtx, mounted)
      } catch (error) {
        this.logger.warn(`agent preset ${mounted} did not mount: ${String(error)}`)
        if (preferred.configured) {
          const fallback = (await this.presetChoice(presets, agent.session, { ignoreConfigured: true })).id
          if (fallback !== undefined && fallback !== mounted) {
            try {
              await presets.mount(agentCtx, fallback)
              mounted = fallback
            } catch (fallbackError) {
              this.logger.warn(`agent preset ${fallback} did not mount either: ${String(fallbackError)}`)
            }
          }
        }
      }
    }
    const text = membership.role === 'coordinator' ? this.prompts.coordinator : this.prompts.worker
    agentCtx.systemPrompt.section({ name: 'dsh-duet', order: 1500, text })
    agentCtx.systemPrompt.context({
      name: 'dsh-duet:state',
      order: 1500,
      interpolate: false,
      text: () => projectStateText({
        store: this.store,
        project: this.project(),
        chatId: membership.chatId,
        role: membership.role,
        folder: this.folder,
        personName: this.personName,
      }),
    })
    this.registerTools(agentCtx, this, membership)
  }

  // ------------------------------------------------------------- wake loop

  /** Look for queued wakes on every chat and deliver what can be delivered. */
  pump() {
    if (this.disposed) return
    for (const chatId of this.store.chatsWithPendingEvents()) this.kick(chatId)
  }

  /**
   * Deliver queued wakes to one agent when it is idle. A busy agent keeps its
   * events in the durable queue; the next idle transition calls this again.
   * @param {string} chatId
   */
  kick(chatId) {
    if (this.disposed) return
    if (this.delivering.has(chatId)) return
    this.delivering.add(chatId)
    queueMicrotask(() => {
      void this.deliver(chatId).catch(error => {
        this.logger.warn(`wake delivery for ${chatId} failed: ${String(error)}`)
      }).finally(() => {
        this.delivering.delete(chatId)
        if (this.store.pendingCount(chatId) > 0) {
          const timer = setTimeout(() => this.kick(chatId), 1_500)
          timer.unref?.()
        }
      })
    })
  }

  async deliver(chatId) {
    if (this.disposed) return
    let agent
    try {
      agent = await this.ensureAgent(chatId)
    } catch (error) {
      this.reportFailure(chatId, error)
      throw error
    }
    if (agent === undefined || agent.status !== 'idle') return
    const claim = this.store.claimEvents(chatId, randomUUID())
    if (claim.events.length === 0) return
    try {
      const text = formatWakeBatch({
        events: claim.events,
        store: this.store,
        project: this.project(),
        personName: this.personName,
      })
      const content = [{ type: 'text', text }]
      for (const ref of this.wakeAttachments(claim.events)) content.push({ type: 'image', attachment: ref })
      const message = this.createUserMessage({ content, source: { kind: 'user' } })
      agent.followup(message)
      this.store.markEventsDelivered(claim.events.map(event => event.id))
    } catch (error) {
      this.store.releaseEvents(claim.events.map(event => event.id))
      this.reportFailure(chatId, error)
      throw error
    }
  }

  /** Images referenced by the messages of one wake batch, deduplicated by id. */
  wakeAttachments(events) {
    const refs = new Map()
    const add = message => {
      for (const ref of Array.isArray(message?.metadata?.attachments) ? message.metadata.attachments : []) {
        if (typeof ref?.attachmentId !== 'string' || refs.has(ref.attachmentId)) continue
        refs.set(ref.attachmentId, ref)
      }
    }
    for (const event of events) {
      if (event.messageId !== null && event.messageId !== undefined) add(this.store.message(event.messageId))
      for (const citedId of Array.isArray(event.payload?.cited) ? event.payload.cited : []) add(this.store.message(citedId))
    }
    const limit = this.attachmentService()?.imageLimits?.maxImagesPerMessage
    const list = [...refs.values()]
    return typeof limit === 'number' && limit > 0 ? list.slice(0, limit) : list
  }

  reportFailure(chatId, error) {
    const now = Date.now()
    const last = this.lastFailure.get(chatId) ?? 0
    if (now - last < WAKE_FAILURE_COOLDOWN_MS) return
    this.lastFailure.set(chatId, now)
    this.logger.warn(`chat ${chatId}: ${error instanceof Error ? error.message : String(error)}`)
    const content = `The Duet agent could not be started: ${error instanceof Error ? error.message : String(error)}. The chat is saved; send a message to retry.`
    try {
      const recent = this.store.messages(chatId, { limit: 1 })[0]
      if (recent?.sender === 'system' && recent.content === content) return
      this.store.postMessage({ chatId, sender: 'system', author: 'system', content, kind: 'note', wake: false })
    } catch {
      /* the chat may itself be gone */
    }
  }

  // ----------------------------------------------------------- chat writes

  /**
   * The attachment service of this deployment, or undefined when the profile
   * does not mount one. Duet degrades to text-only instead of failing to load.
   */
  attachmentService() {
    return typeof this.ctx.get === 'function' ? this.ctx.get('attachments') : undefined
  }

  /** Deployment image limits for the composer, or null when images are off. */
  attachmentLimits() {
    const limits = this.attachmentService()?.imageLimits
    if (limits === undefined || limits === null) return null
    return {
      maxImageBytes: limits.maxImageBytes,
      maxImagesPerMessage: limits.maxImagesPerMessage,
      maxMessageImageBytes: limits.maxMessageImageBytes,
      mediaTypes: Array.isArray(limits.mediaTypes) ? [...limits.mediaTypes] : [],
    }
  }

  /**
   * Validate and store one ordered image batch through the host attachment
   * service. The returned references are the durable, serializable shape the
   * chat layer keeps in message metadata.
   */
  async saveImages(encoded) {
    const inputs = Array.isArray(encoded) ? encoded : []
    if (inputs.length === 0) return []
    const service = this.attachmentService()
    if (service === undefined || typeof service.saveImages !== 'function') {
      throw new Error('image attachments are not available in this deployment')
    }
    const batch = inputs.map(item => ({
      data: Buffer.from(String(item?.data ?? ''), 'base64'),
      mediaType: String(item?.mediaType ?? ''),
      ...(typeof item?.name === 'string' && item.name !== '' ? { name: item.name } : {}),
    }))
    const refs = await service.saveImages(batch)
    return refs.map(ref => ({
      attachmentId: String(ref.attachmentId),
      mediaType: ref.mediaType,
      bytes: ref.bytes,
      width: ref.width,
      height: ref.height,
      ...(ref.name === undefined ? {} : { name: ref.name }),
      ...(ref.originalDimensions === undefined ? {} : { originalDimensions: ref.originalDimensions }),
    }))
  }

  /** @param {string} chatId @param {string} content */
  async sendHumanMessage(chatId, content, { kind = 'message', metadata = {}, attachments = [], receipt } = {}) {
    const chat = this.store.chat(chatId)
    if (chat === undefined) throw new Error('that chat does not exist')
    const refs = await this.saveImages(attachments)
    const text = String(content ?? '').trim()
    if (text.length === 0 && refs.length === 0) throw new Error('a message cannot be empty')
    if (text.length > 20_000) throw new Error('a message is longer than 20000 characters')
    const message = this.store.postMessage({
      chatId,
      sender: 'human',
      author: this.personName,
      content: text,
      kind,
      metadata: refs.length === 0 ? metadata : { ...metadata, attachments: refs },
      receipt,
    })
    this.pump()
    return message
  }

  /** Accept a committed technical-Session message exactly once per Session/message id. */
  async sendComposerMessage(chatId, sessionId, message) {
    if (!sessionId || !message?.id || message.role !== 'user' || message.source?.kind !== 'user') throw new Error('invalid composer message')
    const blocks = Array.isArray(message.content) ? message.content : []
    const unsupported = blocks.filter(block => block?.type !== 'text' && block?.type !== 'image')
    if (unsupported.length) throw new Error('file attachments are not yet supported by Duet')
    const images = blocks.filter(block => block.type === 'image').map(block => block.attachment)
    if (images.some(ref => !ref?.attachmentId || !ref?.mediaType)) throw new Error('invalid image reference')
    const text = blocks.filter(block => block.type === 'text').map(block => block.text).join('\n').trim()
    if (!text && images.length === 0) throw new Error('a message cannot be empty')
    if (text.length > 20000) throw new Error('a message is longer than 20000 characters')
    const stored = this.store.postMessage({ chatId, sender: 'human', author: this.personName, content: text,
      metadata: images.length ? { attachments: images } : {}, receipt: { sessionId, messageId: message.id } })
    this.pump()
    return stored
  }

  /** @param {string} content */
  postAsCoordinator(chatId, content, { kind = 'message', metadata = {}, wake = true, id, eventPayload = {} } = {}) {
    const message = this.store.postMessage({
      chatId,
      sender: 'coordinator',
      author: 'coordinator',
      content,
      kind,
      metadata,
      wake,
      id,
      eventPayload,
    })
    this.pump()
    return message
  }

  /** @param {string} chatId @param {string} content */
  postAsWorker(chatId, content, { kind = 'message', metadata = {} } = {}) {
    const message = this.store.postMessage({
      chatId,
      sender: 'worker',
      author: 'worker',
      content,
      kind,
      metadata,
    })
    this.pump()
    return message
  }

  /**
   * Coordinator creates a thread as the reply line under one person message.
   * The person's message is the thread root: it is not copied into the thread,
   * it is referenced, so the thread always begins with the person's post.
   * Further person messages the coordinator attaches are published into the
   * thread as visible person messages, in the order given. The coordinator's
   * instructions reach the thread's agent through the durable thread-start wake
   * and are never published in the chat.
   */
  createThread({ title, instructions, messageId, cited = [] }) {
    const cleanTitle = String(title ?? '').trim()
    if (cleanTitle.length === 0) throw new Error('a thread needs a title')
    if (cleanTitle.length > 120) throw new Error('a thread title is longer than 120 characters')
    const brief = String(instructions ?? '').trim()
    if (brief.length === 0) throw new Error('a thread needs instructions')
    const parent = this.store.message(String(messageId ?? ''))
    if (parent === undefined) throw new Error('a thread starts on the id of the person message it replies to')
    const project = this.project()
    if (parent.chatId !== project.mainChatId) throw new Error('a thread starts on a message in the project chat')
    if (parent.sender !== 'human') throw new Error('a thread starts on a message from the person')
    const thread = this.store.createThread({ title: cleanTitle, parentMessageId: parent.id })
    this.store.setMeta(`instructions:${thread.id}`, brief)
    const citations = [parent.id, ...this.attachPersonMessages(thread, cited)]
      .filter((id, index, all) => all.indexOf(id) === index)
    const sessionId = this.store.agentBinding(thread.id)?.sessionId ?? null
    this.store.enqueueEvent({
      targetChatId: thread.id,
      role: 'worker',
      chatId: thread.id,
      reason: 'thread-start',
      payload: { instructions: brief, cited: citations, sessionId, threadId: thread.threadId, rootMessageId: parent.id },
    })
    this.pump()
    return { thread }
  }

  /**
   * Coordinator posts into an existing thread. The note itself is internal: it
   * wakes the thread's worker and stays out of the person's interface. Every
   * person message the coordinator attaches is first published into the thread
   * as a visible message from the person, in the order given, so the thread
   * shows what the person asked before the worker acts on the note.
   */
  messageThread(chatId, content, { cited = [] } = {}) {
    const thread = this.store.chat(chatId)
    if (thread?.kind !== 'thread') throw new Error('that thread does not exist')
    // Validate the note before publishing anything: a rejected note must not
    // leave the forwarded messages without their instructions.
    if (String(content ?? '').trim().length === 0) throw new Error('a message cannot be empty')
    const citations = this.attachPersonMessages(thread, cited)
    return this.postAsCoordinator(chatId, content, {
      kind: 'directive',
      metadata: { threadId: thread.threadId, to: 'worker', visibility: 'internal' },
      eventPayload: { cited: citations },
    })
  }

  /** The original message a forwarded copy came from. */
  forwardedOrigin(message) {
    const origin = message?.metadata?.forwardedFrom
    return typeof origin === 'string' && origin !== '' ? origin : message?.id
  }

  /**
   * Publish the person messages the coordinator attaches to a thread as
   * visible person messages of that thread, in the order given. The copies are
   * the person's words, so the thread view renders them like any other person
   * message; the coordinator's own note stays internal.
   *
   * Three messages are never copied again: a message the person wrote in this
   * thread (it is already on the line), the thread's root (it is referenced and
   * opens the line), and a message already forwarded here earlier. Returns the
   * citation ids for the wake, always pointing at the thread's own line.
   *
   * @param {NonNullable<ReturnType<import('./store.js').DuetStore['chat']>>} thread
   * @param {unknown[]} messageIds
   * @returns {string[]}
   */
  attachPersonMessages(thread, messageIds) {
    const citations = []
    const seen = new Set()
    for (const raw of Array.isArray(messageIds) ? messageIds : []) {
      const messageId = typeof raw === 'string' ? raw : ''
      if (messageId === '' || seen.has(messageId)) continue
      seen.add(messageId)
      const source = this.store.message(messageId)
      if (source === undefined) continue
      // Only the person's own words are forwarded; other cited messages stay
      // citations for the wake.
      if (source.sender !== 'human') {
        citations.push(source.id)
        continue
      }
      if (source.chatId === thread.id) {
        citations.push(source.id)
        continue
      }
      const originId = this.forwardedOrigin(source)
      if (originId === thread.parentMessageId) {
        citations.push(source.id)
        continue
      }
      const existing = this.store.forwardedMessage(thread.id, originId)
      if (existing !== undefined) {
        citations.push(existing.id)
        continue
      }
      const metadata = { ...(source.metadata ?? {}) }
      delete metadata.forwardedFrom
      delete metadata.forwardedFromChat
      const copy = this.store.postMessage({
        chatId: thread.id,
        sender: 'human',
        author: source.author,
        content: source.content,
        metadata: { ...metadata, forwardedFrom: originId, forwardedFromChat: source.chatId },
        // The coordinator note carries the wake. Forwarding on its own must not
        // wake the worker a second time, nor wake the coordinator at all.
        wake: false,
      })
      citations.push(copy.id)
    }
    return [...new Set(citations)]
  }

  // ------------------------------------------------------ per-chat settings

  /**
   * Settings are a projection of the native agent session, not chat state of
   * their own: the durable chat stores only the person's choice for the next
   * agent, and every live read prefers the session's own current value.
   * @param {string} chatId
   */
  settingsMetaKey(chatId) {
    return `settings:${chatId}`
  }

  /**
   * Read the stored choice for one chat. Invalid JSON or fields are ignored,
   * so a bad row degrades to inherited DSH defaults instead of breaking the
   * chat.
   * @param {string} chatId
   * @returns {{ model: null | { provider: string, model: string, reasoningEffort?: string }, permission: string | null, plan: boolean | null }}
   */
  readChatSettings(chatId) {
    const empty = { model: null, permission: null, plan: null }
    try {
      const raw = this.store.getMeta(this.settingsMetaKey(chatId))
      if (typeof raw !== 'string' || raw === '') return empty
      const parsed = JSON.parse(raw)
      if (parsed === null || typeof parsed !== 'object') return empty
      const settings = { model: null, permission: null, plan: null }
      const model = parsed.model
      if (model !== null && typeof model === 'object'
        && typeof model.provider === 'string' && model.provider !== ''
        && typeof model.model === 'string' && model.model !== '') {
        settings.model = {
          provider: model.provider,
          model: model.model,
          ...(typeof model.reasoningEffort === 'string' && model.reasoningEffort !== ''
            ? { reasoningEffort: model.reasoningEffort }
            : {}),
        }
      }
      if (typeof parsed.permission === 'string' && parsed.permission !== '') settings.permission = parsed.permission
      if (typeof parsed.plan === 'boolean') settings.plan = parsed.plan
      return settings
    } catch {
      return empty
    }
  }

  writeChatSettings(chatId, patch) {
    const current = this.readChatSettings(chatId)
    const next = {
      model: patch.model === undefined ? current.model : patch.model,
      permission: patch.permission === undefined ? current.permission : patch.permission,
      plan: patch.plan === undefined ? current.plan : patch.plan,
    }
    this.store.setMeta(this.settingsMetaKey(chatId), JSON.stringify(next))
    return next
  }

  permissionService() {
    return typeof this.ctx.get === 'function' ? this.ctx.get('permissionPresets') : undefined
  }

  planService() {
    return typeof this.ctx.get === 'function' ? this.ctx.get('planMode') : undefined
  }

  tokenMeterService() {
    return typeof this.ctx.get === 'function' ? this.ctx.get('tokenMeter') : undefined
  }

  projectionService() {
    return typeof this.ctx.get === 'function' ? this.ctx.get('sessionProjections') : undefined
  }

  llmService() {
    return typeof this.ctx.get === 'function' ? this.ctx.get('llm') : undefined
  }

  liveAgent(chatId) {
    const binding = this.store.agentBinding(chatId)
    if (binding === undefined) return undefined
    return this.ctx.agents.get(binding.sessionId)
  }

  capabilities() {
    const llm = this.llmService()
    const permission = this.permissionService()
    const plan = this.planService()
    const meter = this.tokenMeterService()
    return {
      stop: true,
      model: typeof llm?.listProviders === 'function' && typeof llm?.listModels === 'function',
      permission: typeof permission?.catalog === 'function' && typeof permission?.set === 'function',
      plan: typeof plan?.get === 'function' && typeof plan?.set === 'function',
      context: typeof meter?.contextPressure === 'function',
    }
  }

  /**
   * The process-wide model catalog the native session selector exposes.
   * @returns {Promise<null | { default: object | null, groups: object[], failures: object[] }>}
   */
  async modelCatalog() {
    const llm = this.llmService()
    if (typeof llm?.listProviders !== 'function' || typeof llm?.listModels !== 'function') return null
    const groups = []
    const failures = []
    for (const provider of llm.listProviders()) {
      try {
        const models = await llm.listModels(provider.id)
        const entries = []
        for (const model of models) {
          let reasoning
          if (typeof llm.resolveModelInfo === 'function') {
            try {
              const resolved = await llm.resolveModelInfo(provider.id, model.id)
              if (resolved?.reasoning !== undefined && Array.isArray(resolved.reasoning.efforts)) {
                reasoning = {
                  efforts: resolved.reasoning.efforts.map(effort => ({
                    id: effort.id,
                    name: effort.name ?? effort.id,
                    ...(effort.description === undefined ? {} : { description: effort.description }),
                  })),
                  ...(resolved.reasoning.defaultEffort === undefined
                    ? {}
                    : { defaultEffort: resolved.reasoning.defaultEffort }),
                }
              }
            } catch {
              /* a model may have no reasoning metadata */
            }
          }
          entries.push({
            id: model.id,
            name: model.name ?? model.id,
            ...(model.description === undefined ? {} : { description: model.description }),
            ...(reasoning === undefined ? {} : { reasoning }),
          })
        }
        if (entries.length > 0) {
          groups.push({ id: provider.id, name: provider.name ?? provider.id, models: entries })
        }
      } catch (error) {
        failures.push({
          id: provider.id,
          name: provider.name ?? provider.id,
          message: error instanceof Error ? error.message : String(error),
        })
      }
    }
    return { default: this.defaultModelSelection(), groups, failures }
  }

  async modelSelectionAvailable(selection) {
    const llm = this.llmService()
    const normalized = normalizeModelSelection(selection)
    if (normalized === null || typeof llm?.listModels !== 'function' || typeof llm?.listProviders !== 'function') {
      return false
    }
    if (!llm.listProviders().some(provider => provider.id === normalized.provider)) return false
    let models
    try {
      models = await llm.listModels(normalized.provider)
    } catch {
      return false
    }
    if (!models.some(model => model.id === normalized.model)) return false
    if (normalized.reasoningEffort === undefined || typeof llm.resolveModelInfo !== 'function') return true
    try {
      const resolved = await llm.resolveModelInfo(normalized.provider, normalized.model)
      const efforts = resolved?.reasoning?.efforts
      return Array.isArray(efforts) && efforts.some(effort => effort.id === normalized.reasoningEffort)
    } catch {
      return false
    }
  }

  applyModel(agent, selection) {
    if (agent === undefined || agent === null || selection === null || selection === undefined) return
    if (typeof agent.model?.select !== 'function') return
    try {
      agent.model.select({ ...selection })
    } catch (error) {
      this.logger.warn(`model selection for ${agent.id ?? 'agent'} failed: ${String(error)}`)
    }
  }

  applyPermission(agent, name) {
    const service = this.permissionService()
    if (agent === undefined || agent === null || typeof service?.set !== 'function') return
    try {
      service.set(agent.session, name)
    } catch (error) {
      this.logger.warn(`permission selection for ${agent.id ?? 'agent'} failed: ${String(error)}`)
    }
  }

  applyPlan(agent, active) {
    const service = this.planService()
    if (agent === undefined || agent === null || typeof service?.set !== 'function') return
    try {
      service.set(agent, active)
    } catch (error) {
      this.logger.warn(`plan selection for ${agent.id ?? 'agent'} failed: ${String(error)}`)
    }
  }

  /** Apply the stored choices after a create or resume, skipping unavailable models. */
  async applyStoredSettings(chatId, agent) {
    const settings = this.readChatSettings(chatId)
    if (settings.model !== null && await this.modelSelectionAvailable(settings.model)) {
      this.applyModel(agent, settings.model)
    }
    if (settings.permission !== null) this.applyPermission(agent, settings.permission)
    if (settings.plan !== null) this.applyPlan(agent, settings.plan)
  }

  contextView(agent) {
    if (agent === undefined || agent === null) return null
    const meter = this.tokenMeterService()
    let pressure = null
    if (typeof meter?.contextPressure === 'function') {
      try {
        pressure = meter.contextPressure(agent.session) ?? null
      } catch {
        pressure = null
      }
    }
    let breakdown = null
    const projections = this.projectionService()
    if (typeof projections?.snapshot === 'function') {
      try {
        const snapshot = projections.snapshot(agent.session, new Set(['contextBreakdown']))
        breakdown = snapshot?.values?.contextBreakdown ?? null
      } catch {
        breakdown = null
      }
    }
    if (pressure === null && breakdown === null) return null
    return { pressure, breakdown }
  }

  /**
   * The effective settings for one chat: the live session wins, the stored
   * choice fills a chat without a live agent, and DSH defaults fill the rest.
   */
  settingsView(chatId, agent = this.liveAgent(chatId)) {
    const stored = this.readChatSettings(chatId)
    const permissionService = this.permissionService()
    const planService = this.planService()

    let model = null
    if (agent !== undefined && typeof agent?.model?.current === 'function') {
      try {
        model = agent.model.current() ?? null
      } catch {
        model = null
      }
    }
    if (model === null) model = stored.model
    if (model === null) model = this.defaultModelSelection()

    let permission = null
    if (agent !== undefined && typeof permissionService?.current === 'function') {
      try {
        permission = permissionService.current(agent.session)
      } catch {
        permission = null
      }
    }
    if (permission === null) permission = stored.permission
    if (permission === null && typeof permissionService?.defaultPreset === 'string') {
      permission = permissionService.defaultPreset
    }

    let plan = stored.plan === true ? { active: true } : { active: false }
    if (agent !== undefined && typeof planService?.get === 'function') {
      try {
        plan = planService.get(agent)
      } catch {
        plan = stored.plan === true ? { active: true } : { active: false }
      }
    }

    return { model, permission, plan, context: this.contextView(agent) }
  }

  permissionCatalog() {
    const service = this.permissionService()
    if (typeof service?.catalog !== 'function') return null
    try {
      return service.catalog()
    } catch {
      return null
    }
  }

  async setChatModel(chatId, selection) {
    if (this.store.chat(chatId) === undefined) throw settingError(`chat ${chatId} does not exist`)
    const normalized = normalizeModelSelection(selection)
    if (normalized === null) throw settingError('the model selection is invalid')
    if (!(await this.modelSelectionAvailable(normalized))) {
      throw settingError('that model or reasoning effort is not available')
    }
    this.writeChatSettings(chatId, { model: normalized })
    const agent = this.liveAgent(chatId)
    if (agent !== undefined) this.applyModel(agent, normalized)
    return this.settingsView(chatId, agent)
  }

  setChatPermission(chatId, value) {
    if (this.store.chat(chatId) === undefined) throw settingError(`chat ${chatId} does not exist`)
    const service = this.permissionService()
    if (service === undefined) throw settingError('permission presets are not available on this Host')
    const name = String(value ?? '')
    const names = Array.isArray(service.names) ? service.names : []
    if (!names.includes(name)) throw settingError(`unknown permission preset "${name}"`)
    this.writeChatSettings(chatId, { permission: name })
    const agent = this.liveAgent(chatId)
    if (agent !== undefined) this.applyPermission(agent, name)
    return this.settingsView(chatId, agent)
  }

  setChatPlan(chatId, value) {
    if (this.store.chat(chatId) === undefined) throw settingError(`chat ${chatId} does not exist`)
    if (typeof value !== 'boolean') throw settingError('plan mode selection must be a boolean')
    const service = this.planService()
    if (service === undefined) throw settingError('plan mode is not available on this Host')
    this.writeChatSettings(chatId, { plan: value })
    const agent = this.liveAgent(chatId)
    if (agent !== undefined) this.applyPlan(agent, value)
    return this.settingsView(chatId, agent)
  }

  /**
   * The default DSH model new Duet agents inherit, for the composer's model
   * chip. Read-only: selection belongs to DSH settings, not to the chat layer.
   */
  defaultModelSelection() {
    const registry = typeof this.ctx.get === 'function' ? this.ctx.get('agentDefaultModel') : undefined
    const selection = typeof registry?.currentSelection === 'function' ? registry.currentSelection() : undefined
    if (selection === undefined || selection === null) return null
    return {
      provider: selection.provider ?? null,
      model: selection.model ?? null,
      reasoningEffort: selection.reasoningEffort ?? null,
    }
  }

  /**
   * Build the chat listing the Duet page renders. Deliberately cheap: no
   * message bodies beyond one preview line per thread.
   */
  snapshot() {
    const project = this.project()
    const threads = this.store.threads().map(chat => {
      const last = this.store.lastVisibleMessage(chat.id)
      return {
        id: chat.threadId,
        chatId: chat.id,
        title: chat.title,
        status: chat.status,
        progress: chat.progress,
        parentMessageId: chat.parentMessageId,
        replies: this.store.visibleMessageCount(chat.id),
        createdAt: chat.createdAt,
        lastMessageAt: chat.lastMessageAt,
        lastMessage: last === undefined ? null : {
          sender: last.sender,
          content: last.content.slice(0, 140),
          createdAt: last.createdAt,
        },
        agent: this.agentState(chat.id),
      }
    })
    return {
      project: { id: project.id, title: project.title, memoryRevision: project.memoryRevision },
      folder: this.folder,
      personName: this.personName,
      mainChatId: project.mainChatId,
      agents: { [project.mainChatId]: this.agentState(project.mainChatId) },
      model: this.defaultModelSelection(),
      limits: this.attachmentLimits(),
      // Client capabilities let a page hide an action the running Host has not
      // loaded yet (the client updates live, the Host only after a restart).
      capabilities: this.capabilities(),
      threads,
    }
  }

  /** Live agent state for one chat, for the status dots in the UI. */
  agentState(chatId) {
    const binding = this.store.agentBinding(chatId)
    const pending = this.store.pendingCount(chatId)
    if (binding === undefined) return { binding: false, status: 'idle', pending }
    const agent = this.ctx.agents.get(binding.sessionId)
    if (agent === undefined) return { binding: true, status: pending > 0 ? 'starting' : 'offline', pending }
    return { binding: true, status: agent.status === 'idle' ? (pending > 0 ? 'starting' : 'idle') : 'working', pending }
  }

  /**
   * Full message page for one chat plus its reactions. A thread page always
   * begins with the person's message the thread replies to. The coordinator's
   * instructions to the thread's worker keep their own line: they are durable
   * internal traffic, so they stay out of the reply stream and previews, and
   * the page returns them as `coordinatorNotes` for the muted note block in the
   * thread view.
   */
  chatPage(chatId, { limit = 200 } = {}) {
    const chat = this.store.chat(chatId)
    if (chat === undefined) return undefined
    const root = chat.kind === 'thread' && chat.parentMessageId !== null
      ? this.store.message(chat.parentMessageId)
      : undefined
    const replies = this.store.visibleMessages(chatId, { limit })
    const messages = root === undefined
      ? replies
      : [Object.assign({}, root, { threadRoot: true }), ...replies]
    const notes = chat.kind === 'thread' ? this.store.coordinatorNotes(chatId, { limit }) : []
    const reactions = this.store.reactionsFor(messages.map(message => message.id))
    return {
      chat: {
        id: chat.id,
        threadId: chat.threadId,
        kind: chat.kind,
        title: chat.title,
        status: chat.status,
        progress: chat.progress,
        parentMessageId: chat.parentMessageId,
      },
      messages: messages.map(message => ({ ...message, reactions: reactions[message.id] ?? [] })),
      coordinatorNotes: notes.map(message => ({ ...message, reactions: reactions[message.id] ?? [] })),
      agent: this.agentState(chatId),
      // Per-chat model, permission, plan, and context-occupancy state. The
      // value view prefers the live native Session, so it always describes
      // the agent that will actually run the next wake.
      settings: this.settingsView(chatId),
    }
  }

  /**
   * Stop the live agent turn of one chat the way the chat composer's Stop
   * action does: abort the active activity but keep the inbox, so a wake
   * batch already delivered to the agent survives for its next turn.
   * @param {string} chatId
   * @returns {{stopped: boolean}}
   */
  stopChat(chatId) {
    if (this.store.chat(chatId) === undefined) throw new Error(`chat ${chatId} does not exist`)
    const binding = this.store.agentBinding(chatId)
    if (binding === undefined) return { stopped: false }
    const agent = this.ctx.agents.get(binding.sessionId)
    if (agent === undefined) return { stopped: false }
    agent.cancel({ kind: 'user' }, { keepInbox: true })
    return { stopped: true }
  }

  /** Diagnostics used by the HTTP probe and the detail document. */
  diagnose() {
    const project = this.project()
    const binding = this.store.agentBinding(project.mainChatId)
    return {
      project: { id: project.id, title: project.title, since: project.createdAt },
      folder: this.folder,
      mainChatId: project.mainChatId,
      coordinator: binding === undefined ? null : {
        sessionId: binding.sessionId,
        live: this.ctx.agents.get(binding.sessionId) !== undefined,
        status: this.agentState(project.mainChatId).status,
      },
      threads: this.store.threads().map(chat => ({
        id: chat.threadId,
        chatId: chat.id,
        title: chat.title,
        status: chat.status,
        messages: this.store.messageCount(chat.id),
      })),
      pendingEvents: this.store.chatsWithPendingEvents().map(chatId => ({ chatId, count: this.store.pendingCount(chatId) })),
      prompts: { coordinator: this.prompts.coordinator.length, worker: this.prompts.worker.length },
    }
  }
}

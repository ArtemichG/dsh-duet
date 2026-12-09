/**
 * dsh-duet durable chat layer.
 *
 * The chat layer is deliberately independent of the agent session layer:
 * chats, participants, published messages, agent bindings, reactions, project
 * memory, and the wake queue live here. An agent session owns only its own
 * context; losing, compacting or replacing it never touches this database.
 *
 * One SQLite file. A message and the wakes it causes commit in one
 * transaction, so a crash cannot publish a message that nobody is told about.
 */

import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS project (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  main_chat_id TEXT NOT NULL,
  memory TEXT NOT NULL DEFAULT '',
  memory_revision INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  progress TEXT NOT NULL DEFAULT '',
  parent_message_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_message_at INTEGER
);
CREATE INDEX IF NOT EXISTS chats_kind ON chats(project_id, kind, created_at);
CREATE TABLE IF NOT EXISTS participants (
  chat_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  role TEXT NOT NULL,
  session_id TEXT,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (chat_id, participant_id)
);
CREATE TABLE IF NOT EXISTS agent_bindings (
  chat_id TEXT PRIMARY KEY,
  role TEXT NOT NULL,
  session_id TEXT NOT NULL UNIQUE,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  chat_id TEXT NOT NULL,
  sender TEXT NOT NULL,
  author TEXT NOT NULL,
  content TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'message',
  metadata TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  edited_at INTEGER
);
CREATE INDEX IF NOT EXISTS messages_chat ON messages(chat_id, seq);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_chat_id TEXT NOT NULL,
  role TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  message_id TEXT,
  reason TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  delivered_at INTEGER,
  claim_token TEXT,
  claimed_until INTEGER
);
CREATE INDEX IF NOT EXISTS events_pending ON events(target_chat_id, delivered_at, id);
CREATE TABLE IF NOT EXISTS reactions (
  message_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  actor TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (message_id, emoji, actor)
);
CREATE TABLE IF NOT EXISTS attachments (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  media_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  name TEXT,
  ref TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attachments_message ON attachments(message_id);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS composer_receipts (
  session_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  duet_message_id TEXT NOT NULL,
  PRIMARY KEY (session_id, message_id)
);
`

export const PROJECT_ID = 'proj_duet'
export const PROJECT_CHAT_ID = 'chat_project'

/** Public message ids keep the shape the mandatory prompts describe. */
export function newMessageId() {
  return `cmsg_${randomBytes(6).toString('hex')}`
}

/** Thread ids are short and stable; a chat id is derived from the thread id. */
export function newThreadId() {
  return `thr_${randomBytes(5).toString('hex')}`
}

export function threadChatId(threadId) {
  return `chat_${threadId.slice(4)}`
}

/**
 * Which agents a published message wakes. Chat lifetime never depends on this:
 * targets are persisted so a restart still delivers them.
 *
 * @param {'project'|'thread'} kind
 * @param {'human'|'coordinator'|'worker'|'system'} sender
 * @returns {('coordinator'|'worker')[]}
 */
export function wakeTargets(kind, sender) {
  if (sender === 'system') return []
  if (kind === 'project') return sender === 'human' ? ['coordinator'] : []
  if (sender === 'human') return ['worker', 'coordinator']
  if (sender === 'worker') return ['coordinator']
  if (sender === 'coordinator') return ['worker']
  return []
}

/** The wake reason a message carries for one target role. */
export function wakeReason(kind, sender, role) {
  if (role === 'coordinator') return kind === 'project' ? 'mention' : 'thread-activity'
  return sender === 'coordinator' ? 'coordinator-message' : 'mention'
}

/**
 * Internal messages are agent-to-agent traffic: the coordinator instructing a
 * thread. They are durable and wake their target, but they are never rendered
 * in the person's chats.
 * @param {ReturnType<DuetStore['message']> | { kind?: string, metadata?: Record<string, unknown> }} message
 */
export function isInternalMessage(message) {
  if (message === undefined || message === null) return false
  return message.kind === 'directive' || message.metadata?.visibility === 'internal'
}

function rowToChat(row) {
  if (row === undefined) return undefined
  return {
    id: row.id,
    threadId: row.kind === 'thread' ? `thr_${row.id.slice('chat_'.length)}` : null,
    projectId: row.project_id,
    kind: row.kind,
    title: row.title,
    status: row.status,
    progress: row.progress ?? '',
    parentMessageId: row.parent_message_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastMessageAt: row.last_message_at ?? null,
  }
}

function rowToMessage(row) {
  if (row === undefined) return undefined
  return {
    seq: row.seq,
    id: row.id,
    chatId: row.chat_id,
    sender: row.sender,
    author: row.author,
    content: row.content,
    kind: row.kind,
    metadata: parseJson(row.metadata),
    createdAt: row.created_at,
    editedAt: row.edited_at ?? null,
  }
}

function parseJson(text) {
  try {
    const value = JSON.parse(text ?? '{}')
    return value !== null && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

/**
 * @param {string} file absolute sqlite path.
 * @returns {DuetStore}
 */
export function openStore(file) {
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA busy_timeout = 4000')
  db.exec(SCHEMA)
  const bindingColumns = new Set(db.prepare(`PRAGMA table_info(agent_bindings)`).all().map(column => column.name))
  if (!bindingColumns.has('hidden')) db.exec(`ALTER TABLE agent_bindings ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0`)
  // A thread is the reply line under one person message; the root is stored by
  // id rather than copied, so an edit to the root shows in its thread too.
  const chatColumns = new Set(db.prepare(`PRAGMA table_info(chats)`).all().map(column => column.name))
  if (!chatColumns.has('parent_message_id')) db.exec(`ALTER TABLE chats ADD COLUMN parent_message_id TEXT`)
  return new DuetStore(db)
}

export class DuetStore {
  /** @param {DatabaseSync} db */
  constructor(db) {
    this.db = db
    /** @type {Set<() => void>} */
    this.listeners = new Set()
  }

  close() {
    try {
      this.db.close()
    } catch {
      /* already closed */
    }
  }

  /**
   * Subscribe to chat-layer changes (new or edited message, thread state).
   * Delivery to agents listens separately; this is only for observers.
   * @param {() => void} listener
   * @returns {() => void}
   */
  subscribe(listener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  notify() {
    for (const listener of this.listeners) {
      try {
        listener()
      } catch {
        /* observers must not break a write */
      }
    }
  }

  transaction(work) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const value = work()
      this.db.exec('COMMIT')
      return value
    } catch (error) {
      try {
        this.db.exec('ROLLBACK')
      } catch {
        /* the original error is the one to report */
      }
      throw error
    }
  }

  // ---------------------------------------------------------------- project

  /** Create the single Duet project and its project chat once. */
  ensureProject(title = 'Duet') {
    return this.transaction(() => {
      const existing = this.project()
      if (existing !== undefined) return existing
      const now = Date.now()
      this.db.prepare(`
        INSERT INTO project (id, title, main_chat_id, memory, memory_revision, created_at, updated_at)
        VALUES (?, ?, ?, '', 0, ?, ?)
      `).run(PROJECT_ID, title, PROJECT_CHAT_ID, now, now)
      this.db.prepare(`
        INSERT INTO chats (id, project_id, kind, title, status, progress, created_at, updated_at, last_message_at)
        VALUES (?, ?, 'project', ?, 'open', '', ?, ?, NULL)
      `).run(PROJECT_CHAT_ID, PROJECT_ID, title, now, now)
      this.db.prepare(`INSERT INTO participants (chat_id, participant_id, role, session_id, joined_at) VALUES (?, 'human', 'human', NULL, ?)`)
        .run(PROJECT_CHAT_ID, now)
      this.db.prepare(`INSERT INTO participants (chat_id, participant_id, role, session_id, joined_at) VALUES (?, 'coordinator', 'coordinator', NULL, ?)`)
        .run(PROJECT_CHAT_ID, now)
      return this.project()
    })
  }

  project() {
    const row = this.db.prepare(`SELECT * FROM project WHERE id = ?`).get(PROJECT_ID)
    if (row === undefined) return undefined
    return {
      id: row.id,
      title: row.title,
      mainChatId: row.main_chat_id,
      memory: row.memory,
      memoryRevision: row.memory_revision,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }
  }

  setProjectTitle(title) {
    this.db.prepare(`UPDATE project SET title = ?, updated_at = ? WHERE id = ?`).run(title, Date.now(), PROJECT_ID)
    this.db.prepare(`UPDATE chats SET title = ? WHERE id = ?`).run(title, PROJECT_CHAT_ID)
    this.notify()
  }

  memory() {
    const project = this.project()
    return { content: project?.memory ?? '', revision: project?.memoryRevision ?? 0 }
  }

  /**
   * Replace project memory. A stale revision is rejected so two agents cannot
   * silently drop each other's lines.
   * @param {string} content
   * @param {number|undefined} expectedRevision
   * @param {{ author?: string }} [options]
   */
  updateMemory(content, expectedRevision, { author = 'agent' } = {}) {
    const text = String(content ?? '').slice(0, 60_000)
    return this.transaction(() => {
      const project = this.project()
      if (project === undefined) throw new Error('the Duet project is not initialised')
      if (expectedRevision !== undefined && expectedRevision !== project.memoryRevision) {
        throw new Error(`project memory changed since revision ${expectedRevision}; read it again before saving`)
      }
      const revision = project.memoryRevision + 1
      this.db.prepare(`UPDATE project SET memory = ?, memory_revision = ?, updated_at = ? WHERE id = ?`)
        .run(text, revision, Date.now(), PROJECT_ID)
      this.db.prepare(`
        INSERT INTO meta (key, value) VALUES ('memory:last_author', ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).run(author)
      this.notify()
      return { revision, changed: true }
    })
  }

  // ------------------------------------------------------------------ chats

  chat(id) {
    return rowToChat(this.db.prepare(`SELECT * FROM chats WHERE id = ?`).get(id))
  }

  projectChat() {
    const project = this.project()
    return project === undefined ? undefined : this.chat(project.mainChatId)
  }

  /** Thread chats ordered by creation, resolved ones last in UI. */
  threads() {
    return this.db.prepare(`
      SELECT * FROM chats WHERE project_id = ? AND kind = 'thread' ORDER BY created_at ASC
    `).all(PROJECT_ID).map(rowToChat)
  }

  participants(chatId) {
    return this.db.prepare(`SELECT * FROM participants WHERE chat_id = ? ORDER BY rowid ASC`).all(chatId)
      .map(row => ({ id: row.participant_id, role: row.role, sessionId: row.session_id ?? null }))
  }

  /**
   * Create a thread chat with its participants. The caller writes the
   * published messages; this only owns the durable chat identity and the id of
   * the person message the thread replies to.
   * @param {{ title: string, parentMessageId?: string|null }} input
   */
  createThread({ title, parentMessageId = null }) {
    if (parentMessageId !== null && this.message(parentMessageId) === undefined) {
      throw new Error('the message this thread replies to does not exist')
    }
    const id = newThreadId()
    const chatId = threadChatId(id)
    const now = Date.now()
    this.transaction(() => {
      this.db.prepare(`
        INSERT INTO chats (id, project_id, kind, title, status, progress, parent_message_id, created_at, updated_at, last_message_at)
        VALUES (?, ?, 'thread', ?, 'open', '', ?, ?, ?, NULL)
      `).run(chatId, PROJECT_ID, title, parentMessageId, now, now)
      for (const participant of [
        ['human', 'human'],
        ['coordinator', 'coordinator'],
        ['worker', 'worker'],
      ]) {
        this.db.prepare(`INSERT INTO participants (chat_id, participant_id, role, session_id, joined_at) VALUES (?, ?, ?, NULL, ?)`)
          .run(chatId, participant[0], participant[1], now)
      }
    })
    return this.chat(chatId)
  }

  renameThread(chatId, title) {
    const chat = this.chat(chatId)
    if (chat?.kind !== 'thread') throw new Error('that chat is not a thread')
    const clean = String(title ?? '').trim()
    if (clean.length === 0) throw new Error('a thread title cannot be empty')
    this.db.prepare(`UPDATE chats SET title = ?, updated_at = ? WHERE id = ?`).run(clean.slice(0, 120), Date.now(), chatId)
    this.notify()
    return this.chat(chatId)
  }

  setThreadStatus(chatId, status) {
    if (status !== 'open' && status !== 'resolved') throw new Error('a thread is open or resolved')
    const chat = this.chat(chatId)
    if (chat?.kind !== 'thread') throw new Error('that chat is not a thread')
    this.db.prepare(`UPDATE chats SET status = ?, updated_at = ? WHERE id = ?`).run(status, Date.now(), chatId)
    this.notify()
    return this.chat(chatId)
  }

  setProgress(chatId, progress) {
    this.db.prepare(`UPDATE chats SET progress = ?, updated_at = ? WHERE id = ?`).run(String(progress ?? ''), Date.now(), chatId)
    this.notify()
  }

  // --------------------------------------------------------------- bindings

  bindAgent(chatId, role, sessionId, { hidden = false } = {}) {
    const now = Date.now()
    this.db.prepare(`
      INSERT INTO agent_bindings (chat_id, role, session_id, hidden, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(chat_id) DO UPDATE SET role = excluded.role, session_id = excluded.session_id, hidden = excluded.hidden, updated_at = excluded.updated_at
    `).run(chatId, role, sessionId, hidden ? 1 : 0, now, now)
    this.db.prepare(`UPDATE participants SET session_id = ? WHERE chat_id = ? AND participant_id = ?`)
      .run(sessionId, chatId, role)
  }

  clearAgentBinding(chatId) {
    this.db.prepare(`DELETE FROM agent_bindings WHERE chat_id = ?`).run(chatId)
    this.db.prepare(`UPDATE participants SET session_id = NULL WHERE chat_id = ? AND role IN ('coordinator', 'worker')`).run(chatId)
  }

  agentBinding(chatId) {
    const row = this.db.prepare(`SELECT * FROM agent_bindings WHERE chat_id = ?`).get(chatId)
    if (row === undefined) return undefined
    return { chatId: row.chat_id, role: row.role, sessionId: row.session_id, hidden: row.hidden === 1 }
  }

  bindingOfSession(sessionId) {
    const row = this.db.prepare(`SELECT * FROM agent_bindings WHERE session_id = ?`).get(sessionId)
    if (row === undefined) return undefined
    return { chatId: row.chat_id, role: row.role, sessionId: row.session_id, hidden: row.hidden === 1 }
  }

  /** Bindings created before sessions were hidden from the session lists. */
  legacyBindings() {
    return this.db.prepare(`SELECT * FROM agent_bindings WHERE hidden = 0`).all()
      .map(row => ({ chatId: row.chat_id, role: row.role, sessionId: row.session_id, hidden: false }))
  }

  // ------------------------------------------------------------------ meta

  setMeta(key, value) {
    this.db.prepare(`
      INSERT INTO meta (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `).run(String(key), String(value))
  }

  getMeta(key) {
    const row = this.db.prepare(`SELECT value FROM meta WHERE key = ?`).get(String(key))
    return row?.value
  }

  // --------------------------------------------------------------- messages

  /**
   * Publish one message in a chat and persist the wakes it causes.
   * @param {{
   *   chatId: string,
   *   sender: 'human'|'coordinator'|'worker'|'system',
   *   author: string,
   *   content: string,
   *   kind?: string,
   *   metadata?: Record<string, unknown>,
   *   wake?: boolean,
   *   id?: string,
   *   eventPayload?: Record<string, unknown>,
   * }} input
   */
  postMessage({ chatId, sender, author, content, kind = 'message', metadata = {}, wake = true, id, eventPayload = {}, receipt }) {
    const text = String(content ?? '')
    // Images are durable references owned by the attachment service; the store
    // indexes them by id so the page can fetch bytes without scanning messages.
    const seen = new Set()
    const attachments = []
    for (const ref of Array.isArray(metadata?.attachments) ? metadata.attachments : []) {
      if (ref === null || typeof ref !== 'object') continue
      if (typeof ref.attachmentId !== 'string' || ref.attachmentId === '') continue
      if (typeof ref.mediaType !== 'string' || ref.mediaType === '') continue
      if (seen.has(ref.attachmentId)) continue
      seen.add(ref.attachmentId)
      attachments.push(ref)
    }
    if (text.trim().length === 0 && attachments.length === 0) throw new Error('a message cannot be empty')
    const { attachments: _ignored, ...restMetadata } = metadata !== null && typeof metadata === 'object' ? metadata : {}
    const storedMetadata = attachments.length === 0 ? restMetadata : { ...restMetadata, attachments }
    const messageId = id ?? newMessageId()
    const now = Date.now()
    const chat = this.chat(chatId)
    if (chat === undefined) throw new Error(`chat ${chatId} does not exist`)
    const message = this.transaction(() => {
      if (receipt !== undefined) {
        const existing = this.db.prepare('SELECT chat_id, duet_message_id FROM composer_receipts WHERE session_id = ? AND message_id = ?').get(receipt.sessionId, receipt.messageId)
        if (existing !== undefined) {
          if (existing.chat_id !== chatId) throw new Error('composer receipt belongs to a different chat')
          return rowToMessage(this.db.prepare('SELECT * FROM messages WHERE id = ?').get(existing.duet_message_id))
        }
      }
      this.db.prepare(`
        INSERT INTO messages (id, chat_id, sender, author, content, kind, metadata, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(messageId, chatId, sender, author, text, kind, JSON.stringify(storedMetadata), now)
      if (receipt !== undefined) this.db.prepare('INSERT INTO composer_receipts (session_id, message_id, chat_id, duet_message_id) VALUES (?, ?, ?, ?)').run(receipt.sessionId, receipt.messageId, chatId, messageId)
      for (const ref of attachments) {
        this.db.prepare(`
          INSERT OR IGNORE INTO attachments (id, message_id, chat_id, media_type, bytes, width, height, name, ref, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          ref.attachmentId, messageId, chatId, ref.mediaType,
          Number(ref.bytes) || 0, Number(ref.width) || 0, Number(ref.height) || 0,
          typeof ref.name === 'string' ? ref.name : null, JSON.stringify(ref), now,
        )
      }
      this.db.prepare(`UPDATE chats SET last_message_at = ?, updated_at = ? WHERE id = ?`).run(now, now, chatId)
      if (wake) {
        const project = this.project()
        for (const role of wakeTargets(chat.kind, sender)) {
          const targetChatId = role === 'coordinator' ? project.mainChatId : chatId
          this.db.prepare(`
            INSERT INTO events (target_chat_id, role, chat_id, message_id, reason, payload, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(targetChatId, role, chatId, messageId, wakeReason(chat.kind, sender, role), JSON.stringify(eventPayload), now)
        }
      }
      return rowToMessage(this.db.prepare(`SELECT * FROM messages WHERE id = ?`).get(messageId))
    })
    this.notify()
    return message
  }

  message(id) {
    return rowToMessage(this.db.prepare(`SELECT * FROM messages WHERE id = ?`).get(id))
  }

  /** One stored image reference by attachment id, or undefined. */
  attachment(id) {
    const row = this.db.prepare(`SELECT * FROM attachments WHERE id = ?`).get(String(id ?? ''))
    if (row === undefined) return undefined
    let ref
    try {
      ref = JSON.parse(row.ref)
    } catch {
      return undefined
    }
    if (ref === null || typeof ref !== 'object') return undefined
    return { id: row.id, messageId: row.message_id, chatId: row.chat_id, mediaType: row.media_type, ref }
  }

  /** The person message a thread replies to, or undefined. */
  threadRoot(chatId) {
    const chat = this.chat(chatId)
    if (chat?.kind !== 'thread' || chat.parentMessageId === null) return undefined
    return this.message(chat.parentMessageId)
  }

  /**
   * The copy of a person message already forwarded into this chat, if any.
   * Forwarding is by copy with the source id in metadata, so a repeated attach
   * points at the copy the person can already see instead of duplicating it.
   * @param {string} chatId
   * @param {string} sourceMessageId
   */
  forwardedMessage(chatId, sourceMessageId) {
    const source = String(sourceMessageId ?? '')
    if (source === '') return undefined
    const row = this.db.prepare(`
      SELECT * FROM messages
      WHERE chat_id = ? AND json_extract(
        CASE WHEN json_valid(metadata) THEN metadata ELSE '{}' END,
        '$.forwardedFrom'
      ) = ?
      ORDER BY seq ASC LIMIT 1
    `).get(chatId, source)
    return rowToMessage(row)
  }

  /**
   * @param {string} chatId
   * @param {{ limit?: number, beforeSeq?: number, afterSeq?: number }} [options]
   */
  messages(chatId, { limit = 200, beforeSeq, afterSeq } = {}) {
    const capped = Math.max(1, Math.min(Number(limit) || 200, 1000))
    let rows
    if (beforeSeq !== undefined) {
      rows = this.db.prepare(`SELECT * FROM messages WHERE chat_id = ? AND seq < ? ORDER BY seq DESC LIMIT ?`)
        .all(chatId, beforeSeq, capped)
      rows.reverse()
    } else if (afterSeq !== undefined) {
      rows = this.db.prepare(`SELECT * FROM messages WHERE chat_id = ? AND seq > ? ORDER BY seq ASC LIMIT ?`)
        .all(chatId, afterSeq, capped)
    } else {
      rows = this.db.prepare(`SELECT * FROM messages WHERE chat_id = ? ORDER BY seq DESC LIMIT ?`).all(chatId, capped)
      rows.reverse()
    }
    return rows.map(rowToMessage)
  }

  messageCount(chatId) {
    return this.db.prepare(`SELECT count(*) AS n FROM messages WHERE chat_id = ?`).get(chatId).n
  }

  /** Published replies the person can see; internal directives are not counted. */
  visibleMessageCount(chatId) {
    return this.db.prepare(`SELECT count(*) AS n FROM messages WHERE chat_id = ? AND kind != 'directive'`)
      .get(chatId).n
  }

  /** Published messages the person can see; internal directives are dropped. */
  visibleMessages(chatId, options) {
    return this.messages(chatId, options).filter(message => !isInternalMessage(message))
  }

  /**
   * Coordinator instructions to a thread's worker. They are internal traffic:
   * the wake carries them, reply counts and previews skip them, and the thread
   * page renders them as a muted note rather than a chat message. A worker's
   * `message_coordinator` directive is traffic in the other direction and
   * stays out of the person's page.
   */
  coordinatorNotes(chatId, options) {
    return this.messages(chatId, options).filter(message =>
      message.sender === 'coordinator' && message.kind === 'directive')
  }

  /** Latest message that is visible to the person, for thread previews. */
  lastVisibleMessage(chatId) {
    const rows = this.visibleMessages(chatId, { limit: 1 })
    return rows[0]
  }

  editMessage(messageId, content, { actor } = {}) {
    const message = this.message(messageId)
    if (message === undefined) throw new Error('that message does not exist')
    if (actor !== undefined) {
      const expected = message.sender === 'worker' ? 'worker' : message.sender === 'coordinator' ? 'coordinator' : 'human'
      if (actor !== expected) throw new Error('only the sender can edit a message')
    }
    const text = String(content ?? '')
    if (text.trim().length === 0) throw new Error('a message cannot be empty')
    this.db.prepare(`UPDATE messages SET content = ?, edited_at = ? WHERE id = ?`).run(text, Date.now(), messageId)
    this.notify()
    return this.message(messageId)
  }

  // -------------------------------------------------------------- reactions

  addReaction(messageId, emoji, actor) {
    if (this.message(messageId) === undefined) throw new Error('that message does not exist')
    this.db.prepare(`
      INSERT INTO reactions (message_id, emoji, actor, created_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(message_id, emoji, actor) DO NOTHING
    `).run(messageId, String(emoji), actor, Date.now())
    this.notify()
    return this.reactionsFor([messageId])[messageId] ?? []
  }

  removeReaction(messageId, emoji, actor) {
    this.db.prepare(`DELETE FROM reactions WHERE message_id = ? AND emoji = ? AND actor = ?`).run(messageId, String(emoji), actor)
    this.notify()
    return this.reactionsFor([messageId])[messageId] ?? []
  }

  /**
   * @param {string[]} messageIds
   * @returns {Record<string, { emoji: string, actors: string[] }[]>}
   */
  reactionsFor(messageIds) {
    const result = {}
    if (messageIds.length === 0) return result
    const placeholders = messageIds.map(() => '?').join(', ')
    const rows = this.db.prepare(`SELECT * FROM reactions WHERE message_id IN (${placeholders}) ORDER BY created_at ASC`).all(...messageIds)
    for (const row of rows) {
      const list = (result[row.message_id] ??= [])
      const existing = list.find(entry => entry.emoji === row.emoji)
      if (existing === undefined) list.push({ emoji: row.emoji, actors: [row.actor] })
      else existing.actors.push(row.actor)
    }
    return result
  }

  // ----------------------------------------------------------------- events

  /** Wakes waiting for one agent chat. */
  pendingEvents(targetChatId) {
    return this.db.prepare(`
      SELECT * FROM events WHERE target_chat_id = ? AND delivered_at IS NULL ORDER BY id ASC
    `).all(targetChatId).map(row => ({
      id: row.id,
      targetChatId: row.target_chat_id,
      role: row.role,
      chatId: row.chat_id,
      messageId: row.message_id ?? null,
      reason: row.reason,
      payload: parseJson(row.payload),
      createdAt: row.created_at,
    }))
  }

  pendingCount(targetChatId) {
    return this.db.prepare(`SELECT count(*) AS n FROM events WHERE target_chat_id = ? AND delivered_at IS NULL`).get(targetChatId).n
  }

  chatsWithPendingEvents() {
    return this.db.prepare(`
      SELECT DISTINCT target_chat_id AS chatId FROM events WHERE delivered_at IS NULL
    `).all().map(row => row.chatId)
  }

  /**
   * Claim the next batch of wakes for one agent. The lease keeps a crashed or
   * restarted delivery from losing events; an expired lease is claimable.
   * @param {string} targetChatId
   * @param {string} token
   * @param {{ leaseMs?: number, limit?: number }} [options]
   */
  claimEvents(targetChatId, token, { leaseMs = 120_000, limit = 40 } = {}) {
    const now = Date.now()
    return this.transaction(() => {
      const rows = this.db.prepare(`
        SELECT * FROM events
        WHERE target_chat_id = ? AND delivered_at IS NULL AND (claim_token IS NULL OR claimed_until < ?)
        ORDER BY id ASC LIMIT ?
      `).all(targetChatId, now, limit)
      if (rows.length === 0) return { token, events: [] }
      const placeholders = rows.map(() => '?').join(', ')
      this.db.prepare(`UPDATE events SET claim_token = ?, claimed_until = ? WHERE id IN (${placeholders})`)
        .run(token, now + leaseMs, ...rows.map(row => row.id))
      return {
        token,
        events: rows.map(row => ({
          id: row.id,
          targetChatId: row.target_chat_id,
          role: row.role,
          chatId: row.chat_id,
          messageId: row.message_id ?? null,
          reason: row.reason,
          payload: parseJson(row.payload),
          createdAt: row.created_at,
        })),
      }
    })
  }

  /**
   * Persist one wake that is not caused by a published message, such as a
   * thread start carrying the coordinator's instructions.
   * @param {{
   *   targetChatId: string,
   *   role: 'coordinator'|'worker',
   *   chatId: string,
   *   messageId?: string|null,
   *   reason: string,
   *   payload?: Record<string, unknown>,
   * }} input
   */
  enqueueEvent({ targetChatId, role, chatId, messageId = null, reason, payload = {} }) {
    const info = this.db.prepare(`
      INSERT INTO events (target_chat_id, role, chat_id, message_id, reason, payload, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(targetChatId, role, chatId, messageId, reason, JSON.stringify(payload), Date.now())
    return Number(info.lastInsertRowid)
  }

  markEventsDelivered(ids) {
    if (ids.length === 0) return
    const placeholders = ids.map(() => '?').join(', ')
    this.db.prepare(`UPDATE events SET delivered_at = ?, claim_token = NULL, claimed_until = NULL WHERE id IN (${placeholders})`)
      .run(Date.now(), ...ids)
  }

  releaseEvents(ids) {
    if (ids.length === 0) return
    const placeholders = ids.map(() => '?').join(', ')
    this.db.prepare(`UPDATE events SET claim_token = NULL, claimed_until = NULL WHERE id IN (${placeholders})`).run(...ids)
  }
}

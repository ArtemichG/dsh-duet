/**
 * The Client API of the Duet page: one authenticated POST route, owner-only
 * through the Connection service. The chat layer never exposes agent sessions.
 */

import { composerSessionId } from './composer-relay.js'

export const DUET_PATH = '/api/dsh-duet'

/** Attachment-admission failures the caller can correct, mapped to 400. */
const IMAGE_ADMISSION_CODES = new Set([
  'TOO_MANY_IMAGES', 'IMAGES_TOO_LARGE', 'UNSUPPORTED_IMAGE_TYPE',
  'INVALID_IMAGE_BASE64', 'INVALID_IMAGE', 'IMAGE_TYPE_MISMATCH',
  'IMAGE_TOO_LARGE', 'IMAGE_TOO_MANY_PIXELS', 'IMAGE_DIMENSION_TOO_LARGE',
])

/**
 * @param {import('@deepseek-ai/cordis').Context['connection']} connection
 * @param {import('./runtime.js').DuetRuntime} runtime
 */
export function mountDuetRoute(connection, runtime) {
  return connection.fetch.register({
    path: DUET_PATH,
    methods: ['POST', 'GET'],
    requestBody: 'buffered',
    async fetch(request) {
      // GET serves one stored image by id. The route is owner-only, so the
      // person's own page is the only caller; bytes were verified by the
      // attachment service when it stored them.
      if (request.method === 'GET') {
        const attachmentId = new URL(request.url).searchParams.get('attachment') ?? ''
        const record = runtime.store.attachment(attachmentId)
        const service = typeof runtime.attachmentService === 'function' ? runtime.attachmentService() : undefined
        if (record === undefined || service === undefined) return new Response('not found', { status: 404 })
        try {
          const stored = await service.readImage(record.ref)
          return new Response(stored.data, {
            status: 200,
            headers: {
              'content-type': stored.ref.mediaType,
              'content-length': String(stored.data.byteLength),
              'cache-control': 'private, max-age=31536000, immutable',
            },
          })
        } catch {
          return new Response('not found', { status: 404 })
        }
      }
      let payload
      try {
        payload = await request.json()
      } catch {
        return Response.json({ error: 'Invalid JSON request' }, { status: 400 })
      }
      try {
        switch (payload?.action) {
          case 'state':
            return Response.json(runtime.snapshot())
          case 'chat': {
            const chatId = String(payload.chatId ?? '')
            const page = runtime.chatPage(chatId)
            if (page === undefined) return Response.json({ error: 'Chat not found' }, { status: 404 })
            return Response.json(page)
          }
          case 'composer-session': {
            const chatId = String(payload.chatId ?? '')
            if (runtime.store.chat(chatId) === undefined) return Response.json({ error: 'Chat not found' }, { status: 404 })
            return Response.json({ sessionId: composerSessionId(chatId), cwd: runtime.folder })
          }
          case 'send': {
            const chatId = String(payload.chatId ?? '')
            const message = await runtime.sendHumanMessage(chatId, payload.content, {
              attachments: Array.isArray(payload.attachments) ? payload.attachments : [],
            })
            return Response.json({ message: { id: message.id, seq: message.seq, at: message.createdAt } })
          }
          case 'decision': {
            const chatId = String(payload.chatId ?? '')
            const messageId = String(payload.messageId ?? '')
            const option = String(payload.option ?? '')
            const decision = runtime.store.message(messageId)
            if (decision?.kind !== 'decision') return Response.json({ error: 'Decision not found' }, { status: 404 })
            const labels = (decision.metadata?.options ?? []).map(entry => entry?.label).filter(label => typeof label === 'string')
            if (!labels.includes(option)) return Response.json({ error: 'Unknown option' }, { status: 400 })
            const message = await runtime.sendHumanMessage(chatId, option, {
              kind: 'decision-choice',
              metadata: { decisionId: messageId, option },
            })
            return Response.json({ message: { id: message.id, seq: message.seq, at: message.createdAt } })
          }
          case 'stop': {
            const chatId = String(payload.chatId ?? '')
            return Response.json(runtime.stopChat(chatId))
          }
          case 'model-catalog':
            return Response.json({ catalog: await runtime.modelCatalog() })
          case 'permission-catalog':
            return Response.json({ catalog: runtime.permissionCatalog() })
          case 'set-model': {
            const chatId = String(payload.chatId ?? '')
            return Response.json({ settings: await runtime.setChatModel(chatId, payload.selection) })
          }
          case 'set-permission': {
            const chatId = String(payload.chatId ?? '')
            return Response.json({ settings: runtime.setChatPermission(chatId, payload.permission) })
          }
          case 'set-plan': {
            const chatId = String(payload.chatId ?? '')
            return Response.json({ settings: runtime.setChatPlan(chatId, payload.plan) })
          }
          case 'diagnose':
            return Response.json(runtime.diagnose())
          default:
            return Response.json({ error: 'Unknown action' }, { status: 400 })
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const attachmentCode = typeof error?.code === 'string' ? error.code : ''
        const rejected = /does not exist|cannot be empty|longer than|needs|only available|not a participant|is only available/.test(message)
          || IMAGE_ADMISSION_CODES.has(attachmentCode)
          || /image attachments are not available/.test(message)
        const status = typeof error?.status === 'number' ? error.status : rejected ? 400 : 500
        return Response.json({ error: message }, { status })
      }
    },
  })
}

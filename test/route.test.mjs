import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mountDuetRoute, DUET_PATH } from '../lib/route.js'

function mount(runtime) {
  let registered
  const connection = {
    fetch: {
      register(route) {
        registered = route
        return () => {}
      },
    },
  }
  mountDuetRoute(connection, runtime)
  assert.equal(registered.path, DUET_PATH)
  assert.deepEqual([...registered.methods].sort(), ['GET', 'POST'])
  return registered
}

function imageRuntime({ send, readImage } = {}) {
  const ref = { attachmentId: 'att_1', mediaType: 'image/png', bytes: 3, width: 1, height: 1, name: 'shot.png' }
  const runtime = {
    store: {
      attachment: id => (id === 'att_1' ? { id, messageId: 'cmsg_1', chatId: 'chat_project', mediaType: 'image/png', ref } : undefined),
    },
    attachmentService: () => ({ readImage: readImage ?? (async supplied => ({ ref: supplied, data: new TextEncoder().encode('PNG') })) }),
    sendHumanMessage: send ?? (async () => ({ id: 'cmsg_2', seq: 2, createdAt: 1 })),
  }
  return runtime
}

test('GET serves one stored attachment through the owner-only route', async () => {
  const route = mount(imageRuntime())
  const response = await route.fetch(new Request(`http://dsh.internal${DUET_PATH}?attachment=att_1`, { method: 'GET' }))
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'image/png')
  assert.equal(await response.text(), 'PNG')
  const missing = await route.fetch(new Request(`http://dsh.internal${DUET_PATH}?attachment=att_missing`, { method: 'GET' }))
  assert.equal(missing.status, 404)
})

test('POST send carries the encoded images to the runtime', async () => {
  let captured
  const route = mount(imageRuntime({
    send: async (chatId, content, options) => {
      captured = { chatId, content, options }
      return { id: 'cmsg_2', seq: 2, createdAt: 1 }
    },
  }))
  const attachments = [{ mediaType: 'image/png', data: 'eA==', name: 'shot.png' }]
  const response = await route.fetch(new Request(`http://dsh.internal${DUET_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'send', chatId: 'chat_project', content: 'look', attachments }),
  }))
  assert.equal(response.status, 200)
  assert.equal(captured.chatId, 'chat_project')
  assert.equal(captured.content, 'look')
  assert.deepEqual(captured.options.attachments, attachments)
})

test('image admission failures answer 400', async () => {
  const route = mount(imageRuntime({
    send: async () => {
      const error = new Error('Image batch exceeds the configured image-count limit.')
      error.code = 'TOO_MANY_IMAGES'
      throw error
    },
  }))
  const response = await route.fetch(new Request(`http://dsh.internal${DUET_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'send', chatId: 'chat_project', content: 'x', attachments: [] }),
  }))
  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /image-count limit/)
})

test('POST stop reaches the runtime stop action', async () => {
  let captured
  const route = mount({
    stopChat(chatId) {
      captured = chatId
      return { stopped: true }
    },
  })
  const response = await route.fetch(new Request(`http://dsh.internal${DUET_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'stop', chatId: 'chat_project' }),
  }))
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { stopped: true })
  assert.equal(captured, 'chat_project')
})

test('POST settings actions reach the runtime and return the effective view', async () => {
  const calls = []
  const settings = { model: { provider: 'deepseek', model: 'deepseek-v4.1' }, permission: 'workspace-write', plan: { active: true }, context: null }
  const route = mount({
    async modelCatalog() { return { groups: [] } },
    permissionCatalog() { return { options: [], defaultPreset: 'workspace-write' } },
    async setChatModel(chatId, selection) {
      calls.push(['model', chatId, selection])
      return settings
    },
    setChatPermission(chatId, permission) {
      calls.push(['permission', chatId, permission])
      return settings
    },
    setChatPlan(chatId, plan) {
      calls.push(['plan', chatId, plan])
      return settings
    },
  })
  const post = body => route.fetch(new Request(`http://dsh.internal${DUET_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))

  const model = await post({ action: 'set-model', chatId: 'chat_project', selection: { provider: 'deepseek', model: 'deepseek-v4.1' } })
  assert.deepEqual(await model.json(), { settings })
  assert.deepEqual(calls[0], ['model', 'chat_project', { provider: 'deepseek', model: 'deepseek-v4.1' }])

  const permission = await post({ action: 'set-permission', chatId: 'chat_project', permission: 'danger-full-access' })
  assert.deepEqual(await permission.json(), { settings })
  assert.deepEqual(calls[1], ['permission', 'chat_project', 'danger-full-access'])

  const plan = await post({ action: 'set-plan', chatId: 'chat_project', plan: false })
  assert.deepEqual(await plan.json(), { settings })
  assert.deepEqual(calls[2], ['plan', 'chat_project', false])

  assert.deepEqual(await (await post({ action: 'model-catalog' })).json(), { catalog: { groups: [] } })
  assert.deepEqual(await (await post({ action: 'permission-catalog' })).json(), {
    catalog: { options: [], defaultPreset: 'workspace-write' },
  })
})

test('a settings refusal keeps its 400 status', async () => {
  const route = mount({
    async setChatModel() {
      const error = new Error('that model is not available')
      error.status = 400
      throw error
    },
  })
  const response = await route.fetch(new Request(`http://dsh.internal${DUET_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'set-model', chatId: 'chat_project', selection: {} }),
  }))
  assert.equal(response.status, 400)
  assert.match((await response.json()).error, /not available/)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openStore, PROJECT_CHAT_ID } from '../lib/store.js'
import { DuetRuntime } from '../lib/runtime.js'
import { createToolRegistrar } from '../lib/tools.js'

function fakeCtx(services = {}) {
  const live = new Map()
  const followups = []
  const cancels = []
  const creations = []
  const modelSelections = []
  const agents = {
    get: id => live.get(id),
    async create(options) {
      const { sessionId, setup } = options
      creations.push(options)
      let currentModel = null
      const agent = {
        id: sessionId,
        session: { id: sessionId },
        status: 'idle',
        followup(message) {
          followups.push({ sessionId, message })
        },
        cancel(cause, cancelOptions) {
          cancels.push({ sessionId, cause, options: cancelOptions })
        },
        model: {
          current: () => currentModel,
          select(selection) {
            currentModel = selection
            modelSelections.push({ sessionId, selection })
          },
        },
      }
      setup({ tools: { register() {} }, systemPrompt: { section() {}, context() {} } }, agent)
      live.set(sessionId, agent)
      return { agent, dispose: async () => live.delete(sessionId) }
    },
    async resume() {
      throw new Error('resume is not expected in this test')
    },
  }
  return {
    ctx: {
      agents,
      get: key => services[key],
      on: () => () => {},
      logger: { warn() {} },
    },
    followups,
    cancels,
    creations,
    modelSelections,
  }
}

async function withRuntime(run, services = {}, options = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'duet-runtime-'))
  const store = openStore(join(directory, 'duet.sqlite'))
  const { ctx, followups, cancels, creations, modelSelections } = fakeCtx(services)
  const runtime = new DuetRuntime({
    ctx,
    store,
    prompts: { coordinator: 'coordinator', worker: 'worker' },
    folder: join(directory, 'workspace'),
    personName: 'dana',
    agentPreset: options.agentPreset,
    createUserMessage: input => input,
    registerTools: () => {},
    logger: { warn() {} },
  })
  runtime.start()
  try {
    await run({ runtime, store, followups, cancels, creations, modelSelections, ctx })
  } finally {
    await flush()
    await flush()
    await runtime.dispose()
    store.close()
    rmSync(directory, { recursive: true, force: true })
  }
}

const flush = () => new Promise(resolve => setImmediate(resolve))

test('native composer delivery is idempotent and rejects unsupported files', async () => withRuntime(async ({ runtime, store }) => {
  const msg = { id: 'm1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'hello' }] }
  const a = await runtime.sendComposerMessage(PROJECT_CHAT_ID, 'input-1', msg)
  const b = await runtime.sendComposerMessage(PROJECT_CHAT_ID, 'input-1', msg)
  assert.equal(a.id, b.id)
  assert.equal(store.messages(PROJECT_CHAT_ID).length, 1)
  await assert.rejects(runtime.sendComposerMessage(PROJECT_CHAT_ID, 'input-1', { ...msg, id: 'm2', content: [{ type: 'file' }] }), /not yet supported/)
  assert.equal(store.messages(PROJECT_CHAT_ID).length, 1)
}))

test('starting a thread makes it a reply line under the person message', async () => withRuntime(async ({ runtime, store, followups }) => {
  const root = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'The export button is broken.')
  const { thread } = runtime.createThread({
    title: 'Fix export button',
    instructions: 'Start with the Safari path.',
    messageId: root.id,
  })
  await flush()

  assert.equal(thread.parentMessageId, root.id)
  assert.equal(store.messages(thread.id).length, 0, 'the thread has no coordinator acknowledgement message')
  assert.deepEqual(store.visibleMessages(thread.id), [])
  assert.equal(store.messages(PROJECT_CHAT_ID).length, 1, 'no thread card is posted in the project chat')
  const threadWakes = followups.filter(entry => entry.message.content[0].text.includes('<wake reason="thread-start"'))
  assert.equal(threadWakes.length, 1, 'the worker got its first wake')
  const wake = threadWakes[0].message.content[0].text
  assert.match(wake, new RegExp(`<cited author="user" id="${root.id}">The export button is broken\\.</cited>`))
  assert.match(wake, /<note>Start with the Safari path\.<\/note>/)

  const page = runtime.chatPage(thread.id)
  assert.deepEqual(page.messages.map(message => message.id), [root.id])
  assert.equal(page.messages[0].threadRoot, true)
}))

test('coordinator instructions to a thread stay internal and surface as notes', async () => withRuntime(async ({ runtime, store }) => {
  const root = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Can you look at the export?')
  const { thread } = runtime.createThread({ title: 'Fix export', instructions: 'Investigate.', messageId: root.id })
  await flush()

  runtime.messageThread(thread.id, 'Start with the dialog.')
  await flush()

  const stored = store.messages(thread.id)
  assert.equal(stored.length, 1)
  assert.equal(stored[0].kind, 'directive')
  assert.deepEqual(store.visibleMessages(thread.id), [])
  const page = runtime.chatPage(thread.id)
  assert.deepEqual(page.messages.map(message => message.id), [root.id])
  assert.deepEqual(page.coordinatorNotes.map(message => message.content), ['Start with the dialog.'])

  const snapshot = runtime.snapshot()
  const entry = snapshot.threads.find(item => item.chatId === thread.id)
  assert.equal(entry.lastMessage, null)
  assert.equal(entry.parentMessageId, root.id)
}))

test('a thread starts only on a person message in the project chat', async () => withRuntime(async ({ runtime, store }) => {
  const root = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Root ask')
  const coordinatorMessage = runtime.postAsCoordinator(PROJECT_CHAT_ID, 'Not a root', { wake: false })
  assert.throws(() => runtime.createThread({ title: 'Bad', instructions: 'x', messageId: coordinatorMessage.id }), /message from the person/)
  const { thread } = runtime.createThread({ title: 'Good', instructions: 'x', messageId: root.id })
  assert.throws(() => runtime.createThread({ title: 'Bad', instructions: 'x', messageId: 'cmsg_missing' }), /person message/)
  assert.throws(() => runtime.createThread({ title: 'Bad', instructions: 'x', messageId: store.messages(thread.id)[0]?.id ?? 'cmsg_none' }), /person message|project chat/)
  await flush()
}))

test('start_thread takes the person message id and creates an anchored thread', async () => withRuntime(async ({ runtime, store }) => {
  store.bindAgent(PROJECT_CHAT_ID, 'coordinator', 'session-coordinator', { hidden: true })
  const root = store.postMessage({ chatId: PROJECT_CHAT_ID, sender: 'human', author: 'dana', content: 'Please fix the export.', wake: false })
  const tools = {}
  const register = createToolRegistrar(spec => spec)
  register(
    { tools: { register: definition => { tools[definition.name] = definition } } },
    runtime,
    { role: 'coordinator', chatId: PROJECT_CHAT_ID, sessionId: 'session-coordinator' },
  )
  const exec = { agent: { id: 'session-coordinator' } }

  assert.equal(tools.start_thread.parameters.message_id.required, true)
  assert.equal('project_ack' in tools.start_thread.parameters, false)
  assert.equal('thread_ack' in tools.start_thread.parameters, false)

  const result = await tools.start_thread.execute({
    title: 'Fix export button',
    instructions: 'Fix it.',
    message_id: root.id,
  }, exec)
  await flush()

  const chat = store.chat(result.chat)
  assert.equal(result.root, root.id)
  assert.equal(chat.parentMessageId, root.id)
  assert.equal(store.messages(chat.id).length, 0)
  assert.equal(store.messages(PROJECT_CHAT_ID).length, 1)

  const sent = await tools.message_thread.execute({ thread_id: result.thread, message: 'Check Safari.' }, exec)
  assert.equal(store.message(sent.message).kind, 'directive')
  assert.equal(runtime.chatPage(chat.id).messages.length, 1)
}))

test('the snapshot carries the default DSH model, or null without the service', async () => withRuntime(async ({ runtime, ctx }) => {
  ctx.get = key => key === 'agentDefaultModel'
    ? { currentSelection: () => ({ provider: 'deepseek', model: 'deepseek-v4.1', reasoningEffort: 'high' }) }
    : undefined
  assert.deepEqual(runtime.snapshot().model, {
    provider: 'deepseek', model: 'deepseek-v4.1', reasoningEffort: 'high',
  })
  ctx.get = () => undefined
  assert.equal(runtime.snapshot().model, null)
}))



test('a person image travels into the wake as an image content block', async () => withRuntime(async ({ runtime, ctx, followups }) => {
  const limits = {
    maxImageBytes: 1024, maxImagesPerMessage: 2, maxMessageImageBytes: 4096,
    maxImagePixels: 1_000_000, maxImageDimension: 1000, mediaTypes: ['image/png'],
  }
  ctx.get = key => key === 'attachments'
    ? {
      imageLimits: limits,
      async saveImages(inputs) {
        return inputs.map((input, index) => ({
          attachmentId: `att_${index}`, mediaType: input.mediaType, bytes: input.data.byteLength,
          width: 4, height: 4, name: input.name,
        }))
      },
    }
    : undefined
  const message = await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'look at this', {
    attachments: [{ mediaType: 'image/png', data: Buffer.from('abc').toString('base64'), name: 'shot.png' }],
  })
  assert.equal(message.metadata.attachments[0].attachmentId, 'att_0')
  await flush()
  const wake = followups.at(-1)?.message
  assert.equal(wake.content[0].type, 'text')
  assert.deepEqual(wake.content[1], {
    type: 'image',
    attachment: { attachmentId: 'att_0', mediaType: 'image/png', bytes: 3, width: 4, height: 4, name: 'shot.png' },
  })
  assert.deepEqual(runtime.snapshot().limits, {
    maxImageBytes: 1024, maxImagesPerMessage: 2, maxMessageImageBytes: 4096, mediaTypes: ['image/png'],
  })
}))

test('stop cancels the live agent turn and keeps the delivered wake in its inbox', async () => withRuntime(async ({ runtime, cancels }) => {
  assert.deepEqual(runtime.stopChat(PROJECT_CHAT_ID), { stopped: false }, 'no agent is live before the first turn')
  await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Start with the export button.')
  await flush()
  assert.equal(runtime.snapshot().capabilities.stop, true)
  assert.deepEqual(runtime.stopChat(PROJECT_CHAT_ID), { stopped: true })
  assert.equal(cancels.length, 1)
  assert.deepEqual(cancels[0].cause, { kind: 'user' })
  assert.deepEqual(cancels[0].options, { keepInbox: true })
  assert.equal(typeof cancels[0].sessionId, 'string')
  assert.throws(() => runtime.stopChat('chat_missing'), /does not exist/)
}))

function nativeServices() {
  const calls = { permission: [], plan: [] }
  let permission = 'workspace-write'
  let plan = false
  const permissionPresets = {
    names: ['workspace-write', 'danger-full-access'],
    defaultPreset: 'workspace-write',
    catalog: () => ({
      options: [
        { value: 'workspace-write', name: 'Workspace write' },
        { value: 'danger-full-access', name: 'Full access' },
      ],
      defaultPreset: 'workspace-write',
    }),
    current: () => permission,
    set: (session, name) => {
      permission = name
      calls.permission.push({ session, name })
    },
  }
  const planMode = {
    get: () => ({ active: plan }),
    set: (agent, active) => {
      plan = active
      calls.plan.push({ agent: agent.id, active })
    },
  }
  const tokenMeter = {
    contextPressure: () => ({ projectedTokens: 500, contextWindow: 1000 }),
  }
  const sessionProjections = {
    snapshot: () => ({ values: { contextBreakdown: { systemTokens: 100, toolsTokens: 50, messageTokens: 350 } } }),
  }
  const llm = {
    listProviders: () => [{ id: 'deepseek', name: 'DeepSeek' }],
    listModels: async () => [{ id: 'deepseek-v4.1', name: 'DeepSeek V4.1' }],
    resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'high', name: 'High' }] } }),
  }
  return { services: { permissionPresets, planMode, tokenMeter, sessionProjections, llm }, calls }
}

test('per-chat model, permission, plan and context are native-session backed', async () => {
  const native = nativeServices()
  await withRuntime(async ({ runtime, creations, modelSelections }) => {
    assert.deepEqual(runtime.snapshot().capabilities, {
      stop: true, model: true, permission: true, plan: true, context: true,
    })
    const model = { provider: 'deepseek', model: 'deepseek-v4.1', reasoningEffort: 'high' }
    const stored = await runtime.setChatModel(PROJECT_CHAT_ID, model)
    assert.deepEqual(stored.model, model)
    assert.deepEqual(runtime.readChatSettings(PROJECT_CHAT_ID).model, model)
    const before = runtime.chatPage(PROJECT_CHAT_ID)
    assert.deepEqual(before.settings.model, model)
    assert.equal(before.settings.context, null, 'no context without a live agent')

    await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Start with the export.')
    await flush()
    assert.deepEqual(creations[0].agentOptions, model, 'a new agent starts on the stored model')
    assert.equal(modelSelections.length, 1)
    assert.deepEqual(modelSelections[0].selection, model)

    const permission = runtime.setChatPermission(PROJECT_CHAT_ID, 'danger-full-access')
    assert.equal(permission.permission, 'danger-full-access')
    assert.equal(native.calls.permission.length, 1)
    assert.equal(native.calls.permission[0].name, 'danger-full-access')

    const plan = runtime.setChatPlan(PROJECT_CHAT_ID, true)
    assert.equal(plan.plan.active, true)
    assert.equal(native.calls.plan.length, 1)
    assert.equal(native.calls.plan[0].active, true)

    const page = runtime.chatPage(PROJECT_CHAT_ID)
    assert.equal(page.settings.permission, 'danger-full-access')
    assert.equal(page.settings.plan.active, true)
    assert.deepEqual(page.settings.context, {
      pressure: { projectedTokens: 500, contextWindow: 1000 },
      breakdown: { systemTokens: 100, toolsTokens: 50, messageTokens: 350 },
    })

    const catalog = await runtime.modelCatalog()
    assert.equal(catalog.groups[0].id, 'deepseek')
    assert.equal(catalog.groups[0].models[0].reasoning.efforts[0].id, 'high')
    assert.equal(runtime.permissionCatalog().defaultPreset, 'workspace-write')
  }, native.services)
})

test('settings actions reject unknown values and unavailable native services', async () => {
  const native = nativeServices()
  await withRuntime(async ({ runtime }) => {
    await assert.rejects(
      runtime.setChatModel(PROJECT_CHAT_ID, { provider: 'nope', model: 'missing' }),
      error => error.status === 400,
    )
    assert.throws(() => runtime.setChatPermission(PROJECT_CHAT_ID, 'unknown'), error => error.status === 400)
    assert.throws(() => runtime.setChatPlan(PROJECT_CHAT_ID, 'yes'), error => error.status === 400)
  }, native.services)

  await withRuntime(async ({ runtime }) => {
    assert.deepEqual(runtime.snapshot().capabilities, {
      stop: true, model: false, permission: false, plan: false, context: false,
    })
    assert.throws(() => runtime.setChatPermission(PROJECT_CHAT_ID, 'workspace-write'), /not available/)
    assert.throws(() => runtime.setChatPlan(PROJECT_CHAT_ID, true), /not available/)
    await assert.rejects(
      runtime.setChatModel(PROJECT_CHAT_ID, { provider: 'deepseek', model: 'deepseek-v4.1' }),
      error => error.status === 400,
    )
  })
})

function presetService(ids = ['standard', 'ptc']) {
  const mounts = []
  let composed = 'standard'
  return {
    mounts,
    service: {
      defaultId: 'standard',
      presetForSession: () => composed,
      list: async () => ids.map(id => ({ id })),
      async mount(_ctx, id) {
        mounts.push(id)
        composed = id
      },
      composedPreset: () => composed,
    },
  }
}

test('a configured agent preset is applied to workers for plugin-provided tools', async () => {
  const presets = presetService()
  await withRuntime(async ({ runtime, creations }) => {
    assert.equal(runtime.agentPreset, 'ptc')
    await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Start with the export.')
    await flush()
    assert.equal(creations[0].meta.agentPreset, 'ptc', 'the session records the PTC preset')
    assert.ok(presets.mounts.includes('ptc'), 'the agent context mounts the PTC preset')
  }, { agentPresets: presets.service }, { agentPreset: 'ptc' })
})

test('an unavailable configured preset falls back to the DSH default', async () => {
  const presets = presetService(['standard'])
  await withRuntime(async ({ runtime, creations }) => {
    await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Start.')
    await flush()
    assert.equal(creations[0].meta.agentPreset, 'standard')
    assert.deepEqual(presets.mounts, ['standard'])
  }, { agentPresets: presets.service }, { agentPreset: 'missing' })
})

test('without a configured preset Duet keeps the normal session preset', async () => {
  const presets = presetService()
  await withRuntime(async ({ runtime, creations }) => {
    await runtime.sendHumanMessage(PROJECT_CHAT_ID, 'Start.')
    await flush()
    assert.equal(creations[0].meta.agentPreset, 'standard')
    assert.deepEqual(presets.mounts, ['standard'])
  }, { agentPresets: presets.service })
})

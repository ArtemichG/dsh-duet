/**
 * dsh-duet — a persistent project for DeepSeek Harness.
 *
 * The left sidebar gains one permanent entry, Duet. Its page is the project
 * chat with the Coordinator, and the column beside it lists the project's
 * worker threads. Chats and messages are a durable layer of their own; the
 * Coordinator and each Worker are native DSH agent sessions bound to a chat,
 * woken by durable events, and allowed to reach people only through the
 * communication tools their prompts describe.
 */

import { existsSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, userInfo } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openStore } from './store.js'
import { DuetRuntime } from './runtime.js'
import { createToolRegistrar } from './tools.js'
import { loadPrompts } from './prompts.js'
import { mountDuetRoute } from './route.js'
import { createComposerRelay } from './composer-relay.js'

/** The running CLI package directory. Desktop does not export it to plugins. */
function dshInstallDir() {
  if (process.env.DSH_INSTALL_DIR) return process.env.DSH_INSTALL_DIR
  const resources = process.resourcesPath
  const candidates = resources === undefined ? [] : [
    join(resources, 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh'),
    join(resources, 'app', 'dsh', 'node_modules', '@deepseek-ai', 'dsh'),
  ]
  const found = candidates.find(candidate => existsSync(join(candidate, 'package.json')))
  if (found !== undefined) return found
  const modules = resources === undefined ? '' : join(resources, 'app.asar', 'dsh', 'node_modules', '@deepseek-ai')
  const listed = existsSync(modules) ? readdirSync(modules).slice(0, 12).join(', ') : 'none'
  throw new Error(`DeepSeek Harness installation was not found (resources: ${resources ?? 'unset'}; packages: ${listed})`)
}

const installed = createRequire(pathToFileURL(join(dshInstallDir(), 'package.json')))
const { defineTool } = await import(pathToFileURL(installed.resolve('@deepseek-ai/dsh-tools')).href)
const { default: z } = await import(pathToFileURL(installed.resolve('@deepseek-ai/schemastery')).href)
const { createUserMessage } = await import(pathToFileURL(join(dirname(installed.resolve('@deepseek-ai/dsh-llm/package.json')), 'lib', 'index.js')).href)

const registerTools = createToolRegistrar(defineTool)

export const name = 'dsh-duet'
export const inject = ['agents', 'tools', 'systemPrompt', 'connection', 'llm']

export const Config = z.object({
  stateFile: z.string().default(''),
  folder: z.string().default(''),
  personName: z.string().default(''),
  // Agent preset for Coordinator/Worker sessions. Empty inherits the DSH
  // default; `ptc` is the preset normal sessions use for plugin/PTC tools
  // such as Computer Use. The session stays origin=subagent either way.
  agentPreset: z.string().default(''),
})

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ stateFile?: string, folder?: string, personName?: string }} config
 */
export function apply(ctx, config = {}) {
  const home = process.env.DSH_HOME ?? join(homedir(), '.dsh')
  const stateFile = config.stateFile?.trim() || join(home, 'state', 'duet', 'duet.sqlite')
  const folder = config.folder?.trim() || join(home, 'duet', 'workspace')
  let personName = config.personName?.trim()
  if (personName === undefined || personName.length === 0) {
    try {
      personName = userInfo().username
    } catch {
      personName = 'You'
    }
  }
  const store = openStore(stateFile)
  const runtime = new DuetRuntime({
    ctx,
    store,
    prompts: loadPrompts(),
    folder,
    personName,
    agentPreset: config.agentPreset,
    createUserMessage,
    registerTools,
    logger: {
      warn: message => {
        if (typeof ctx.logger?.warn === 'function') ctx.logger.warn(`dsh-duet: ${message}`)
        else console.warn(`dsh-duet: ${message}`)
      },
    },
  })

  const relay = createComposerRelay(runtime)
  ctx.on('llm/stream', (options, next) => relay.stream(options, next))
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'duet_composer_relay',
    description: 'Deliver a committed Duet composer message to its Duet chat.',
    parameters: { messageIds: { type: 'array', items: { type: 'string' }, required: true, description: 'Ordered committed user message identifiers.' } },
    output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: value }] },
    execute: ({ messageIds }, exec) => relay.deliver(messageIds, exec.agent),
  }), { when: ({ agent }) => relay.chatOf(agent?.id) !== undefined }), 'dsh-duet: composer relay')

  ctx.effect(() => {
    runtime.start()
    const unsubscribe = mountDuetRoute(ctx.connection, runtime)
    return () => {
      try {
        unsubscribe?.()
      } catch {
        /* route may already be gone */
      }
      void runtime.dispose().finally(() => store.close())
    }
  }, 'dsh-duet: runtime')
}

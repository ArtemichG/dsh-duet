import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createFakeReact, loadClientModule, expand, findElement, findAll,
} from '../../dsh-composer/test/fake-react.mjs'

/**
 * The transcript's two shapes are a visual contract the person asked for: the
 * person's own messages are trailing speech bubbles, while the coordinator's
 * and the workers' replies stay plain full-width chat rows. There is no browser
 * automation here, so these probes render the real MessageItem with the same
 * synchronous React harness the composer tests use and pin the DOM the styles
 * hook into: the bubble wrapper, the byline-free human row, the plain agent
 * row, and the fallback surface that reads the --ccd-* theme tokens.
 */
const react = createFakeReact()

function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  let loaded
  const window = { __ModuleLoader__: { load(spec) { loaded = spec } } }
  const patched = source.replace(
    '    return {\n      inject:',
    '    return {\n      __messageItem: MessageItem,\n      __locales: locales,\n      __style: STYLE_TEXT,\n      inject:',
  )
  const requireModule = id => {
    if (id === 'react') return react
    throw new Error(`unexpected require: ${id}`)
  }
  new Function('window', 'require', patched)(window, requireModule)
  assert.notEqual(loaded, undefined, 'client.js registers a module factory')
  return { module: loaded.factory(requireModule), source }
}

const { module, source } = loadClient()
const { __messageItem: MessageItem, __locales: locales, __style: style } = module
const t = (key, params) => (locales.ru[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => params?.[name] ?? match)

const byClass = name => element => element.props?.className === name
const byBubble = element => element.props?.['data-duet-bubble'] === ''

function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node.type === 'symbol') return textOf(node.props?.children)
  return textOf(node.props?.children)
}

function messageOf(overrides = {}) {
  return {
    id: 'cmsg_1',
    chatId: 'chat_project',
    sender: 'human',
    author: 'Аня',
    content: 'Почини экспорт.',
    kind: 'message',
    metadata: {},
    createdAt: 1_700_000_000_000,
    editedAt: null,
    reactions: [],
    ...overrides,
  }
}

function render(message, overrides = {}) {
  return expand(MessageItem({
    message,
    previous: undefined,
    t,
    personName: 'Аня',
    onOpenThread: () => {},
    onChoose: () => {},
    disabled: false,
    threads: undefined,
    ...overrides,
  }))
}

function bubbleOf(tree) {
  return findElement(tree, byBubble)
}

function ruleOf(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = style.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))
  assert.notEqual(match, null, `the stylesheet defines ${selector}`)
  return match[1]
}

test('the person message renders as a trailing speech bubble without a byline', () => {
  const tree = render(messageOf())
  const row = findElement(tree, element => element.props?.['data-duet-message'] === '')
  assert.notEqual(row, undefined)
  assert.match(row.props.className, /dsh-duet-message--human/)
  assert.equal(row.props['data-sender'], 'human')

  const bubble = bubbleOf(tree)
  assert.notEqual(bubble, undefined)
  assert.equal(bubble.props.className, 'dsh-duet-message-bubble')
  assert.equal(bubble.props['data-message-bubble'], '', 'the theme always styles [data-message-bubble] surfaces')
  assert.match(textOf(bubble), /Почини экспорт\./)

  // No avatar and no author line: the bubble itself tells the sender apart,
  // exactly like the reference conversation.
  assert.doesNotMatch(textOf(tree), /Аня/)
  assert.doesNotMatch(textOf(tree), new RegExp(t('message.you')))
  assert.equal(findElement(tree, element => element.props?.['aria-hidden'] === true), undefined)
  assert.match(source, /className: 'dsh-duet-message-bubble'/)
})

test('coordinator and worker replies stay plain chat messages, never bubbles', () => {
  const coordinator = render(messageOf({
    id: 'cmsg_2',
    sender: 'coordinator',
    author: 'coordinator',
    content: 'Запускаю тред.',
  }))
  assert.equal(bubbleOf(coordinator), undefined)
  const coordinatorRow = findElement(coordinator, element => element.props?.['data-duet-message'] === '')
  assert.match(coordinatorRow.props.className, /dsh-duet-message--agent/)
  assert.equal(coordinatorRow.props['data-sender'], 'coordinator')
  assert.match(textOf(coordinator), new RegExp(t('message.coordinator')))
  assert.match(textOf(coordinator), /Запускаю тред\./)

  const worker = render(messageOf({
    id: 'cmsg_3',
    chatId: 'chat_thread',
    sender: 'worker',
    author: 'worker',
    content: 'Готово.',
  }))
  assert.equal(bubbleOf(worker), undefined)
  assert.match(textOf(worker), new RegExp(t('message.worker')))
  assert.match(textOf(worker), /Готово\./)

  // The bubble rule hangs off the human row class only, so an agent message
  // can never inherit the trailing bubble geometry.
  assert.match(ruleOf('.dsh-duet-message--human'), /align-items: flex-end/)
  assert.match(ruleOf('.dsh-duet-message-bubble'), /border-radius: 16px/)
})

test('markdown and images stay inside the person bubble', () => {
  const tree = render(messageOf({
    content: 'Смотри **рендер**:\n\n```js\nconst x = 1\n```',
    metadata: {
      attachments: [{
        attachmentId: 'att_1', mediaType: 'image/png', bytes: 3, width: 4, height: 4, name: 'shot.png',
      }],
    },
  }))
  const bubble = bubbleOf(tree)
  assert.notEqual(bubble, undefined)
  const strong = findElement(bubble, element => element.type === 'strong')
  assert.equal(textOf(strong), 'рендер')
  assert.equal(findAll(bubble, element => element.type === 'pre').length, 1)
  const image = findElement(bubble, element => element.type === 'img')
  assert.equal(image.props.src, 'api/dsh-duet?attachment=att_1')
  assert.equal(findAll(tree, element => element.type === 'img').length, 1, 'the image lives in the bubble, not beside it')
})

test('a thread root keeps its label and thread chips around the bubble', () => {
  let opened = 0
  const tree = render(messageOf({ threadRoot: true }), {
    threads: [{ chatId: 'chat_1', title: 'Fix export', replies: 2, agent: { status: 'idle' } }],
    onOpenThread: id => { opened = id },
  })
  const row = findElement(tree, element => element.props?.['data-duet-message'] === '')
  assert.match(row.props.className, /dsh-duet-message--root/)
  assert.match(textOf(row), new RegExp(t('thread.rootLabel')))

  const bubble = bubbleOf(tree)
  assert.notEqual(bubble, undefined)
  assert.doesNotMatch(textOf(bubble), new RegExp(t('thread.rootLabel')), 'the root label is chrome, not message content')

  const chip = findElement(tree, element => element.type === 'button' && element.props?.title === 'Fix export')
  assert.notEqual(chip, undefined)
  chip.props.onClick()
  assert.equal(opened, 'chat_1')
})

test('thread cards, decision cards, and system notes are not bubbles', () => {
  const card = render(messageOf({
    id: 'cmsg_4',
    sender: 'coordinator',
    author: 'coordinator',
    kind: 'thread',
    content: 'Открыл тред.',
    metadata: { chatId: 'chat_1', title: 'Fix export' },
  }))
  assert.equal(bubbleOf(card), undefined)
  assert.match(textOf(card), /Fix export/)

  const decision = render(messageOf({
    id: 'cmsg_5',
    sender: 'worker',
    author: 'worker',
    kind: 'decision',
    content: 'Какой вариант?',
    metadata: { options: [{ label: 'A' }, { label: 'B' }] },
  }))
  assert.equal(bubbleOf(decision), undefined)
  assert.match(textOf(decision), /Какой вариант\?/)

  const system = render(messageOf({ id: 'cmsg_6', sender: 'system', author: 'system', kind: 'note', content: 'Сбой.' }))
  assert.equal(bubbleOf(system), undefined)
  assert.equal(findElement(system, element => element.props?.['data-sender'] === 'system').props.className.includes('dsh-duet-message--system'), true)
})

test('the bubble surface reads the theme tokens with DSH fallbacks', () => {
  const humanRule = ruleOf('.dsh-duet-message--human')
  assert.match(humanRule, /display: flex/)
  assert.match(humanRule, /flex-direction: column/)
  assert.match(humanRule, /align-items: flex-end/)

  const bubbleRule = ruleOf('.dsh-duet-message-bubble')
  assert.match(bubbleRule, /max-width: min\(calc\(var\(--dsh-chat-content-width, 860px\) \* 0\.72\), 86%\)/)
  assert.match(bubbleRule, /padding: 12px 16px 11px/)
  assert.match(bubbleRule, /border-radius: 16px/)
  assert.match(bubbleRule, /background: var\(--ccd-user-bubble, var\(--ccd-raised, var\(--dsw-alias-bg-layer-3\)\)\)/)
  assert.match(bubbleRule, /color: var\(--ccd-text, var\(--dsw-alias-label-primary\)\)/)
  assert.match(bubbleRule, /font-size: var\(--dsh-content-font-size, 14px\)/)
  assert.match(bubbleRule, /line-height: 20px/)
  assert.doesNotMatch(bubbleRule, /#[0-9a-f]{3,8}\b/i, 'no hardcoded colours: the theme owns the palette')

  // Images keep their own rounded frame but never overflow the bubble.
  assert.match(ruleOf('.dsh-duet-message--human .dsh-duet-message-attachments'), /width: 100%/)
  assert.match(ruleOf('.dsh-duet-message--human .dsh-duet-message-image'), /max-width: 100%/)
})

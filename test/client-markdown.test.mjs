import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/**
 * Message bodies are Markdown. The page ships its own small renderer (no raw
 * HTML, no host component to import), so these tests pin the block and inline
 * vocabulary agents actually write: paragraphs, headings, lists, task boxes,
 * fenced code, quotes, links, bold, italic, strikethrough, and code spans.
 */

function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
  const h = (type, props, ...children) => ({ type, props: { ...(props ?? {}), children } })
  const React = {
    createElement: h,
    Fragment: Symbol('Fragment'),
    useRef: value => ({ current: value }),
    useEffect: effect => { effect() },
    useCallback: fn => fn,
    useState: value => [value, () => {}],
  }
  let loaded
  const window = { __ModuleLoader__: { load(spec) { loaded = spec } } }
  const patched = source.replace(
    '    return {\n      inject:',
    '    return {\n      __richText: RichText,\n      inject:',
  )
  new Function('window', 'require', patched)(window, id => {
    if (id === 'react') return React
    throw new Error(`unexpected require: ${id}`)
  })
  const exports = loaded.factory(id => {
    if (id === 'react') return React
    throw new Error(`unexpected require: ${id}`)
  })
  return exports
}

const { __richText: RichText } = loadClient()

function render(text) {
  return RichText({ text, onOpenThread: () => {} })
}

function textOf(node) {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node.type === 'symbol') return textOf(node.props?.children)
  if (typeof node.type === 'function') return textOf(node.type(node.props))
  return textOf(node.props?.children)
}

function findAll(node, type, out = []) {
  if (node === null || node === undefined) return out
  if (Array.isArray(node)) {
    for (const child of node) findAll(child, type, out)
    return out
  }
  if (typeof node !== 'object') return out
  if (node.type === type) out.push(node)
  if (typeof node.type === 'function') findAll(node.type(node.props), type, out)
  else findAll(node.props?.children, type, out)
  return out
}

test('paragraphs render inline bold, italic, strikethrough, and code spans', () => {
  const tree = render('A **bold** move, an *italic* one, ~~gone~~ and `npm test`.')
  assert.equal(textOf(tree), 'A bold move, an italic one, gone and npm test.')
  assert.equal(findAll(tree, 'strong').length, 1)
  assert.equal(findAll(tree, 'em').length, 1)
  assert.equal(findAll(tree, 'del').length, 1)
  assert.equal(textOf(findAll(tree, 'code')[0]), 'npm test')
})

test('headings, quotes, and rules are blocks of their own', () => {
  const tree = render('# Title\n\n> quoted **line**\n\n---\n\nAfter.')
  assert.equal(textOf(findAll(tree, 'h1')[0]), 'Title')
  assert.equal(textOf(findAll(tree, 'blockquote')[0]), 'quoted line')
  assert.equal(findAll(tree, 'blockquote')[0].props.style.borderLeft.startsWith('3px'), true)
  assert.equal(findAll(tree, 'hr').length, 1)
  assert.match(textOf(tree), /After\.$/)
})

test('unordered, ordered, nested, and task lists keep their structure', () => {
  const tree = render('- one\n- two\n  - nested\n\n1. first\n2. second\n\n- [x] done\n- [ ] todo')
  const top = Array.isArray(tree.props.children[0]) ? tree.props.children[0] : tree.props.children
  const outer = top.filter(block => block.type === 'ul')
  assert.equal(outer.length, 2)
  assert.equal(top.filter(block => block.type === 'ol').length, 1)
  assert.equal(textOf(outer[0]), 'onetwonested')
  const nested = findAll(outer[0].props.children, 'ul')
  assert.equal(nested.length, 1)
  assert.equal(textOf(nested[0]), 'nested')
  const ordered = top.find(block => block.type === 'ol')
  assert.deepEqual(ordered.props.children[0].map(item => textOf(item)), ['first', 'second'])
  const boxes = findAll(tree, 'input')
  assert.equal(boxes.length, 2)
  assert.equal(boxes[0].props.checked, true)
  assert.equal(boxes[1].props.checked, false)
})

test('a fenced code block keeps its text and is not parsed as Markdown', () => {
  const tree = render('Run this:\n\n```bash\nnpm test -- **not bold**\n```\n\nDone.')
  const pre = findAll(tree, 'pre')
  assert.equal(pre.length, 1)
  assert.equal(textOf(pre[0]), 'npm test -- **not bold**')
  assert.equal(findAll(tree, 'strong').length, 0)
  assert.equal(pre[0].props.children[0].props['data-lang'], 'bash')
})

test('links are anchors; thread links stay page navigation', () => {
  const tree = render('See [docs](https://example.com/a) and [the thread](#thread/thr_1) or https://example.com/b.')
  const anchors = findAll(tree, 'a')
  assert.deepEqual(anchors.map(anchor => anchor.props.href), ['https://example.com/a', 'https://example.com/b'])
  assert.equal(anchors[0].props.target, '_blank')
  const thread = findAll(tree, 'button')
  assert.equal(thread.length, 1)
  assert.equal(textOf(thread[0]), 'the thread')
})

test('single newlines inside a paragraph become line breaks', () => {
  const tree = render('first line\nsecond line')
  assert.equal(findAll(tree, 'br').length, 1)
  assert.equal(textOf(tree), 'first linesecond line')
})

test('empty text renders an empty body', () => {
  const tree = render('')
  assert.equal(textOf(tree), '')
  assert.equal(tree.type, 'div')
})

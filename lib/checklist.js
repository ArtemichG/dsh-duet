/**
 * Progress checklist helpers shared by the worker tool and the chat page.
 *
 * The stored format is one step per line: `[x]` done, `[>]` in progress,
 * `[ ]` not started. The person's interface derives its live counter from this
 * text on every snapshot poll, so a write that leaves the whole list untouched
 * reads as a stalled thread. These helpers keep the format stable while making
 * sure an unfinished checklist always names the step that is running now.
 */

const DONE_LINE = /^\s*\[(?:x|X|✓|✔)\]/
const DOING_LINE = /^\s*\[(?:>|~|\*|◐|▶)\]/
const TODO_LINE = /^\s*\[ \]/
const BRACKETED = /^\s*\[[^\]]?\]/
const BULLET = /^[-*•]\s+/
const GLYPH = /^([✓✔✱✳◐▶○□·])\s*(.+)$/

/**
 * Turn one checklist item into the canonical bracketed line. The model may
 * pass a bare label, a bracketed marker, a bullet, or the glyph form the
 * original prompts used (`✓ done`, `✱ in progress`, `○ not started`).
 * @param {string} item
 * @returns {string} an empty string for a blank item
 */
export function normalizeChecklistItem(item) {
  let line = String(item ?? '').trim()
  if (line === '') return ''
  line = line.replace(BULLET, '').trim()
  if (line === '') return ''
  if (BRACKETED.test(line)) return line
  const glyph = line.match(GLYPH)
  if (glyph !== null) {
    const mark = glyph[1]
    const prefix = mark === '✓' || mark === '✔'
      ? '[x]'
      : mark === '○' || mark === '□' || mark === '·'
        ? '[ ]'
        : '[>]'
    return `${prefix} ${glyph[2].trim()}`
  }
  return `[ ] ${line}`
}

/**
 * Keep exactly one live step: when the worker finished a step but did not name
 * the next one as in progress yet, mark the first unfinished step `[>]`. An
 * explicit `[>]` always wins, and a finished checklist is never touched.
 * @param {string} progress
 * @returns {string}
 */
export function withCurrentStep(progress) {
  const lines = String(progress ?? '')
    .split('\n')
    .map(line => line.trimEnd())
    .filter(line => line.trim() !== '')
  if (lines.length === 0) return ''
  if (lines.some(line => DOING_LINE.test(line))) return lines.join('\n')
  if (lines.every(line => DONE_LINE.test(line))) return lines.join('\n')
  const index = lines.findIndex(line => TODO_LINE.test(line))
  if (index === -1) return lines.join('\n')
  lines[index] = lines[index].replace(/^(\s*)\[ \]/, '$1[>]')
  return lines.join('\n')
}

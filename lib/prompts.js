/**
 * Prompt loading. The Coordinator and Worker system prompts are plain
 * Markdown files beside the code so they can be reviewed and iterated without
 * touching the runtime. See prompts/README.md for the adaptation rules.
 */

import { readFileSync } from 'node:fs'

export function loadPrompts() {
  return {
    coordinator: readFileSync(new URL('../prompts/coordinator.md', import.meta.url), 'utf8').trim(),
    worker: readFileSync(new URL('../prompts/worker.md', import.meta.url), 'utf8').trim(),
  }
}

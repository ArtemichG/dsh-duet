# Duet prompt bar: standard-chat parity

Date: 2026-12-01. Both the project composer and the thread composer use the same
`dsh-composer` surface with the Duet adapter.

## Relationship to the host InputBar

The ordinary chat still renders DSH's own `InputBar` from `app.asar`; it was
not patched or replaced. Duet cannot import that private client package, so its
composer is the separate `dsh-composer` package — a port of the same geometry,
gestures, and tool-row patterns. What is genuinely shared: the theme's
`--ccd-*` tokens and CSS contract, the DSH native services (model catalog,
permission presets, plan mode, token meter), and the single `dsh-composer`
surface between the two Duet composers. The markup and behaviour in Duet are a
parallel implementation, not the host code path. One code path for both places
requires the prepared host patch (`InputBar` rendering `ComposerSurface`),
which is not applied; it needs an `app.asar` rebuild and is lost on updates.

## Implemented

| Standard control / behaviour | Duet implementation |
| --- | --- |
| Model + reasoning effort | Per-chat model picker; provider-grouped catalog, effort drill-down, `action: "set-model"`. The choice is stored on the chat and applied to the live, resumed, or next native agent session. |
| Permission mode | Per-chat preset picker from `ctx.permissionPresets.catalog()`; `action: "set-permission"` applies the preset to the chat's agent session. |
| Plan mode | Hidden unless the Host composes plan mode (`capabilities.plan`). The action (`set-plan`) and the toggle are implemented; this desktop profile's `dsh-web-app` disables `plan-mode`, so the standard bar has no plan control either. |
| Context meter | Ring and breakdown panel from `tokenMeter.contextPressure()` and the `contextBreakdown` projection; data rides on `chatPage.settings.context`. |
| Queue / busy semantics | An empty draft on a working agent gives Stop. A draft while busy gives a short queue hint and a Queue primary label; the message is stored and woken next turn. |
| Send / stop | Send, Stop (`agent.cancel` with `keepInbox`), sending spinner. |
| Image attachments | Pick, paste, drag-and-drop; previews; host image limits; wake image blocks. |
| Draft persistence | Text drafts per chat in localStorage, including thread drafts across close/reopen and reload. |
| Enter / Shift+Enter / IME / paste / auto-height | Shared `dsh-composer` behaviour, already covered by its tests. |
| Capability gating | `snapshot.capabilities` (`stop`, `model`, `permission`, `plan`, `context`) hides every control the running Host cannot back, so an older Host shows no dead buttons. |

Server additions: `lib/runtime.js` stores the per-chat choice in the `meta`
table (`settings:<chatId>`), exposes catalogs via
`model-catalog` / `permission-catalog`, and applies settings on create, resume,
and live change. `lib/route.js` adds `set-model`, `set-permission`, `set-plan`
with user-correctable 400 errors.

## Still missing (honest gaps)

1. **Generic files.** The route stores images only; the host standard composer
   accepts any file as a durable attachment. Adding it needs a file route, file
   metadata/rendering, and file content blocks in wakes.
2. **Slash commands, `@` references, command menu.** The Duet composer is a
   plain textarea; the host bar uses the Lexical editor plus the command and
   reference registries. A `/...` line in Duet is ordinary durable chat text.
3. **Retry after a failed turn.** The host shows a Retry primary; Duet does not
   publish a failure state to the page yet.
4. **Editable queue / steer dock.** Duet shows the queue hint and can stop; it
   has no queued-message list or steer/queue choice like the host dock.
5. **Model search.** The picker lists providers and models and drills into
   effort, but has no search field.

## Verification

- `node --test test/*.test.mjs` — 126/126.
- Live DSH window (local, not sent outside):
  `screenshots/2026-12-01-1459-dsh-duet-composer.png` shows the row: workspace
  chip, `danger-full-access`, `DeepSeek V4.1 Flash high`, context ring 31%;
  `...-header.png` and `...-splitter-top.png` show the titlebar line and the
  column seam. The composer accepted live typing in the captured window.
- Claude Desktop could not be captured: the app is running, but activating it
  did not bring its window forward and `screencapture -l <id>` returned
  "could not create image from window". `2026-12-01-reference-claude-desktop.png`
  is the pre-existing reference from the workspace, not a fresh capture.
- Menus, the context panel, and splitter dragging were not exercised live
  (macOS denied Accessibility UI scripting); their component tests pass.

# dsh-duet

A persistent **Duet** project for DeepSeek Harness: one project chat with a
Coordinator, worker threads beside it, and native DSH agent sessions behind a
separate durable chat layer.

The left sidebar gains one permanent entry, **Duet**. Every visit opens the
project chat with the Coordinator; the column beside it lists the project's
threads. Opening a thread shows that thread's chat with its Worker, and the
column stays in place.

The project chat is the only conversation between the person and the
Coordinator. A thread is a reply line attached to one person message, so it
always begins with that message. The Coordinator's notes to a thread are
agent-to-agent traffic: they wake the Worker, and the thread shows them as a
muted, collapsible "From coordinator" block, never as a chat message from the
person. Person messages the Coordinator attaches to a thread are the opposite:
they are published in the thread as the person's own visible messages, in the
order given, before the note.

## What this plugin does not do

- It does not create its own agent harness or a second application. Every agent
  is a native DSH session created through `ctx.agents`, with the DSH toolset,
  model selection, compaction, persistence, and permission rules.
- It does not render agent sessions as chats. Agent reasoning, streaming text,
  and tool calls stay in the session log; a chat message exists only when a
  communication tool commits one.
- It does not implement multiple projects, project settings, or custom design.
  Duet is the only project, and it is created on first activation.

## Architecture

Two independent layers:

| Layer | Owns | Survives |
| --- | --- | --- |
| Chat layer (`lib/store.js`) | project, chats, participants, published messages, reactions, agent bindings, memory, wake queue | agent restarts, compaction, session replacement |
| Agent session layer (`lib/runtime.js`) | live DSH agents, model context, tool calls, streaming | nothing chat-visible |

A chat is durable identity plus an ordered message log. An agent session is a
participant bound to a chat through `agent_bindings`. Restarting, compacting,
or replacing the session changes nothing in the chat; the next wake resumes it
or starts a fresh one that receives a context wake.

### Shared composer

The prompt bar is not defined here. It is `dsh-composer` — a sibling package and
its own profile bundle — which owns the surface, the editor contract, the send
affordance and the stable `[data-dsh-composer]` DOM/CSS contract (no hashed
class names). `client.js` is the Duet adapter: durable per-chat drafts, image
intake (pick, paste, or drag-and-drop), the POST to `/api/dsh-duet`, and the tool
row: plus menu, folder chip, per-chat model picker (provider groups, reasoning
effort), permission-preset picker, a plan toggle when the Host composes plan
mode, and Stop/Send. The dock under the row shows the token-meter context ring
and its breakdown panel. While a busy agent will receive the next message on its
next turn, the row says so and the primary action reads Queue; Stop cancels the
live turn through `action: "stop"`. Every control is seated only while
`snapshot.capabilities` advertises it, so an older running Host shows just the
actions it can really perform. The same component is meant to render the
ordinary DSH Session chat; upstream, that needs the host `InputBar` to seat it,
which the installed 0.2.2-rc.5 does not expose. If the shared module is not
loaded, a minimal guard composer keeps the page usable; it is not a second
implementation of the bar.

The page chrome follows the conversation header: a 50px titlebar owns the
window drag, carries the project/thread title, a More menu (copy project folder,
refresh chat), and the thread-panel toggle in the trailing corner position. The
thread column collapses from that toggle and remembers the choice. Its boundary
is a real splitter: dragging (or arrow keys on the focused separator) changes
the width between 240 and 640px, keeps at least 480px for the chat, and saves
the preference in localStorage independently of the collapsed state. On narrow
windows the column stacks below the chat and the splitter is not offered. The
sort button in the column header orders threads by last activity (default),
creation time, or title; resolved threads stay in a separate group at the end,
and the choice survives reloads in localStorage. The Duet main panel and the
thread open beside the project chat are remembered too, so a page reload or a
client hot-swap (each edit to `client.js` tears the plugin down) returns to the
same screen instead of the last Session.

`test/client-composer.test.mjs` loads the real shared artifact and pins the
adapter: the shared parts are in use, the tool row seats are filled, and
send/Enter/IME/paste/attachments still behave.

### Why no Duet agent appears in the session sidebar

The Coordinator and every Worker are ordinary native DSH agents, but they are
internal participants of a chat, not conversations the person browses. Duet
creates each one with session `origin: 'subagent'`, which the session lists
exclude, so the left sidebar holds only the Duet project entry and the person's
own sessions. A coordinator replacement keeps the project: the chat, its
messages, and the thread list are untouched, and the fresh session starts with
a `project-activity` wake.

Sessions created by an earlier build have no such origin. On activation Duet
archives those legacy sessions (the durable archive set, which the session
lists hide by default) and clears their bindings, so they leave the sidebar
without touching any published message.

### Files

```
lib/store.js     SQLite schema, chat identity, messages, events, memory
lib/runtime.js   agent creation/resume, wake delivery, chat operations
lib/tools.js     the Coordinator and Worker tool surface
lib/wake.js      wake vocabulary and per-step project context
lib/route.js     POST /api/dsh-duet for the page
lib/index.js     bundle entry: store, runtime, route, effect lifecycle
client.js        sidebar entry, project chat page, thread column, Claude-style composer built on the theme's --ccd-* tokens
prompts/         mandatory Coordinator and Worker system prompts
locale/          English and Russian UI copy
docs/DETAIL.md   Plugin Manager detail page
test/            store, routing, wake, and persistence tests
```

### Wake rules

| Published message | Wakes |
| --- | --- |
| person → project chat | Coordinator |
| person → thread chat | that Worker and the Coordinator |
| Worker → thread chat | Coordinator |
| Coordinator → thread chat | that Worker |
| Coordinator → project chat | nobody |

Events are rows in `events` with a role, reason, message id, and payload. If the
target agent is busy, the rows stay queued; the next `agent/status: idle`
transition delivers them. A batch carries one `<wake>` block per event, in
arrival order. A claim lease protects delivery across a crash, and delivery is
acknowledged only after the agent accepts the follow-up.

### Tools

Coordinator: `start_thread`, `message_thread`, `post_message`, `edit_message`,
`react`, `list_threads`, `read_project_chat`, `read_thread`,
`read_messages_by_id`, `read_memory`, `update_memory`, `rename_thread`,
`set_thread_resolved`, `no_reply_needed`.

Worker: `post_message`, `message_coordinator`, `edit_message`, `react`,
`unreact`, `read_thread`, `read_memory`, `update_memory`,
`update_progress_checklist`, `request_decision`, `rename_thread`,
`set_thread_resolved`, `no_reply_needed`.

The mapping to the tool names in the task description is
`createThread → start_thread`, `sendMessage → message_thread`,
`listThreads → list_threads`, `readThread → read_thread`; the prompts require
the richer surface, so the richer surface is what exists.

The progress checklist is the thread's live status line: `[x]` is done, `[>]`
is the step running now, `[ ]` is not started. A write that leaves no step in
progress marks the first unfinished one, and the client counts both finished
and running steps, so the counter moves before the thread is finished.

### Persistence

`$DSH_HOME/state/duet/duet.sqlite` (override with the `stateFile` config) holds
the project id, the main chat id, threads, every published message, reactions,
memory, chat-to-session bindings, and the unprocessed event queue. The shared
project folder is `$DSH_HOME/duet/workspace` (override with `folder`).

After a DSH restart the plugin restores the project, chats, messages, bindings,
and queue; agents are resumed lazily and pending wakes are delivered.

## Development

```sh
node --test test/*.test.mjs
```

Install the package directory as a bundle (Plugin Manager → Add plugin, or
`plugin_manager install_bundle` with this directory as the target). A new bundle
can activate through HMR; a replaced package needs a DSH restart. Reload the
page to pick up a changed `client.js`.

## Configuration

| Key | Default | Meaning |
| --- | --- | --- |
| `stateFile` | `$DSH_HOME/state/duet/duet.sqlite` | durable chat database |
| `folder` | `$DSH_HOME/duet/workspace` | shared working directory for every agent |
| `personName` | OS user name | display name in wakes and the UI |
| `agentPreset` | DSH default (`ptc` in this bundle's patch) | Agent preset mounted for the Coordinator and Workers. `ptc` carries the plugin/PTC tool bridge (Computer Use and other preset-scoped plugin tools); an empty value inherits the DSH default. Thread sessions keep `origin: "subagent"`, so they still stay out of the main sidebar. |

## Known limits

- One project. Threads are created only by the Coordinator, not from the page.
- The page polls `POST /api/dsh-duet`; there is no push channel.
- `request_decision` renders option buttons; a chosen option is posted as a
  normal person message in the thread.
- The page composer accepts PNG, JPEG, WebP, and GIF images, pasted, picked, or dropped. Other files are refused. Images are stored by the host attachment service, shown as previews in the composer, and reach agents as native image blocks in the wake.
- The prompt bar is a plain textarea, not the host's Lexical editor: slash-command autocomplete, `@` references, and the command menu are not available. Messages that start with `/` are ordinary durable chat text.
- A failed agent turn has no Retry action yet, and the durable wake queue has a queue hint but no editable queue/steer dock.
- The model picker has no search field; the catalog is a provider-grouped list with effort selection.

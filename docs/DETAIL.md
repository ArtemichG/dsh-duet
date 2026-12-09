# Duet

Duet is one permanent project inside DeepSeek Harness. The left sidebar gains a
**Duet** entry that opens the project chat with the Coordinator. Beside that
chat, a thread column lists the project's worker threads; opening one shows the
chat with that Worker.

## What it adds

- **One project chat** with the Coordinator. Messages are permanent, ordered
  entities with a sender, content, and publication time.
- **Worker threads.** A thread is the reply line under one of the person's
  messages: it always begins with that message, and the Worker's replies
  continue it. The Coordinator creates it, attaches a Worker, and gives it
  instructions. Every thread has its own chat and its own agent.
- **Native DSH agents.** The Coordinator and each Worker are ordinary DSH agent
  sessions with the deployment's tools, model, compaction, and permissions. No
  separate agent harness is involved.
- **A durable chat layer.** Chats, participants, messages, bindings, memory, and
  the wake queue live in SQLite independently of any agent session.

## How to use it

1. Open **Duet** in the sidebar. It always opens the project chat.
2. Ask the Coordinator for something in the project chat. It either answers
   directly or starts a thread on the most likely reading of the ask.
3. Watch the reply line under your message and the thread column. Each thread
   shows its worker's status, its progress checklist, and its latest message.
   The counter counts finished and currently running steps (`[x]` and `[>]`) and
   refreshes with the snapshot every couple of seconds, so it moves while the
   work is still running; the compact card keeps the live step in view.
   The panel button at the right end of the titlebar hides and shows the thread
   column; drag its left boundary (or focus the separator and use the arrow
   keys) to change its width between 240 and 640px. The sort button orders the
   column by last activity, creation time, or title, and resolved threads stay
   at the end in their own group. The More menu copies the project folder or
   refreshes the chat.
4. Open a thread to talk to its Worker, answer a decision card, or follow the
   work. The Coordinator sees every thread message and is woken by them.
5. Continue in the project chat for status, priorities, and decisions that span
   threads.

The project folder for every agent is shown by the plugin's configuration and is
`$DSH_HOME/duet/workspace` by default. Files written there are the deliverables
the person can open.

## Messages and agents are different things

Text an agent emits outside a communication tool call stays in its own session
and never appears in a chat. A message exists only when `post_message` or a
durable event commits one. The Coordinator can therefore read a thread, decide
nothing is needed, and end its turn with `no_reply_needed` without posting
anything.

The person's project chat is the only conversation between the person and the
Coordinator. A thread is a reply line attached to one person message: its first
message is always that person's message. The Coordinator's `start_thread`
instructions are internal and are never stored as a thread message. Later
`message_thread` notes are durable directives: they wake the Worker and the
thread page renders them as a muted, collapsible "From coordinator" block
between the replies. The Worker's `message_coordinator` notes stay internal in
both directions of the person's interface. `read_thread` marks internal traffic
`internal: true` for agents.

Person messages the Coordinator attaches to a thread are the opposite: each one
is copied into the thread as a visible message from the person, in the order
given, before the note. The copy records its source id in metadata
(`forwardedFrom`), so attaching the same message again, citing the thread root,
or citing a message the person already wrote in the thread never adds a second
copy. The wake cites the thread's own copies, so the Worker sees the person's
words and then the Coordinator's note.

Restarting, compacting, or replacing an agent session does not change a chat.
The chat keeps its history; the next event resumes the bound session or starts
a fresh one that receives a context wake describing the project and its threads.

Duet agents are internal participants, so they never appear in the Session
sidebar as conversations. They are created as subagent-origin sessions, which
the session lists exclude, and sessions created before this behaviour are
archived on activation without losing a single chat message.

## Communication and waking

- A person's message in the project chat wakes the Coordinator.
- A person's message in a thread wakes that Worker and the Coordinator.
- Internal Coordinator messages to a thread wake that Worker; the thread page
  shows them as muted "From coordinator" notes. Internal Worker notes to the
  Coordinator wake the Coordinator and stay hidden from the person.
- A forwarded person message is published without a wake of its own; the
  Coordinator's note carries the wake and cites the forwarded copies, so the
  Worker receives the person's words and the instructions together.
- A Worker's message wakes the Coordinator.
- A Coordinator message addressed to a thread wakes that Worker.
- If an agent is busy, its events stay in the durable queue and are delivered
  together when it becomes idle.

## Persistence

The project id, the main chat id, threads, every message, reactions, project
memory, chat-to-agent bindings, and unprocessed events are stored in
`$DSH_HOME/state/duet/duet.sqlite`. After a restart the same project, chats,
messages, agents, and queue come back.

## Configuration

| Key | Default |
| --- | --- |
| `stateFile` | `$DSH_HOME/state/duet/duet.sqlite` |
| `folder` | `$DSH_HOME/duet/workspace` |
| `personName` | OS user name |
| `agentPreset` | DSH default (`ptc` in this bundle's patch); `ptc` adds the PTC/plugin tool bridge such as Computer Use, while threads remain `origin: "subagent"` and stay out of the main sidebar |

## Limitations

- One project, with no project settings page and no custom design.
- Threads are created by the Coordinator; the page has no new-thread control.
- The page refreshes by polling; changes appear within a couple of seconds.
- The page composer accepts text and images: paste, pick, or drop PNG, JPEG, WebP, or GIF files. Images are stored through the host attachment service, previewed in the composer, served by the Duet route, and delivered to agents as image content blocks in the wake.
- The row under the prompt bar has the + menu, the project-folder chip, a per-chat model picker with provider groups and reasoning effort, the permission-preset picker, a plan toggle when the Host composes plan mode, the context-occupancy ring and breakdown, a queue hint while the agent is busy, and Stop/Send. Model, permission, and plan choices persist for the chat and are applied to its native agent session. Stop is a real turn cancellation.
- Not exposed: generic (non-image) attachments, slash-command autocomplete and `@` references (the composer is a plain textarea), Retry after a failed turn, and an editable queue/steer dock. Messages beginning with `/` are ordinary durable chat text.
- Duet agents mount the configured `agentPreset` (this profile uses `ptc`) so plugin/PTC tools such as Computer Use are available inside threads. They keep `origin: "subagent"`, so their sessions do not appear in the main sidebar. Computer Use's physical system-pointer movement refuses delegated (`subagent`) tasks by its own safety policy; the other CUA operations remain available.

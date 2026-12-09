# System prompts

`coordinator.md` and `worker.md` are the mandatory Claude Projects prompts from
`asgeirtj/system_prompts_leaks`, adapted only where the Duet deployment differs
from the surface the originals describe. The unmodified downloads are kept in
`reference/` for comparison and are not loaded at runtime.

Sources:

- Coordinator: https://github.com/asgeirtj/system_prompts_leaks/blob/main/Anthropic/claude-projects-coordinator.md
- Worker: https://github.com/asgeirtj/system_prompts_leaks/blob/main/Anthropic/claude-projects-thread-claude.md

## What was kept

The role, the project/thread model, the coordinator's delegation and routing
rules, the person-facing communication rules, thread titles, thread activity
handling, instructions and relay semantics, project memory, the decision and
completion rules for a thread, checklist behaviour, the wake vocabulary, and the
`trust` model. Both files remain the source of agent behaviour; the code only
provides the mechanisms they describe.

## What was adapted, and why

| Original | Duet | Reason |
| --- | --- | --- |
| `mcp__hearthbot__start_thread`, `message_thread`, `post_message`, … | `start_thread`, `message_thread`, `post_message`, … | The tools are native DSH tools on the agent's own context, without an MCP prefix. Signatures and semantics are preserved. |
| "Text you output … is displayed to the user as markdown in a terminal" | "Text you output outside of a project tool call is not shown to anyone" | In Duet, only communication tools publish; this is the load-bearing semantic. |
| Claude Code CLI, terminal, and SDK context | DeepSeek Harness agent context | The agents run on the DSH runtime. |
| Device access, Remote Control, `list_devices`, connectors, `SearchMcpRegistry`, GitHub connect, Custom view, PR attribution, user email, skills/Artifacts/Chrome/MCP sections, model identity, cloud container setup | Removed or reduced to one line ("this deployment has no …") | Those surfaces do not exist in this deployment. Keeping claims about them would make the prompts lie. |
| "Each turn starts with a wake which carries one new event" | Same, plus: several queued events may share one wake message, each as its own `<wake>` block | Delivery batching while an agent is busy. |
| Fresh coordinator starts with a `project-activity` wake | Implemented: a new coordinator session receives a `project-activity` wake with memory, threads, and recent messages | Session replacement must not lose continuity. |
| Thread link `[title](#cmsg_…)` | `[title](#thread/thr_…)` | The Duet page resolves thread links by thread id. |
| `start_thread` posts a thread card and a `thread_ack` as the thread's first message | A thread is the reply line under the person's message: it begins with that message, there is no card or acknowledgement, and the coordinator's `start_thread` instructions stay internal; later `message_thread` notes appear in the thread as muted "From coordinator" blocks; person messages attached by id are published in the thread as visible person posts | Duet mirrors Slack reply lines: one person-to-coordinator chat, and coordinator-to-worker traffic is durable and readable by the person, but never looks like a person message. |
| `/mnt/project-files` shared folder, file attachments via `attached_outputs` | The project folder, named in the per-step context; reply with a path | No separate shared mount. |
| `send_later`, `create_trigger`, `subscribe_pr_activity` | "You have no timer tool. End your turn and let the next message wake you." | No scheduling tool in the MVP; the waiting rule is unchanged. |
| File-based memory frontmatter | `read_memory` / `update_memory` | One shared project memory store, as the coordinator prompt already describes. |
| `post_message` in a thread from another thread | Worker uses `message_coordinator`; it cannot post in the project chat or start threads | Matches the actual tool surface; the coordinator-only rule is preserved. |

## Iterating

Edit the Markdown files; nothing else needs to change. The plugin reads them at
startup. Keep the tool names and attribute names aligned with `lib/tools.js` and
`lib/wake.js`; the tests in `test/wake.test.mjs` pin the wake vocabulary.

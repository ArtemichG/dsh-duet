# Native DSH Conversation integration

Status: design proposal, not implemented. Baseline: installed DSH 0.2.2-rc.5. User clarification: the standard Session supplies the original prompt bar only; Duet's agents remain subagents and no normal Agent should execute a user prompt.

## Current boundary

Duet has two different identities: a durable chat, and a replaceable coordinator or worker Session bound to it. `DuetRuntime.sendHumanMessage` stores a message and queues a wake; `deliver` later sends the formatted wake to the agent. Sending an ordinary Session prompt directly bypasses that protocol. Native Conversation displays Session events, not Duet's durable message log. Replacing the Duet transcript by the Session transcript would expose internal wakes and omit some published Duet messages.

`conversation.content` is a reusable Factory containing the actual composer, its docks and a replaceable `views` local component. It inherits the render-position Session; the caller must retain the exact binding and render beneath `SessionProvider`. `conversation.composer.bar` is a child slot of that Factory, not an independently renderable Factory. The bar's injected keyboard and attachment functions are private to the owning registration. `ctx.uiConversation` and `ctx.uiSession` provide session-bound input state, but their public contracts do not expose a replaceable default submission sink.

`ui-layout` only mounts `rightbar.session` while the main Conversation is selected; the right sidebar's controller targets the foreground Session. Embedding the content Factory in Duet alone will not make the real right sidebar follow its coordinator or worker. Theme tokens are document-global; normal slot contributions render in the host React tree and retain theme and other plugin contributions.

## Proposed smallest upstream seam

Add a lifecycle-owned, session-scoped registration to `conversation.input`, selecting a default-message sink by the *retained Session binding*, not by the currently selected session or global panel. The existing sink remains the default. The hook must preserve the existing input state machine, reference serialization, command arbitration and transactional draft behavior; no source of `InputBar` is copied.

A candidate contract (names illustrative, subject to upstream implementation):

```ts
interface InputMessageSink {
  submit(attempt: {
    sessionId: SessionId
    text: string // references already serialized by the ordinary input pipeline
    attachments: readonly SubmitAttachment[] // ordered; file receipts bound to this Session
    mode: InputSubmitMode
    signal: AbortSignal
  }): Promise<SubmitOutcome>
}
// Register against the retained Session binding; returns an idempotent disposer.
conversation.input.registerSink(binding, sink): () => void
```

The adapter must not acknowledge or clear a draft before Duet's durable transaction commits. Duplicate submission/retry handling needs a stable attempt id carried to the Host and a database uniqueness guarantee. Cancellation after commit must not pretend the committed message disappeared. The default sink and all unrelated Sessions remain unchanged. The registration must be disposed on unmount, binding replacement and plugin unload, with no global monkey-patching.

The current attachment serializer emits inline images and file-upload receipts. Duet currently persists only image references; native generic-file support requires an explicit Host service contract to redeem/transfer receipts safely, durable file metadata and access-controlled reads, plus wake serialization. Do not silently drop unsupported attachments. Claimed slash commands currently execute their own Session-specific handlers rather than the default sink; decide which are safe for Duet and route or reject the rest explicitly. Queue and steer likewise require a mapping to Duet's durable queue; native inbox controls cannot safely manipulate it without an adapter. Stop must preserve Duet's wake/inbox semantics. Merely changing the default sink is therefore necessary but not sufficient for complete functional parity.

For placement, render `conversation.content` with `variant: 'embedded'`, `hero: false`, `phase: 'active'`, and an occurrence-local `views` component for Duet content. Retain the bound Session before mounting, release on unmount, and guard against stale async results if the chat binding changes. Avoid mounting two editable roots for the same Session: the installed Conversation documentation explicitly does not support simultaneous roots. Bind the standard Session that owns the composer only; do not treat it as the coordinator or worker. If its binding fails, show an error and retain the draft; never send to another chat or allow the standard Agent to run a turn.

For the longer-term transcript, publish the durable Duet log as a dedicated Conversation target or provide a deliberately scoped view adapter; registering native event definitions alone cannot represent an unrelated database without a supported data source. Right-sidebar reuse needs a supported occurrence-scoped Session provider for the sidebar and layout track, including per-pane navigation; using `ctx.sidebarRight` from Duet would currently affect the selected main Conversation instead.

## Reference implementation comparison

`mrbeandev/dsh-desktop-ui` retains each Session and renders the stock Conversation under a SessionProvider. Its `conversation.content` Factory fallback is relevant. Its full-conversation path mutates a slot entry to capture render authority; its README explicitly calls this an internal integration. It provides no alternate durable chat sink, and its right sidebar remains attached to the main Session. Do not reproduce its mutation as a substitute for the missing sink contract.

## Verification required before rollout

- Unit-test sink lifecycle, disposal and replacement, unchanged ordinary sessions, concurrent coordinator/worker bindings, correct routing, rejection, duplicate retries and draft retention.
- Test all input paths: keyboard, button, command claims, references, image and generic-file uploads, cancellation, busy queue/steer, model/permission changes and session replacement.
- Test retained binding failure, Session resume/replacement, unmount and reload without cross-session delivery or duplicate editor roots.
- In the existing GUI verify both Duet contexts, existing theme and third-party composer slot contributions; verify visually and exercise the real Host. Building another Web server does not update the current Desktop window.
- Until the required DSH build is deployed and verified, keep the current Duet composer rather than introducing an apparently native bar that loses messages.

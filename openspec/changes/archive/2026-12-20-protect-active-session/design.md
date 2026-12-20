# Design

## Context

The shared input handler already awaits model synchronization when an idle session has Basalt selected. Live testing found that when a conversation exceeded the new context, Basalt rejected the request and OMP's automatic recovery did not make it fit. The discovery client also preserves the difference between confirmed lack of vision and unknown vision.

## Goals / Non-Goals

**Goals**

- Enforce prompt protection through public, cancellable input hooks in the targeted Pi and OMP versions.
- Explain a block in terms of the effective limit or the retained images and give the user a recovery path.

**Non-goals**

- There is no request proxy, server change, transcript mutation, automatic compaction, or mechanism for replaying held prompts.
- The extension does not claim exact server token accounting or coverage for internal follow-ups, queued prompts, or execution modes that bypass the cancellable hook.

## Decisions

1. **Keep one pre-prompt path.** Reuse the bounded synchronization check and its lifecycle cancellation. Recheck session identity, idle state, and selected provider before deciding whether to hold a prompt. Evaluate against the current observed Basalt capability data for that selection. If discovery fails, retain already known restrictions for the same selection and leave unconfirmed restrictions unknown. Return Pi's handled input result or OMP's equivalent from this hook. Confirm the result and diagnostic behavior in the supported modes.
2. **Use estimates with evidence.** Prefer public host estimates for the retained conversation and the pending input where available. Characterize whether usage includes system instructions, tool schema, or output reservations. Avoid counting the same content twice and avoid deriving a token count from bytes or the advertised model name. Compare to the effective context and allow for response space without treating the whole default output cap as mandatory. Missing or stale estimates cannot establish a block on their own. Re-evaluate each submission after a context reduction, including a retry after recovery.
3. **Inspect retained messages and pending attachments.** Use the public session context builder where it represents the actual request history. Its branch and compaction handling should exclude dropped messages. Scan structured image parts in retained messages and the submitted attachments. Avoid scanning the full transcript or parsing image paths out of text. Use confirmed effective vision from discovery and preserve unknown values. If the host cannot expose the effective history on a path, use the evidence it can provide and document the limitation.
4. **Hold only the current submission.** Report whether the issue is the context, pending images, retained images, or a combination. In an interactive editor, restore the text only when doing so preserves any newer draft. Never persist or reconstruct attachments. Explain when they need to be attached again. Offer an applicable recovery, such as a larger context, a vision-capable model, or a new session. Any manual compaction requires a model that can process the conversation. For a headless client, use the host's public diagnostics and verify what the caller can observe.
5. **Validate the transport boundary.** Use deterministic tests for checks and adapter results. With isolated harness profiles and a Basalt fixture, count completion requests to show that blocked inputs never reach Basalt and that a compatible retry still reaches it. Complement this with a live local run when a suitable model and hardware are available.

## Risks / Trade-offs

- A prior response's usage can become stale after compaction, later messages, or a change of tokenizer. Treat missing or unreliable totals conservatively and disclose that Basalt can still reject an attempted request.
- Basalt can change after the observation and before the request. The client cannot make the check and inference atomic.
- Some modes bypass the input hook or lack an editor or a diagnostic channel. Document coverage by mode and keep those paths free of private API workarounds.

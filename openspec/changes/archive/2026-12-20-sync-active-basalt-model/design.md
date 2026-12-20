# Design

## Context

The monitor publishes its entry only while the harness is idle and Basalt is unselected. The facts below come from reading Pi 1.10.0 and OMP 19.8.4 sources and have not been exercised:

- Pi replaces the metadata of the current model when its provider is registered again, without clamping the thinking level. A current model whose ID disappears keeps its old definition.
- OMP does not replace the current model on registration. Its `setModel` does, records a session model change, and reapplies the current thinking level.
- `setModel` and `setThinkingLevel` called by extensions do not save defaults in either harness.
- Pi emits `input` before preparing every prompt and awaits the handler. OMP emits it in interactive and RPC modes, not in print mode.

## Goals / Non-Goals

**Goals:**

- One update path for periodic checks and pre-prompt checks, in both harnesses.

**Non-Goals:**

- Compacting or blocking a conversation that exceeds the new context, or handling earlier images after vision is removed.
- Remembering a reasoning level that an intermediate model could not express.

## Decisions

1. **One gate, extended.** Reconciliation keeps its idle check. With Basalt selected it continues only for a usable registration, never for a withdrawal. A separate synchronizer was rejected because it would duplicate the published state and the gate.
2. **Register, then select.** After registering, find the entry in the model registry and call `setModel` with it in both harnesses when Basalt is selected. Pi would not need it for an unchanged ID, but one path avoids a harness branch. In Pi, then call `setThinkingLevel` with the level read before the update, so it is clamped. OMP keeps the level itself, and writing it back would turn its automatic level into a fixed one. Verify that the repeated `model_select` in Pi causes no further registration.
3. **Change is defined by the effective registration.** The existing serialized comparison already covers ID and metadata. The creation time is ignored, so a restart with identical capabilities is silent.
4. **Await on input only.** The `input` handler returns the check promise when Basalt is selected and idle, joining a check already in flight. It returns no result, so the prompt is unchanged. Other events stay fire and forget. The existing three second discovery deadline bounds the delay. Checking in `before_agent_start` was rejected because Pi can decide on compaction before it.
5. **Messages come from the two registrations.** Compare the previous and new entry to build the notification.

## Verification

Pi 1.10.0 and OMP 19.8.4 were run in RPC mode from the packed package.

- Fixture server: with Basalt selected, a smaller context was in the request of a prompt sent at once, a periodic check alone updated the model, an unsupported reasoning level was clamped, and a new served ID was requested. A change made a few milliseconds after a turn was missed once by the next prompt, which joined a check already running.
- Installed Basalt, Gemma 4 26B then Qwen3.8 27B: restarts with a smaller context and with another model updated the selected model. Both harnesses replied with the other model at 24576. At 8192 only Pi replied, because the OMP prompt did not fit.
- Conversation too large for the new context: Basalt answered 400. Pi surfaced the error. OMP also ran an automatic compaction, which did not recover the request.

## Risks / Trade-offs

- [The new context is smaller than the conversation] → The notification shows the new size. Harness compaction uses it, which needs real verification. Protection is left to a later change.
- [A session entry is written for each OMP update] → It names the same provider and the served model, and no setting is saved.
- [Basalt changes between the check and the request] → Not preventable from the client. The next check corrects the metadata.
- [OMP print mode has no pre-prompt check] → Startup discovery runs immediately before the single prompt.
- [`setModel` refuses or fails] → Keep the previous selection, warn once, and retry on a later observation.

# Proposal

## Why

Pi and OMP can now update a selected Basalt model during a session. A smaller context can leave the conversation too large to send, and a model that loses vision can still receive images from the active history or the next prompt. The harness needs a way to stop an incompatible prompt before it reaches Basalt.

## What Changes

- Evaluate the submitted prompt and the effective session history against the current Basalt model before sending, where the harness exposes a cancellable input hook.
- Hold prompts that are known to exceed the effective context or require image input the model cannot accept.
- Explain the reason and offer recovery that the user controls. Preserve the conversation and restore draft text where the public UI permits it.
- Continue normally for compatible submissions, other providers, and cases where the available evidence cannot establish an incompatibility.

## Capabilities

### New Capabilities

- `basalt-session-protection`: Protect a session from an incompatible prompt after a context or image support change.

### Modified Capabilities

- `basalt-active-model-synchronization`: Integrate prompt protection after the bounded synchronization check and define what happens when the check cannot refresh the selection.

## Impact

Extends the common input handler and its Pi and OMP adapters. Uses the existing discovery and model synchronization paths. The change leaves compaction, history editing, automatic replay, and provider selection under user or harness control.

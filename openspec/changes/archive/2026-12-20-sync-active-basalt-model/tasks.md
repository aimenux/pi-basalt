# Tasks

## 1. Selected model update

- [x] 1.1 Update the entry and the selected model for a changed usable registration while idle, using the public model registry and `setModel` of both harnesses. Verify with monitor tests for same ID with other metadata, another ID, unchanged metadata, generation in progress, unavailable Basalt, another provider selected, and no repeated update after the selection event.
- [x] 1.2 Preserve or clamp the reasoning level and handle a refused or failing `setModel`. Verify with tests that the level read before the update is applied after it and that a failure warns once and is retried.
- [x] 1.3 Notify the changed values once per applied update. Verify the message for a smaller context, removed image input, removed reasoning, and a new ID.

## 2. Check before a prompt

- [x] 2.1 Await one check on `input` when Basalt is selected and idle, joining a check in flight. Verify with tests that the update is applied before the handler settles, that a failed or timed out check leaves the prompt and model unchanged, that nothing is awaited for another provider, and that shutdown cancels it.

## 3. Integration verification

- [x] 3.1 With a loopback fixture, run persistent Pi and OMP sessions, change the context, reasoning, and ID while Basalt is selected, and verify that the next completion request carries the new model and limits. Record versions and outcomes in the design.
- [x] 3.2 With the installed Basalt, restart it with a smaller context and with another model while selected, and verify a real reply in both harnesses. Also record what each harness does when the conversation exceeds the new context.
- [x] 3.3 Update the README behaviour and limitations. Run type checking, build, Vitest, lint, formatting checks, and strict OpenSpec validation.

# Tasks

## 1. Guard inputs after synchronization

- [x] 1.1 Characterize the public input cancellation results, diagnostics, draft handling, effective history, and context estimates in Pi and OMP. Record the paths exercised and the paths that bypass the hook.
- [x] 1.2 Connect protection to the existing bounded pre-prompt synchronization. Test same-alias changes, failed discovery with known and unknown limits, a provider change during the check, session replacement, and an unchanged prompt on other providers.

## 2. Context and image compatibility

- [x] 2.1 Calculate the protection decision from the effective context and trustworthy host estimates. Test a reduced context that fits, one with insufficient response room, an already oversized conversation, a pending prompt that crosses the limit, and missing or stale context evidence.
- [x] 2.2 Check image compatibility in pending input and effective history. Test confirmed loss of vision, retained user and tool-result images where visible, dropped or unrelated history, unknown vision, and a compatible text retry.
- [x] 2.3 Return the harness-specific handled result for blocked submissions. Test explanatory diagnostics and recovery options, safe draft restoration where supported, repeated submissions, and preservation of history and selection.

## 3. Integration verification

- [x] 3.1 With a loopback Basalt fixture and isolated Pi and OMP profiles, verify that a blocked submission makes zero completion requests after context reduction or vision loss and that a compatible retry proceeds. Record versions, modes, and any live Basalt validation.
- [x] 3.2 Document the protection rules, supported paths, estimation limitations, and recovery. Run type checking, build, Vitest, lint, formatting checks, and strict OpenSpec validation.


## Verification record

- On Windows, Pi 1.10.0 and OMP 19.8.4 ran in RPC mode from the same package in isolated profiles. In both harnesses, the loopback fixture received zero completion requests for an oversized submission after a context reduction and for an image submission after vision was disabled. The history stayed unchanged for each held prompt, and both compatible retries streamed.
- With Basalt 0.10.0 and Gemma 4 26B, both harnesses held an oversized input after the alias was restarted with a context of 24,576 instead of 32,768. Neither harness appended the held submission. Both received replies to shorter retries. On the real server, this run exercised context reduction. Vision loss was exercised with the fixture.
- Context estimates use the public host estimate plus a rough text estimate. An estimate explicitly tied to a different context window is ignored. Image checks use the public projected session and incoming attachments. UI draft restoration uses public interactive editor functions and was exercised with a test double. RPC reported the blocking reason as a host notification.
- On Windows with Node.js 22.19.0, a clean npm install, type checking, an ESM build, 76 Vitest tests, lint, formatting, and strict OpenSpec validation passed.

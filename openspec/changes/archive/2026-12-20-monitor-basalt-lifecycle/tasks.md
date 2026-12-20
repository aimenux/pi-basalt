# Tasks

## 1. Lifecycle monitor

- [x] 1.1 Characterize the public session start, shutdown, selection, and idle APIs in the targeted Pi and OMP versions. Preserve initial discovery during activation and connect a single session monitor. Verify explicit teardown, session replacement, and clean exit for one-shot invocations.
- [x] 1.2 Implement scheduling with the approved adaptive cadence. Use controlled timers to verify late startup, loading, readiness, idle use on another provider, and recovery after transient failure.
- [x] 1.3 Reuse cancellable discovery and coalesce concurrent checks. Verify that session shutdown aborts a pending request, discards late results, and leaves no running timer.

## 2. Catalogue and availability

- [x] 2.1 Reconcile the extension-owned entry from the latest usable observation. Verify delayed registration, withdrawal and recovery, effective configuration deduplication, and that unrelated providers remain untouched.
- [x] 2.2 Gate writes on the active selection and idle state. Verify that stopping or replacing an active Basalt model causes no implicit switch and that later reconciliation uses the current observation after deselection. Verify deferred work during generation and notification deduplication.

## 3. Integration verification

- [x] 3.1 With a loopback Basalt fixture, open persistent Pi and OMP sessions before the server is ready and verify that the newly available model is selectable without restarting. Re-run the existing packed one-shot registration and inference checks. Record harness versions and outcomes.
- [x] 3.2 Document the cadence, startup recovery, and active-model limitations. Run type checking, build, Vitest, lint, formatting checks, and strict OpenSpec validation.

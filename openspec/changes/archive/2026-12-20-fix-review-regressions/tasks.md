# Tasks

## 1. Review regressions

- [x] 1.1 Characterize refusal, incomplete properties, and host failures with failing regressions.
- [x] 1.2 Restore registry consistency on refusal and verify a valid retry.
- [x] 1.3 Preserve the previous runtime metadata on incomplete properties and verify recovery.
- [x] 1.4 Keep independently established prompt conflicts blocked even after host failures.

## 2. Verification

- [x] 2.1 Run the full repository checks, both packed harness smoke tests, and strict OpenSpec validation.


## Verification

- Regression cases reproduced replacement after a refused selection, fallback from an empty properties object, and the loss of a confirmed prompt hold during a host error. An interrupted selection is reconciled in the next session without a registry write from the obsolete session.
- Windows with Node.js 22.19.0 passed a clean npm install, type checking, build, 96 Vitest tests, lint, formatting, and strict OpenSpec validation.
- Pi 1.10.0 and OMP 19.8.4 loaded the package and streamed one-shot requests against a loopback fixture. The RPC fixture confirmed zero POSTs for held inputs and successful streaming retries after context reduction or vision loss.

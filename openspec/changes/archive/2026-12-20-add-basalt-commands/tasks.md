# Tasks

## 1. Commands

- [x] 1.1 Characterize the common command API and add regression tests for status, usage, and invalid origin behavior.
- [x] 1.2 Implement snapshot rendering and refresh via the monitor. Verify coalescing, status after failure, and selection and idle behavior.

## 2. Verification

- [x] 2.1 Document the commands and run both against a loopback fixture through the real Pi and OMP runtimes.
- [x] 2.2 Run full repository checks and strict OpenSpec validation.

## Verification

- Windows and Node.js 22.19.0 passed a clean npm install, type checking, build, 101 Vitest tests, lint, formatting, and strict OpenSpec validation.
- Pi 1.10.0 and OMP 19.8.4 loaded the same tarball in isolated RPC sessions with a loopback fixture. The status command reported 32768 tokens. Refresh reported 24576 after the fixture changed context, both commands generated zero inference requests, and a subsequent compatible prompt streamed.

# AGENTS.md

pi-basalt is a TypeScript extension for Pi and Oh My Pi. It communicates with Basalt through its local HTTP API.

- Use strict TypeScript and one ESM package for both harnesses. Keep harness-specific behavior behind their public extension APIs.
- Keep production code, tests, documentation, and OpenSpec artifacts in English. Use French for conversations with the maintainer.
- Keep the implementation focused on Basalt. Favor simple functions and avoid speculative abstractions, unnecessary runtime dependencies, and code comments. Preserve required license notices.
- Use OpenSpec to propose, apply, verify, and archive changes. For behavior and bug fixes, write a failing test, confirm it fails for the expected reason, then implement the minimum and rerun the tests.
- Keep automated tests deterministic and independent of the internet, GPUs, a running Basalt instance, and installed harnesses. Validate real harness integration separately.
- Preserve upstream MIT notices in the repository and npm distribution when reusing third-party code.
- Run the checks in README.md before finishing a change.

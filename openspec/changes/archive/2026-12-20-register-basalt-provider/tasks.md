# Tasks

## 1. Shared entry point and registration

- [x] 1.1 Characterize the public registration APIs and the package loader for each targeted harness version. Add the common ESM activation export and package manifest. Verify the built and packed entry point resolves to the same module for both harnesses.
- [x] 1.2 Connect activation to the existing discovery client and register only usable models. Verify default and custom loopback origins, matching discovery and inference destinations, preservation of a real ID or alias, and graceful startup when discovery cannot supply a usable model.
- [x] 1.3 Map context and output budgets, text and image input, and supported reasoning controls to each harness. Verify the advertised limit, fallback budget, too-small and missing context, explicit and unknown capabilities, and supported wire effort values.
- [x] 1.4 Verify activation does not select a model, persist defaults, modify configuration files, or choose a cloud fallback. Document installation from a local package, startup discovery, the optional origin override, and the budget policy.

## 2. Integration verification

- [x] 2.1 Build the tarball and load it with the real Pi and OMP package loaders using isolated profiles. Against a loopback Basalt fixture, verify that the discovered model is selectable and serves one Chat Completions request in each harness. Record harness versions and outcomes.
- [x] 2.2 Run type checking, build, Vitest, lint, formatting checks, and strict OpenSpec validation. Record any separately exercised live Basalt scenario and platforms.

## Verification record

- Windows and Node.js 22.19.0 passed a clean npm install, type checking, build, 37 Vitest tests, lint, formatting, and strict OpenSpec validation.
- Pi 1.10.0 and OMP 19.8.4 loaded the same tarball from isolated profiles on Windows. Each selected basalt/local and completed one streaming Chat Completions request against the loopback Basalt fixture with reasoning_effort high and max_tokens 4096.
- Live Basalt and Linux were not exercised in this run.

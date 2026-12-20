# Design

## Context

The discovery client already returns a ready model with an advertised ID and normalized metadata, or a typed unavailability outcome. The build emits ESM under `dist/`. The initial compatibility targets are Pi 1.10.0 and OMP 19.8.4, with OMP 19.8.6 also examined during exploration.

## Goals / Non-Goals

**Goals**

- Prove that the same packed artifact loads through both harness package loaders.
- Let a user select the discovered Basalt model and make a local Chat Completions request.
- Keep the metadata mapping independent of the activation lifecycle so later changes can reuse it.

**Non-goals**

- Background polling, a refresh command, rebinding the active model, remote or authenticated Basalt, and advanced multi-model selection are outside this change.
- Publishing the package and changing the harnesses' persisted settings are outside this change.

## Decisions

1. **One entry point.** Set `pi.extensions` to `["./dist/index.js"]`. Export one default activation function from `src/index.ts`. Pi reads this manifest directly. OMP's plugin loader accepts the Pi manifest when no OMP manifest is present. Keep the package private during development. Validate the built tarball using both actual package loaders in isolated profiles.
2. **One startup observation.** Use the default discovery origin or an explicit `PI_BASALT_BASE_URL` override containing only a loopback origin. Normalize and validate once for both discovery and the provider base URL, then add `/v1` for inference. Register under `basalt` using `openai-completions`. No selection or configuration writes are initiated by the extension. When the discovered state is unusable, let startup continue without a provider entry.
3. **Register the actual context.** Use the effective context from discovery and require at least two tokens to allow positive input and output budgets. Clamp a reported output limit to `contextWindow - 1`. When the server omits its output limit, use a client budget of `min(4096, max(1, floor(contextWindow / 4)))`. This is a local request policy. Keep discovery metadata unchanged.
4. **Map capabilities at the harness boundary.** Use text input by default and add image only when effective vision is true. Translate supported reasoning effort values to the public model configuration each harness accepts. Pi uses `thinkingLevelMap` and OMP uses `thinking` metadata in the examined versions. Confirm a public way to identify the host at activation. Omit unrepresentable controls, and verify that the outgoing request uses only supported values. A key required by the harness for the local provider is a placeholder for unauthenticated Basalt. It must not be sourced from existing cloud credentials.
5. **Test through both levels.** Use deterministic tests for registration and metadata mapping. Separately load the packed artifact in the actual Pi and OMP runtimes and direct one local Chat Completions request to a controlled loopback fixture. The fixture verifies the selected ID, endpoint, and request shape without a GPU. Record a live Basalt smoke test separately if a model is available.

## Risks / Trade-offs

- Actual package loader and transport behavior may differ from their public types. Treat the real loader and loopback inference checks as acceptance evidence for the targeted versions.
- The model list represents startup state. When Basalt starts later or the alias changes meaning, automatic recovery and metadata updates depend on subsequent changes.
- An absent context prevents meaningful compaction and budgeting. Skip registration until a subsequent activation can discover a usable context.

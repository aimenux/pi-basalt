# Proposal

## Why

Pi and OMP need metadata for the model that Basalt is serving at runtime. The same alias can refer to models with different context windows, vision support, or reasoning controls.

## What Changes

- Add a read-only discovery client for one configured local Basalt endpoint, with port 8080 as the default.
- Identify Basalt and observe availability through `/health`, discover the advertised model through `/v1/models`, and enrich a matching model from `/props`.
- Report the effective context and normalize vision, reasoning, and availability while preserving unknown values and the server's advertised model ID.
- Cover the contract with deterministic fixtures and a loopback HTTP server in tests.

## Capabilities

### New Capabilities

- `basalt-model-discovery`: Discover one Basalt model and its current runtime metadata through the native HTTP API.

### Modified Capabilities

None.

## Impact

Adds a client and metadata parser shared by the future Pi and OMP integration. Provider registration, polling, session synchronization, server control, and advanced multi-model routing are out of scope.

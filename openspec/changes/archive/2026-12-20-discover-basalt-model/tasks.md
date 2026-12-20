# Tasks

## 1. Transport and server availability

- [x] 1.1 Characterize the Basalt 0.10.0 health, models, and properties replies with test fixtures. Implement loopback origin validation, cancellable HTTP reads, and redirect rejection. Verify timeout, abort, invalid JSON, connection failure, and HTTP rejection with Vitest.
- [x] 1.2 Implement Basalt identification and availability outcomes. Verify loading with both HTTP 200 and Basalt's HTTP 503, explicit not-loaded and sleeping replies, failures, and a non-Basalt server at the configured origin.

## 2. Model discovery and normalization

- [x] 2.1 Read and validate a single advertised model row. Verify empty and multi-model lists, real IDs and aliases, optional timestamps, readiness conflicts, and identity mismatch during discovery.
- [x] 2.2 Enrich the selected row using matching properties. Verify the effective context precedence, fallback on invalid or unavailable properties, unknown context, and separation from generation limits.
- [x] 2.3 Normalize vision and reasoning reports. Verify explicit false, absent values, off-only and switchable reasoning, multiple effort levels, absent off support, and exact effort defaults. Check upstream MIT notices if source was copied or adapted.

## 3. Integration verification

- [x] 3.1 Exercise discovery against a loopback fake Basalt server with successive replies for the same alias and different context and capabilities. Verify that only the three read endpoints are used and that the client returns an independent observation each time.
- [x] 3.2 Document the discovery contract and its limits, then run type checking, build, Vitest, lint, formatting checks, and strict OpenSpec validation.

## Verification record

- Windows and Node.js 22.19.0 passed a clean npm install, type checking, an ESM build and import, 26 Vitest tests, lint, formatting, and strict OpenSpec validation.
- Tests used fixtures and a loopback HTTP server. The checks did not require a live Basalt process or a GPU.

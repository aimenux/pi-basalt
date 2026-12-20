# Design

## Context

The TypeScript foundation ships ESM and has Vitest and lint checks. The provider integration will consume discovery results through a shared interface. The baseline contract was checked against Basalt 0.10.0.

## Goals / Non-Goals

**Goals**

- Read a single observation with typed outcomes for availability, metadata, cancellation, and errors.
- Trace each capability to data that Basalt actually exposes.

**Non-goals**

- Polling, caching, automatic switching, harness registration, authenticated or remote server configuration, and session safety are outside this change.
- Discovery performs no inference calls and does not change server state.

## Decisions

1. **Use native fetch and one explicit origin.** Normalize the configured origin once, allow loopback hosts, and reject redirects. Apply a bounded deadline to the observation and propagate caller cancellation. Keep HTTP failures, timeouts, cancellations, and invalid required payloads distinguishable. Use no runtime dependencies.
2. **Read health first.** Interpret the JSON on recognized loading responses as well as successful responses. A ready observation requires an explicit loaded state. Return availability without metadata when discovery cannot establish a single usable model. A server requiring authentication is surfaced as an HTTP error during this change.
3. **Use the model list for identity and optional properties for enrichment.** Accept exactly one advertised row. When health includes a model ID, require it to match the row. Use properties only when their model alias matches the selected ID. Optional property failures fall back to row fields, except caller cancellation, which ends the observation. If the optional read exhausts the discovery deadline after valid required responses, the row can still supply an observation.
4. **Keep the parsing independent of Pi and OMP.** Normalize the advertised ID, optional creation timestamp, effective context, available modalities, and reasoning metadata. Keep raw effort names and the default. Treat template flags as reports about request controls and keep context and output budgets separate. Use the context priority defined in the spec. Leave consumer fallbacks to the provider change.
5. **Use focused upstream code only where it reduces ambiguity.** The relevant reference is the Basalt branch of [buildBasaltEnrichment](https://github.com/Maheidem/model-discovery/blob/0602370851bfd09e1349410ce55063ff52a30a86/extensions/providers.ts#L1180-L1235). Its reasoning normalization is a reference for off-only and switchable reports. If implementation copies or adapts source, retain its MIT notice and describe the provenance. Prefer a small Basalt-specific parser over importing either extension.

## Risks / Trade-offs

- Separate HTTP responses are not an atomic snapshot. Reject explicit identity mismatches. An alias can survive a reload, so matching IDs alone cannot prove that all responses came from the same model instance. The timestamp is an observation hint and future synchronization must account for repeated observations.
- Missing fields can reflect version differences or an unloaded model. Preserve unknown values and avoid guessing from names. Use fixtures from the 0.10.0 response shape and cover absent fields.
- Health and model rows can change between requests. A ready outcome requires consistent readiness signals. Keep offline, loading, sleeping, failure, and unusable metadata distinct where the upstream evidence permits.

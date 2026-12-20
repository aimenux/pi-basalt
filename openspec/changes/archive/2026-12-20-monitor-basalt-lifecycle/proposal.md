# Proposal

## Why

Pi and OMP currently discover Basalt only when the extension activates. Starting Basalt or finishing a model load after the harness opens leaves the model unavailable in the picker until the next activation.

## What Changes

- Monitor the configured Basalt origin during a harness session with a cadence that adapts to availability and use.
- Register a usable model when Basalt becomes ready after startup and make unavailable entries ineligible for new selection when the catalogue can be changed safely.
- Keep lifecycle observations independent of session model changes, coalesce concurrent probes, and cancel outstanding work on session shutdown.
- Report meaningful availability changes without repeated notifications for an unchanged condition.

## Capabilities

### New Capabilities

- `basalt-lifecycle-monitoring`: Observe local Basalt availability throughout a session and reconcile the extension-owned catalogue when safe.

### Modified Capabilities

None.

## Impact

Extends the common Pi and OMP activation path with a small monitor and session lifecycle integration. Reuses `basalt-model-discovery` and `basalt-provider-registration`. Active-model rebinding, pre-send context protection, request interruption, server control, and changes to Basalt remain outside this change.

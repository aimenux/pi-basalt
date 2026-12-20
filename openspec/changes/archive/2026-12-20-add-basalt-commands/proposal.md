# Proposal

## Why

Users need to inspect what pi-basalt knows about the connected server and request a fresh check after starting or changing a model, without waiting for the background interval.

## What Changes

- Add one shared Basalt command with status and refresh subcommands for Pi and OMP.
- Report the configured endpoint, discovery state, model metadata, and current registration. Identify last-known data when current discovery is unavailable or inconclusive.
- Use the existing bounded monitor for refresh and keep its session and selection guards.

## Capabilities

### New Capabilities

- basalt-diagnostic-commands: Inspect Basalt and request local discovery from either harness.

### Modified Capabilities

None.

## Impact

Adds a local command handler and a monitor snapshot. The command does not change server settings, wake models, send inference requests, or switch away from another provider.

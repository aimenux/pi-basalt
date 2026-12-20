# Proposal

## Why

pi-basalt needs a reproducible TypeScript development and release foundation before the Basalt discovery and harness integration changes can be implemented.

## What Changes

- Establish repository guidance, documentation, and MIT licensing.
- Configure npm and strict TypeScript for a package that will emit ESM, with a committed lockfile and no runtime dependencies.
- Define commands for building, type checking, testing, linting, and checking formatting.
- Set up Vitest and a Windows and Linux CI matrix for the development checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

The change is limited to repository and development tooling in pi-basalt. Provider registration, the extension entry point, Basalt HTTP calls, model synchronization, and npm publication belong to later changes.

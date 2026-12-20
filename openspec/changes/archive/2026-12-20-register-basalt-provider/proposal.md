# Proposal

## Why

pi-basalt can already discover a model and its effective runtime metadata. Pi and Oh My Pi need a common extension entry point that registers that model for local inference.

## What Changes

- Expose one compiled ESM extension entry point through the package's shared Pi manifest.
- Run a bounded discovery during activation and register one ready, usable model under the `basalt` provider.
- Map effective context, generation budget, vision, and supported reasoning controls to each harness's public model configuration.
- Let users select the advertised ID through their existing model picker. Keep inactive or unusable discovery results out of the model list.

## Capabilities

### New Capabilities

- `basalt-provider-registration`: Load the same package in Pi and OMP and make one discovered Basalt model selectable.

### Modified Capabilities

None.

## Impact

Adds the extension entry point, package manifest metadata, and small harness adapters. The existing discovery contract remains in effect. Polling, startup recovery within a running session, hot rebinding, context protection for active conversations, and npm publication belong to later changes.

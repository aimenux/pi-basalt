# Proposal

## Why

The extension follows Basalt availability, but a selected Basalt model keeps the context window and capabilities registered before it was selected. Loading another model in Basalt leaves the harness working with wrong metadata until the user switches provider and back or restarts.

## What Changes

- Apply a changed Basalt registration to the selected model while the harness is idle, including when the advertised ID stays the same.
- Follow the single advertised model when its ID changes on a server without an alias, so the selection does not point at a model that is no longer served.
- Check Basalt before a new prompt is processed while it is selected, so the prompt uses current metadata.
- Keep the reasoning level when the new model supports it and tell the user what changed.
- Change the lifecycle rule that currently forbids touching the active model.

Protecting a conversation that no longer fits the new context, or that contains images the new model cannot read, is not part of this change.

## Capabilities

### New Capabilities

- `basalt-active-model-synchronization`: Keep the selected Basalt model consistent with the model Basalt currently serves.

### Modified Capabilities

- `basalt-lifecycle-monitoring`: Catalogue reconciliation may update the selected Basalt model instead of deferring every write until it is deselected.

## Impact

Affects the monitor and the common Pi and OMP entry point. Uses the public model, thinking level, and input APIs of both harnesses. No new dependency, no change to Basalt, and no write to harness configuration or saved defaults.

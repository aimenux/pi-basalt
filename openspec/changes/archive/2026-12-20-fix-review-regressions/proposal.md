# Proposal

## Why

Three reproducible review findings leave the Basalt registry inconsistent or bypass established session protection and discovery safeguards.

## What Changes

- Restore the prior provider entry if the harness refuses a selected-model update and retry on the next usable observation.
- Treat a successful but unusable properties response without a model identity as incomplete.
- Evaluate independent prompt checks separately and preserve a known hold even if diagnostics or draft recovery fail.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The change restores the existing lifecycle, discovery, and session-protection behavior.

## Impact

Updates the monitor, discovery classification, and cancellable input handling. Regression tests use harness doubles and loopback fixtures.

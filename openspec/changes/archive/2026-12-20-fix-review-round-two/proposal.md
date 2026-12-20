## Why

A properties payload without an alias could freeze the monitor on a stale model, and `/basalt status` hid unknown reasoning and output fields.

## What Changes

- Treat only unreadable properties as incomplete, and only for the already known model ID.
- Report reasoning mode, effort control, preserve-reasoning, and output limit as explicit unknowns in status.

## Capabilities

### Modified Capabilities

- `basalt-lifecycle-monitoring`
- `basalt-diagnostic-commands`

## Impact

Monitor, discovery flag, and status formatting. No dependency changes.

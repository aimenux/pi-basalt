## Why

A transient properties failure can publish misleading capabilities, and input hooks and session restarts can do unnecessary work. Review files also make the formatting check fail.

## What Changes

- Keep the last known model when a monitor check cannot read optional properties reliably.
- Skip pre-prompt discovery for non-Basalt or busy sessions and reset the inconclusive polling delay on session replacement.
- Preserve an observed context reduction across provider and session changes.
- Report output budget and effective reasoning control changes, and handle prompt protection errors without rejecting the input hook.
- Exclude generated reviews from formatting checks.

## Capabilities

### Modified Capabilities

- `basalt-lifecycle-monitoring`: distinguish transient properties failures and reset the polling backoff on session replacement.
- `basalt-active-model-synchronization`: avoid off-provider prompt probes and describe output budget and reasoning changes.
- `basalt-session-protection`: retain observed context reductions across session switches, let an input continue when its compatibility check fails, and keep a reported hold if editor recovery fails.

## Impact

The shared monitor and input hook change for both harnesses. No dependency or configuration changes are required.

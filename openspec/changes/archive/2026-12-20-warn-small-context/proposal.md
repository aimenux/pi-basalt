# Proposal

## Why

A Basalt model served with a small context rejects the first request of a harness whose system prompt and tools are larger than that context. The existing protection only applies after the context shrinks during a session, so nothing warns the user.

## What Changes

- Warn when the selected Basalt model reports an effective context below 32,000 tokens.

## Capabilities

### New Capabilities

- `basalt-context-warning`: Tell the user that the selected model's context is likely too small for the harness.

### Modified Capabilities

None.

## Impact

Adds a notification to the session monitor. Prompts are not blocked and the server configuration is not changed.

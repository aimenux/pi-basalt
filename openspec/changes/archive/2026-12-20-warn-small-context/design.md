# Design

The monitor already observes the selected model after session start, on model selection and before each prompt, so it owns the warning. The minimum is a fixed 32,000 tokens: one Pi installation with several packages sent about 27,000 tokens in its first request. No setting is added.

## Verification

Pi 1.10.0 and OMP 19.8.4 in RPC mode against a loopback fixture: one warning at 8192 tokens, none on the next prompt, and a new one after a restart at 16384.

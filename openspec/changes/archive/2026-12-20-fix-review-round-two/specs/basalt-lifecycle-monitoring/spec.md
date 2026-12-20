## MODIFIED Requirements

### Requirement: Keep valid metadata after a transient properties failure

The monitor SHALL retain the last known model after an unreadable properties response for the same model ID and retry without publishing the fallback registration. A readable properties object without a matching alias, a different served model ID, a missing known model, or an absent or unsupported properties endpoint MAY use the row fallback.

#### Scenario: An established runtime context differs from the row

- **WHEN** a later properties request fails transiently or its payload is not an object, and the served ID is the known ID
- **THEN** the monitor neither replaces nor withdraws the known registration and retries at the inconclusive cadence

#### Scenario: A session is replaced during an inconclusive sequence

- **WHEN** monitoring starts for a new session after an inconclusive observation
- **THEN** the initial delay is based on the last valid observation and the current selection

#### Scenario: Properties lack an alias or the served ID changed

- **WHEN** properties are a valid object without a matching alias, or Basalt serves a different ID
- **THEN** the monitor applies the observation normally

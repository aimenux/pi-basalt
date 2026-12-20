## ADDED Requirements

### Requirement: Keep valid metadata after a transient properties failure

The monitor SHALL retain the last known model after an inconclusive properties read and retry without publishing the fallback registration. Without a known model, or if the properties endpoint is absent or unsupported, it MAY use the row fallback.

#### Scenario: An established runtime context differs from the row

- **WHEN** a later properties request fails transiently or its payload cannot be read
- **THEN** the monitor neither replaces nor withdraws the known registration and retries at the inconclusive cadence

#### Scenario: A session is replaced during an inconclusive sequence

- **WHEN** monitoring starts for a new session after an inconclusive observation
- **THEN** the initial delay is based on the last valid observation and the current selection

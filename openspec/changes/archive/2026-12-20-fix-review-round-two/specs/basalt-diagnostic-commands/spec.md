## MODIFIED Requirements

### Requirement: Inspect the last Basalt observation

Pi and OMP SHALL expose a local /basalt status command that reports the endpoint, the latest discovery state, and available model context, vision, reasoning mode, effort control, preserve-reasoning support, and advertised output limit. The command MUST distinguish absent or unknown values and last-known metadata from a current ready observation.

#### Scenario: Basalt is ready

- **WHEN** a user requests status after successful discovery
- **THEN** the report shows the advertised model ID, effective context, vision, and reported reasoning controls
- **AND** it states each unreported reasoning or output field as unknown
- **AND** it distinguishes the registered model from the active selection

#### Scenario: Basalt is unavailable or its configuration is invalid

- **WHEN** discovery is unavailable, inconclusive, or rejected by origin validation
- **THEN** the report explains the state and labels any retained model metadata as last known
- **AND** no extra discovery request is made by the status command

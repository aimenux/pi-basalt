# basalt-diagnostic-commands Specification

## Purpose

Let users inspect and refresh the local Basalt observation in either supported harness.

## Requirements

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

### Requirement: Refresh through the active monitor

The /basalt refresh command SHALL request a bounded local discovery through the existing session monitor, join a check in progress, and show the resulting status. Reconciliation MUST obey the normal session, idle, and selection guards.

#### Scenario: The served model changed

- **WHEN** an active session requests refresh after switching the served model
- **THEN** the command checks the configured origin and reports the result
- **AND** the existing reconciliation policy determines whether the catalogue or selected Basalt model is updated

#### Scenario: Another provider is selected or the harness is busy

- **WHEN** the user requests refresh while another provider is selected or the session is busy
- **THEN** the command does not switch providers or apply an unsafe update

#### Scenario: The command is used incorrectly

- **WHEN** the user supplies no subcommand or an unknown argument
- **THEN** the command shows its usage without probing Basalt or sending an inference request

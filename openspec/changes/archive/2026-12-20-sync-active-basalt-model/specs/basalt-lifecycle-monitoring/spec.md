# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Reconcile availability without changing the active model`
- TO: `### Requirement: Reconcile availability with the active selection`

## MODIFIED Requirements

### Requirement: Reconcile availability with the active selection

The extension SHALL use the latest valid observation to reconcile its own catalogue entry and avoid duplicate registrations. It MUST defer catalogue writes while the harness is busy. While Basalt is selected it MUST NOT withdraw the entry, and writes only usable updates. It MUST NOT move the selection to another provider, wake Basalt, or interrupt generation.

#### Scenario: An unselected Basalt model becomes unavailable

- **WHEN** discovery reports that the previously registered Basalt model is no longer usable and the harness is idle with no active Basalt selection
- **THEN** the extension withdraws its stale catalogue entry
- **AND** it can register a later ready model after recovery

#### Scenario: Basalt stops or changes while selected

- **WHEN** Basalt is active and discovery reports it is unavailable, or reports a change that cannot be applied
- **THEN** the extension records the latest observation and leaves the active model and its registration untouched
- **AND** it can reconcile the catalogue after the user deselects Basalt and the harness becomes idle

#### Scenario: Usable change while selected

- **WHEN** Basalt is active, the harness is idle, and discovery reports a usable model with a changed registration
- **THEN** the extension updates its entry and the active Basalt model

#### Scenario: Generation is in progress

- **WHEN** a catalogue update becomes possible during a generation
- **THEN** it waits until the generation has ended and the extension has rechecked the active selection and latest observation

#### Scenario: Availability is unchanged

- **WHEN** periodic observations continue to report the same state and effective model configuration
- **THEN** the extension does not repeatedly notify the user or recreate the entry

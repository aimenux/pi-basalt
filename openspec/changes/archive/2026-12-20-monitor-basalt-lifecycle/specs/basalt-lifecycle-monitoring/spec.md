## Purpose

Observe local Basalt availability throughout a Pi or OMP session and update the extension-owned model catalogue when it is safe to do so.

## ADDED Requirements

### Requirement: Adaptive lifecycle monitoring

The extension SHALL monitor the configured local Basalt origin throughout the session, including before a Basalt model is available. The cadence SHALL be faster while Basalt is loading or selected than while a ready Basalt server is idle and another provider is selected.

#### Scenario: Basalt is absent at session startup

- **WHEN** the initial discovery cannot reach Basalt
- **THEN** the harness can open normally
- **AND** the extension continues bounded discovery attempts without requiring Basalt to be selected

#### Scenario: Basalt starts after the harness

- **WHEN** discovery first reports Basalt loading and later reports one ready model with usable metadata
- **THEN** the extension increases its check frequency while loading and makes the discovered model selectable without a harness restart as soon as the catalogue can be changed safely

#### Scenario: The ready server is not selected

- **WHEN** another provider is selected and Basalt is ready
- **THEN** the extension continues monitoring Basalt at a lower cadence
- **AND** it leaves the other provider and the active selection alone

### Requirement: Reconcile availability without changing the active model

The extension SHALL use the latest valid observation to reconcile its own catalogue entry and avoid duplicate registrations. It MUST defer catalogue writes while the harness is busy or Basalt is the active provider. It MUST NOT select a model, wake Basalt, or interrupt generation.

#### Scenario: An unselected Basalt model becomes unavailable

- **WHEN** discovery reports that the previously registered Basalt model is no longer usable and the harness is idle with no active Basalt selection
- **THEN** the extension withdraws its stale catalogue entry
- **AND** it can register a later ready model after recovery

#### Scenario: Basalt stops or changes while selected

- **WHEN** Basalt is active and discovery reports it is unavailable or reports a replacement model
- **THEN** the extension records the latest observation and leaves the active model and its registration untouched
- **AND** it can reconcile the catalogue after the user deselects Basalt and the harness becomes idle

#### Scenario: Generation is in progress

- **WHEN** a catalogue update becomes possible during a generation
- **THEN** it waits until the generation has ended and the extension has rechecked the active selection and latest observation

#### Scenario: Availability is unchanged

- **WHEN** periodic observations continue to report the same state and effective model configuration
- **THEN** the extension does not repeatedly notify the user or recreate the entry

### Requirement: Bound monitoring work to the session

The extension SHALL run at most one discovery observation at a time per monitored session. It MUST cancel pending work on session shutdown or replacement and discard results that belong to an obsolete session.

#### Scenario: Multiple events request a check

- **WHEN** a timer and a lifecycle event request discovery while another check is pending
- **THEN** they do not start concurrent discovery requests

#### Scenario: A session closes while discovery is pending

- **WHEN** the harness ends or replaces the monitored session
- **THEN** its timer and pending discovery are cancelled
- **AND** a late result cannot write to the catalogue or send notifications

#### Scenario: A new session starts in the same process

- **WHEN** a replacement session starts
- **THEN** it has one current monitor and any work from the previous session remains obsolete

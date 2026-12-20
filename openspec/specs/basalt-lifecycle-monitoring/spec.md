# basalt-lifecycle-monitoring Specification

## Purpose

Observe local Basalt availability throughout a Pi or OMP session and update the extension-owned model catalogue when it is safe to do so.

## Requirements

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

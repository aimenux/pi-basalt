## ADDED Requirements

### Requirement: Preserve observed reductions across selection and session changes

The monitor SHALL track context reductions between valid ready observations independently of the current selection or session. When a later Basalt prompt is submitted against that reduced context, the extension SHALL apply the existing context protection checks if the selected model matches the known model.

#### Scenario: An observed reduction precedes selecting Basalt or replacing the session

- **WHEN** the monitor observes a smaller context and the user later selects Basalt or opens a replacement session
- **THEN** a Basalt prompt with evidence of a conflict against the reduced context is held

### Requirement: Handle failures in prompt protection

The input hook SHALL let the prompt proceed when it cannot assess compatibility or report a hold. Once the conflict has been reported, editor recovery failure MUST NOT release the held prompt.

#### Scenario: The harness cannot provide effective history

- **WHEN** the session history API throws during compatibility checks
- **THEN** the hook does not reject the prompt or the input event

#### Scenario: The editor cannot restore text

- **WHEN** the hook has reported a known incompatibility and draft restoration fails
- **THEN** the prompt remains held

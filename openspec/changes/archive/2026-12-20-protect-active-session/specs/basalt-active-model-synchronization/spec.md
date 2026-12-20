## MODIFIED Requirements

### Requirement: Check before a new prompt

When a user submits a prompt while a Basalt model is selected and the harness is idle, the extension SHALL complete one bounded Basalt check and apply any change where the harness reports prompt input. It SHALL then run the session protection checks before the prompt is processed. A compatible prompt MUST proceed unchanged.

#### Scenario: Model changed since the last check

- **WHEN** the served model changed and the user submits a compatible prompt before the next periodic check
- **THEN** the request for that prompt uses the current model registration

#### Scenario: Basalt cannot be observed

- **WHEN** the check fails or reaches its deadline
- **THEN** the selected model stays unchanged
- **AND** the prompt proceeds unless session protection identifies a known incompatibility using metadata already available for that selection

#### Scenario: Another provider is selected

- **WHEN** the user submits a prompt while another provider is selected
- **THEN** the prompt is not delayed by a Basalt check

#### Scenario: Session protection holds the prompt

- **WHEN** the post-check session protection identifies an incompatibility and the input hook can cancel submission
- **THEN** the prompt is held before the harness sends it

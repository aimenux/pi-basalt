# basalt-active-model-synchronization Specification

## Purpose

Keep the selected Basalt model consistent with the model Basalt currently serves, without moving the user to another provider.

## Requirements

### Requirement: Update the selected model from a usable observation

While a Basalt model is selected and the harness is idle, the extension SHALL apply a changed effective registration from a usable observation to the selected model without a restart. It MUST NOT change anything while another provider is selected or a generation is running.

#### Scenario: Same ID with other metadata

- **WHEN** the served model keeps its ID and its context window, image input, output budget, or reasoning controls change
- **THEN** the selected model uses the new values

#### Scenario: Other served ID

- **WHEN** Basalt serves a single model under a different ID than the selected Basalt model
- **THEN** the extension registers that model and selects it in place of the previous Basalt model
- **AND** the user is told which model is now selected

#### Scenario: Metadata is unchanged

- **WHEN** a restart or a new observation yields the same effective registration
- **THEN** the extension neither registers, selects, nor notifies

#### Scenario: Change during generation

- **WHEN** the served model changes while a generation is running
- **THEN** the selected model is updated only after the generation has ended

#### Scenario: No usable observation

- **WHEN** Basalt is unreachable, loading, sleeping, failed, or reports no usable single model
- **THEN** the selected model and its registration stay as they are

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

### Requirement: Keep the user's preferences across an update

An update SHALL keep the current reasoning level when the new model supports it and otherwise use a level the harness accepts for that model. It MUST NOT change saved defaults or configuration files.

#### Scenario: Level remains supported

- **WHEN** the updated model supports the current reasoning level
- **THEN** that level stays active

#### Scenario: Level is no longer supported

- **WHEN** the updated model does not support the current reasoning level
- **THEN** the harness uses a supported level or turns reasoning off
- **AND** no saved default changes

### Requirement: Report what changed

The extension SHALL report each applied update of the selected model once, naming the values that changed among model ID, context window, image input, and reasoning, where the harness exposes notifications.

#### Scenario: Context window shrinks

- **WHEN** an update lowers the context window of the selected model
- **THEN** the notification gives the previous and the new context window

### Requirement: Scope prompt checks and describe effective registration changes

A prompt SHALL trigger Basalt discovery only if the monitored session is idle and Basalt is selected. Applied updates SHALL include changes to the effective output budget and reasoning controls in the notification.

#### Scenario: A prompt does not need Basalt synchronization

- **WHEN** a prompt is submitted for another provider or while the harness is busy
- **THEN** it starts no Basalt probe and does not change the polling schedule

#### Scenario: Only the output budget or effective reasoning settings change

- **WHEN** the monitor applies an update changing those settings
- **THEN** the notification identifies the previous and new values that differ

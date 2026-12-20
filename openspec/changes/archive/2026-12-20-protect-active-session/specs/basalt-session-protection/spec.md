## Purpose

Protect Pi and OMP sessions when a selected local Basalt model can no longer accept the conversation or the submitted prompt.

## ADDED Requirements

### Requirement: Check the pending input against a reduced context

On a cancellable input path for selected Basalt, the extension SHALL assess the effective session history and pending input against the reduced context after synchronization. It SHALL hold the prompt when available evidence indicates that the input exceeds the context or leaves insufficient room for a response.

#### Scenario: Conversation exceeds the reduced context

- **WHEN** a Basalt model with a smaller context is selected and the estimated retained conversation and submitted prompt exceed that context
- **THEN** the extension holds the prompt before an inference request is sent
- **AND** the reason states the effective limit and describes the estimate as an estimate

#### Scenario: A new submission fits

- **WHEN** the current conversation and prompt fit within the updated context, or the user retries after restoring sufficient room
- **THEN** the prompt proceeds unchanged

#### Scenario: Context evidence is incomplete

- **WHEN** available context evidence cannot establish an incompatibility
- **THEN** the extension allows the normal harness behavior unless another check establishes an incompatibility

### Requirement: Check images against effective vision support

When Basalt's current model explicitly lacks image support, the extension SHALL hold a cancellable prompt that contains an image or would carry one in the effective history. It MUST NOT infer incompatibility solely from missing vision metadata or images outside the effective history.

#### Scenario: Only the new prompt contains an image

- **WHEN** the selected Basalt model no longer accepts images and the new submission includes an image
- **THEN** the extension holds the prompt and explains that a text-only submission or a vision-capable model can resolve the incompatibility

#### Scenario: An image remains in the retained conversation

- **WHEN** vision is unavailable and an image would still be sent from the retained conversation
- **THEN** the extension holds the prompt even if the new input is text-only
- **AND** the recovery options account for the retained image

#### Scenario: No image would be sent

- **WHEN** images appear only in an inactive branch or compacted history that is no longer sent
- **THEN** those images do not prevent an otherwise compatible prompt

### Requirement: Preserve user control when holding a prompt

If it holds a prompt, the extension SHALL explain the incompatibility and give applicable recovery options through the available harness interface. It MUST NOT edit history, remove attachments from a sent request, compact automatically, switch providers, or replay the prompt. It SHALL preserve draft text where the interface safely permits it.

#### Scenario: The user can restore a compatible session

- **WHEN** the extension determines that the prompt cannot be sent
- **THEN** it explains how to restore a compatible model, shorten the effective history with a suitable model, or start a new session as appropriate
- **AND** the existing conversation is retained

#### Scenario: Another provider or a path without a cancellable hook

- **WHEN** another provider is selected or the harness does not expose a cancellable pre-send hook for the current path
- **THEN** the extension does not alter that submission path

# basalt-context-warning Specification

## Purpose

Tell the user early that the selected Basalt model has a context that is likely too small for a coding harness.

## Requirements

### Requirement: Warn about a small selected context

The extension SHALL warn when the selected Basalt model reports an effective context below 32,000 tokens. It SHALL warn once per session for the same model and context, and it SHALL NOT block the prompt.

#### Scenario: Small context from the start

- **WHEN** the selected model is served with 8192 tokens
- **THEN** one warning states the context and asks for a larger one

#### Scenario: Context is large enough or unknown

- **WHEN** the context is at least 32,000 tokens or is not reported
- **THEN** no warning is shown

#### Scenario: Another provider is selected

- **WHEN** the active model belongs to another provider
- **THEN** no warning is shown

#### Scenario: The small context changes

- **WHEN** the model is restarted with another context below the minimum, or a new session starts
- **THEN** a new warning is shown

#### Scenario: Observations stay inconclusive

- **WHEN** the selected model's known small context is registered and later observations are inconclusive
- **THEN** the warning is still shown once

#### Scenario: The notification cannot be delivered

- **WHEN** the harness fails to show a warning or update notification
- **THEN** the extension does not record it as shown, and the next check can show it again

# basalt-model-discovery Specification

## Purpose

Provide consistent runtime metadata for a single model served by a local Basalt server.

## Requirements

### Requirement: Read-only discovery of a local Basalt server

Discovery SHALL query one configured loopback origin using bounded, cancellable HTTP reads. The default origin SHALL be `http://127.0.0.1:8080`. Discovery MUST establish that the endpoint is Basalt before using its model metadata.

#### Scenario: Basalt is reachable

- **WHEN** discovery targets a local server whose health response identifies Basalt
- **THEN** discovery can read model metadata through Basalt's native endpoints

#### Scenario: Servers outside the configured loopback scope

- **WHEN** an origin is not loopback or a discovery endpoint returns a redirect
- **THEN** discovery rejects it without following the redirect or probing another origin

#### Scenario: Unsuccessful discovery

- **WHEN** the server is unreachable, the deadline expires, the caller cancels, or a required response is rejected or malformed
- **THEN** discovery returns the corresponding failure or cancellation outcome without reporting a ready model

#### Scenario: Another server occupies the port

- **WHEN** a server responds at the configured origin without identifying itself as Basalt
- **THEN** discovery does not publish its models as Basalt metadata

### Requirement: Model identity and readiness

Discovery SHALL use the advertised model ID from `/v1/models` and distinguish availability from metadata. It MUST NOT select arbitrarily among multiple entries or combine responses that explicitly identify different models.

#### Scenario: An alias is configured

- **WHEN** a ready Basalt server advertises exactly one model under an alias
- **THEN** discovery reports that alias as the model ID
- **AND** a valid advertised creation timestamp is retained as optional metadata

#### Scenario: A real model ID is advertised

- **WHEN** a ready Basalt server advertises a single model without a configured alias
- **THEN** discovery reports the advertised model ID unchanged

#### Scenario: Basalt is starting or loading

- **WHEN** the health body identifies Basalt and reports startup or loading, including when it returns HTTP 503
- **THEN** discovery reports that the model is not yet ready

#### Scenario: The HTTP status alone looks healthy

- **WHEN** health returns HTTP 200 without confirming a loaded model, or the model metadata reports an unloaded, sleeping, or failed model
- **THEN** discovery does not report a ready model
- **AND** it distinguishes explicitly reported loading, sleeping, and failure when the response supports that distinction

#### Scenario: There is no single selectable model

- **WHEN** the model list is empty or contains multiple model entries
- **THEN** discovery reports that no single model can be resolved

#### Scenario: The selected model changes during discovery

- **WHEN** the required responses identify different models
- **THEN** discovery returns an inconsistent observation for the caller to retry

### Requirement: Effective context window

Discovery SHALL take the first valid positive integer from matching `/props` at `default_generation_settings.n_ctx`, then `/v1/models` at `context_length`, then `meta.n_ctx`. If these sources provide no valid value, the context SHALL remain unknown. Context window and output token limits SHALL be represented separately.

#### Scenario: Runtime settings differ from the model list

- **WHEN** matching `/props` reports a valid context that differs from the model list
- **THEN** discovery returns the context from `/props`

#### Scenario: Optional properties cannot enrich the model

- **WHEN** `/props` is unavailable, invalid, or identifies a different model
- **THEN** discovery uses the first valid context from the selected model row
- **AND** fields from those properties are not used to enrich the row

#### Scenario: No valid context is advertised

- **WHEN** every context candidate is missing, invalid, or nonpositive
- **THEN** discovery returns an unknown context and does not infer a limit from a model name or training context

### Requirement: Advertised model capabilities

Discovery SHALL distinguish explicit capability values from unavailable information. It SHALL preserve advertised reasoning effort names and their default. It MUST NOT infer tools, output limits, or other unsupported capabilities from the model ID, context size, or engine name.

#### Scenario: Vision is explicitly disabled

- **WHEN** matching `/props` explicitly reports `modalities.vision` as false
- **THEN** discovery reports vision as disabled

#### Scenario: Vision is absent from optional properties

- **WHEN** no matching properties give a boolean vision value
- **THEN** discovery uses a valid `architecture.input_modalities` report from the model row, if present
- **AND** vision remains unknown when neither source reports it

#### Scenario: Basalt reports reasoning controls

- **WHEN** the model row reports a valid list of supported reasoning efforts
- **THEN** discovery retains the effort names and the advertised default, when present
- **AND** it distinguishes an off-only report, an off option alongside active efforts, and active efforts with no advertised off option

#### Scenario: The effort list is unavailable

- **WHEN** the model row has no valid effort list
- **THEN** matching template capability flags may establish support for effort control or reasoning preservation
- **AND** discovery leaves unreported effort names and defaults unknown

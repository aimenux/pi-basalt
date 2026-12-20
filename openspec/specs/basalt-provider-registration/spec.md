# basalt-provider-registration Specification

## Purpose

Make a discovered local Basalt model selectable in Pi and Oh My Pi through a shared extension package.

## Requirements

### Requirement: Shared package entry point

The package SHALL declare a single compiled ESM extension entry point under `pi.extensions`. The same packaged entry point MUST load in the supported versions of Pi and OMP using their public extension APIs.

#### Scenario: Either harness loads the built package

- **WHEN** Pi or OMP loads the built package through its extension package loader
- **THEN** it loads the same entry point and can invoke the extension

### Requirement: Register one discovered Basalt model

On activation, the extension SHALL use the Basalt discovery contract and register a single ready model under the provider ID `basalt` when its effective context permits a positive generation budget. It SHALL preserve the advertised model ID and route inference to the same loopback origin using the OpenAI Chat Completions API.

#### Scenario: Discovery returns a usable model

- **WHEN** discovery returns a ready model whose context supports registration
- **THEN** the harness can select the model under the `basalt` provider using its advertised ID
- **AND** Chat Completions requests for that model use the configured local Basalt origin

#### Scenario: The endpoint is unavailable or has no usable model

- **WHEN** discovery is not ready, reports an unknown context, or reports a context too small to contain a positive output budget with room for input
- **THEN** the extension registers no Basalt model and preserves normal harness startup

#### Scenario: Another model is already active

- **WHEN** the extension registers a discovered model
- **THEN** the extension leaves model selection to the harness and user
- **AND** it does not persist defaults, change local configuration files, or direct requests to a cloud fallback

### Requirement: Preserve effective limits and supported capabilities

Registration SHALL use the reported effective context and a separate output budget smaller than that context, respecting any reported output limit. The extension MUST only expose image input and reasoning controls supported by both Basalt's report and the target harness.

#### Scenario: The server omits its output limit

- **WHEN** discovery reports the context and no output limit
- **THEN** registration uses a documented conservative client budget without asserting a server limit

#### Scenario: Capabilities are disabled or unknown

- **WHEN** discovery does not confirm image support or a compatible reasoning control
- **THEN** the extension does not advertise that capability in the registered model

#### Scenario: Basalt reports supported reasoning levels

- **WHEN** Basalt reports effort levels that the harness can represent
- **THEN** the registration maps supported levels to valid wire values and exposes an off option only where Basalt reports one and the harness can express it

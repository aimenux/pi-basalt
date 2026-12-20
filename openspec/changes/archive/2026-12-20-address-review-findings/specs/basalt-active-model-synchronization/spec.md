## ADDED Requirements

### Requirement: Scope prompt checks and describe effective registration changes

A prompt SHALL trigger Basalt discovery only if the monitored session is idle and Basalt is selected. Applied updates SHALL include changes to the effective output budget and reasoning controls in the notification.

#### Scenario: A prompt does not need Basalt synchronization

- **WHEN** a prompt is submitted for another provider or while the harness is busy
- **THEN** it starts no Basalt probe and does not change the polling schedule

#### Scenario: Only the output budget or effective reasoning settings change

- **WHEN** the monitor applies an update changing those settings
- **THEN** the notification identifies the previous and new values that differ

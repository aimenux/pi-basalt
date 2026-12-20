# Design

## Context

The common entry point currently performs one bounded discovery and registers a ready model. Registration already maps a usable observation to the public provider API. In Pi, registering or removing provider entries can affect the active model through its registry refresh.

## Goals / Non-Goals

**Goals**

- Preserve startup registration and discover Basalt when it becomes usable later in the session.
- Observe availability even when no Basalt entry exists and when the user is working with another provider.
- Reconcile extension-owned catalogue entries at a safe session boundary.

**Non-goals**

- Applying new metadata to a selected Basalt model, changing the selected model, and guarding or compacting a conversation before sending a prompt belong to later changes.
- The monitor does not manage the Basalt process, wake sleeping weights, or send inference requests.

## Decisions

1. **Keep one monitor per current session.** Preserve the initial activation probe used for model selection and command-line listing. Hand the last observation to the session monitor and start its timer when the session lifecycle starts. Use public Pi and OMP hooks and query current model selection and idle state from the host. Characterize those hooks on the pinned runtimes and keep any host-specific differences at the existing extension boundary. Sessions can be replaced inside the same process, so teardown must be repeatable.
2. **Schedule one bounded discovery at a time.** Use the existing read-only discovery client and its cancellation support. Schedule the next check after the current observation settles. Relevant public session or selection events can bring a due check forward without starting a second one. Background timers must not keep one-shot harness processes alive.
3. **Choose the interval from the latest observation and selection.** Use these starting defaults. Evaluate rules from top to bottom so the more specific states win.

   | State | Delay after observation |
   | --- | ---: |
   | Loading or starting | 2 seconds |
   | Basalt selected and endpoint reachable with a classified lifecycle state | 3 seconds |
   | Unavailable, inconclusive, or awaiting the first usable observation | 10 seconds |
   | Ready and Basalt unselected | 30 seconds |

   An invalid configured origin is excluded using the current activation guard. Recoverable errors stay eligible for subsequent discovery. Use complete discovery observations rather than deriving readiness from a successful health status alone.
4. **Separate observation from catalogue mutation.** Remember the latest eligible observation and the entry owned by this extension. Publish only one usable model, replace it only when the effective registration changes, and withdraw only entries this extension registered. Gate writes on an idle harness with no active Basalt selection. Recheck the gate and use the latest observation at the moment of mutation. While Basalt is active, an unavailable or changed observation is meaningful status information even if the existing catalogue entry must remain in place.
5. **Make cancellation authoritative.** Stop timers and abort discovery on shutdown or replacement. Associate results with their originating session and ignore them after that session ends. Repeated start and shutdown hooks must not leave extra timers. Use a short status message for meaningful selected-model availability transitions where the host exposes notifications. Routine probes and retries are silent.

## Verification

Pi 1.10.0 and OMP 19.8.4 were run in RPC mode from the packed package.

- Fixture server: observed cadences of 2, 3, 10, and 30 seconds; late startup; notifications; a replacement session with a single monitor; clean exit. The existing one-shot smoke check passed.
- Installed Basalt with Gemma 4 26B under the alias `local`: the model appeared 1 to 4 seconds after readiness in sessions opened before the server, both harnesses received a reply, the entry was withdrawn after the server stopped and the user deselected it, and a restart with a smaller context updated the entry.
- Pi `/reload` was not exercised.

## Risks / Trade-offs

- A model can change behind the same alias between observations. This change tracks availability and safe catalogue updates. It does not guarantee that the active session metadata corresponds to the currently loaded model.
- The background catalogue may temporarily show the last registered Basalt model while that model remains selected or the harness is busy. Delaying the mutation avoids implicit rebinding in Pi. The next synchronization change can act on the latest observation.
- Extension events and registry behavior vary by harness and mode. Exercise a long-lived session and retain the current one-shot registration smoke checks so the monitor cannot regress package loading or CLI exit.

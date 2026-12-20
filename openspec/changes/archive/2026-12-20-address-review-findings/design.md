## Decisions

- Discovery still returns row metadata when optional properties cannot enrich it, but marks failed or malformed properties reads as incomplete. The monitor retains known metadata and retries at the inconclusive cadence instead of treating row fallback as a runtime update. A missing or unsupported endpoint and an object for another model still permit normal row fallback. With no known model, allow the same row fallback as startup.
- Reset the inconclusive flag, not the last valid observation, when the monitored session changes. Track context reductions from ready server observations independent of the harness selection, but do not add an unconditional context gate that could preempt normal harness compaction without an observed reduction.
- Compare effective registration values for notifications. Describe the reasoning settings each harness actually receives, not raw server metadata that might not apply.
- If the input hook cannot evaluate or communicate a conflict, do not claim the prompt was held. Report the conflict before attempting draft recovery, so a failed editor API cannot send a prompt already reported as held.

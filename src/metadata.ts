export interface BasaltReasoning {
  mode?: "off-only" | "switchable" | "no-off-advertised";
  supportedEfforts?: readonly string[];
  defaultEffort?: string;
  supportsEffortControl?: boolean;
  supportsPreserveReasoning?: boolean;
}

export interface BasaltModelMetadata {
  id: string;
  created?: number;
  contextWindow?: number;
  maxOutputTokens?: number;
  inputModalities?: readonly string[];
  vision?: boolean;
  reasoning: BasaltReasoning;
}

export function asObject(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function nonEmptyString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value
    : undefined;
}

function strings(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  return value.every(
    (item: unknown): item is string => nonEmptyString(item) !== undefined,
  )
    ? value
    : undefined;
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function readReasoning(
  row: unknown,
  props: Record<string, unknown> | undefined,
): BasaltReasoning {
  const reported = asObject(row);
  const supportedEfforts = strings(reported?.supported_efforts);
  const caps = asObject(props?.chat_template_caps);
  let mode: BasaltReasoning["mode"];

  if (supportedEfforts) {
    const isOff = (effort: string) => effort === "none" || effort === "off";
    mode = supportedEfforts.every(isOff)
      ? "off-only"
      : supportedEfforts.some(isOff)
        ? "switchable"
        : "no-off-advertised";
  }

  return {
    mode,
    supportedEfforts,
    defaultEffort: nonEmptyString(reported?.default_effort),
    supportsEffortControl: asBoolean(caps?.supports_reasoning_effort),
    supportsPreserveReasoning: asBoolean(caps?.supports_preserve_reasoning),
  };
}

export function readModelMetadata(
  id: string,
  row: Record<string, unknown>,
  props?: Record<string, unknown>,
): BasaltModelMetadata {
  const inputModalities = strings(asObject(row.architecture)?.input_modalities);
  return {
    id,
    created: positiveInteger(row.created),
    contextWindow:
      positiveInteger(asObject(props?.default_generation_settings)?.n_ctx) ??
      positiveInteger(row.context_length) ??
      positiveInteger(asObject(row.meta)?.n_ctx),
    maxOutputTokens: positiveInteger(row.max_output_tokens),
    inputModalities,
    vision:
      asBoolean(asObject(props?.modalities)?.vision) ??
      inputModalities?.some((modality) => modality.toLowerCase() === "image"),
    reasoning: readReasoning(row.reasoning, props),
  };
}

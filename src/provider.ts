import type { BasaltModelMetadata, BasaltReasoning } from "./metadata.js";

const levels = ["minimal", "low", "medium", "high", "xhigh", "max"] as const;

function reasoningRegistration(report: BasaltReasoning, harness: "pi" | "omp") {
  const supported = report.supportedEfforts ?? [];
  const efforts = levels.filter((level) => supported.includes(level));
  const reasoning =
    efforts.length > 0 && report.supportsEffortControl !== false;
  const off = supported.includes("none")
    ? "none"
    : supported.includes("off")
      ? "off"
      : null;
  const compat = {
    supportsStore: false,
    supportsDeveloperRole: false,
    maxTokensField: "max_tokens" as const,
    supportsReasoningEffort: reasoning,
    thinkingFormat: "openai" as const,
  };

  if (!reasoning) return { reasoning: false, compat };

  if (harness === "omp") {
    const defaultLevel = efforts.find(
      (level) => level === report.defaultEffort,
    );
    return {
      reasoning: true,
      compat: {
        ...compat,
        reasoningDisableMode: off
          ? ("none-effort" as const)
          : ("omit" as const),
      },
      thinking: {
        mode: "effort" as const,
        efforts,
        ...(defaultLevel ? { defaultLevel } : {}),
      },
    };
  }

  return {
    reasoning: true,
    compat,
    thinkingLevelMap: {
      off,
      minimal: efforts.includes("minimal") ? "minimal" : null,
      low: efforts.includes("low") ? "low" : null,
      medium: efforts.includes("medium") ? "medium" : null,
      high: efforts.includes("high") ? "high" : null,
      xhigh: efforts.includes("xhigh") ? "xhigh" : null,
      max: efforts.includes("max") ? "max" : null,
    },
  };
}

export function modelRegistration(
  metadata: BasaltModelMetadata,
  harness: "pi" | "omp",
) {
  const contextWindow = metadata.contextWindow;
  if (contextWindow === undefined || contextWindow < 2) return undefined;

  const input: ("text" | "image")[] =
    metadata.vision === true ? ["text", "image"] : ["text"];
  const maxTokens = Math.min(
    contextWindow - 1,
    metadata.maxOutputTokens ??
      Math.min(4096, Math.max(1, Math.floor(contextWindow / 4))),
  );

  return {
    id: metadata.id,
    name: metadata.id,
    contextWindow,
    maxTokens,
    input,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    ...reasoningRegistration(metadata.reasoning, harness),
  };
}

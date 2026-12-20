import type { SessionContext } from "./monitor.js";
import type { BasaltModelMetadata } from "./metadata.js";

export interface BasaltStatus {
  state: string;
  model?: BasaltModelMetadata;
  registeredId?: string;
}

export function formatBasaltStatus(
  origin: string,
  status: BasaltStatus,
  selected: SessionContext["model"],
): string {
  const lines = ["Basalt", `Endpoint: ${origin}`, `Discovery: ${status.state}`];
  const model = status.model;
  if (model) {
    const reasoning = model.reasoning;
    lines.push(
      `${status.state === "ready" ? "Served model" : "Last known model"}: ${model.id}`,
      `Effective context: ${model.contextWindow === undefined ? "unknown" : model.contextWindow + " tokens"}`,
      `Vision: ${model.vision === undefined ? "unknown" : model.vision ? "on" : "off"}`,
      `Reasoning efforts: ${reasoning.supportedEfforts?.join(", ") ?? "unknown"}`,
      `Default reasoning effort: ${reasoning.defaultEffort ?? "unknown"}`,
      `Reasoning mode: ${reasoning.mode ?? "unknown"}`,
      `Effort control: ${reasoning.supportsEffortControl ?? "unknown"}`,
      `Preserve reasoning: ${reasoning.supportsPreserveReasoning ?? "unknown"}`,
      `Advertised output limit: ${model.maxOutputTokens === undefined ? "unknown" : model.maxOutputTokens + " tokens"}`,
    );
  } else {
    lines.push("Model: unknown");
  }
  lines.push(
    `Registered: ${status.registeredId ? "basalt/" + status.registeredId : "none"}`,
    `Selected: ${selected ? [selected.provider, selected.id].filter(Boolean).join("/") : "none"}`,
  );
  return lines.join("\n");
}

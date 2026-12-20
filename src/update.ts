import type { modelRegistration } from "./provider.js";

export type PublishedModel = NonNullable<ReturnType<typeof modelRegistration>>;

const toggle = (enabled: boolean) => (enabled ? "on" : "off");

function efforts(model: PublishedModel): string {
  return (
    model.thinking?.efforts ??
    Object.entries(model.thinkingLevelMap ?? {}).flatMap(([level, value]) =>
      level !== "off" && value ? [level] : [],
    )
  ).join("/");
}

function disableMode({ compat }: PublishedModel): string | undefined {
  return "reasoningDisableMode" in compat
    ? compat.reasoningDisableMode
    : undefined;
}

export function describeUpdate(
  previous: PublishedModel | undefined,
  next: PublishedModel,
): string {
  const changes: string[] = [];
  const compare = (label: string, before: unknown, after: unknown) => {
    if (before !== after) changes.push(`${label} ${before} → ${after}`);
  };
  if (previous) {
    compare("model", previous.id, next.id);
    compare("context", previous.contextWindow, next.contextWindow);
    compare("output budget", previous.maxTokens, next.maxTokens);
    compare(
      "image input",
      toggle(previous.input.includes("image")),
      toggle(next.input.includes("image")),
    );
    compare("reasoning", toggle(previous.reasoning), toggle(next.reasoning));
    if (previous.reasoning && next.reasoning) {
      compare("reasoning efforts", efforts(previous), efforts(next));
      compare(
        "reasoning default",
        previous.thinking?.defaultLevel ?? "unreported",
        next.thinking?.defaultLevel ?? "unreported",
      );
      compare("reasoning disable", disableMode(previous), disableMode(next));
      compare(
        "reasoning off value",
        previous.thinkingLevelMap?.off ?? "omitted",
        next.thinkingLevelMap?.off ?? "omitted",
      );
    }
  }
  return changes.length > 0
    ? `Basalt model updated: ${changes.join(", ")}`
    : "Basalt model updated";
}

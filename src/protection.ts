import { asObject } from "./metadata.js";

export interface PromptLimits {
  contextWindow?: number;
  vision?: boolean;
}

export type HandledInput = { action: "handled" } | { handled: true };

export interface PromptInput {
  text: string;
  images?: readonly unknown[];
  source?: string;
}

export function readPromptInput(event: unknown): PromptInput | undefined {
  const input = asObject(event);
  if (typeof input?.text !== "string") return undefined;
  return {
    text: input.text,
    images: Array.isArray(input.images) ? input.images : undefined,
    source: typeof input.source === "string" ? input.source : undefined,
  };
}

function imagePart(value: unknown): boolean {
  return asObject(value)?.type === "image";
}

function containsImage(message: unknown): boolean {
  const parts = asObject(message)?.content;
  return Array.isArray(parts) && parts.some(imagePart);
}

function estimatePendingText(text: string): number {
  const segments = text.match(/[\p{L}\p{N}]+|[^\s]/gu)?.length ?? 0;
  return Math.max(segments, Math.ceil(Array.from(text).length / 4));
}

export function findPromptConflicts(
  limits: PromptLimits,
  input: PromptInput,
  retainedTokens: number | null | undefined,
  retainedMessages: readonly unknown[],
) {
  const estimated =
    typeof retainedTokens === "number" &&
    Number.isFinite(retainedTokens) &&
    retainedTokens >= 0
      ? Math.ceil(retainedTokens) + estimatePendingText(input.text)
      : undefined;
  const limit = limits.contextWindow;
  return {
    ...(limit !== undefined && estimated !== undefined && estimated >= limit
      ? { context: { limit, estimated } }
      : {}),
    incomingImage: limits.vision === false && !!input.images?.some(imagePart),
    retainedImage:
      limits.vision === false && retainedMessages.some(containsImage),
  };
}

export function describePromptConflicts(
  conflicts: ReturnType<typeof findPromptConflicts>,
): string | undefined {
  const reasons: string[] = [];
  if (conflicts.context) {
    const { estimated, limit } = conflicts.context;
    reasons.push(
      `Estimated input: ${estimated} tokens; context limit: ${limit}. Restore a larger context, shorten the conversation with a model that can process it, or start a new session.`,
    );
  }
  if (conflicts.retainedImage) {
    reasons.push(
      "The retained conversation contains an image. Restore a vision-capable model or start a text-only session.",
    );
  }
  if (conflicts.incomingImage) {
    reasons.push(
      "The submission contains an image. Remove the attachment for a text-only retry, or use a vision-capable model and attach it again.",
    );
  }
  return reasons.length
    ? "Basalt prompt held. " + reasons.join(" ")
    : undefined;
}

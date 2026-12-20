import { describe, expect, it } from "vitest";
import { findPromptConflicts } from "../src/protection.js";

const limits = { contextWindow: 100, vision: false };

describe("active Basalt session protection", () => {
  it.each([
    { tokens: 80, text: "short", blocked: false },
    { tokens: 99, text: "one", blocked: true },
    { tokens: 110, text: "", blocked: true },
    { tokens: 96, text: "one two three four", blocked: true },
    { tokens: null, text: "a short input", blocked: false },
  ])(
    "checks room for a response using an estimate: $tokens + $text",
    ({ tokens, text, blocked }) => {
      const issues = findPromptConflicts(limits, { text }, tokens, []);
      expect(issues.context !== undefined).toBe(blocked);
    },
  );

  it("reports the estimated context and checks both incoming and retained images", () => {
    expect(
      findPromptConflicts(
        limits,
        { text: "one", images: [{ type: "image" }] },
        99,
        [{ role: "toolResult", content: [{ type: "image" }] }],
      ),
    ).toEqual({
      context: { limit: 100, estimated: 100 },
      incomingImage: true,
      retainedImage: true,
    });
  });

  it("allows a compatible retry and does not infer a vision loss from unknown metadata", () => {
    const image = { type: "image" };
    expect(
      findPromptConflicts(
        { vision: undefined },
        { text: "", images: [image] },
        0,
        [],
      ),
    ).toEqual({
      incomingImage: false,
      retainedImage: false,
    });
    expect(
      findPromptConflicts(limits, { text: "text" }, null, [
        { role: "user", content: "[image summary]" },
      ]),
    ).toEqual({
      incomingImage: false,
      retainedImage: false,
    });
  });
});

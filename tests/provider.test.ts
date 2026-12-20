import process from "node:process";
import { afterEach, describe, expect, it, vi } from "vitest";
import activate from "../src/index.js";
import { health, model, props } from "./fixtures/basalt.js";

function activateWith(responses: Response[], omp = false, origin?: string) {
  vi.stubEnv("PI_BASALT_BASE_URL", origin);
  const request = vi
    .fn<typeof fetch>()
    .mockRejectedValue(new TypeError("fetch failed"));
  for (const response of responses) request.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", request);
  const registerProvider = vi.fn();
  const api = Object.freeze({
    registerProvider,
    unregisterProvider: vi.fn(),
    on: vi.fn(),
    registerCommand: vi.fn(),
    setModel: vi.fn(),
    getThinkingLevel: vi.fn(),
    setThinkingLevel: vi.fn(),
    ...(omp ? { getServiceTiers: () => ({}) } : {}),
  });
  return { request, registerProvider, activation: activate(api) };
}

function ready(row = model, properties = props) {
  return [
    Response.json(health),
    Response.json({ data: [row] }),
    Response.json(properties),
  ];
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Basalt extension activation", () => {
  it.each([false, true])(
    "registers the discovered model on the same origin (OMP=%s)",
    async (omp) => {
      const run = activateWith(ready(), omp, "http://127.0.0.1:8123/");
      await run.activation;
      expect(run.request.mock.calls.map(([url]) => url)).toEqual([
        "http://127.0.0.1:8123/health",
        "http://127.0.0.1:8123/v1/models",
        "http://127.0.0.1:8123/props",
      ]);
      expect(run.registerProvider).toHaveBeenCalledExactlyOnceWith(
        "basalt",
        expect.objectContaining({
          baseUrl: "http://127.0.0.1:8123/v1",
          api: "openai-completions",
          models: [
            expect.objectContaining({
              id: "local",
              contextWindow: 32768,
              maxTokens: 4096,
              input: ["text"],
              reasoning: true,
            }),
          ],
        }),
      );
    },
  );

  it("uses the default origin and preserves a real ID and an explicit budget", async () => {
    const responses = [
      Response.json({ ...health, model: "actual-model" }),
      Response.json({
        data: [{ ...model, id: "actual-model", max_output_tokens: 1200 }],
      }),
      Response.json({
        ...props,
        model_alias: "actual-model",
        modalities: { ...props.modalities, vision: true },
      }),
    ];
    const run = activateWith(responses);
    await run.activation;
    expect(run.registerProvider).toHaveBeenCalledWith(
      "basalt",
      expect.objectContaining({
        baseUrl: "http://127.0.0.1:8080/v1",
        models: [
          expect.objectContaining({
            id: "actual-model",
            maxTokens: 1200,
            input: ["text", "image"],
          }),
        ],
      }),
    );
    expect(process.env.PI_BASALT_BASE_URL).toBeUndefined();
  });

  it.each([undefined, 1])(
    "skips a model with unusable context %s",
    async (context) => {
      const run = activateWith([
        Response.json(health),
        Response.json({ data: [{ id: "local", context_length: context }] }),
        Response.json({}),
      ]);
      await run.activation;
      expect(run.registerProvider).not.toHaveBeenCalled();
    },
  );

  it("leaves startup usable when there is no server or the override is not loopback", async () => {
    const offline = activateWith([]);
    await offline.activation;
    expect(offline.registerProvider).not.toHaveBeenCalled();

    const invalid = activateWith([], true, "https://example.com");
    await invalid.activation;
    expect(invalid.request).not.toHaveBeenCalled();
    expect(invalid.registerProvider).not.toHaveBeenCalled();
  });

  it("keeps the generation budget below the effective context", async () => {
    const run = activateWith([
      Response.json(health),
      Response.json({
        data: [{ id: "local", context_length: 2, max_output_tokens: 99 }],
      }),
      Response.json({}),
    ]);
    await run.activation;
    expect(run.registerProvider).toHaveBeenCalledWith(
      "basalt",
      expect.objectContaining({
        models: [
          expect.objectContaining({
            contextWindow: 2,
            maxTokens: 1,
            input: ["text"],
            reasoning: false,
          }),
        ],
      }),
    );
  });

  it("maps only reported Pi reasoning levels and preserves the off wire value", async () => {
    const run = activateWith(ready());
    await run.activation;
    expect(run.registerProvider).toHaveBeenCalledWith(
      "basalt",
      expect.objectContaining({
        models: [
          expect.objectContaining({
            thinkingLevelMap: {
              off: "none",
              minimal: null,
              low: "low",
              medium: null,
              high: "high",
              xhigh: null,
              max: null,
            },
          }),
        ],
      }),
    );
  });

  it("maps OMP reasoning controls and does not invent an off effort", async () => {
    const run = activateWith(
      ready({
        ...model,
        reasoning: {
          supported_efforts: ["low", "high"],
          default_effort: "high",
        },
      }),
      true,
    );
    await run.activation;
    expect(run.registerProvider).toHaveBeenCalledWith(
      "basalt",
      expect.objectContaining({
        models: [
          expect.objectContaining({
            thinking: {
              mode: "effort",
              efforts: ["low", "high"],
              defaultLevel: "high",
            },
            compat: expect.objectContaining({ reasoningDisableMode: "omit" }),
          }),
        ],
      }),
    );
  });

  it.each(["none", "off"])(
    "disables OMP reasoning with an explicit none effort when Basalt reports %s",
    async (off) => {
      const run = activateWith(
        ready({
          ...model,
          reasoning: {
            supported_efforts: ["high", "low", off],
            default_effort: "high",
          },
        }),
        true,
      );
      await run.activation;
      expect(run.registerProvider).toHaveBeenCalledWith(
        "basalt",
        expect.objectContaining({
          models: [
            expect.objectContaining({
              compat: expect.objectContaining({
                reasoningDisableMode: "none-effort",
              }),
            }),
          ],
        }),
      );
    },
  );

  it.each([false, true])(
    "does not advertise off-only reasoning controls (OMP=%s)",
    async (omp) => {
      const run = activateWith(
        ready({
          ...model,
          reasoning: { supported_efforts: ["none"], default_effort: "none" },
        }),
        omp,
      );
      await run.activation;
      expect(run.registerProvider).toHaveBeenCalledWith(
        "basalt",
        expect.objectContaining({
          models: [
            expect.objectContaining({
              reasoning: false,
              compat: expect.objectContaining({
                supportsReasoningEffort: false,
              }),
            }),
          ],
        }),
      );
    },
  );
});

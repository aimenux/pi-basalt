import { afterEach, describe, expect, it, vi } from "vitest";
import { discoverBasaltModel } from "../src/discovery.js";
import { health, model, props } from "./fixtures/basalt.js";

function serve(...responses: Response[]) {
  const request = vi.fn<typeof fetch>();
  for (const response of responses) request.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", request);
  return request;
}

function observe(
  row: unknown = model,
  properties: Response = Response.json(props),
  status: unknown = health,
) {
  serve(Response.json(status), Response.json({ data: [row] }), properties);
  return discoverBasaltModel();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Basalt discovery", () => {
  it.each([
    "https://example.com",
    "http://localhost.example.com",
    "http://a@localhost",
    "http://localhost/v1",
  ])("rejects the origin %s without sending a request", async (origin) => {
    const request = serve();
    expect(await discoverBasaltModel({ origin })).toEqual({
      status: "invalid-origin",
    });
    expect(request).not.toHaveBeenCalled();
  });

  it("uses a single origin and refuses redirects, including optional redirects", async () => {
    const request = serve(
      Response.json(health),
      Response.json({ data: [model] }),
      new Response(null, {
        status: 302,
        headers: { location: "http://example.com" },
      }),
    );
    expect(await discoverBasaltModel()).toEqual({
      status: "redirect",
      endpoint: "/props",
    });
    expect(
      request.mock.calls.map(([url, options]) => [
        String(url),
        options?.redirect,
        options?.method,
      ]),
    ).toEqual([
      ["http://127.0.0.1:8080/health", "manual", "GET"],
      ["http://127.0.0.1:8080/v1/models", "manual", "GET"],
      ["http://127.0.0.1:8080/props", "manual", "GET"],
    ]);
  });

  it("distinguishes malformed payloads, HTTP failure and network failure", async () => {
    serve(new Response("{"));
    expect(await discoverBasaltModel()).toEqual({
      status: "invalid-response",
      endpoint: "/health",
    });
    serve(new Response(null, { status: 401 }));
    expect(await discoverBasaltModel()).toEqual({
      status: "http-error",
      endpoint: "/health",
      httpStatus: 401,
    });
    serve().mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await discoverBasaltModel()).toEqual({
      status: "offline",
      endpoint: "/health",
    });
  });

  it("uses a deadline for the observation and propagates cancellation", async () => {
    const request = serve();
    request.mockImplementation((_url, options) => {
      const signal = options?.signal;
      return new Promise((_resolve, reject) => {
        if (signal?.aborted) reject(signal.reason);
        else
          signal?.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          });
      });
    });
    expect(await discoverBasaltModel({ timeoutMs: 20 })).toEqual({
      status: "timeout",
      endpoint: "/health",
    });
    const abort = new AbortController();
    const pending = discoverBasaltModel({ signal: abort.signal });
    abort.abort();
    expect(await pending).toEqual({ status: "cancelled" });
    request.mockClear();
    expect(await discoverBasaltModel({ signal: abort.signal })).toEqual({
      status: "cancelled",
    });
    expect(request).not.toHaveBeenCalled();
  });

  it.each([200, 503])("recognizes loading with HTTP %s", async (code) => {
    const request = serve(
      Response.json(
        { ...health, loaded: false, loading: true },
        { status: code },
      ),
    );
    expect(await discoverBasaltModel()).toEqual({ status: "loading" });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("recognizes startup only when the health response identifies Basalt", async () => {
    serve(
      Response.json({ status: "starting", service: "basalt" }, { status: 503 }),
    );
    expect(await discoverBasaltModel()).toEqual({ status: "loading" });
    serve(Response.json({ ...health, service: "other" }));
    expect(await discoverBasaltModel()).toEqual({ status: "not-basalt" });
  });

  it("requires explicit load confirmation and rejects conflicting readiness", async () => {
    serve(Response.json({ ...health, loaded: undefined }));
    expect(await discoverBasaltModel()).toEqual({ status: "unloaded" });
    expect(await observe({ ...model, status: { value: "unloaded" } })).toEqual({
      status: "unloaded",
    });
    expect(await observe({ ...model, asleep: true })).toEqual({
      status: "sleeping",
    });
    expect(
      await observe(model, Response.json({ ...props, is_sleeping: true })),
    ).toEqual({ status: "sleeping" });
    expect(await observe({ ...model, status: { value: "failed" } })).toEqual({
      status: "failed",
    });
  });

  it.each([[], [model, { ...model, id: "another" }]])(
    "requires exactly one advertised row",
    async (...args) => {
      const rows = args.filter((row) => row !== undefined);
      serve(Response.json(health), Response.json({ data: rows }));
      expect(await discoverBasaltModel()).toEqual({
        status: "no-single-model",
      });
    },
  );

  it("checks the model row for sleep when health reports unloaded", async () => {
    const request = serve(
      Response.json({ ...health, loaded: false }),
      Response.json({
        data: [{ ...model, status: { value: "unloaded" }, asleep: true }],
      }),
    );
    expect(await discoverBasaltModel()).toEqual({ status: "sleeping" });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("keeps the advertised ID and timestamp, rejecting a different health model", async () => {
    expect(await observe()).toMatchObject({
      status: "ready",
      model: { id: "local", created: 1790000000 },
    });
    expect(await observe({ ...model, id: "real-name" })).toEqual({
      status: "inconsistent-model",
    });
    expect(
      await observe(
        { ...model, id: "real-name", created: -1 },
        Response.json(props),
        { ...health, model: "real-name" },
      ),
    ).toMatchObject({
      status: "ready",
      model: { id: "real-name", created: undefined },
    });
  });

  it("uses matching runtime properties before row context and keeps the generation limit separate", async () => {
    expect(await observe({ ...model, max_output_tokens: 2048 })).toMatchObject({
      status: "ready",
      model: { contextWindow: 32768, maxOutputTokens: 2048, vision: false },
    });
  });

  it.each([
    () => new Response(null, { status: 404 }),
    () => new Response("{"),
    () => Response.json({ ...props, model_alias: "different" }),
  ])(
    "falls back to the row when properties cannot enrich",
    async (response) => {
      expect(await observe(model, response())).toMatchObject({
        status: "ready",
        model: { contextWindow: 65536, vision: true },
      });
    },
  );

  it("uses meta.n_ctx as the final context source and preserves unknowns", async () => {
    expect(
      await observe(
        { ...model, context_length: 0 },
        Response.json({
          ...props,
          default_generation_settings: { n_ctx: 1.5 },
        }),
      ),
    ).toMatchObject({ status: "ready", model: { contextWindow: 65536 } });
    expect(
      await observe({ id: "local", training_context: 99 }, Response.json({})),
    ).toMatchObject({
      status: "ready",
      model: {
        contextWindow: undefined,
        maxOutputTokens: undefined,
        vision: undefined,
      },
    });
  });

  it.each([
    { efforts: ["none"], mode: "off-only" },
    { efforts: ["none", "high"], mode: "switchable" },
    { efforts: ["none", "low", "high"], mode: "switchable" },
    { efforts: ["low", "high"], mode: "no-off-advertised" },
  ])(
    "preserves reasoning efforts and the advertised default for $mode",
    async ({ efforts, mode }) => {
      const defaultEffort = efforts.at(-1);
      expect(
        await observe({
          ...model,
          reasoning: {
            supported_efforts: efforts,
            default_effort: defaultEffort,
          },
        }),
      ).toMatchObject({
        status: "ready",
        model: {
          reasoning: { mode, supportedEfforts: efforts, defaultEffort },
        },
      });
    },
  );

  it("uses explicit template flags when efforts are missing without inventing levels", async () => {
    expect(await observe({ ...model, reasoning: undefined })).toMatchObject({
      status: "ready",
      model: {
        reasoning: {
          mode: undefined,
          supportedEfforts: undefined,
          defaultEffort: undefined,
          supportsEffortControl: true,
          supportsPreserveReasoning: false,
        },
      },
    });
  });
});

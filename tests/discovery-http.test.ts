import { once } from "node:events";
import { createServer } from "node:http";
import { expect, it } from "vitest";
import { discoverBasaltModel } from "../src/discovery.js";
import { health, model, props } from "./fixtures/basalt.js";

it("returns independent observations when the model changes under the same alias", async () => {
  const calls: string[] = [];
  let changed = false;
  const server = createServer((request, response) => {
    calls.push(request.method + " " + request.url);
    const context = changed ? 16384 : 32768;
    const vision = !changed;
    switch (request.url) {
      case "/health":
        response.setHeader("content-type", "application/json");
        response.end(JSON.stringify({ ...health, max_context: context }));
        break;
      case "/v1/models":
        response.setHeader("content-type", "application/json");
        response.end(
          JSON.stringify({
            data: [
              {
                ...model,
                context_length: context,
                architecture: {
                  input_modalities: vision ? ["text", "image"] : ["text"],
                },
                reasoning: changed
                  ? { supported_efforts: ["none"], default_effort: "none" }
                  : model.reasoning,
              },
            ],
          }),
        );
        break;
      case "/props":
        response.setHeader("content-type", "application/json");
        response.end(
          JSON.stringify({
            ...props,
            default_generation_settings: { n_ctx: context },
            modalities: { vision },
          }),
        );
        break;
      default:
        response.writeHead(404).end();
    }
  });

  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing test server address");

    const origin = "http://127.0.0.1:" + address.port;
    const first = await discoverBasaltModel({ origin });
    changed = true;
    const second = await discoverBasaltModel({ origin });

    expect(first).toMatchObject({
      status: "ready",
      model: {
        id: "local",
        contextWindow: 32768,
        vision: true,
        reasoning: { defaultEffort: "high" },
      },
    });
    expect(second).toMatchObject({
      status: "ready",
      model: {
        id: "local",
        contextWindow: 16384,
        vision: false,
        reasoning: { mode: "off-only" },
      },
    });
    const endpoints = ["GET /health", "GET /v1/models", "GET /props"];
    expect(calls).toEqual([...endpoints, ...endpoints]);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

import { asObject, nonEmptyString, readModelMetadata } from "./metadata.js";
import type { BasaltModelMetadata } from "./metadata.js";

export interface BasaltDiscoveryOptions {
  origin?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}

type Endpoint = "/health" | "/v1/models" | "/props";
type ReadFailure =
  | {
      status: "offline" | "timeout" | "invalid-response" | "redirect";
      endpoint: Endpoint;
    }
  | { status: "http-error"; endpoint: Endpoint; httpStatus: number }
  | { status: "cancelled" };

type Availability = "loading" | "unloaded" | "sleeping" | "failed";

export type BasaltDiscoveryResult =
  | { status: "ready"; model: BasaltModelMetadata; propertiesIncomplete?: true }
  | {
      status:
        | Availability
        | "invalid-origin"
        | "not-basalt"
        | "no-single-model"
        | "inconsistent-model";
    }
  | ReadFailure;

type ReadResult =
  { status: "ok"; body: unknown; httpStatus: number } | ReadFailure;

export const defaultBasaltOrigin = "http://127.0.0.1:8080";

export function resolveBasaltOrigin(value: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return undefined;
  }

  const loopback =
    parsed.hostname === "localhost" ||
    parsed.hostname === "[::1]" ||
    /^127(?:\.\d{1,3}){3}$/.test(parsed.hostname);

  if (
    !loopback ||
    (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    return undefined;
  }
  return parsed.origin;
}

function availability(
  value: string | undefined,
  sleeping: boolean,
): Availability | undefined {
  if (value === "failed") return "failed";
  if (value === "starting" || value === "loading") return "loading";
  if (sleeping || value === "sleeping") return "sleeping";
  if (value === "unloaded") return "unloaded";
  return undefined;
}

class DiscoveryRequest {
  readonly #deadline: AbortSignal;
  readonly #signal: AbortSignal;

  constructor(
    private readonly origin: string,
    timeoutMs: number,
    private readonly caller?: AbortSignal,
  ) {
    this.#deadline = AbortSignal.timeout(timeoutMs);
    this.#signal = caller
      ? AbortSignal.any([caller, this.#deadline])
      : this.#deadline;
  }

  #interruption(endpoint: Endpoint): ReadFailure | undefined {
    if (this.caller?.aborted) return { status: "cancelled" };
    if (this.#deadline.aborted) return { status: "timeout", endpoint };
    return undefined;
  }

  async read(endpoint: Endpoint): Promise<ReadResult> {
    const interrupted = this.#interruption(endpoint);
    if (interrupted) return interrupted;
    let response: Response;
    try {
      response = await fetch(this.origin + endpoint, {
        method: "GET",
        redirect: "manual",
        headers: { accept: "application/json" },
        signal: this.#signal,
      });
    } catch {
      return this.#interruption(endpoint) ?? { status: "offline", endpoint };
    }

    const afterHeaders = this.#interruption(endpoint);
    if (afterHeaders) return afterHeaders;
    if (response.status >= 300 && response.status < 400) {
      void response.body?.cancel().catch(() => undefined);
      return { status: "redirect", endpoint };
    }

    if (!response.ok && !(endpoint === "/health" && response.status === 503)) {
      void response.body?.cancel().catch(() => undefined);
      return { status: "http-error", endpoint, httpStatus: response.status };
    }

    try {
      const body: unknown = await response.json();
      return (
        this.#interruption(endpoint) ?? {
          status: "ok",
          body,
          httpStatus: response.status,
        }
      );
    } catch {
      return (
        this.#interruption(endpoint) ?? { status: "invalid-response", endpoint }
      );
    }
  }
}

export async function discoverBasaltModel(
  options: BasaltDiscoveryOptions = {},
): Promise<BasaltDiscoveryResult> {
  const origin = resolveBasaltOrigin(options.origin ?? defaultBasaltOrigin);
  if (!origin) return { status: "invalid-origin" };

  const request = new DiscoveryRequest(
    origin,
    options.timeoutMs ?? 3000,
    options.signal,
  );
  const healthResponse = await request.read("/health");
  if (healthResponse.status !== "ok") return healthResponse;
  const health = asObject(healthResponse.body);
  if (!health) return { status: "invalid-response", endpoint: "/health" };
  if (health.service !== "basalt") return { status: "not-basalt" };

  const healthStatus = nonEmptyString(health.status);
  const healthAvailability = availability(healthStatus, health.asleep === true);
  if (healthAvailability === "failed") return { status: "failed" };
  if (health.loading === true || healthAvailability === "loading")
    return { status: "loading" };
  if (healthResponse.httpStatus === 503)
    return { status: "http-error", endpoint: "/health", httpStatus: 503 };
  if (healthAvailability === "sleeping") return { status: "sleeping" };
  if (typeof health.loaded !== "boolean") return { status: "unloaded" };

  const models = await request.read("/v1/models");
  if (models.status !== "ok") return models;
  const rows = asObject(models.body)?.data;
  if (!Array.isArray(rows))
    return { status: "invalid-response", endpoint: "/v1/models" };
  if (rows.length !== 1) return { status: "no-single-model" };

  const row = asObject(rows[0]);
  const id = nonEmptyString(row?.id);
  if (!row || !id)
    return { status: "invalid-response", endpoint: "/v1/models" };
  if (nonEmptyString(health.model) && health.model !== id)
    return { status: "inconsistent-model" };

  const rowAvailability = availability(
    nonEmptyString(asObject(row.status)?.value),
    row.asleep === true,
  );
  if (rowAvailability) return { status: rowAvailability };
  if (!health.loaded || healthAvailability === "unloaded")
    return { status: "unloaded" };

  const properties = await request.read("/props");
  if (properties.status === "cancelled" || properties.status === "redirect")
    return properties;
  const candidate =
    properties.status === "ok" ? asObject(properties.body) : undefined;
  const alias = nonEmptyString(candidate?.model_alias);
  const props = alias === id ? candidate : undefined;
  if (props?.is_sleeping === true) return { status: "sleeping" };

  const absent =
    properties.status === "http-error" &&
    [404, 405, 501].includes(properties.httpStatus);
  return {
    status: "ready",
    model: readModelMetadata(id, row, props),
    ...(!candidate && !absent ? { propertiesIncomplete: true } : {}),
  };
}

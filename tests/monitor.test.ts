import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import activate from "../src/index.js";
import type { SessionContext } from "../src/monitor.js";
import { health, model, props } from "./fixtures/basalt.js";

type State = "offline" | "loading" | "ready" | "mismatch" | "pending";

class Harness {
  state: State = "offline";
  row: Record<string, unknown> = model;
  props: Record<string, unknown> = props;
  propsResponse?: () => Response;
  id = "local";
  omp = false;
  level = "high";
  contextTokens: number | null = null;
  reportedUsageWindow?: number;
  retained: unknown[] = [];
  draft = "";
  selected = "local";
  readonly setModel = vi.fn(
    async (entry: { provider: string; id: string }): Promise<boolean> => {
      this.provider = entry.provider;
      this.selected = entry.id;
      this.level = "medium";
      this.handlers.get("model_select")!({}, Object.create(this.context));
      return true;
    },
  );
  readonly setThinkingLevel = vi.fn((level: string) => {
    this.level = level;
  });
  provider: string | undefined = "cloud";
  idle = true;
  signals: AbortSignal[] = [];
  release: (() => void) | undefined;
  readonly handlers = new Map<
    string,
    (event: unknown, context: SessionContext) => void
  >();
  readonly commands = new Map<
    string,
    { handler(args: string, context: SessionContext): Promise<void> }
  >();
  readonly registerProvider = vi.fn();
  readonly unregisterProvider = vi.fn();
  readonly notify = vi.fn();

  readonly context: {
    readonly model: { provider: string } | undefined;
    isIdle(): boolean;
    hasUI: boolean;
    getContextUsage(): { tokens: number | null };
    sessionManager: { buildSessionContext(): { messages: readonly unknown[] } };
    ui: {
      notify: Harness["notify"];
      getEditorText(): string;
      setEditorText(text: string): void;
    };
    modelRegistry: {
      find(provider: string, id: string): { provider: string; id: string };
    };
  };

  readonly request = vi.fn<typeof fetch>(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path === "/health") this.signals.push(init!.signal!);
    if (this.state === "offline") throw new TypeError("fetch failed");
    if (this.state === "pending")
      await new Promise<void>((resolve) => (this.release = resolve));
    if (this.state === "loading")
      return Response.json(
        { service: "basalt", status: "loading", loading: true },
        { status: 503 },
      );
    if (path === "/health")
      return Response.json({
        ...health,
        model: this.state === "mismatch" ? "other" : this.id,
      });
    if (path === "/v1/models")
      return Response.json({ data: [{ ...this.row, id: this.id }] });
    return (
      this.propsResponse?.() ??
      Response.json({ ...this.props, model_alias: this.id })
    );
  });

  constructor() {
    const current = () =>
      this.provider
        ? { provider: this.provider, id: this.selected }
        : undefined;
    const idle = () => this.idle;
    this.context = {
      get model() {
        return current();
      },
      isIdle: idle,
      hasUI: true,
      getContextUsage: () => ({
        tokens: this.contextTokens,
        contextWindow: this.reportedUsageWindow,
      }),
      sessionManager: {
        buildSessionContext: () => ({ messages: this.retained }),
      },
      ui: {
        notify: this.notify,
        getEditorText: () => this.draft,
        setEditorText: (text) => {
          this.draft = text;
        },
      },
      modelRegistry: { find: (provider, id) => ({ provider, id }) },
    };
  }

  async activate(state: State = "offline") {
    this.state = state;
    vi.stubGlobal("fetch", this.request);
    await activate({
      registerProvider: this.registerProvider,
      registerCommand: (name, definition) =>
        this.commands.set(name, definition),
      unregisterProvider: this.unregisterProvider,
      on: (event, handler) => this.handlers.set(event, handler),
      setModel: this.setModel,
      getThinkingLevel: () => this.level,
      setThinkingLevel: this.setThinkingLevel,
      ...(this.omp ? { getServiceTiers: () => ({}) } : {}),
    });
  }

  async emit(event: string) {
    await this.handlers.get(event)?.({ type: event }, this.context);
    await vi.advanceTimersByTimeAsync(0);
  }

  submit(input: Record<string, unknown> = {}) {
    return this.handlers.get("input")!(
      { type: "input", text: "", ...input },
      this.context,
    );
  }

  resize(context: number) {
    this.props = {
      ...props,
      default_generation_settings: { n_ctx: context },
    };
  }

  get probes() {
    return this.signals.length;
  }

  async expectProbeAfter(delay: number) {
    const before = this.probes;
    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(this.probes).toBe(before);
    await vi.advanceTimersByTimeAsync(1);
    expect(this.probes).toBe(before + 1);
  }
}

async function session(state: State = "offline") {
  const harness = new Harness();
  await harness.activate(state);
  await harness.emit("session_start");
  return harness;
}

async function selectedSession(omp = false) {
  const harness = new Harness();
  harness.omp = omp;
  await harness.activate("ready");
  await harness.emit("session_start");
  harness.provider = "basalt";
  await harness.emit("model_select");
  return harness;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("PI_BASALT_BASE_URL", undefined);
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Basalt lifecycle monitoring", () => {
  it("starts no timer before the session starts", async () => {
    const harness = new Harness();
    await harness.activate();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("follows the adaptive cadence and registers a late server", async () => {
    const harness = await session();
    harness.state = "loading";
    await harness.expectProbeAfter(10_000);
    await harness.expectProbeAfter(2_000);
    harness.state = "ready";
    await harness.expectProbeAfter(2_000);
    expect(harness.registerProvider).toHaveBeenCalledExactlyOnceWith(
      "basalt",
      expect.objectContaining({
        models: [expect.objectContaining({ id: "local" })],
      }),
    );
    await harness.expectProbeAfter(30_000);
    expect(harness.registerProvider).toHaveBeenCalledTimes(1);
    expect(harness.notify).not.toHaveBeenCalled();
  });

  it("checks faster while Basalt is selected", async () => {
    const harness = await session("ready");
    harness.provider = "basalt";
    await harness.emit("model_select");
    await harness.expectProbeAfter(3_000);
    harness.state = "offline";
    await harness.expectProbeAfter(3_000);
    await harness.expectProbeAfter(10_000);
  });

  it("withdraws its entry and registers again after recovery", async () => {
    const harness = await session("ready");
    harness.state = "offline";
    await harness.expectProbeAfter(30_000);
    expect(harness.unregisterProvider).toHaveBeenCalledExactlyOnceWith(
      "basalt",
    );
    await harness.expectProbeAfter(10_000);
    expect(harness.unregisterProvider).toHaveBeenCalledTimes(1);
    harness.state = "ready";
    await harness.expectProbeAfter(10_000);
    expect(harness.registerProvider).toHaveBeenCalledTimes(2);
  });

  it("never withdraws an entry it did not register", async () => {
    const harness = await session();
    await harness.expectProbeAfter(10_000);
    expect(harness.unregisterProvider).not.toHaveBeenCalled();
  });

  it("retries at the unavailable cadence when the effective context is missing", async () => {
    const harness = new Harness();
    harness.row = {};
    harness.props = {};
    await harness.activate("ready");
    await harness.emit("session_start");
    expect(harness.registerProvider).not.toHaveBeenCalled();
    await harness.expectProbeAfter(10_000);
    harness.resize(16_384);
    await harness.expectProbeAfter(10_000);
    expect(harness.registerProvider).toHaveBeenCalledTimes(1);
    await harness.expectProbeAfter(30_000);
  });

  it("keeps the entry on an inconsistent observation", async () => {
    const harness = await session("ready");
    harness.state = "mismatch";
    await harness.expectProbeAfter(30_000);
    expect(harness.unregisterProvider).not.toHaveBeenCalled();
    harness.state = "ready";
    await harness.expectProbeAfter(10_000);
    expect(harness.registerProvider).toHaveBeenCalledTimes(1);
  });

  it("uses the last valid cadence after replacing a session", async () => {
    const harness = await selectedSession();
    harness.state = "mismatch";
    await harness.expectProbeAfter(3_000);
    await harness.emit("session_switch");
    await harness.expectProbeAfter(3_000);
  });

  it.each([
    () => new Response(null, { status: 503 }),
    () => new Response("{"),
    () => Response.json(null),
  ])(
    "retains runtime limits when the properties read fails transiently",
    async (response) => {
      const harness = await selectedSession();
      harness.propsResponse = response;
      await expect(
        harness.submit({ images: [{ type: "image" }] }),
      ).resolves.toEqual({
        action: "handled",
      });
      expect(harness.registerProvider).toHaveBeenCalledTimes(1);
      expect(harness.setModel).not.toHaveBeenCalled();

      harness.propsResponse = undefined;
      harness.resize(16_384);
      await harness.expectProbeAfter(10_000);
      expect(harness.setModel).toHaveBeenCalledTimes(1);
    },
  );

  it.each([() => Response.json({}), () => Response.json({ model_alias: " " })])(
    "applies a valid properties object that lacks an alias",
    async (response) => {
      const harness = await selectedSession();
      harness.propsResponse = response;
      harness.id = "other-model";
      await harness.expectProbeAfter(3_000);
      expect(harness.selected).toBe("other-model");
    },
  );

  it("follows another served ID when properties cannot be read", async () => {
    const harness = await selectedSession();
    harness.propsResponse = () => new Response(null, { status: 503 });
    harness.id = "other-model";
    await harness.expectProbeAfter(3_000);
    expect(harness.selected).toBe("other-model");
  });

  it("can use the row when the optional properties endpoint is absent", async () => {
    const harness = await selectedSession();
    harness.propsResponse = () => new Response(null, { status: 404 });
    await harness.expectProbeAfter(3_000);
    expect(harness.registerProvider).toHaveBeenLastCalledWith(
      "basalt",
      expect.objectContaining({
        models: [expect.objectContaining({ contextWindow: 65_536 })],
      }),
    );
  });

  it("replaces the entry only when the registration changes", async () => {
    const harness = await session("ready");
    harness.row = { ...model, created: 42 };
    await harness.expectProbeAfter(30_000);
    expect(harness.registerProvider).toHaveBeenCalledTimes(1);
    harness.row = { ...model, max_output_tokens: 100 };
    await harness.expectProbeAfter(30_000);
    expect(harness.registerProvider).toHaveBeenCalledTimes(2);
  });

  it("leaves a selected model untouched and reconciles after deselection", async () => {
    const harness = await session("ready");
    harness.provider = "basalt";
    await harness.emit("model_select");
    harness.state = "offline";
    await harness.expectProbeAfter(3_000);
    await harness.expectProbeAfter(10_000);
    expect(harness.unregisterProvider).not.toHaveBeenCalled();
    expect(harness.notify).toHaveBeenCalledTimes(1);
    harness.provider = "cloud";
    await harness.emit("model_select");
    expect(harness.unregisterProvider).toHaveBeenCalledExactlyOnceWith(
      "basalt",
    );
  });

  it("defers catalogue writes until generation has ended", async () => {
    const harness = await session();
    harness.idle = false;
    harness.state = "ready";
    await harness.expectProbeAfter(10_000);
    expect(harness.registerProvider).not.toHaveBeenCalled();
    harness.idle = true;
    await harness.emit("agent_end");
    expect(harness.registerProvider).toHaveBeenCalledTimes(1);
  });

  it("runs one discovery at a time and cancels it on shutdown", async () => {
    const harness = await session();
    harness.state = "pending";
    await harness.expectProbeAfter(10_000);
    const probes = harness.probes;
    await harness.emit("input");
    await harness.emit("agent_end");
    expect(harness.probes).toBe(probes);
    await harness.emit("session_shutdown");
    expect(harness.signals.at(-1)!.aborted).toBe(true);
    harness.state = "ready";
    harness.release!();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(harness.registerProvider).not.toHaveBeenCalled();
    expect(harness.probes).toBe(probes);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["session_start", "session_switch", "session_branch"])(
    "keeps a single monitor after %s",
    async (event) => {
      const harness = await session();
      await harness.emit(event);
      expect(vi.getTimerCount()).toBe(1);
      await harness.expectProbeAfter(10_000);
    },
  );
});

describe("Selected Basalt model synchronization", () => {
  it("applies new metadata under the same ID and keeps the level", async () => {
    const harness = await selectedSession();
    harness.resize(32_000);
    await harness.expectProbeAfter(3_000);
    expect(harness.registerProvider).toHaveBeenLastCalledWith(
      "basalt",
      expect.objectContaining({
        models: [expect.objectContaining({ contextWindow: 32_000 })],
      }),
    );
    expect(harness.setModel).toHaveBeenCalledExactlyOnceWith({
      provider: "basalt",
      id: "local",
    });
    expect(harness.level).toBe("high");
    expect(harness.notify).toHaveBeenCalledExactlyOnceWith(
      "Basalt model updated: context 32768 → 32000",
      "info",
    );
    await harness.expectProbeAfter(3_000);
    expect(harness.registerProvider).toHaveBeenCalledTimes(2);
    expect(harness.setModel).toHaveBeenCalledTimes(1);
  });

  it("leaves the thinking level to OMP", async () => {
    const harness = await selectedSession(true);
    harness.resize(16_384);
    await harness.expectProbeAfter(3_000);
    expect(harness.setModel).toHaveBeenCalledTimes(1);
    expect(harness.setThinkingLevel).not.toHaveBeenCalled();
  });

  it("follows another served ID and reports lost capabilities", async () => {
    const harness = await selectedSession();
    harness.id = "other-model";
    harness.row = { ...model, reasoning: undefined };
    harness.props = { default_generation_settings: { n_ctx: 32768 } };
    harness.row = { ...harness.row, architecture: undefined };
    await harness.expectProbeAfter(3_000);
    expect(harness.selected).toBe("other-model");
    expect(harness.notify).toHaveBeenCalledExactlyOnceWith(
      "Basalt model updated: model local → other-model, reasoning on → off",
      "info",
    );
  });

  it("reports removed image input", async () => {
    const harness = new Harness();
    harness.props = { ...props, modalities: { vision: true } };
    await harness.activate("ready");
    await harness.emit("session_start");
    harness.provider = "basalt";
    await harness.emit("model_select");
    harness.props = props;
    await harness.expectProbeAfter(3_000);
    expect(harness.notify).toHaveBeenCalledExactlyOnceWith(
      "Basalt model updated: image input on → off",
      "info",
    );
  });

  it.each([false, true])(
    "reports output budget and reasoning controls (OMP=%s)",
    async (omp) => {
      const harness = await selectedSession(omp);
      harness.row = {
        ...model,
        max_output_tokens: 2048,
        reasoning: {
          supported_efforts: omp
            ? ["low", "high", "max"]
            : ["off", "low", "high", "max"],
          default_effort: "max",
        },
      };
      await harness.expectProbeAfter(3_000);
      const expected = omp
        ? "reasoning default high → max, reasoning disable none-effort → omit"
        : "reasoning off value none → off";
      expect(harness.notify).toHaveBeenCalledExactlyOnceWith(
        `Basalt model updated: output budget 4096 → 2048, reasoning efforts low/high → low/high/max, ${expected}`,
        "info",
      );
    },
  );

  it("stays silent when only the creation time changes", async () => {
    const harness = await selectedSession();
    harness.row = { ...model, created: 42 };
    await harness.expectProbeAfter(3_000);
    expect(harness.setModel).not.toHaveBeenCalled();
    expect(harness.notify).not.toHaveBeenCalled();
  });

  it("waits for the generation to end", async () => {
    const harness = await selectedSession();
    harness.idle = false;
    harness.resize(16_384);
    await harness.expectProbeAfter(3_000);
    expect(harness.setModel).not.toHaveBeenCalled();
    harness.idle = true;
    await harness.emit("agent_end");
    expect(harness.setModel).toHaveBeenCalledTimes(1);
  });

  it("never selects Basalt while another provider is selected", async () => {
    const harness = await session("ready");
    harness.resize(16_384);
    await harness.expectProbeAfter(30_000);
    expect(harness.setModel).not.toHaveBeenCalled();
  });

  it("warns once when selection is refused and retries", async () => {
    const harness = await selectedSession();
    harness.setModel.mockResolvedValueOnce(false);
    harness.setModel.mockRejectedValueOnce(new Error("no auth"));
    const previous = harness.registerProvider.mock.lastCall?.[1];
    harness.resize(32_000);
    await harness.expectProbeAfter(3_000);
    expect(harness.registerProvider).toHaveBeenLastCalledWith(
      "basalt",
      previous,
    );
    await harness.expectProbeAfter(3_000);
    expect(harness.registerProvider).toHaveBeenLastCalledWith(
      "basalt",
      previous,
    );
    expect(harness.notify).toHaveBeenCalledExactlyOnceWith(
      "Basalt model could not be updated",
      "warning",
    );
    await harness.expectProbeAfter(3_000);
    expect(harness.setModel).toHaveBeenCalledTimes(3);
    expect(harness.registerProvider).toHaveBeenCalledTimes(6);
    expect(harness.notify).toHaveBeenLastCalledWith(
      "Basalt model updated: context 32768 → 32000",
      "info",
    );
  });

  it.each([false, true])(
    "restores the previous registry entry when changing model ID fails (OMP=%s)",
    async (omp) => {
      const harness = await selectedSession(omp);
      const previous = harness.registerProvider.mock.lastCall?.[1];
      harness.id = "replacement";
      harness.setModel.mockResolvedValueOnce(false);
      await harness.expectProbeAfter(3_000);
      expect(harness.selected).toBe("local");
      expect(harness.registerProvider).toHaveBeenLastCalledWith(
        "basalt",
        previous,
      );
      expect(harness.unregisterProvider).not.toHaveBeenCalled();

      await harness.expectProbeAfter(3_000);
      expect(harness.selected).toBe("replacement");
      expect(harness.registerProvider).toHaveBeenLastCalledWith(
        "basalt",
        expect.objectContaining({
          models: [expect.objectContaining({ id: "replacement" })],
        }),
      );
    },
  );

  it("reconciles an unconfirmed candidate in the next session without a late registry write", async () => {
    const harness = await selectedSession();
    let refuse!: (selected: boolean) => void;
    harness.id = "replacement";
    harness.setModel.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          refuse = resolve;
        }),
    );
    await harness.expectProbeAfter(3_000);
    await harness.emit("session_switch");
    refuse(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(harness.selected).toBe("local");
    expect(harness.registerProvider).toHaveBeenCalledTimes(2);

    await harness.expectProbeAfter(3_000);
    expect(harness.selected).toBe("replacement");
    expect(harness.setModel).toHaveBeenCalledTimes(2);
  });

  it("updates before a submitted prompt is processed", async () => {
    const harness = await selectedSession();
    harness.resize(16_384);
    await expect(harness.submit()).resolves.toBeUndefined();
    expect(harness.setModel).toHaveBeenCalledTimes(1);
  });

  it("lets the prompt through when the check fails", async () => {
    const harness = await selectedSession();
    harness.state = "offline";
    await expect(harness.submit()).resolves.toBeUndefined();
    expect(harness.setModel).not.toHaveBeenCalled();
    expect(harness.unregisterProvider).not.toHaveBeenCalled();
  });

  it.each(["another provider", "busy Basalt"])(
    "does not probe on input for %s",
    async (mode) => {
      const harness =
        mode === "another provider"
          ? await session("ready")
          : await selectedSession();
      if (mode === "busy Basalt") harness.idle = false;
      await vi.advanceTimersByTimeAsync(1_000);
      const probes = harness.probes;
      expect(harness.submit()).toBeUndefined();
      expect(harness.probes).toBe(probes);
      await harness.expectProbeAfter(
        mode === "another provider" ? 29_000 : 2_000,
      );
    },
  );

  it("joins a check in flight and releases it on shutdown", async () => {
    const harness = await selectedSession();
    harness.state = "pending";
    await harness.expectProbeAfter(3_000);
    const probes = harness.probes;
    let settled = false;
    const submitted = Promise.resolve(harness.submit()).then(
      () => (settled = true),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    expect(harness.probes).toBe(probes);
    await harness.emit("session_shutdown");
    harness.release!();
    await submitted;
    expect(harness.setModel).not.toHaveBeenCalled();
  });
});

describe("selected session protection", () => {
  it.each([false, true])(
    "holds a prompt after a same-alias context reduction and allows a retry (OMP=%s)",
    async (omp) => {
      const harness = await selectedSession(omp);
      harness.contextTokens = 16_380;
      harness.resize(16_384);
      const input = { text: "one two three four", source: "interactive" };
      const expected = omp ? { handled: true } : { action: "handled" };
      await expect(harness.submit(input)).resolves.toEqual(expected);
      expect(harness.draft).toBe(input.text);
      expect(harness.notify).toHaveBeenLastCalledWith(
        expect.stringContaining("context limit: 16384"),
        "warning",
      );
      expect(harness.setModel).toHaveBeenCalledTimes(1);

      harness.draft = "a newer draft";
      harness.state = "offline";
      await expect(harness.submit(input)).resolves.toEqual(expected);
      expect(harness.draft).toBe("a newer draft");

      harness.contextTokens = 100;
      await expect(
        harness.submit({ text: "short retry" }),
      ).resolves.toBeUndefined();
    },
  );

  it.each(["another provider", "session replacement"])(
    "holds an oversized prompt after a known reduction and %s",
    async (change) => {
      const harness =
        change === "another provider"
          ? await session("ready")
          : await selectedSession();
      harness.resize(16_384);
      await harness.expectProbeAfter(
        change === "another provider" ? 30_000 : 3_000,
      );
      if (change === "another provider") {
        harness.provider = "basalt";
        await harness.emit("model_select");
      } else {
        await harness.emit("session_switch");
      }
      harness.contextTokens = 20_000;
      harness.reportedUsageWindow = 16_384;
      await expect(harness.submit({ text: "prompt" })).resolves.toEqual({
        action: "handled",
      });
    },
  );

  it("does not hold a prompt using an estimate tied to a previous context window", async () => {
    const harness = await selectedSession();
    harness.resize(16_384);
    harness.contextTokens = 20_000;
    harness.reportedUsageWindow = 32_768;
    await expect(harness.submit({ text: "short" })).resolves.toBeUndefined();
  });

  it("uses the retained branch and holds pending images with either harness result shape", async () => {
    const harness = new Harness();
    harness.omp = true;
    harness.props = { ...props, modalities: { vision: true } };
    await harness.activate("ready");
    await harness.emit("session_start");
    harness.provider = "basalt";
    await harness.emit("model_select");
    const picture = { type: "image", data: "fixture" };
    const retained = [{ role: "user", content: [picture] }];
    harness.retained = retained;
    harness.props = props;
    await expect(
      harness.submit({ text: "headless RPC input", source: "rpc" }),
    ).resolves.toEqual({ handled: true });
    expect(harness.retained).toEqual(retained);
    expect(harness.draft).toBe("");
    expect(harness.notify).toHaveBeenLastCalledWith(
      expect.stringContaining("retained conversation contains an image"),
      "warning",
    );

    harness.retained = [{ role: "user", content: "Compacted text summary" }];
    await expect(
      harness.submit({ text: "short", images: [picture] }),
    ).resolves.toEqual({ handled: true });
    await expect(
      harness.submit({ text: "compatible text" }),
    ).resolves.toBeUndefined();

    harness.provider = "cloud";
    expect(harness.submit({ images: [picture] })).toBeUndefined();
    await vi.advanceTimersByTimeAsync(0);
  });

  it("lets the prompt through if the harness cannot supply retained history", async () => {
    const harness = await selectedSession();
    harness.context.sessionManager.buildSessionContext = () => {
      throw new Error("history unavailable");
    };
    await expect(harness.submit({ text: "prompt" })).resolves.toBeUndefined();
    expect(harness.notify).not.toHaveBeenCalled();
  });

  it("keeps a pending image blocked when the retained history or usage estimate cannot be read", async () => {
    const harness = await selectedSession();
    harness.resize(16_384);
    harness.context.sessionManager.buildSessionContext = () => {
      throw new Error("history unavailable");
    };
    harness.context.getContextUsage = () => {
      throw new Error("usage unavailable");
    };
    await expect(
      harness.submit({ text: "prompt", images: [{ type: "image" }] }),
    ).resolves.toEqual({
      action: "handled",
    });
    expect(harness.notify).toHaveBeenLastCalledWith(
      expect.stringContaining("submission contains an image"),
      "warning",
    );
  });

  it.each([false, true])(
    "keeps a confirmed conflict held when notification fails (OMP=%s)",
    async (omp) => {
      const harness = await selectedSession(omp);
      harness.notify.mockImplementation(() => {
        throw new Error("UI unavailable");
      });
      const diagnostic = vi
        .spyOn(process.stderr, "write")
        .mockReturnValue(true);
      try {
        await expect(
          harness.submit({ text: "prompt", images: [{ type: "image" }] }),
        ).resolves.toEqual(omp ? { handled: true } : { action: "handled" });
        expect(diagnostic).toHaveBeenCalledWith(
          expect.stringContaining("submission contains an image"),
        );
      } finally {
        diagnostic.mockRestore();
      }
    },
  );

  it("keeps a reported conflict held when editor recovery fails", async () => {
    const harness = await selectedSession();
    harness.context.ui.setEditorText = () => {
      throw new Error("editor unavailable");
    };
    await expect(
      harness.submit({
        text: "prompt",
        source: "interactive",
        images: [{ type: "image" }],
      }),
    ).resolves.toEqual({ action: "handled" });
    expect(harness.notify).toHaveBeenCalledTimes(1);
  });

  it.each(["provider switch", "session replacement"])(
    "does not hold the old prompt on %s during discovery",
    async (change) => {
      const harness = await selectedSession();
      harness.state = "pending";
      const submitted = harness.submit({
        text: "text",
        images: [{ type: "image" }],
      });
      const finish = harness.release!;
      if (change === "provider switch") harness.provider = "cloud";
      else await harness.emit("session_start");
      harness.state = "ready";
      finish();
      await expect(submitted).resolves.toBeUndefined();
      expect(harness.notify).not.toHaveBeenCalled();
    },
  );
});

describe("small context warning", () => {
  const warnings = (harness: Harness) =>
    harness.notify.mock.calls
      .map(([message]) => String(message))
      .filter((message) => message.includes("may be too small"));

  async function served(context: number, provider = "basalt") {
    const harness = new Harness();
    harness.resize(context);
    await harness.activate("ready");
    await harness.emit("session_start");
    harness.provider = provider;
    await harness.emit("model_select");
    return harness;
  }

  it("warns once when the selected context is small from the start", async () => {
    const harness = await served(8192);
    await vi.advanceTimersByTimeAsync(30_000);
    await harness.submit();

    expect(warnings(harness)).toEqual([
      "Basalt context is 8192 tokens, which may be too small for this harness. Restart the model with at least 32000 tokens (65536 recommended).",
    ]);
  });

  it("warns while properties stay unreadable after a small row fallback", async () => {
    const harness = new Harness();
    harness.row = { ...model, context_length: 8192, meta: { n_ctx: 8192 } };
    harness.propsResponse = () => new Response(null, { status: 503 });
    await harness.activate("ready");
    await harness.emit("session_start");
    harness.provider = "basalt";
    await harness.emit("model_select");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(warnings(harness)).toHaveLength(1);
  });

  it("retries a warning when the notification fails", async () => {
    const harness = new Harness();
    harness.resize(8192);
    harness.notify.mockImplementationOnce(() => {
      throw new Error("ui unavailable");
    });
    await harness.activate("ready");
    await harness.emit("session_start");
    harness.provider = "basalt";
    await harness.emit("model_select");
    await vi.advanceTimersByTimeAsync(3_000);
    expect(warnings(harness)).toHaveLength(2);
  });

  it("keeps retrying a refused-selection warning when the notification fails", async () => {
    const harness = await selectedSession();
    harness.setModel.mockResolvedValue(false);
    harness.notify.mockImplementationOnce(() => {
      throw new Error("ui unavailable");
    });
    harness.resize(16_384);
    await harness.expectProbeAfter(3_000);
    await harness.expectProbeAfter(3_000);
    expect(
      harness.notify.mock.calls.filter(
        ([m]) => m === "Basalt model could not be updated",
      ),
    ).toHaveLength(2);
  });

  it("stays silent for a large context or another provider", async () => {
    expect(warnings(await served(32_768))).toEqual([]);
    expect(warnings(await served(8192, "cloud"))).toEqual([]);
  });

  it("warns again for another small context and for a new session", async () => {
    const harness = await served(8192);
    harness.resize(16_384);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(warnings(harness)).toHaveLength(2);

    await harness.emit("session_start");
    await harness.emit("model_select");
    expect(warnings(harness)).toHaveLength(3);
  });
});

describe("Basalt commands", () => {
  it.each([false, true])(
    "shows the cached model and capabilities without probing (OMP=%s)",
    async (omp) => {
      const harness = new Harness();
      harness.omp = omp;
      await harness.activate("ready");
      await harness.emit("session_start");
      const calls = harness.request.mock.calls.length;
      await harness.commands.get("basalt")!.handler("status", harness.context);
      expect(harness.request).toHaveBeenCalledTimes(calls);
      const message = harness.notify.mock.lastCall?.[0];
      expect(message).toContain("Endpoint: http://127.0.0.1:8080");
      expect(message).toContain("Discovery: ready");
      expect(message).toContain("Served model: local");
      expect(message).toContain("Effective context: 32768 tokens");
      expect(message).toContain("Vision: off");
      expect(message).toContain("none, low, high");
      expect(message).toContain("Registered: basalt/local");
      expect(message).toContain("Selected: cloud/local");
    },
  );

  it("states unknown reasoning and output fields explicitly", async () => {
    const harness = new Harness();
    harness.row = { ...model, reasoning: undefined };
    harness.props = {
      ...props,
      chat_template_caps: { supports_reasoning_effort: true },
    };
    await harness.activate("ready");
    await harness.emit("session_start");
    await harness.commands.get("basalt")!.handler("status", harness.context);
    const message = harness.notify.mock.lastCall?.[0];
    expect(message).toContain("Reasoning mode: unknown");
    expect(message).toContain("Effort control: true");
    expect(message).toContain("Preserve reasoning: unknown");
    expect(message).toContain("Advertised output limit: unknown");
  });

  it("explains an invalid origin without leaking it or probing", async () => {
    vi.stubEnv(
      "PI_BASALT_BASE_URL",
      "https://secret-at-invalid-origin.example.com",
    );
    const harness = new Harness();
    await harness.activate();
    for (const arg of ["status", "refresh", "", "unexpected words"]) {
      await harness.commands.get("basalt")!.handler(arg, harness.context);
    }
    expect(harness.request).not.toHaveBeenCalled();
    const messages = harness.notify.mock.calls
      .map(([message]) => message)
      .join(" ");
    expect(messages).toContain("invalid Basalt origin");
    expect(messages).toContain("/basalt status");
    expect(messages).toContain("/basalt refresh");
    expect(messages).not.toContain("secret-at-invalid-origin");
  });

  it("forces discovery without switching from another provider", async () => {
    const harness = await session();
    harness.state = "ready";
    await harness.commands.get("basalt")!.handler("refresh", harness.context);
    expect(harness.registerProvider).toHaveBeenCalledTimes(1);
    expect(harness.setModel).not.toHaveBeenCalled();
    expect(harness.notify).toHaveBeenLastCalledWith(
      expect.stringContaining("Discovery: ready"),
      "info",
    );

    harness.state = "offline";
    await harness.commands.get("basalt")!.handler("refresh", harness.context);
    expect(harness.notify).toHaveBeenLastCalledWith(
      expect.stringContaining("Last known model: local"),
      "info",
    );
    expect(harness.notify.mock.lastCall?.[0]).toContain("Discovery: offline");
  });

  it("joins a check in progress and defers catalogue changes while busy", async () => {
    const harness = await session("ready");
    harness.state = "pending";
    await harness.expectProbeAfter(30_000);
    const probes = harness.probes;
    harness.idle = false;
    harness.resize(16_384);
    const result = harness.commands
      .get("basalt")!
      .handler("refresh", harness.context);
    expect(harness.probes).toBe(probes);
    harness.state = "ready";
    harness.release!();
    await result;
    expect(harness.probes).toBe(probes);
    expect(harness.registerProvider).toHaveBeenCalledTimes(1);
    expect(harness.notify.mock.lastCall?.[0]).toContain(
      "Effective context: 16384 tokens",
    );
    expect(harness.notify.mock.lastCall?.[0]).toContain(
      "Catalogue changes require an idle session",
    );
  });
});

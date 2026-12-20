import { discoverBasaltModel } from "./discovery.js";
import type { BasaltDiscoveryResult } from "./discovery.js";
import { describeUpdate } from "./update.js";
import type { PublishedModel } from "./update.js";
import type { BasaltModelMetadata } from "./metadata.js";
import type { PromptLimits } from "./protection.js";

export interface SessionContext {
  readonly model?: { provider: string; id?: string };
  modelRegistry: { find(provider: string, id: string): unknown };
  isIdle(): boolean;
  hasUI: boolean;
  getContextUsage?():
    { tokens: number | null; contextWindow?: number } | undefined;
  sessionManager?: {
    buildSessionContext?(): { messages: readonly unknown[] };
  };
  ui: {
    notify(message: string, type?: "info" | "warning"): void;
    getEditorText?(): string;
    setEditorText?(text: string): void;
  };
}

export interface BasaltCatalogue<Registration> {
  register(model: Registration): void;
  withdraw(): void;
  select(model: Registration, context: SessionContext): Promise<boolean>;
}

export interface MonitorOptions<Registration> {
  origin: string;
  initial: BasaltDiscoveryResult;
  describe(observation: BasaltDiscoveryResult): Registration | undefined;
  catalogue: BasaltCatalogue<Registration>;
  published?: Registration;
}

const lifecycleStates = new Set([
  "ready",
  "loading",
  "unloaded",
  "sleeping",
  "failed",
]);

function availabilityOf(observation: BasaltDiscoveryResult): string {
  if (observation.status === "ready") return `ready: ${observation.model.id}`;
  return lifecycleStates.has(observation.status)
    ? observation.status
    : "unavailable";
}

const minimumContext = 32_000;

export function createBasaltMonitor<Registration extends PublishedModel>(
  options: MonitorOptions<Registration>,
) {
  let latest = options.initial;
  let knownModel: BasaltModelMetadata | undefined =
    latest.status === "ready" ? latest.model : undefined;
  let previousContext: number | undefined;
  let epoch = 0;
  let warnedContext: string | undefined;
  let inconclusive = false;
  let published = options.published;
  let unapplied: { previous?: Registration; warned: boolean } | undefined;
  let running: Promise<void> | undefined;
  let context: SessionContext | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: AbortController | undefined;

  const selected = () => context?.model?.provider === "basalt";

  function notify(
    session: SessionContext,
    message: string,
    type: "info" | "warning",
  ): boolean {
    if (!session.hasUI) return false;
    try {
      session.ui.notify(message, type);
      return true;
    } catch {
      return false;
    }
  }

  function delay(): number {
    if (inconclusive) return 10_000;
    if (latest.status === "loading") return 2_000;
    if (selected() && lifecycleStates.has(latest.status)) return 3_000;
    return latest.status === "ready" && options.describe(latest)
      ? 30_000
      : 10_000;
  }

  async function reconcile(current: AbortController): Promise<void> {
    if (!context || !context.isIdle()) return;
    const model = options.describe(latest);
    const changed = JSON.stringify(model) !== JSON.stringify(published);
    if (!selected()) {
      unapplied = undefined;
      if (!changed) return;
      if (model) options.catalogue.register(model);
      else options.catalogue.withdraw();
      published = model;
      return;
    }
    const staged =
      unapplied && published !== unapplied.previous ? unapplied : undefined;
    if (!model) {
      if (staged) restoreRegistration(staged.previous);
      return;
    }
    if (!changed && !staged) {
      unapplied = undefined;
      return;
    }
    if (changed) {
      unapplied ??= { previous: published, warned: false };
      options.catalogue.register(model);
      published = model;
    }
    await select(model, context, current);
  }

  function restoreRegistration(previous: Registration | undefined): void {
    if (previous) options.catalogue.register(previous);
    else options.catalogue.withdraw();
    published = previous;
  }

  async function select(
    model: Registration,
    session: SessionContext,
    current: AbortController,
  ): Promise<void> {
    const update = unapplied!;
    const applied = await options.catalogue
      .select(model, session)
      .catch(() => false);
    if (pending !== current) return;
    if (applied) {
      unapplied = undefined;
      notify(session, describeUpdate(update.previous, model), "info");
    } else {
      restoreRegistration(update.previous);
      if (!update.warned)
        update.warned = notify(
          session,
          "Basalt model could not be updated",
          "warning",
        );
    }
  }

  function record(observation: BasaltDiscoveryResult): void {
    if (observation.status === "ready") {
      const before = knownModel?.contextWindow;
      const after = observation.model.contextWindow;
      knownModel = observation.model;
      if (before !== undefined && after !== undefined && after < before) {
        previousContext = Math.max(previousContext ?? 0, before);
      } else if (
        after !== undefined &&
        previousContext !== undefined &&
        after >= previousContext
      ) {
        previousContext = undefined;
      }
    }
    const before = availabilityOf(latest);
    const after = availabilityOf(observation);
    latest = observation;
    const replaced = before.startsWith("ready") && after.startsWith("ready");
    if (before !== after && !replaced && selected() && context)
      notify(
        context,
        `Basalt: ${after}`,
        observation.status === "ready" ? "info" : "warning",
      );
  }

  function warnSmallContext(): void {
    if (!context?.hasUI || !selected() || latest.status !== "ready") return;
    const { id, contextWindow } = latest.model;
    if (context.model?.id !== id) return;
    if (contextWindow === undefined || contextWindow >= minimumContext) return;
    const key = `${id} ${contextWindow}`;
    if (key === warnedContext) return;
    if (
      notify(
        context,
        `Basalt context is ${contextWindow} tokens, which may be too small for this harness. Restart the model with at least ${minimumContext} tokens (65536 recommended).`,
        "warning",
      )
    )
      warnedContext = key;
  }

  function schedule(): void {
    clearTimeout(timer);
    if (!context) return;
    timer = setTimeout(() => void check(), delay());
    timer.unref?.();
  }

  function check(): Promise<void> | undefined {
    if (!context) return undefined;
    if (pending) return running;
    clearTimeout(timer);
    const current = new AbortController();
    pending = current;
    running = observe(current);
    return running;
  }

  async function observe(current: AbortController): Promise<void> {
    try {
      const observation = await discoverBasaltModel({
        origin: options.origin,
        signal: current.signal,
      });
      if (pending !== current) return;
      inconclusive =
        observation.status === "inconsistent-model" ||
        (observation.status === "ready" &&
          observation.propertiesIncomplete === true &&
          knownModel?.id === observation.model.id);
      if (!inconclusive && observation.status !== "cancelled") {
        record(observation);
        await reconcile(current);
      }
      if (pending === current && observation.status !== "cancelled")
        warnSmallContext();
    } catch {
      if (pending !== current) return;
    }
    if (pending !== current) return;
    pending = undefined;
    schedule();
  }

  function stop(): void {
    epoch++;
    inconclusive = false;
    clearTimeout(timer);
    pending?.abort();
    pending = undefined;
    running = undefined;
    if (published === unapplied?.previous) unapplied = undefined;
    context = undefined;
  }

  return {
    start(session: SessionContext): void {
      stop();
      warnedContext = undefined;
      context = session;
      schedule();
    },
    status() {
      return {
        state: inconclusive ? "inconclusive" : latest.status,
        model: knownModel,
        registeredId: published?.id,
      };
    },
    check(session: SessionContext): Promise<void> | undefined {
      if (!context) return undefined;
      context = session;
      return check();
    },
    beforePrompt(
      session: SessionContext,
    ): Promise<PromptLimits | undefined> | undefined {
      if (!context) return undefined;
      context = session;
      if (!selected() || !session.isIdle()) return undefined;
      const current = epoch;
      return check()?.then(() => {
        if (epoch !== current || !selected() || !session.isIdle())
          return undefined;
        if (!knownModel || knownModel.id !== session.model?.id)
          return undefined;
        const limit = knownModel.contextWindow;
        return {
          vision: knownModel.vision,
          contextWindow:
            limit !== undefined &&
            previousContext !== undefined &&
            limit < previousContext
              ? limit
              : undefined,
        };
      });
    },
    stop,
  };
}

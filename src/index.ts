import process from "node:process";
import { formatBasaltStatus } from "./commands.js";
import {
  defaultBasaltOrigin,
  discoverBasaltModel,
  resolveBasaltOrigin,
} from "./discovery.js";
import type { BasaltDiscoveryResult } from "./discovery.js";
import { createBasaltMonitor } from "./monitor.js";
import type { SessionContext } from "./monitor.js";
import { modelRegistration } from "./provider.js";
import {
  describePromptConflicts,
  findPromptConflicts,
  readPromptInput,
} from "./protection.js";
import type { HandledInput } from "./protection.js";

type Registration = NonNullable<ReturnType<typeof modelRegistration>>;

interface ExtensionApi {
  registerCommand(
    name: string,
    options: {
      description: string;
      handler(args: string, context: SessionContext): Promise<void>;
    },
  ): void;
  registerProvider(
    name: string,
    config: {
      baseUrl: string;
      api: "openai-completions";
      apiKey: string;
      models: Registration[];
    },
  ): void;
  unregisterProvider(name: string): void;
  setModel(model: unknown): Promise<boolean>;
  getThinkingLevel(): unknown;
  setThinkingLevel(level: unknown): void;
  on(
    event: string,
    handler: (
      event: unknown,
      context: SessionContext,
    ) => void | Promise<HandledInput | undefined>,
  ): void;
}

function tryHostCall<T>(call: () => T): T | undefined {
  try {
    return call();
  } catch {
    return undefined;
  }
}

function registerBasaltCommand(
  api: ExtensionApi,
  origin?: string,
  monitor?: ReturnType<typeof createBasaltMonitor<Registration>>,
): void {
  api.registerCommand("basalt", {
    description: "Show or refresh the local Basalt status",
    async handler(args, context) {
      const command = args.trim();
      let message: string;
      if (command !== "status" && command !== "refresh") {
        message = "Usage: /basalt status or /basalt refresh";
      } else if (!origin || !monitor) {
        message =
          "Basalt: invalid Basalt origin. Set PI_BASALT_BASE_URL to a loopback origin.";
      } else {
        const currentMonitor = monitor;
        const refreshing =
          command === "refresh" ? currentMonitor.check(context) : undefined;
        await refreshing;
        message = formatBasaltStatus(
          origin,
          currentMonitor.status(),
          context.model,
        );
        if (command === "refresh") {
          if (!refreshing) message += "\nRefresh requires an active session.";
          else if (!context.isIdle())
            message += "\nCatalogue changes require an idle session.";
        }
      }
      const reported = tryHostCall(() => {
        if (!context.hasUI) return false;
        context.ui.notify(message, "info");
        return true;
      });
      if (!reported) tryHostCall(() => process.stderr.write(message + "\n"));
    },
  });
}

export default async function activate(api: ExtensionApi): Promise<void> {
  const origin = resolveBasaltOrigin(
    process.env.PI_BASALT_BASE_URL ?? defaultBasaltOrigin,
  );
  if (!origin) {
    registerBasaltCommand(api);
    return;
  }

  const harness =
    "getServiceTiers" in api && typeof api.getServiceTiers === "function"
      ? "omp"
      : "pi";
  const describe = (observation: BasaltDiscoveryResult) =>
    observation.status === "ready"
      ? modelRegistration(observation.model, harness)
      : undefined;
  const register = (model: Registration) =>
    api.registerProvider("basalt", {
      baseUrl: new URL("/v1", origin).href,
      api: "openai-completions",
      apiKey: "basalt-local",
      models: [model],
    });

  const initial = await discoverBasaltModel({ origin });
  const published = describe(initial);
  if (published) register(published);

  const sessionMonitor = createBasaltMonitor({
    origin,
    initial,
    describe,
    published,
    catalogue: {
      register,
      withdraw: () => api.unregisterProvider("basalt"),
      async select(model, context) {
        const entry = context.modelRegistry.find("basalt", model.id);
        if (!entry) return false;
        const level = api.getThinkingLevel();
        if (!(await api.setModel(entry))) return false;
        if (harness === "pi" && level !== undefined)
          api.setThinkingLevel(level);
        return true;
      },
    },
  });
  registerBasaltCommand(api, origin, sessionMonitor);
  for (const event of ["session_start", "session_switch", "session_branch"])
    api.on(event, (_, context) => sessionMonitor.start(context));
  for (const event of ["model_select", "agent_end", "agent_settled"])
    api.on(event, (_, context) => {
      void sessionMonitor.check(context);
    });
  api.on("input", (event, context) =>
    sessionMonitor
      .beforePrompt(context)
      ?.then((limits): HandledInput | undefined => {
        const input = readPromptInput(event);
        if (
          !limits ||
          !input ||
          context.model?.provider !== "basalt" ||
          !context.isIdle()
        )
          return undefined;
        const retained =
          limits.vision === false
            ? (tryHostCall(
                () => context.sessionManager?.buildSessionContext?.().messages,
              ) ?? [])
            : [];
        const usage =
          limits.contextWindow === undefined
            ? undefined
            : tryHostCall(() => context.getContextUsage?.());
        const tokens =
          usage?.contextWindow === undefined ||
          usage.contextWindow === limits.contextWindow
            ? usage?.tokens
            : undefined;
        const message = describePromptConflicts(
          findPromptConflicts(limits, input, tokens, retained),
        );
        if (!message) return undefined;
        const handled: HandledInput =
          harness === "omp" ? { handled: true } : { action: "handled" };
        const notified = tryHostCall(() => {
          if (!context.hasUI) return false;
          context.ui.notify(message, "warning");
          return true;
        });
        if (!notified) tryHostCall(() => process.stderr.write(message + "\n"));
        tryHostCall(() => {
          if (
            context.hasUI &&
            input.source === "interactive" &&
            context.ui.getEditorText?.() === ""
          ) {
            context.ui.setEditorText?.(input.text);
          }
        });
        return handled;
      })
      .catch(() => undefined),
  );
  api.on("session_shutdown", () => sessionMonitor.stop());
}

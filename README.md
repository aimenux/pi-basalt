# 🪨 pi-basalt

pi-basalt is an extension that connects Pi and Oh My Pi (OMP) to the model served by a local Basalt, however it was launched. It discovers one ready model at startup and keeps watching Basalt for the rest of the session.

## ✨ Features

- 🔍 **Discovery**: finds the single model Basalt serves, with its context, vision, output limit, and reasoning controls.
- 🔄 **Lifecycle monitoring**: picks up Basalt when it starts after the harness, and withdraws a stale entry when it stops.
- 🎯 **Selected model sync**: applies a changed context, vision, output budget, reasoning controls, or model ID without a restart.
- 🛡️ **Session protection**: holds a prompt that cannot fit a reduced context or that sends an image to a text-only model.
- ⚠️ **Small context warning**: warns when the served context is below 32,000 tokens.
- 🧰 **Commands**: `/basalt status` and `/basalt refresh`.

## 🛠️ Development

Use Node.js 22.19 or later on a supported Node release line and npm. The Windows and Linux CI jobs both use Node.js 22.19.

```sh
npm ci
npm run typecheck
npm run build
npm test
npm run lint
npm run format:check
```

TypeScript emits ESM into `dist/`. The discovery tests use fixtures and a loopback HTTP server. Use `npm run format` to apply formatting.

Development changes follow OpenSpec. The project is licensed under MIT.

## 🔍 Model discovery

`discoverBasaltModel()` returns one observation of a single model served by Basalt 0.10.0. It uses `GET /health`, `GET /v1/models`, and optionally `GET /props`. The default origin is `http://127.0.0.1:8080`. The client accepts an explicit loopback origin, an abort signal, and a deadline in milliseconds. It uses a three-second deadline by default and rejects redirects.

A ready observation preserves the model ID announced by Basalt, whether it is an alias or the model name. The effective context comes from matching properties, then the model row's `context_length`, then `meta.n_ctx`. An unreported context or output limit stays unknown. The reported input modalities come from the model row. Use the separate vision field for effective image support because matching runtime properties take precedence. Reasoning effort names and their advertised default are preserved.

Other outcomes distinguish startup or loading, unloaded or sleeping models, a reported model failure, ambiguous model lists, identity mismatches, and transport or response errors. Authentication and multi-model selection are outside this client. The endpoints are read separately, so a reload under an unchanged alias can occur between responses.

## 📦 Use a local build

Start Basalt, then run `npm run package`. It builds the extension and writes the archive and its extracted `package` directory to `artifacts/`, which Git ignores. On Windows, `.\scripts\publish-windows.ps1` installs the dependencies and does the same. Use the path to `artifacts/package`:

```sh
pi install "/path/to/package"
omp plugin link "/path/to/package"
```

Open the harness and select the model under the `basalt` provider. For example, a server advertising the alias `local` appears as `basalt/local`. Set `PI_BASALT_BASE_URL` to an origin such as `http://127.0.0.1:8123` before launch to use a different local port. Give the origin without `/v1`.

Registration requires an effective context of at least two tokens. When Basalt reports an output limit, registration caps it below the context size. Otherwise the client uses one quarter of the context rounded down, with a minimum of one token and a maximum of 4,096. This local request budget does not describe the server's maximum output.

## 🔄 Lifecycle monitoring

Basalt can start after the harness. The extension checks it again during the session, one request sequence at a time:

| State                                    | Next check |
| ---------------------------------------- | ---------- |
| Loading or starting                      | 2 seconds  |
| Basalt selected and reporting its state  | 3 seconds  |
| Unavailable or inconclusive              | 10 seconds |
| Ready while another provider is selected | 30 seconds |

The `basalt` entry is added, replaced, or withdrawn only while the harness is idle. If an optional properties read fails transiently, the monitor keeps the last known model instead of replacing its runtime limits with values from the model list. A short notification reports availability changes while Basalt is selected. A notification the harness fails to show is retried at the next check.

## 🎯 Selected model synchronization

While a Basalt model is selected, the extension applies a changed context window, output budget, image input, reasoning controls, or model ID to it, and reports what changed. It checks Basalt once more before a submitted prompt is processed if Basalt is selected and the harness is idle. An unreachable or loading server leaves the selected model as it is, and nothing is saved to the harness settings.

Reasoning controls follow what Basalt advertises. When it lists an off effort, either `none` or `off`, turning reasoning off in Pi or OMP sends that effort explicitly, because omitting `reasoning_effort` leaves the model reasoning at its default.

🚧 Known limitations:

- OMP's own prompt was about 15,500 tokens in testing, so it needs a larger context than that.
- OMP print mode reports no prompt input, so only the startup discovery applies there.
- A change made while a check is already running can be missed by the prompt that joins it. The next check applies it.
- OMP has no model selection event, so the 3 second cadence can start up to 30 seconds after selecting Basalt, or sooner at the next input or end of turn.
- OMP 19.8.4 started with `--no-tools` does not load the extension.
- After `/reload` in Pi while Basalt is unavailable, a previously registered entry can remain until Basalt is ready again.

## 🛡️ Active session protection

In cancellable input paths, the extension can hold a submitted Basalt prompt when a reduced context cannot fit the conversation and the new text, or when a text-only model would receive an image. It uses the harness's retained conversation, including structured image parts that compaction has kept. An image in a different branch or in history replaced by a text summary carries no restriction.

A held prompt leaves the conversation intact and reports the reason. Use a larger context, restore vision, remove a newly attached image for a text retry, or start a new session as appropriate. The interactive editor can recover the submitted text when its draft is empty. Attachments are not recreated or replayed.

An observed context reduction remains relevant when the user later selects Basalt or switches sessions. Context protection uses the harness estimate plus a rough estimate of the new text, with space for a response. An old estimate for a different context, an unknown estimate, or unknown vision does not establish a conflict. Basalt can still reject requests when the estimates differ or the model changes after the check.

Pi 1.10.0 and OMP 19.8.4 expose cancellable input for RPC prompts and their interactive input paths. The safeguard applies where the input hook runs while the harness is idle. Internal follow-ups, modes that skip this hook, and submissions already queued during generation can reach their normal harness paths.

## ⚠️ Small context warning

A harness sends its system prompt and tools with every request, which can exceed a small context before the conversation starts. When the selected Basalt model reports fewer than 32,000 tokens, the extension warns once for that model and context. It does not block the prompt. Restart the model with a larger context, for example with `--max-context 65536`.

## 🧰 Basalt commands

Use these commands inside Pi or OMP with the extension loaded.

| Command           | Behavior                                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/basalt status`  | Shows the configured endpoint, last discovery state, model ID, effective context, vision, reasoning efforts, default effort, reasoning mode, effort control, preserve-reasoning support, and advertised output limit. Unreported values read `unknown`. It also shows the registered Basalt model and the current selection. This command makes no HTTP request. |
| `/basalt refresh` | Checks Basalt immediately or joins a check already in progress, then reports the result. The ordinary rules still apply when the harness is busy or another provider is selected.                                                                                                                                                                                |

An unavailable or inconclusive observation labels retained values as last known. Neither command starts Basalt or sends an inference request.

## ✅ Verify the package with both harnesses

After building and packing, run `node scripts/smoke-provider.mjs <tarball> <pi-cli.js> <omp-executable>` with the paths to the installed harnesses. This runs both package loaders with temporary profiles and exercises the local Chat Completions route against a fixture.

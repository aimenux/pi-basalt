# 🪨 pi-basalt

[![CI](https://github.com/aimenux/pi-basalt/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/aimenux/pi-basalt/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/aimenux/pi-basalt?label=release)](https://github.com/aimenux/pi-basalt/releases/latest)

**Use local Basalt models in Pi and Oh My Pi. Switch models without restarting your session.**

Select `basalt/local` once. When you serve a different model under the same alias, pi-basalt keeps the selected model in sync.

- 🔄 **Stay in the same session.** pi-basalt updates the context window, image input, and reasoning controls as the model changes.
- 🛡️ **Catch incompatible prompts early.** If the new context is too small or the model can no longer accept images in the conversation, pi-basalt can hold the prompt and explain how to recover.
- 🔍 **See what changed.** Run `/basalt status` for the current model and capabilities, or `/basalt refresh` to check immediately.

All you need at runtime is a local [Basalt](https://github.com/jesdga95/basalt) server and either [Pi](https://pi.dev/) or [Oh My Pi (OMP)](https://github.com/can1357/oh-my-pi). The tested versions are **Basalt 0.10.0**, **Pi 1.10.0**, and **OMP 19.8.4**.

[🚀 Quick start](#quick-start) · [🧭 Usage](#using-pi-basalt) · [🛠️ Troubleshooting](#troubleshooting) · [🧪 Real-server tests](#real-server-tests)

<a name="quick-start"></a>

## 🚀 Quick start

### 1. Install the extension

Download the `pi-basalt-<version>.tgz` asset from [GitHub Releases](https://github.com/aimenux/pi-basalt/releases) and extract it to a permanent location. Open a terminal in the folder containing the extracted `package` directory and run the command for your harness.

| Harness  | Command                     |
| -------- | --------------------------- |
| Pi       | `pi install ./package`      |
| Oh My Pi | `omp plugin link ./package` |

Keep the extracted directory in place. The harness loads the extension from that path. The release already contains the built extension. [Build from source](#build-from-source) if you need a development version.

### 2. Start Basalt

Serve a single model on the local machine. Use `--alias local` if you want to keep the same selection when switching models.

```sh
basalt serve /path/to/model.basalt --alias local
```

By default, pi-basalt connects to `http://127.0.0.1:8080`. For a different port, see [Connection settings](#connection-settings). You can also start Basalt with `basalt serve --config basalt_config.json` if the config serves exactly one model.

### 3. Select the model

Open Pi or OMP, select **`basalt/local`** in the model picker, then run `/basalt status` to confirm the connection. If you omitted the alias, select `basalt/<model-id>` using the ID Basalt reports.

You can open the harness before starting Basalt. The model typically appears within about ten seconds after Basalt finishes loading.

<a name="using-pi-basalt"></a>

## 🧭 Using pi-basalt

### Switch models without restarting your session

Stop Basalt and serve the replacement model on the same address with the same alias. Leave Pi or OMP open. pi-basalt updates the selected model while the harness is idle and checks again before a prompt is sent. It also reports what changed.

The extension leaves server startup and shutdown to you. While Basalt is unavailable or loading, a selected Basalt entry keeps its last known details. If Basalt is gone and the entry is unselected, the extension can remove it. Updates are kept in the running harness and do not write to its settings.

| Command           | What it shows                                                                                                                                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/basalt status`  | Server address and state, registered and selected models, context, image input, reasoning controls, and output budget. Unavailable metadata is shown as `unknown`. When disconnected, previous details are marked as last known. |
| `/basalt refresh` | Checks Basalt immediately and reports the result. Use it when you want to verify a change right away.                                                                                                                            |

### Recover a held prompt

| Message                            | What to do                                                                                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The conversation no longer fits    | Serve a model with a larger context, shorten the conversation with a model that can process it, or start a fresh session.                                                                                          |
| The model no longer accepts images | Remove the image if it is only in the new prompt. If an image is already in the conversation history, restore a vision-capable model or start a fresh session.                                                     |
| The context is below 32,000 tokens | This is an advisory. System instructions and tool definitions also consume context. If needed, restart Basalt with a larger context, for example `--max-context 65536` on a model and machine that can support it. |

The extension leaves the conversation intact when it holds a prompt. It restores the text if the editor is empty. Attachments need to be added again. Token counts are estimates, and Basalt still enforces the real limit. Protection applies when you submit while the harness is idle. Messages queued during a reply follow the harness's normal behavior.

<a name="connection-settings"></a>

## 🔌 Connection settings

Set `PI_BASALT_BASE_URL` before starting Pi or OMP to use a different local port.

```sh
export PI_BASALT_BASE_URL=http://127.0.0.1:8123
```

```powershell
$env:PI_BASALT_BASE_URL = "http://127.0.0.1:8123"
```

Use a loopback origin such as `http://localhost:8123`, `http://127.0.0.1:8123`, or `http://[::1]:8123`. Leave out `/v1`, other paths, and credentials. Restart the harness after changing the value. The extension supports one local Basalt server serving one model, with no authentication configuration.

<a name="troubleshooting"></a>

## 🛠️ Troubleshooting

| Symptom                                    | Check                                                                                                                                                                                                |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/basalt status` is missing                | Confirm the package is installed or linked and the extracted directory still exists. In OMP, launch without `--no-tools`, which disables extension loading.                                          |
| No `basalt/…` model appears                | Run `/basalt status` and check its discovery message. Verify the port, wait for Basalt to finish loading, and check that it serves exactly one model with a reported context of at least two tokens. |
| The selected model still shows old details | Check that the alias and address stayed the same, then run `/basalt refresh` if you want an immediate check. A reply already in progress can delay applying the update.                              |
| OMP print mode only sees the initial model | OMP print mode applies the startup discovery but does not pass prompts to extensions. Use an interactive or RPC session to follow changes during a session.                                          |

A small window can be consumed before you type anything. In testing, OMP's system prompt alone could reach roughly 15,500 tokens, depending on the session configuration.

<a name="real-server-tests"></a>

## 🧪 Real-server tests

On Windows with Basalt 0.10.0 and Pi 1.10.0, each extension ran in its own session. The server changed from Qwen4 35B A3B NVFP4 to Gemma 4 26B A4B at the same address and `local` alias. The context went from **16,384 to 8,192 tokens**, image input switched off, and the server stopped advertising reasoning effort controls. We read the selected model after 33 seconds idle, then sent a text prompt.

| Extension tested                                                                            | Selected model after the swap                                   | Next prompt and manual refresh                                                                                                                                                   |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pi-basalt 0.0.1                                                                             | Already showed 8,192 tokens, text only, and reasoning disabled. | Gemma replied without a rescan or reselection.                                                                                                                                   |
| [@maheidem/model-discovery](https://www.npmjs.com/package/@maheidem/model-discovery) 0.19.0 | Still showed 16,384 tokens, image input, and reasoning enabled. | Basalt rejected the prompt because of the requested output budget. A manual source rescan updated context, vision, and reasoning. Pi still reported a 16,384-token output limit. |
| [pi-local-server](https://www.npmjs.com/package/pi-local-server) 0.2.3                      | Still showed 16,384 tokens, image input, and reasoning enabled. | The prompt succeeded. Context and vision updated to 8,192 tokens and text only. Reasoning remained enabled in Pi although Basalt offered only `none`.                            |

**Conclusion.** For switching models behind a stable `basalt/local` alias, pi-basalt gave the most complete result in this test. It updated the selected model before the next prompt and was verified in both Pi and OMP. The other extensions offer broader server discovery.

### Same-session Oh My Pi test

With pi-basalt 0.0.1 and OMP 19.8.4, Qwen4 replied `OK` at **32,768 tokens**. After swapping to Gemma 4 at **16,384 tokens**, the same session showed the smaller context, text-only input, and reasoning disabled before the next prompt. Gemma then replied `YES` without a rescan or model reselection.

In a separate OMP run at **16,384 → 8,192 tokens**, the same metadata updated, and pi-basalt held the next prompt because the estimated input exceeded the reduced context. The other two extensions were tested in Pi only. The requests used text. Vision and reasoning results describe the capabilities shown by each harness.

<a name="update-or-uninstall"></a>

## 🔄 Update or uninstall

To update, extract the new release into the same location and restart the harness. In Pi, you can also use `/reload`. If Basalt is unavailable during reload, Pi can retain the previous entry until the server is ready again.

| Harness  | Uninstall                                                              |
| -------- | ---------------------------------------------------------------------- |
| Pi       | Run `pi list` to find the installed path, then run `pi remove <path>`. |
| Oh My Pi | Run `omp plugin uninstall pi-basalt`.                                  |

<a name="build-from-source"></a>

## 📦 Build from source

Use [Node.js](https://nodejs.org/) 22.19 or later on a supported release line and npm.

```sh
git clone https://github.com/aimenux/pi-basalt.git
cd pi-basalt
npm ci
npm run package
```

On Windows, `.\scripts\publish-windows.ps1` runs the two npm commands. Use `./artifacts/package` in place of `./package` in the [install commands](#1-install-the-extension). To update a source installation, pull the new version, rerun the npm commands in the same directory, and restart or reload the harness.

<details>
<summary>Development checks and implementation details</summary>

### Development checks

```sh
npm run typecheck
npm run build
npm test
npm run lint
npm run format:check
```

TypeScript emits ESM into `dist/`. Use `npm run format` to apply formatting. Changes follow OpenSpec. After packaging, run `node scripts/smoke-provider.mjs <tarball> <pi-cli.js> <omp-executable>` to verify both harnesses with temporary profiles and a fixture server.

### Discovery and reasoning

Each check reads `GET /health`, `GET /v1/models`, and optionally `GET /props`, with a three-second deadline and redirects disabled. The effective context comes from matching `/props` metadata first, then the model row's `context_length` or `meta.n_ctx`. If `/props` briefly fails for a known model, pi-basalt keeps the last known metadata. A swap between endpoint reads can be picked up on the next check.

| Server or session state                               | Typical interval |
| ----------------------------------------------------- | ---------------- |
| Basalt is loading                                     | 2 seconds        |
| The Basalt model is selected                          | 3 seconds        |
| Basalt is unavailable and no Basalt model is selected | 10 seconds       |
| Basalt is ready and another model is selected         | 30 seconds       |

In OMP, the selection can be picked up on the next check or prompt, so the faster checks may take up to 30 seconds to start.

If Basalt advertises an off reasoning effort, Pi sends the reported `none` or `off` value, and OMP sends `none`. If there is no off effort, Pi offers no off level and OMP omits the effort when reasoning is turned off in the harness, leaving the server default in effect.

The registered output budget stays below the context size. Without a server-reported limit, the default is one quarter of the context, capped at 4,096 tokens. This is the harness budget for the model entry.

</details>

<a name="license"></a>

## 📄 License

[MIT](LICENSE).

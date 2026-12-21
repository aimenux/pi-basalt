# 🪨 pi-basalt

pi-basalt is an extension for Pi and Oh My Pi (OMP) that lets them use the model served by a local Basalt server. It finds the model when the harness starts, adds it under the `basalt` provider, and keeps it up to date while you work.

## ✨ Features

- 🔍 **Discovery**: finds the model Basalt serves, with its context, vision, output limit, and reasoning controls.
- 🔄 **Follows Basalt**: picks up Basalt when it starts after the harness, and removes a stale entry when Basalt is gone and no Basalt model is selected.
- 🎯 **Live updates**: applies a new context, vision setting, reasoning controls, or model to the selected model without a restart.
- 🛡️ **Prompt protection**: holds a prompt that no longer fits a reduced context, or that sends an image to a text-only model.
- ⚠️ **Small context warning**: warns when the model context is below 32,000 tokens.
- 🧰 **Commands**: `/basalt status` and `/basalt refresh`.

## 📋 Requirements

- Basalt 0.10.0 running on this machine, for example `basalt serve <model>.basalt` (shorthand for `--model <model>.basalt`, optionally with `--alias local`) or `basalt serve --config basalt_config.json`.
- Pi 1.10.0 or Oh My Pi 19.8.4, the versions tested.
- Node.js 22.19 or later and npm, only to build the extension.

## 🚀 Installation

pi-basalt is not published to a registry yet. Install it from a GitHub release or build it from source.

### From a release

Download `pi-basalt-<version>.tgz` from the [releases page](https://github.com/aimenux/pi-basalt/releases) and extract it into a folder you keep, for example:

```sh
mkdir -p ~/pi-basalt
tar -xzf pi-basalt-0.0.1.tgz -C ~/pi-basalt
```

The extension is in the `package` folder (`~/pi-basalt/package` here). Install it with the commands below, using that path instead of `./artifacts/package`. Node.js is not needed.

### From source

```sh
git clone https://github.com/aimenux/pi-basalt.git
cd pi-basalt
npm ci
npm run package
```

On Windows, `.\scripts\publish-windows.ps1` runs the same two npm commands.

The build writes the extension to `artifacts/package`. Then install it in your harness:

**Pi**

```sh
pi install ./artifacts/package
```

**Oh My Pi**

```sh
omp plugin link ./artifacts/package
```

The harness loads the extension from this folder. Keep it where it is: moving or deleting it disables the extension.

## ▶️ Usage

1. Start Basalt.
2. Open Pi or OMP.
3. Select the model under the `basalt` provider. Its name is the ID Basalt announces: a server with the alias `local` appears as `basalt/local`.
4. Run `/basalt status` to check the connection.

Basalt can also start after the harness. The model appears within about ten seconds once Basalt has finished loading.

### Commands

| Command           | What it does                                                                                                                                                                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/basalt status`  | Shows the Basalt address, the last known state, and the model details: context, vision, reasoning efforts and default, reasoning mode, effort control, preserve-reasoning support, and output limit. It also shows which Basalt model is registered and which model is selected. Values Basalt does not report read `unknown`. |
| `/basalt refresh` | Checks Basalt now and shows the result.                                                                                                                                                                                                                                                                                        |

When Basalt is unavailable, `/basalt status` labels the details as "last known". Neither command starts Basalt or runs the model.

## ⚙️ Configuration

The extension has one setting, read when the harness starts:

| Variable             | Default                 | Purpose                                                                                   |
| -------------------- | ----------------------- | ----------------------------------------------------------------------------------------- |
| `PI_BASALT_BASE_URL` | `http://127.0.0.1:8080` | Address of the Basalt server. Use the origin only, without `/v1`, a path, or credentials. |

For example, to use port 8123:

```sh
export PI_BASALT_BASE_URL=http://127.0.0.1:8123   # macOS, Linux
```

```powershell
$env:PI_BASALT_BASE_URL = "http://127.0.0.1:8123"  # Windows PowerShell
```

Only addresses on this machine are accepted: `localhost`, `127.x.x.x`, or `[::1]`. With any other address the extension registers no model, and `/basalt status` reports that the configured origin is invalid, without showing it.

## 🧭 How it behaves

### Following Basalt

The extension checks Basalt regularly during the session, more often while Basalt is loading or selected:

| Situation                               | Next check |
| --------------------------------------- | ---------- |
| Basalt is loading                       | 2 seconds  |
| A Basalt model is selected              | 3 seconds  |
| Basalt is unavailable                   | 10 seconds |
| Basalt is ready, another model selected | 30 seconds |

It changes the `basalt` entry only while the harness is idle, never during a reply. It never switches you to another provider and never starts Basalt. While a Basalt model is selected, its entry is kept even if Basalt stops. Nothing is written to your harness settings.

### Updating the selected model

When a Basalt model is selected and Basalt changes (a new context size, vision, reasoning controls, or another model), the extension updates the selected model and shows what changed. It also checks Basalt just before sending your prompt. If Basalt is unreachable or still loading, the selected model stays as it is.

Reasoning controls follow what Basalt reports. When Basalt lists an off effort (`none` or `off`), turning reasoning off sends it explicitly: Pi sends the listed value and OMP sends `none`. This matters because Basalt keeps reasoning at its default when no effort is sent. When Basalt lists no off effort, Pi offers no off level and OMP omits the effort, so the model reasons at its default.

### Prompt protection

The extension can hold a prompt before it is sent when:

- the context became smaller and the conversation plus your new text no longer fits, or
- the model no longer accepts images and the conversation or your message contains one.

A held prompt leaves the conversation intact and tells you why. Depending on the reason, restart Basalt with a larger context or with vision, remove a newly attached image, shorten the conversation with a model that can process it, or start a new session. An image already in the conversation cannot be removed: restore vision or start a new session. If the editor is empty, your text is put back so you can edit it. Attachments are not restored.

The token count is an estimate. Basalt can still refuse a request the estimate allowed. The check applies when you submit a prompt while the harness is idle; messages queued during a reply are sent normally.

### Small context warning

The harness sends its system prompt and tools with every request, which can fill a small context before the conversation starts. When the selected Basalt model has fewer than 32,000 tokens, the extension warns you once per session for that model and context size. The warning appears again in a new session or when the context size changes. The prompt is still sent. Restart the model with a larger context, for example with `--max-context 65536`.

## 🔬 Real-server comparison

The table records a Windows test with Basalt 0.10.0 and Pi 1.10.0. Each extension ran in its own Pi session, which stayed open while Basalt changed from Qwen4 35B A3B NVFP4 to Gemma 4 26B A4B. Both served the same `local` alias at the same address. Basalt's effective context dropped from 16,384 to 8,192 tokens, image input switched off, and reasoning effort controls were no longer advertised. The first state was read after 33 seconds idle, before the next text prompt.

| Extension tested                                                                            | Selected model after the swap                                   | Next prompt and manual refresh                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pi-basalt 0.0.1                                                                             | Already showed 8,192 tokens, text only, and reasoning disabled. | Gemma replied successfully without a rescan or model reselection.                                                                                                                                                                              |
| [@maheidem/model-discovery](https://www.npmjs.com/package/@maheidem/model-discovery) 0.19.0 | Still showed 16,384 tokens, image input, and reasoning enabled. | Basalt rejected the next prompt because the requested output exceeded the new context. `/discover source rescan basalt-test` corrected the selected model's context, vision, and reasoning, but Pi still reported a 16,384-token output limit. |
| [pi-local-server](https://www.npmjs.com/package/pi-local-server) 0.2.3                      | Still showed 16,384 tokens, image input, and reasoning enabled. | The next prompt succeeded. The selected model then showed 8,192 tokens and text only. Reasoning remained enabled in Pi although Basalt offered only `none`.                                                                                    |

**Conclusion.** For BasaltStudio users who switch models behind a stable `basalt/local` alias in Pi or Oh My Pi, pi-basalt is the best fit of the three tested. It updated the selected model's context, vision, and reasoning automatically in both harnesses. In OMP, it let a compatible prompt continue in the same session and held a prompt when the reduced context could no longer fit it. `pi-local-server` was the closest alternative in Pi, updating context and vision on the next prompt while leaving reasoning enabled. `@maheidem/model-discovery` required a manual rescan in this test. Both alternatives are useful when the goal is to discover models across several servers.

### Same-session Oh My Pi test

With pi-basalt 0.0.1 and OMP 19.8.4, Qwen4 first replied `OK` with a 32,768-token context. After Basalt switched to Gemma 4 with a 16,384-token context under the same `basalt/local` selection, OMP showed the smaller context, text-only input, and reasoning disabled before the next prompt. Gemma then replied `YES` in the same OMP session without a rescan or model reselection.

In a separate OMP run at 16,384 → 8,192 tokens, the same metadata updated, and pi-basalt held the next prompt because the estimated input exceeded the reduced context. The other two extensions were tested in Pi only. Vision and reasoning results describe the capabilities shown by the harness. The requests used text.

## 🩺 Troubleshooting

If no `basalt/...` model appears:

1. Run `/basalt status` and read the `Discovery` line.
2. Check that Basalt is running and has finished loading (`loaded` in the Basalt console).
3. Check that `PI_BASALT_BASE_URL` matches the Basalt port, and restart the harness after changing it.
4. Check that Basalt serves exactly one model. The extension does not choose between several models.
5. Check that Basalt reports a context size of at least 2 tokens. The model is not registered otherwise.

## 🚧 Known limitations

- OMP's own prompt was about 15,500 tokens in testing, so it needs a larger context than that.
- OMP print mode does not pass prompts to extensions, so only the check at startup applies there.
- OMP started with `--no-tools` does not load the extension.
- OMP reports no model selection to extensions, so after selecting Basalt in OMP the faster checks can take up to 30 seconds to start, or start at the next prompt.
- A change made in Basalt during a check can be picked up only at the next check.
- After `/reload` in Pi while Basalt is unavailable, the previous entry can stay until Basalt is ready again.

## 🔄 Update and uninstall

To update, extract the new release over the same folder, or pull the latest code and run `npm ci` and `npm run package` again. Then restart the harness (or run `/reload` in Pi).

To uninstall:

```sh
pi list                           # Pi: shows the installed path
pi remove <path shown by pi list>
omp plugin uninstall pi-basalt    # Oh My Pi
```

## 🛠️ Development

Use Node.js 22.19 or later on a supported release line. The Windows and Linux CI jobs use Node.js 22.19.

```sh
npm ci
npm run typecheck
npm run build
npm test
npm run lint
npm run format:check
```

TypeScript emits ESM into `dist/`. `npm run format` applies formatting. Changes follow OpenSpec.

### Discovery details

Each check reads `GET /health`, `GET /v1/models`, and optionally `GET /props`, with a three-second deadline and no redirects. The model ID is the one Basalt announces, alias or model name. The context comes from `/props` when it describes the same model, then from the model row's `context_length`, then from `meta.n_ctx`; unreported values stay unknown. If `/props` fails briefly once a model is known, the last known model is kept instead of falling back to the model row. At startup, with no known model, the model row is used. The endpoints are read separately, so a reload under the same alias can happen between two responses. Authentication and several models are not supported.

### Output budget

Registration needs a context of at least two tokens. When Basalt reports an output limit, the registered budget stays below the context size. Otherwise it is a quarter of the context, from 1 to 4,096 tokens. This budget is local and does not describe the server's maximum output.

### Smoke test with both harnesses

After `npm run package`, run `node scripts/smoke-provider.mjs <tarball> <pi-cli.js> <omp-executable>` with the paths to the installed harnesses. It loads the package in both harnesses with temporary profiles and exercises the Chat Completions route against a fixture.

## 📄 License

MIT.

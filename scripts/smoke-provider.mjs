import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { once } from "node:events";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import { promisify } from "node:util";

const run = promisify(execFile);
const [tarball, piCli, omp] = process.argv.slice(2);
assert(
  tarball && piCli && omp,
  "Usage: node scripts/smoke-provider.mjs <tarball> <pi-cli.js> <omp executable>",
);

const root = await mkdtemp(join(tmpdir(), "pi-basalt-smoke-"));
const requests = [];
const reply = "basalt fixture ready";
const server = createServer(async (req, res) => {
  const json = (body) =>
    res
      .writeHead(200, { "content-type": "application/json" })
      .end(JSON.stringify(body));
  switch (req.method + " " + req.url) {
    case "GET /health":
      return json({
        service: "basalt",
        status: "ok",
        model: "local",
        loaded: true,
      });
    case "GET /v1/models":
      return json({
        data: [
          {
            id: "local",
            status: { value: "loaded" },
            context_length: 65536,
            reasoning: {
              supported_efforts: ["none", "low", "high"],
              default_effort: "high",
            },
          },
        ],
      });
    case "GET /props":
      return json({
        model_alias: "local",
        default_generation_settings: { n_ctx: 32768 },
        chat_template_caps: { supports_reasoning_effort: true },
      });
    case "POST /v1/chat/completions": {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      try {
        requests.push(JSON.parse(raw));
      } catch {
        return res.writeHead(400).end();
      }
      const chunk = {
        id: "fixture",
        object: "chat.completion.chunk",
        created: 1,
        model: "local",
      };
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const [delta, finish_reason] of [
        [{ role: "assistant", content: reply }, null],
        [{}, "stop"],
      ]) {
        res.write(
          "data: " +
            JSON.stringify({
              ...chunk,
              choices: [{ index: 0, delta, finish_reason }],
            }) +
            "\n\n",
        );
      }
      return res.end("data: [DONE]\n\n");
    }
    default:
      return res.writeHead(404).end();
  }
});

function isolatedEnvironment(home, origin) {
  const inherited = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      /^(path|systemroot|windir|comspec|pathext)$/i.test(key),
    ),
  );
  return {
    ...inherited,
    HOME: home,
    USERPROFILE: home,
    APPDATA: home,
    LOCALAPPDATA: home,
    XDG_CONFIG_HOME: home,
    XDG_DATA_HOME: home,
    XDG_CACHE_HOME: home,
    TEMP: home,
    TMP: home,
    PI_OFFLINE: "1",
    PI_CODING_AGENT_DIR: join(home, "agent"),
    PI_BASALT_BASE_URL: origin,
  };
}

async function checkHarness(label, program, args, cwd, env) {
  requests.length = 0;
  let output;
  try {
    const child = run(program, args, {
      cwd,
      env,
      timeout: 45_000,
      windowsHide: true,
    });
    child.child.stdin.end();
    output = await child;
  } catch (error) {
    console.error(
      label,
      error.stdout,
      error.stderr,
      "completion requests:",
      requests.length,
    );
    throw error;
  }
  assert(
    output.stdout.includes(reply),
    label +
      " did not return the loopback fixture response: " +
      output.stdout +
      output.stderr,
  );
  assert.equal(
    requests.length,
    1,
    label + " should make one completion request",
  );
  const [request] = requests;
  assert.equal(request.model, "local");
  assert.equal(request.stream, true);
  assert.equal(request.reasoning_effort, "high");
  assert(
    Number.isInteger(request.max_tokens) &&
      request.max_tokens > 0 &&
      request.max_tokens <= 4096,
  );
  console.log(
    label +
      ": " +
      request.model +
      ", reasoning_effort=" +
      request.reasoning_effort +
      ", max_tokens=" +
      request.max_tokens,
  );
}

try {
  const tar = process.platform === "win32" ? "tar.exe" : "tar";
  await run(tar, ["-xf", resolve(tarball), "-C", root], { windowsHide: true });
  const extracted = join(root, "package");
  const manifest = JSON.parse(
    await readFile(join(extracted, "package.json"), "utf8"),
  );
  assert.deepEqual(manifest.pi?.extensions, ["./dist/index.js"]);
  assert.equal(manifest.omp, undefined);

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const piHome = join(root, "pi-home");
  const piProject = join(root, "pi-project");
  await mkdir(join(piHome, "agent"), { recursive: true });
  await mkdir(piProject);
  await writeFile(
    join(piHome, "agent", "settings.json"),
    JSON.stringify({ packages: [extracted] }),
  );
  await checkHarness(
    "Pi",
    process.execPath,
    [
      resolve(piCli),
      "--offline",
      "--no-session",
      "--no-tools",
      "--model",
      "basalt/local",
      "--thinking",
      "high",
      "-p",
      "Return the fixture response.",
    ],
    piProject,
    isolatedEnvironment(piHome, origin),
  );

  const ompHome = join(root, "omp-home");
  const ompProject = join(root, "omp-project");
  const plugins = join(ompProject, ".omp", "plugins");
  await mkdir(ompHome);
  await mkdir(join(plugins, "node_modules"), { recursive: true });
  await cp(extracted, join(plugins, "node_modules", "pi-basalt"), {
    recursive: true,
  });
  await writeFile(
    join(plugins, "package.json"),
    JSON.stringify({ dependencies: { "pi-basalt": manifest.version } }),
  );
  await checkHarness(
    "OMP",
    resolve(omp),
    [
      "--offline",
      "--no-session",
      "--model",
      "basalt/local",
      "--thinking",
      "high",
      "-p",
      "Return the fixture response.",
    ],
    ompProject,
    isolatedEnvironment(ompHome, origin),
  );
} finally {
  if (server.listening) await new Promise((done) => server.close(done));
  await rm(root, { recursive: true, force: true });
}

import { execFileSync, execSync } from "node:child_process";
import { log } from "node:console";
import { mkdirSync, rmSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const artifacts = fileURLToPath(new URL("../artifacts/", import.meta.url));
const extracted = fileURLToPath(
  new URL("../artifacts/package/", import.meta.url),
);

mkdirSync(artifacts, { recursive: true });
rmSync(extracted, { recursive: true, force: true });

const output = execSync(
  "npm pack --ignore-scripts --json --pack-destination artifacts",
  {
    cwd: root,
    encoding: "utf8",
  },
);
const packed = JSON.parse(output);
const [{ filename }] = Array.isArray(packed) ? packed : Object.values(packed);

execFileSync("tar", ["-xf", filename], { cwd: artifacts });

log(`Package archive: ${artifacts}${filename}`);
log(`Package folder:  ${extracted}`);

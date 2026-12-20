import console from "node:console";
import { spawnSync } from "node:child_process";
import { globSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import process from "node:process";

if (globSync("src/**/*.ts").length === 0) {
  console.log("No TypeScript source files to build.");
} else {
  rmSync("dist", { recursive: true, force: true });
  const require = createRequire(import.meta.url);
  const result = spawnSync(
    process.execPath,
    [require.resolve("typescript/bin/tsc"), "-p", "tsconfig.build.json"],
    {
      stdio: "inherit",
    },
  );
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

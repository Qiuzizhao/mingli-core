import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const dir = new URL("../test/", import.meta.url);
const files = readdirSync(dir)
  .filter((name) => name.endsWith(".test.js"))
  .map((name) => fileURLToPath(new URL(name, dir)));
const result = spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

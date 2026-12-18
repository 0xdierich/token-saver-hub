import { spawnSync } from "node:child_process";
import { readFileSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(import.meta.url);

export function sampleRun() {
  const run = spawnSync(process.execPath, [
    "kits/token-saver-kit/scripts/run-lean.mjs", "--", process.execPath, script, "--fixture"
  ], { encoding: "utf8" });
  const log = run.stdout.match(/Full log .*?: (.+)/)?.[1];
  if (run.status !== 1 || !log) throw new Error(run.stderr || run.stdout);
  const raw = readFileSync(log, "utf8").trimEnd().split("\n");
  unlinkSync(log);
  const lines = run.stdout.trimEnd().split("\n");
  return { rawLines: raw.length, shownLines: lines.length, body: lines.slice(1, -1), exit: run.status };
}

if (process.argv[1] === script) {
  if (process.argv[2] === "--fixture") {
    for (let n = 1; n <= 296; n++) console.log("ok " + n);
    console.log("FAIL cart.test.js:42");
    console.log("Expected: 24");
    console.log("Received: 29");
    console.log("1 failed, 296 passed");
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify(sampleRun(), null, 2));
  }
}

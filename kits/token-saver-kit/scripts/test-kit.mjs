#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KIT_ROOT = path.resolve(__dirname, "..");

const GUARD_PATH = path.join(KIT_ROOT, "hooks", "context-guard.mjs");
const RUN_LEAN_PATH = path.join(KIT_ROOT, "scripts", "run-lean.mjs");
const AUDIT_PATH = path.join(KIT_ROOT, "scripts", "token-audit.mjs");
const INSTALL_PATH = path.join(KIT_ROOT, "install.mjs");

const tmpDir = mkdtempSync(path.join(os.tmpdir(), "token-saver-test-"));
const trackerPath = path.join(os.tmpdir(), `token-saver-reads-${process.pid}.jsonl`);
if (existsSync(trackerPath)) rmSync(trackerPath, { force: true });

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed += 1;
    process.stdout.write(`PASS  ${name}\n`);
  } catch (err) {
    failed += 1;
    process.stderr.write(`FAIL  ${name}\n      ${err.message}\n`);
  }
}

function runGuard(payload) {
  return spawnSync(process.execPath, [GUARD_PATH], {
    input: JSON.stringify(payload),
    encoding: "utf8"
  });
}

try {
  runTest("0. AGENTS.md stays strictly <= 55 lines", () => {
    const raw = readFileSync(path.join(KIT_ROOT, "AGENTS.md"), "utf8");
    const lines = raw.endsWith("\n") ? raw.split("\n").length - 1 : raw.split("\n").length;
    assert.ok(lines <= 55, `Expected <= 55 lines, got ${lines}`);
  });

  runTest("1. context-guard blocks Read and Bash on package-lock.json (exit 2)", () => {
    const res = runGuard({
      tool_name: "Read",
      tool_input: { file_path: "package-lock.json" }
    });
    assert.equal(res.status, 2, `Expected exit 2, got ${res.status}`);
    assert.match(res.stderr, /BLOCKED/, `Expected BLOCKED in stderr, got: ${res.stderr}`);

    const bashRes = runGuard({
      tool_name: "Bash",
      tool_input: { command: "cat package-lock.json" }
    });
    assert.equal(bashRes.status, 2, `Expected exit 2 for Bash cat lockfile, got ${bashRes.status}`);
    assert.match(bashRes.stderr, /BLOCKED/);

    const findRes = runGuard({
      tool_name: "Bash",
      tool_input: { command: "find ." }
    });
    assert.equal(findRes.status, 2, `Expected exit 2 for bare find ., got ${findRes.status}`);
    assert.match(findRes.stderr, /BLOCKED/);
  });

  const bigFile = path.join(tmpDir, "big-module.ts");
  writeFileSync(
    bigFile,
    Array.from({ length: 260 }, (_, idx) => `export const line${idx + 1} = ${idx + 1};`).join("\n") + "\n",
    "utf8"
  );

  runTest("2. context-guard blocks blind Read on 260-line file (exit 2)", () => {
    const res = runGuard({
      tool_name: "Read",
      tool_input: { file_path: bigFile }
    });
    assert.equal(res.status, 2, `Expected exit 2, got ${res.status}`);
    assert.match(res.stderr, /BLOCKED by context-guard/);
    assert.match(res.stderr, /260 lines/);
  });

  runTest("3. context-guard allows ranged Read on 260-line file (exit 0)", () => {
    const res = runGuard({
      tool_name: "Read",
      tool_input: { file_path: bigFile, offset: 1, limit: 50 }
    });
    assert.equal(res.status, 0, `Expected exit 0, got ${res.status}; stderr=${res.stderr}`);
    assert.equal(res.stderr.trim(), "", `Expected no warning on first read, got: ${res.stderr}`);
  });

  runTest("4. context-guard warns NOTE: on duplicate unchanged ranged Read (exit 0)", () => {
    const res = runGuard({
      tool_name: "Read",
      tool_input: { file_path: bigFile, offset: 1, limit: 50 }
    });
    assert.equal(res.status, 0, `Expected exit 0, got ${res.status}`);
    assert.match(res.stderr, /NOTE:/, `Expected NOTE: duplicate warning, got: ${res.stderr}`);
  });

  runTest("5. run-lean compresses 300-line failure to <= 65 lines and preserves exit code", () => {
    const noisyScript = [
      "for (let i = 1; i <= 290; i++) console.log('PASS spec/item-' + i + '.test.ts');",
      "console.error('FAIL spec/auth-refresh.test.ts:42');",
      "console.error('AssertionError: Expected token to refresh once, received 2');",
      "console.error('    at refreshSession (/app/src/auth.ts:42:11)');",
      "console.error('    at runTest (/app/node_modules/vitest/dist/runner.js:99:5)');",
      "process.exit(37);"
    ].join(" ");

    const res = spawnSync(
      process.execPath,
      [RUN_LEAN_PATH, "--", process.execPath, "-e", noisyScript],
      { encoding: "utf8" }
    );

    assert.equal(res.status, 37, `Expected exact exit code 37, got ${res.status}`);
    const outLines = res.stdout.trim().split("\n");
    assert.ok(outLines.length <= 65, `Expected <= 65 output lines, got ${outLines.length}`);
    const bodyText = outLines.slice(1, -1).join("\n");
    assert.match(bodyText, /FAIL spec\/auth-refresh\.test\.ts:42/);
    assert.match(bodyText, /AssertionError: Expected token to refresh once/);
    assert.doesNotMatch(bodyText, /node_modules\/vitest/);
  });

  runTest("6. install.mjs --dry-run and real install produce valid Claude & Cursor configs", () => {
    const dryDir = path.join(tmpDir, "repo-dry");
    mkdirSync(dryDir, { recursive: true });
    const dryRes = spawnSync(
      process.execPath,
      [INSTALL_PATH, "--dry-run", "--target", "all", "--dir", dryDir],
      { encoding: "utf8" }
    );
    assert.equal(dryRes.status, 0, `Dry run failed: ${dryRes.stderr}`);
    assert.equal(readdirSync(dryDir).length, 0, "Dry run must not create any files");

    const repoDir = path.join(tmpDir, "repo-real");
    mkdirSync(path.join(repoDir, ".git", "info"), { recursive: true });
    mkdirSync(path.join(repoDir, ".claude"), { recursive: true });
    writeFileSync(
      path.join(repoDir, ".claude", "settings.json"),
      JSON.stringify({ customKey: true, hooks: { PreToolUse: [{ matcher: "Write", hooks: [] }] } }, null, 2),
      "utf8"
    );

    const installRes = spawnSync(
      process.execPath,
      [INSTALL_PATH, "--target", "all", "--dir", repoDir],
      { encoding: "utf8" }
    );
    assert.equal(installRes.status, 0, `Install failed: ${installRes.stderr}`);

    // Re-run to verify idempotency (no duplicate hook entries)
    const rerunRes = spawnSync(
      process.execPath,
      [INSTALL_PATH, "--target", "all", "--dir", repoDir],
      { encoding: "utf8" }
    );
    assert.equal(rerunRes.status, 0, `Re-run install failed: ${rerunRes.stderr}`);

    const settings = JSON.parse(readFileSync(path.join(repoDir, ".claude", "settings.json"), "utf8"));
    assert.equal(settings.customKey, true, "Existing settings keys must be preserved");
    const guardEntries = settings.hooks.PreToolUse.filter((e) =>
      e.hooks?.some((h) => h.command?.includes("context-guard.mjs"))
    );
    assert.equal(guardEntries.length, 1, "context-guard.mjs hook must be registered exactly once");
    assert.equal(guardEntries[0].matcher, "Read|Bash");

    const tokenSaverMdc = readFileSync(path.join(repoDir, ".cursor", "rules", "token-saver.mdc"), "utf8");
    assert.match(tokenSaverMdc, /^---\n[\s\S]*alwaysApply:\s*true[\s\S]*\n---/);
    const mdcBodyWords = tokenSaverMdc
      .replace(/^---\n[\s\S]*?\n---\n/, "")
      .trim()
      .split(/\s+/).length;
    assert.ok(mdcBodyWords < 120, `token-saver.mdc body must be <120 words, got ${mdcBodyWords}`);

    const contextDietMdc = readFileSync(path.join(repoDir, ".cursor", "rules", "context-diet.mdc"), "utf8");
    assert.match(contextDietMdc, /^---\n[\s\S]*alwaysApply:\s*false[\s\S]*\n---/);

    for (const agent of ["scout.md", "builder.md", "architect.md"]) {
      const content = readFileSync(path.join(repoDir, ".claude", "agents", agent), "utf8");
      assert.match(content, /^---\n[\s\S]*name:/, `${agent} missing name frontmatter`);
      assert.match(content, /model:\s*(haiku|sonnet|opus)/, `${agent} missing model frontmatter`);
      assert.match(content, /maxTurns:\s*\d+/, `${agent} missing maxTurns frontmatter`);
    }

    const excludeContent = readFileSync(path.join(repoDir, ".git", "info", "exclude"), "utf8");
    assert.match(excludeContent, /^state\.md$/m);

    if (process.platform !== "win32") {
      const mode = statSync(path.join(repoDir, ".claude", "hooks", "context-guard.mjs")).mode;
      assert.ok((mode & 0o111) !== 0, "Installed context-guard.mjs must be executable");
    }
  });

  runTest("7. token-audit.mjs computes Cache Hit Rate and USD cost from fixture JSONL", () => {
    const fixturePath = path.join(tmpDir, "session.jsonl");
    const bigToolOutput = "x".repeat(12000);
    const records = [
      {
        message: {
          id: "msg_1",
          model: "claude-sonnet-5",
          content: [
            { type: "tool_use", id: "tu_1", name: "Bash", input: { command: "npm test" } }
          ],
          usage: {
            input_tokens: 1000,
            cache_read_input_tokens: 9000,
            cache_creation_input_tokens: 0,
            output_tokens: 500
          }
        }
      },
      {
        message: {
          content: [
            { type: "tool_result", tool_use_id: "tu_1", content: bigToolOutput }
          ]
        }
      },
      {
        message: {
          id: "msg_2",
          model: "claude-opus-5",
          usage: {
            input_tokens: 2000,
            cache_read_input_tokens: 8000,
            cache_creation_input_tokens: 0,
            output_tokens: 1000
          }
        }
      }
    ];
    writeFileSync(fixturePath, records.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");

    const textRes = spawnSync(process.execPath, [AUDIT_PATH, fixturePath], { encoding: "utf8" });
    assert.equal(textRes.status, 0, `token-audit text failed: ${textRes.stderr}`);
    assert.match(textRes.stdout, /Cache Hit Rate\s*:\s*85\.0%/);
    assert.match(textRes.stdout, /Estimated Cost\s*:\s*\$0\.0478 USD/);
    assert.match(textRes.stdout, /Bash\(npm test\)/);

    const jsonRes = spawnSync(process.execPath, [AUDIT_PATH, fixturePath, "--json"], {
      encoding: "utf8"
    });
    assert.equal(jsonRes.status, 0, `token-audit --json failed: ${jsonRes.stderr}`);
    const parsed = JSON.parse(jsonRes.stdout);
    assert.equal(parsed.totals.calls, 2);
    assert.equal(parsed.cacheHitRatePct, 85);
    assert.ok(parsed.estimatedCostUsd > 0);
    assert.equal(parsed.topBloats[0].chars, 12000);
  });
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
  if (existsSync(trackerPath)) rmSync(trackerPath, { force: true });
}

process.stdout.write(`\nSummary: ${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);

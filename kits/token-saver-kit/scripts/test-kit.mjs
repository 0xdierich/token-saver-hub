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
const ppidTrackerPath = path.join(os.tmpdir(), `token-saver-reads-${process.pid}.jsonl`);
const testSessionId = `test-session-${process.pid}-${Date.now()}`;
const sessionTrackerPath = path.join(os.tmpdir(), `token-saver-reads-${testSessionId}.jsonl`);
if (existsSync(ppidTrackerPath)) rmSync(ppidTrackerPath, { force: true });
if (existsSync(sessionTrackerPath)) rmSync(sessionTrackerPath, { force: true });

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

function runCli(script, args, options = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: tmpDir,
    encoding: "utf8",
    env: { ...process.env, TMPDIR: tmpDir, TEMP: tmpDir, TMP: tmpDir },
    ...options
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

  runTest("4. context-guard returns structured JSON warning on duplicate unchanged ranged Read (exit 0)", () => {
    const res = runGuard({
      tool_name: "Read",
      tool_input: { file_path: bigFile, offset: 1, limit: 50 }
    });
    assert.equal(res.status, 0, `Expected exit 0, got ${res.status}`);
    assert.equal(res.stderr.trim(), "", `Expected empty stderr, got: ${res.stderr}`);
    const out = JSON.parse(res.stdout);
    assert.match(out.systemMessage, /NOTE: duplicate unchanged Read/);
    assert.equal(out.hookSpecificOutput?.hookEventName, "PreToolUse");
    assert.match(out.hookSpecificOutput?.additionalContext ?? "", /NOTE: duplicate unchanged Read/);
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

    for (const cmd of ["scout.md", "build.md", "escalate.md", "handoff.md", "audit.md"]) {
      const cmdPath = path.join(repoDir, ".claude", "commands", cmd);
      assert.ok(existsSync(cmdPath), `Expected slash command installed at ${cmdPath}`);
      const content = readFileSync(cmdPath, "utf8");
      assert.match(content, /^---\n[\s\S]*description:/, `${cmd} missing description frontmatter`);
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
          model: "claude-sonnet-5.5",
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
          model: "claude-opus-5.5",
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
    assert.match(textRes.stdout, /Estimated Cost\s*:\s*\$0\.0375 USD/);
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

  // --- Regression tests ---

  runTest("8. [regression] run-lean executes >130-char single-string shell command without truncation", () => {
    const marker = "LONG_SHELL_CMD_TAIL_MARKER_OK";
    const padding = "x".repeat(120);
    const longShellCmd = `echo "${padding}" && echo "${marker}" && exit 23`;
    assert.ok(longShellCmd.length > 130, `Test command must exceed 130 chars, got ${longShellCmd.length}`);

    const res = spawnSync(process.execPath, [RUN_LEAN_PATH, longShellCmd], {
      encoding: "utf8"
    });
    assert.equal(res.status, 23, `Expected exact exit code 23, got ${res.status}; out=${res.stdout} err=${res.stderr}`);
    assert.match(res.stdout, new RegExp(marker), `Expected full untruncated stdout marker, got: ${res.stdout}`);
  });

  runTest("9. [regression] context-guard tracks duplicate reads via payload.session_id", () => {
    const first = runGuard({
      session_id: testSessionId,
      tool_name: "Read",
      tool_input: { file_path: bigFile, offset: 51, limit: 40 }
    });
    assert.equal(first.status, 0, `First session_id read failed: ${first.stderr}`);
    assert.equal(first.stderr.trim(), "", `Expected clean first read, got: ${first.stderr}`);
    assert.ok(existsSync(sessionTrackerPath), "Expected session_id tracker file in tmpdir");

    const second = runGuard({
      session_id: testSessionId,
      tool_name: "Read",
      tool_input: { file_path: bigFile, offset: 51, limit: 40 }
    });
    assert.equal(second.status, 0, `Second session_id read failed: ${second.stderr}`);
    assert.equal(second.stderr.trim(), "", `Expected empty stderr, got: ${second.stderr}`);
    const out = JSON.parse(second.stdout);
    assert.match(out.hookSpecificOutput?.additionalContext ?? "", /NOTE: duplicate unchanged Read/);
  });

  runTest("10. [regression] context-guard resolves blocked dirs relative to payload.cwd", () => {
    const nestedRepo = path.join(tmpDir, "build", "demo-repo");
    const srcIndex = path.join(nestedRepo, "src", "index.ts");
    const distBundle = path.join(nestedRepo, "dist", "bundle.js");
    mkdirSync(path.dirname(srcIndex), { recursive: true });
    mkdirSync(path.dirname(distBundle), { recursive: true });
    writeFileSync(srcIndex, "export const ok = true;\n", "utf8");
    writeFileSync(distBundle, "console.log('built');\n", "utf8");

    const okRes = runGuard({
      cwd: nestedRepo,
      session_id: testSessionId,
      tool_name: "Read",
      tool_input: { file_path: srcIndex }
    });
    assert.equal(
      okRes.status,
      0,
      `Source file under parent /build/ must NOT be blocked; got exit ${okRes.status}: ${okRes.stderr}`
    );

    const blockedRes = runGuard({
      cwd: nestedRepo,
      session_id: testSessionId,
      tool_name: "Read",
      tool_input: { file_path: distBundle }
    });
    assert.equal(blockedRes.status, 2, `dist/bundle.js inside repo MUST be blocked; got ${blockedRes.status}`);
    assert.match(blockedRes.stderr, /BLOCKED/);
  });

  runTest("11. [regression] context-guard blocks >64KB 1-line blobs and offset-without-limit / limit>200 bypasses", () => {
    const blobFile = path.join(tmpDir, "huge-one-line.json");
    writeFileSync(blobFile, `{"data":"${"a".repeat(70000)}"}`, "utf8");

    const blobRes = runGuard({
      session_id: testSessionId,
      tool_name: "Read",
      tool_input: { file_path: blobFile }
    });
    assert.equal(blobRes.status, 2, `Expected exit 2 for >64KB 1-line JSON blob, got ${blobRes.status}`);
    assert.match(blobRes.stderr, /BLOCKED/);

    const noLimitRes = runGuard({
      session_id: testSessionId,
      tool_name: "Read",
      tool_input: { file_path: bigFile, offset: 1 }
    });
    assert.equal(noLimitRes.status, 2, `Expected exit 2 for { offset: 1 } without limit, got ${noLimitRes.status}`);
    assert.match(noLimitRes.stderr, /BLOCKED/);

    const hugeLimitRes = runGuard({
      session_id: testSessionId,
      tool_name: "Read",
      tool_input: { file_path: bigFile, offset: 1, limit: 500 }
    });
    assert.equal(hugeLimitRes.status, 2, `Expected exit 2 for { offset: 1, limit: 500 }, got ${hugeLimitRes.status}`);
    assert.match(hugeLimitRes.stderr, /BLOCKED/);

    const nearEofRes = runGuard({
      session_id: testSessionId,
      tool_name: "Read",
      tool_input: { file_path: bigFile, offset: 200 }
    });
    assert.equal(nearEofRes.status, 0, `Expected exit 0 for near-EOF read (61 lines remaining), got ${nearEofRes.status}`);
  });

  runTest("12. [regression] token-audit.mjs parses both Anthropic and OpenAI/OpenRouter usage schemas", () => {
    const mixedFixture = path.join(tmpDir, "mixed-session.jsonl");
    const records = [
      // Anthropic schema: claude-sonnet-5.5 ($2/$10, $0.10 cache read)
      // in=2000 ($0.004) + cache_r=8000 ($0.0008) + out=1000 ($0.01) = $0.0148
      {
        message: {
          id: "anth_1",
          model: "claude-sonnet-5.5",
          usage: {
            input_tokens: 2000,
            cache_read_input_tokens: 8000,
            cache_creation_input_tokens: 0,
            output_tokens: 1000
          }
        }
      },
      // OpenAI/OpenRouter schema: openai/gpt-6.3-astra ($8/$40, $0.40 cache read)
      // prompt_tokens=10000 with cached_tokens=7000 -> uncached=3000 ($0.024) + cache_r=7000 ($0.0028) + out=500 ($0.02) = $0.0468
      {
        id: "oai_1",
        model: "openai/gpt-6.3-astra",
        usage: {
          prompt_tokens: 10000,
          completion_tokens: 500,
          prompt_tokens_details: {
            cached_tokens: 7000
          }
        }
      },
      // OpenRouter deepseek-v4.1-flash-1214 ($0.034/$0.46, $0.009 cache read)
      // prompt_tokens=10000 with cached_tokens=5000 -> uncached=5000 ($0.00017) + cache_r=5000 ($0.000045) + out=1000 ($0.00046) = $0.000675
      {
        id: "oai_2",
        model: "deepseek/deepseek-v4.1-flash-1214",
        usage: {
          prompt_tokens: 10000,
          completion_tokens: 1000,
          prompt_tokens_details: {
            cached_tokens: 5000
          }
        }
      }
    ];
    writeFileSync(mixedFixture, records.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");

    const res = spawnSync(process.execPath, [AUDIT_PATH, mixedFixture, "--json"], {
      encoding: "utf8"
    });
    assert.equal(res.status, 0, `Mixed schema audit failed: ${res.stderr}`);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.totals.calls, 3);
    assert.equal(parsed.totals.inputTokens, 10000, "Must subtract cached_tokens from prompt_tokens (2000+3000+5000)");
    assert.equal(parsed.totals.cacheReadTokens, 20000, "Must sum cache reads across both schemas (8000+7000+5000)");
    assert.equal(parsed.totals.outputTokens, 2500, "Must sum outputs across both schemas (1000+500+1000)");
    assert.equal(parsed.cacheHitRatePct, 66.7);
    assert.equal(parsed.estimatedCostUsd, 0.0623);
  });

  runTest("13. install.mjs --target claude installs all 5 slash commands cleanly (and --target cursor does not)", () => {
    const claudeOnlyDir = path.join(tmpDir, "repo-claude-only");
    mkdirSync(claudeOnlyDir, { recursive: true });
    const claudeRes = spawnSync(
      process.execPath,
      [INSTALL_PATH, "--target", "claude", "--dir", claudeOnlyDir],
      { encoding: "utf8" }
    );
    assert.equal(claudeRes.status, 0, `Claude install failed: ${claudeRes.stderr}`);

    const expectedChecks = [
      ["scout.md", /Scout Brief/],
      ["build.md", /run-lean\.mjs/],
      ["escalate.md", /Escalation Packet/],
      ["handoff.md", /state\.md/],
      ["audit.md", /token-audit\.mjs/]
    ];
    for (const [cmd, pattern] of expectedChecks) {
      const cmdPath = path.join(claudeOnlyDir, ".claude", "commands", cmd);
      assert.ok(existsSync(cmdPath), `Missing .claude/commands/${cmd}`);
      const raw = readFileSync(cmdPath, "utf8");
      assert.match(raw, /^---\n[\s\S]*description:[\s\S]*\n---/, `${cmd} missing YAML frontmatter`);
      assert.match(raw, pattern, `${cmd} missing expected directive ${pattern}`);
    }

    const cursorOnlyDir = path.join(tmpDir, "repo-cursor-only");
    mkdirSync(cursorOnlyDir, { recursive: true });
    const cursorRes = spawnSync(
      process.execPath,
      [INSTALL_PATH, "--target", "cursor", "--dir", cursorOnlyDir],
      { encoding: "utf8" }
    );
    assert.equal(cursorRes.status, 0, `Cursor install failed: ${cursorRes.stderr}`);
    assert.ok(
      !existsSync(path.join(cursorOnlyDir, ".claude", "commands")),
      "--target cursor must not create .claude/commands"
    );
  });

  runTest("14. install refuses a missing --dir value or invalid settings before writing", () => {
    const badDir = runCli(INSTALL_PATH, ["--dir", "--dry-run"]);
    assert.equal(badDir.status, 2);
    assert.ok(!existsSync(path.join(tmpDir, "--dry-run")));
    const repo = path.join(tmpDir, "invalid-settings");
    mkdirSync(path.join(repo, ".claude"), { recursive: true });
    const settings = path.join(repo, ".claude", "settings.json");
    for (const raw of ["{", "[]", '{"hooks":{"PreToolUse":{"custom":true}}}']) {
      writeFileSync(settings, raw);
      const res = runCli(INSTALL_PATH, ["--dir", repo]);
      assert.equal(res.status, 1);
      assert.match(res.stderr, /settings\.json/);
      assert.equal(readFileSync(settings, "utf8"), raw);
      assert.deepEqual(readdirSync(repo), [".claude"]);
    }
  });

  runTest("15. install preserves root rules and unrelated hooks with the same filename", () => {
    const repo = path.join(tmpDir, "existing-rules");
    mkdirSync(path.join(repo, ".claude"), { recursive: true });
    const settings = path.join(repo, ".claude", "settings.json");
    const existing = { matcher: "Write", hooks: [{ type: "command", command: "node context-guard.mjs" }] };
    writeFileSync(settings, JSON.stringify({ hooks: { PreToolUse: [existing] } }));
    writeFileSync(path.join(repo, "AGENTS.md"), "Keep this");
    const res = runCli(INSTALL_PATH, ["--dir", repo, "--target", "claude"]);
    assert.equal(res.status, 0, res.stderr);
    assert.equal(readFileSync(path.join(repo, "AGENTS.md"), "utf8"), "Keep this");
    const entries = JSON.parse(readFileSync(settings, "utf8")).hooks.PreToolUse;
    assert.deepEqual(entries[0], existing);
    assert.equal(entries[1].matcher, "Read|Bash");
  });

  runTest("16. context-guard applies path and blind-read checks to direct shell reads", () => {
    for (const command of ['cat "dist/app.js"', "cat src.ts bun.lock", "head uv.lock", "cat big-module.ts"]) {
      const res = runGuard({ cwd: tmpDir, tool_name: "Bash", tool_input: { command } });
      assert.equal(res.status, 2, command);
    }
    const bounded = runGuard({ cwd: tmpDir, tool_name: "Bash", tool_input: { command: "head -n 5 big-module.ts" } });
    assert.equal(bounded.status, 0, bounded.stderr);
    const output = runGuard({ cwd: tmpDir, tool_name: "Bash", tool_input: { command: "cat > dist/app.js" } });
    assert.equal(output.status, 0, output.stderr);
    for (const limit of [true, 0.5]) {
      assert.equal(runGuard({ tool_name: "Read", tool_input: { file_path: bigFile, limit } }).status, 2);
    }
  });

  runTest("17. run-lean respects small budgets, retains CRLF diagnostics and preserves raw logs", () => {
    const args = ["--max-lines", "10", "--", process.execPath, "-e"];
    const ok = runCli(RUN_LEAN_PATH, [...args, "for(let i=0;i<20;i++) console.log(i)"]);
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(ok.stdout.trim().split("\n").length, 10);
    const raw = "FAIL windows test\r\nExpected 2\r\n";
    const fail = runCli(RUN_LEAN_PATH, [...args, `process.stdout.write(${JSON.stringify(raw)});process.exitCode=31`]);
    assert.equal(fail.status, 31);
    assert.match(fail.stdout, /^FAIL windows test\nExpected 2$/m);
    const log = fail.stdout.match(/Full log \(2 lines\): (.+)/);
    assert.ok(log, fail.stdout);
    assert.equal(readFileSync(log[1], "utf8"), raw);
    assert.equal(runCli(RUN_LEAN_PATH, ["--max-lines=10x", "--", "echo"]).status, 2);
  });

  runTest("18. run-lean reports an unwritable log location without changing the exit code", () => {
    const env = { ...process.env, TMPDIR: bigFile, TEMP: bigFile, TMP: bigFile };
    const res = runCli(RUN_LEAN_PATH, ["--", process.execPath, "-e", "process.exit(7)"], { env });
    assert.equal(res.status, 7);
    assert.match(res.stdout, /Full log not saved/);
  });

  runTest("19. audit does not assign rates to unknown IDs or report incomplete totals as spend", () => {
    const fixture = path.join(tmpDir, "unpriced.jsonl");
    const records = ["openrouter/anthropic/claude-sonnet-5.5", "custom-sonnet-v2", "qwen3-coder:30b", undefined]
      .map((model) => JSON.stringify({ model, usage: { input_tokens: 1000 } }));
    writeFileSync(fixture, records.join("\n"));
    const res = runCli(AUDIT_PATH, [fixture, "--json"]);
    assert.equal(res.status, 0, res.stderr);
    const report = JSON.parse(res.stdout);
    assert.equal(report.totals.calls, 4);
    assert.equal(report.estimatedCostUsd, null);
    assert.deepEqual(report.byModel.map((m) => m.estimatedCostUsd), [0.002, null, null, null]);
    const text = runCli(AUDIT_PATH, [fixture]);
    assert.match(text.stdout, /Estimated Cost\s*: unavailable/);
    assert.match(text.stdout, /custom-sonnet-v2: .*unavailable/);
  });

  runTest("20. audit counts inclusive prompt caches once across Chat and Responses usage", () => {
    const fixture = path.join(tmpDir, "inclusive.jsonl");
    writeFileSync(fixture, [
      { usage: { prompt_tokens: 1000, prompt_tokens_details: { cached_tokens: 400, cache_write_tokens: 300 } } },
      { usage: { input_tokens: 1000, input_tokens_details: { cached_tokens: 800 } } }
    ].map((r) => JSON.stringify(r)).join("\n"));
    const res = runCli(AUDIT_PATH, [fixture, "--json"]);
    assert.equal(res.status, 0, res.stderr);
    const report = JSON.parse(res.stdout);
    assert.equal(report.totals.inputTokens, 500);
    assert.equal(report.totals.cacheWriteTokens, 300);
    assert.equal(report.totals.cacheReadTokens, 1200);
    assert.equal(report.cacheHitRatePct, 60);
  });

  runTest("21. audit flags unusable data and rejects invalid recent counts", () => {
    const fixture = path.join(tmpDir, "unusable.jsonl");
    writeFileSync(fixture, 'null\nbroken\n{"usage":{"input_tokens":-10,"output_tokens":100}}\n');
    const res = runCli(AUDIT_PATH, [fixture, "--json"]);
    assert.equal(res.status, 0, res.stderr);
    const report = JSON.parse(res.stdout);
    assert.equal(report.totals.calls, 0);
    assert.equal(report.estimatedCostUsd, null);
    assert.equal(report.cacheHitRatePct, null);
    assert.match(report.recommendations.join("\n"), /No usable token usage/);
    assert.equal(runCli(AUDIT_PATH, ["--claude-recent=0"]).status, 2);
    const missing = runCli(AUDIT_PATH, ["missing.jsonl", "--json"]);
    assert.equal(missing.status, 1);
    assert.match(JSON.parse(missing.stdout).error, /File not found/);
  });

  runTest("22. audit prefix-matches dated Anthropic/OpenAI IDs and supports --rates=FILE", () => {
    const fixture = path.join(tmpDir, "dated-models.jsonl");
    writeFileSync(fixture, [
      { message: { id: "d1", model: "claude-sonnet-4-5-20250929", usage: { input_tokens: 1000000, output_tokens: 0 } } },
      { message: { id: "d2", model: "claude-opus-4-6", usage: { input_tokens: 1000000, output_tokens: 0 } } },
      { id: "d3", model: "gpt-4o-mini-2024-07-18", usage: { prompt_tokens: 1000000, completion_tokens: 0 } }
    ].map((r) => JSON.stringify(r)).join("\n") + "\n");
    const res = runCli(AUDIT_PATH, [fixture, "--json"]);
    assert.equal(res.status, 0, res.stderr);
    const report = JSON.parse(res.stdout);
    assert.equal(report.estimatedCostUsd, 8.15);
    const ratesFile = path.join(tmpDir, "eq-rates.json");
    writeFileSync(ratesFile, JSON.stringify({
      "claude-sonnet-4-5-20250929": { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 },
      "claude-opus-4-6": { input: 2, output: 4, cacheRead: 0, cacheWrite: 0 },
      "gpt-4o-mini-2024-07-18": { input: 0.5, output: 1, cacheRead: 0, cacheWrite: 0 }
    }));
    const eqRes = runCli(AUDIT_PATH, [fixture, `--rates=${ratesFile}`, "--json"]);
    assert.equal(eqRes.status, 0, eqRes.stderr);
    assert.equal(JSON.parse(eqRes.stdout).estimatedCostUsd, 3.5);
    const variantFixture = path.join(tmpDir, "variant-models.jsonl");
    writeFileSync(variantFixture, [
      { id: "v1", model: "gpt-5-pro", usage: { prompt_tokens: 1000000, completion_tokens: 0 } },
      { id: "v2", model: "o3-pro", usage: { prompt_tokens: 1000000, completion_tokens: 0 } }
    ].map((r) => JSON.stringify(r)).join("\n") + "\n");
    const varRes = runCli(AUDIT_PATH, [variantFixture, "--json"]);
    assert.equal(varRes.status, 0, varRes.stderr);
    const varReport = JSON.parse(varRes.stdout);
    assert.equal(varReport.estimatedCostUsd, null);
    assert.deepEqual(varReport.byModel.map((m) => m.estimatedCostUsd), [null, null]);
  });

  runTest("23. install exits with error when --dir target directory does not exist", () => {
    const ghostDir = path.join(tmpDir, "does-not-exist-yet");
    const res = runCli(INSTALL_PATH, ["--target", "claude", "--dir", ghostDir]);
    assert.equal(res.status, 2, `Expected exit 2 for missing --dir, got ${res.status}`);
    assert.match(res.stderr, /Target directory does not exist/);
    assert.ok(!existsSync(ghostDir), "Missing --dir must not be created");
  });
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
  if (existsSync(ppidTrackerPath)) rmSync(ppidTrackerPath, { force: true });
  if (existsSync(sessionTrackerPath)) rmSync(sessionTrackerPath, { force: true });
}

process.stdout.write(`\nSummary: ${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);

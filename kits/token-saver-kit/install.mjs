#!/usr/bin/env node
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const KIT_ROOT = path.dirname(fileURLToPath(import.meta.url));
const VALID_TARGETS = new Set(["claude", "cursor", "generic", "all"]);

const CURSOR_ALWAYS_APPLY_MDC = `---
description: Keep file reads and test output focused
alwaysApply: true
---

Search first. Read a short range around each match rather than loading an entire file over 200 lines. Skip generated files and lockfiles unless the task needs them.

Run noisy checks through \`node .token-saver/scripts/run-lean.mjs -- <command>\`. Report the first relevant failure and the exit status.

If two different fixes fail, stop editing. Summarize the evidence and ask for a review. See \`.token-saver/routing-rules.md\` for examples.
`;

function printUsage() {
  process.stdout.write(
    "Usage: node install.mjs [--target claude|cursor|generic|all] [--dir <repoPath>] [--dry-run]\n"
  );
}

function parseArgs(argv) {
  let target = "all";
  let dir = process.cwd();
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      printUsage();
      process.exit(0);
    }
    if (arg === "--dry-run") {
      dryRun = true;
      continue;
    }
    if (arg === "--target") {
      target = argv[i + 1] ?? "";
      i += 1;
      continue;
    }
    if (arg.startsWith("--target=")) {
      target = arg.slice("--target=".length);
      continue;
    }
    if (arg === "--dir") {
      if (!argv[i + 1] || argv[i + 1].startsWith("-")) {
        process.stderr.write("[install] --dir requires a path (use --dir=PATH for a leading dash)\n");
        process.exit(2);
      }
      dir = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg.startsWith("--dir=")) {
      dir = arg.slice("--dir=".length);
      continue;
    }
    process.stderr.write(`[install] Unknown argument: ${arg}\n`);
    printUsage();
    process.exit(2);
  }

  if (!VALID_TARGETS.has(target)) {
    process.stderr.write(
      `[install] Invalid --target "${target}". Expected: claude | cursor | generic | all\n`
    );
    process.exit(2);
  }

  if (!dir.trim()) {
    process.stderr.write("[install] --dir requires a non-empty path\n");
    process.exit(2);
  }

  const resolvedDir = path.resolve(dir);
  if (!existsSync(resolvedDir) || !statSync(resolvedDir).isDirectory()) {
    process.stderr.write(`[install] Target directory does not exist: ${resolvedDir}\n`);
    process.exit(2);
  }

  return { target, dir: resolvedDir, dryRun };
}

function stripFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
  return match ? markdown.slice(match[0].length).replace(/^\s+/, "") : markdown;
}

function createPlanner(rootDir, dryRun) {
  const actions = [];
  const writes = [];
  const rel = (p) => path.relative(rootDir, p) || ".";

  function planWrite(destPath, verb, write) {
    actions.push(`[${dryRun ? "would " : ""}${verb}] ${rel(destPath)}`);
    writes.push(() => {
      mkdirSync(path.dirname(destPath), { recursive: true });
      write();
    });
  }

  function copyAsset(
    srcRel,
    destPath,
    { executable = false, skipIfExists = false, skipHint = "" } = {}
  ) {
    const srcPath = path.join(KIT_ROOT, srcRel);
    const exists = existsSync(destPath);
    if (skipIfExists && exists) {
      actions.push(`[skip] ${rel(destPath)} (${skipHint || "already exists"})`);
      return;
    }

    if (!existsSync(srcPath)) throw new Error(`Missing kit file: ${srcRel}`);
    planWrite(destPath, exists ? "update" : "create", () => {
      copyFileSync(srcPath, destPath);
      if (executable && process.platform !== "win32") {
        chmodSync(destPath, 0o755);
      }
    });
  }

  function writeText(destPath, content, labelOverride) {
    const exists = existsSync(destPath);
    const verb = labelOverride ?? (exists ? "update" : "create");
    planWrite(destPath, verb, () => writeFileSync(destPath, content, "utf8"));
  }

  function mergeClaudeSettings(settingsPath) {
    let settings = {};
    const exists = existsSync(settingsPath);
    if (exists) {
      const raw = readFileSync(settingsPath, "utf8").trim();
      if (raw) {
        try {
          settings = JSON.parse(raw);
        } catch (err) {
          throw new Error(`Existing ${settingsPath} is not valid JSON: ${err.message}`);
        }
      }
    }

    const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
    if (!isObject(settings) || ("hooks" in settings && !isObject(settings.hooks))) {
      throw new Error(`Expected ${settingsPath} and its hooks field to be JSON objects`);
    }
    settings.hooks ??= {};
    if ("PreToolUse" in settings.hooks && !Array.isArray(settings.hooks.PreToolUse)) {
      throw new Error(`Expected hooks.PreToolUse in ${settingsPath} to be an array`);
    }
    settings.hooks.PreToolUse ??= [];

    const guardCommand = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/context-guard.mjs"';
    const missingTools = ["Read", "Bash"].filter(
      (tool) => !settings.hooks.PreToolUse.some(
        (entry) =>
          (!entry?.matcher || entry.matcher === "*" || String(entry.matcher).split("|").includes(tool)) &&
          Array.isArray(entry?.hooks) &&
          entry.hooks.some((h) => h?.type === "command" && h.command === guardCommand)
      )
    );

    if (!missingTools.length) {
      actions.push(
        `[skip] ${rel(settingsPath)} (context-guard.mjs PreToolUse hook already registered)`
      );
      return;
    }

    settings.hooks.PreToolUse.push({
      matcher: missingTools.join("|"),
      hooks: [
        {
          type: "command",
          command: guardCommand
        }
      ]
    });

    writeText(settingsPath, JSON.stringify(settings, null, 2) + "\n", exists ? "merge" : "create");
  }

  function ensureLineInFile(filePath, lineToAppend, label) {
    const exists = existsSync(filePath);
    const current = exists ? readFileSync(filePath, "utf8") : "";
    const lines = current.split(/\r?\n/).map((l) => l.trim());
    if (lines.includes(lineToAppend.trim())) {
      actions.push(`[skip] ${rel(filePath)} (${label} already present)`);
      return;
    }
    const separator = current.length > 0 && !current.endsWith("\n") ? "\n" : "";
    const updated = `${current}${separator}${lineToAppend}\n`;
    writeText(filePath, updated, exists ? "append" : "create");
  }

  function apply() {
    if (!dryRun) for (const write of writes) write();
  }

  return { actions, apply, copyAsset, writeText, mergeClaudeSettings, ensureLineInFile };
}

function main() {
  const { target, dir, dryRun } = parseArgs(process.argv.slice(2));
  const includeClaude = target === "claude" || target === "all";
  const includeCursor = target === "cursor" || target === "all";
  const includeGeneric = target === "generic" || target === "all";

  const planner = createPlanner(dir, dryRun);

  // 1. Always install core rules & CLI utilities into .token-saver/
  const tsDir = path.join(dir, ".token-saver");
  planner.copyAsset("AGENTS.md", path.join(tsDir, "AGENTS.md"));
  planner.copyAsset("routing-rules.md", path.join(tsDir, "routing-rules.md"));
  planner.copyAsset("scripts/run-lean.mjs", path.join(tsDir, "scripts", "run-lean.mjs"), {
    executable: true
  });
  planner.copyAsset("scripts/token-audit.mjs", path.join(tsDir, "scripts", "token-audit.mjs"), {
    executable: true
  });

  // Root AGENTS.md (never overwrite an existing user AGENTS.md)
  planner.copyAsset("AGENTS.md", path.join(dir, "AGENTS.md"), {
    skipIfExists: true,
    skipHint: "already exists — merge .token-saver/AGENTS.md manually"
  });

  // 2. Claude Code target
  if (includeClaude) {
    planner.copyAsset(
      "hooks/context-guard.mjs",
      path.join(dir, ".claude", "hooks", "context-guard.mjs"),
      { executable: true }
    );
    planner.mergeClaudeSettings(path.join(dir, ".claude", "settings.json"));
    for (const agentFile of ["scout.md", "builder.md", "architect.md"]) {
      planner.copyAsset(`agents/${agentFile}`, path.join(dir, ".claude", "agents", agentFile));
    }
    for (const cmdFile of ["scout.md", "build.md", "escalate.md", "handoff.md", "audit.md"]) {
      planner.copyAsset(`commands/${cmdFile}`, path.join(dir, ".claude", "commands", cmdFile));
    }
    planner.copyAsset(
      "context-diet.skill.md",
      path.join(dir, ".claude", "skills", "context-diet", "SKILL.md")
    );
    planner.ensureLineInFile(path.join(dir, "CLAUDE.md"), "@AGENTS.md", "@AGENTS.md");
  }

  // 3. Cursor target
  if (includeCursor) {
    planner.writeText(
      path.join(dir, ".cursor", "rules", "token-saver.mdc"),
      CURSOR_ALWAYS_APPLY_MDC
    );
    const skillRaw = readFileSync(path.join(KIT_ROOT, "context-diet.skill.md"), "utf8");
    const skillBody = stripFrontmatter(skillRaw);
    const contextDietMdc =
      `---\n` +
      `description: "Apply when exploring large codebases, reading files >200 lines, debugging verbose test/build logs, or handing off long coding sessions."\n` +
      `alwaysApply: false\n` +
      `---\n\n` +
      skillBody;
    planner.writeText(path.join(dir, ".cursor", "rules", "context-diet.mdc"), contextDietMdc);
  }

  // 4. Generic coding agents (OpenCode, Codex, Hermes, Capy, Windsurf)
  if (includeGeneric) {
    planner.copyAsset(
      "context-diet.skill.md",
      path.join(dir, ".agents", "skills", "context-diet", "SKILL.md")
    );
  }

  // 5. Keep state.md local-only in git repos
  const gitInfoDir = path.join(dir, ".git", "info");
  if (existsSync(gitInfoDir)) {
    planner.ensureLineInFile(path.join(gitInfoDir, "exclude"), "state.md", "state.md");
  }

  planner.apply();
  const header = dryRun
    ? `[install] Dry run (target=${target}, dir=${dir}) — no files written:`
    : `[install] Installed Token Saver Kit (target=${target}, dir=${dir}):`;
  process.stdout.write(header + "\n");
  for (const line of planner.actions) {
    process.stdout.write(`  ${line}\n`);
  }
}

try {
  main();
} catch (err) {
  process.stderr.write(`[install] ${err.message}\n`);
  process.exitCode = 1;
}

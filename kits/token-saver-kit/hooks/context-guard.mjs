#!/usr/bin/env node
import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

if (process.env.TOKEN_SAVER_GUARD_OFF === "1") {
  process.exit(0);
}

const MAX_READ_LINES = (() => {
  const raw = Number.parseInt(process.env.TOKEN_SAVER_MAX_READ_LINES ?? "200", 10);
  return Number.isFinite(raw) && raw > 0 ? raw : 200;
})();

const LOCKFILES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "Cargo.lock",
  "poetry.lock",
  "go.sum",
  "bun.lockb"
]);

const BLOCKED_DIR_RE = /(^|\/)(node_modules|dist|build|\.next|\.venv|target|coverage)(\/|$)/i;
const MINIFIED_OR_MAP_RE = /\.(min\.(js|css)|map)$/i;
const LOCKFILE_NAMES_RE =
  /(?:^|[\s/"'\\])(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|poetry\.lock|go\.sum|bun\.lockb)(?:$|[\s"'`;|&])/i;

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

function block(message) {
  process.stderr.write(`BLOCKED by context-guard: ${message}\n`);
  process.exit(2);
}

function countLines(filePath) {
  const content = readFileSync(filePath, "utf8");
  if (content.length === 0) return 0;
  const parts = content.split("\n");
  return content.endsWith("\n") ? parts.length - 1 : parts.length;
}

function checkDuplicateRead(filePath, offset, limit, mtimeMs) {
  const resolved = path.resolve(filePath);
  const normOffset = offset ?? null;
  const normLimit = limit ?? null;
  const logPath = path.join(os.tmpdir(), `token-saver-reads-${process.ppid}.jsonl`);

  let isDuplicate = false;
  if (existsSync(logPath)) {
    try {
      const raw = readFileSync(logPath, "utf8");
      for (const line of raw.split("\n")) {
        if (!line.trim()) continue;
        try {
          const rec = JSON.parse(line);
          if (
            rec.file_path === resolved &&
            rec.offset === normOffset &&
            rec.limit === normLimit &&
            rec.mtimeMs === mtimeMs
          ) {
            isDuplicate = true;
            break;
          }
        } catch {
          // Ignore malformed tracker line
        }
      }
    } catch {
      // Ignore tracker read errors
    }
  }

  try {
    appendFileSync(
      logPath,
      JSON.stringify({
        file_path: resolved,
        offset: normOffset,
        limit: normLimit,
        mtimeMs
      }) + "\n",
      "utf8"
    );
  } catch {
    // Non-fatal if tmpdir is unwritable
  }

  if (isDuplicate) {
    const rangeDesc =
      normOffset === null && normLimit === null
        ? "full file"
        : `offset=${normOffset ?? 1}, limit=${normLimit ?? "eof"}`;
    process.stderr.write(
      `NOTE: duplicate unchanged Read of ${filePath} (${rangeDesc}). Reuse prior context instead of re-reading.\n`
    );
  }
}

function handleRead(toolInput) {
  const filePath = toolInput?.file_path ?? toolInput?.path;
  if (typeof filePath !== "string" || !filePath.trim()) {
    process.exit(0);
  }

  const normalized = filePath.replace(/\\/g, "/");
  const baseName = path.posix.basename(normalized);

  if (LOCKFILES.has(baseName)) {
    block(
      `Reading lockfile "${baseName}" wastes thousands of tokens. Inspect package.json/Cargo.toml/pyproject.toml or grep specific entries instead.`
    );
  }

  if (BLOCKED_DIR_RE.test(normalized)) {
    block(
      `Reading build/vendor path "${filePath}" is blocked. Target source files outside node_modules/dist/build/.next/.venv/target/coverage.`
    );
  }

  if (MINIFIED_OR_MAP_RE.test(baseName)) {
    block(
      `Reading minified or source-map file "${baseName}" is blocked. Inspect the unminified source file instead.`
    );
  }

  let st;
  try {
    st = statSync(filePath);
  } catch {
    process.exit(0);
  }

  if (!st.isFile()) {
    process.exit(0);
  }

  const hasOffset = toolInput.offset !== undefined && toolInput.offset !== null;
  const hasLimit = toolInput.limit !== undefined && toolInput.limit !== null;

  let lines = 0;
  try {
    lines = countLines(filePath);
  } catch {
    process.exit(0);
  }

  if (lines > MAX_READ_LINES && !hasOffset && !hasLimit) {
    block(
      `${filePath} has ${lines} lines. Do not blind-read files >${MAX_READ_LINES} lines. Run Grep first to find target lines, then call Read with explicit offset and limit (e.g. offset: 1, limit: 100).`
    );
  }

  checkDuplicateRead(filePath, toolInput.offset, toolInput.limit, st.mtimeMs);
  process.exit(0);
}

function handleBash(toolInput) {
  const command = toolInput?.command;
  if (typeof command !== "string" || !command.trim()) {
    process.exit(0);
  }

  const segments = command.split(/(?:&&|\|\||;|\n|\|)/);
  for (const rawSegment of segments) {
    const seg = rawSegment.trim();
    if (!seg) continue;

    if (/^(?:cat|head|tail)\b/.test(seg) && LOCKFILE_NAMES_RE.test(seg)) {
      block(
        `Reading a lockfile with cat/head/tail is blocked ("${seg.slice(0, 80)}"). Use rg to inspect specific entries or read the manifest instead.`
      );
    }

    if (/^cat\b/.test(seg) && /\.(min\.(js|css)|map)(?:$|[\s"'`])/.test(seg)) {
      block(
        `Raw cat on minified or source-map files is blocked ("${seg.slice(0, 80)}").`
      );
    }

    if (/^find\s+\.(?:$|\s)/.test(seg)) {
      const hasDepth = /-maxdepth\s+\d+/.test(seg);
      const excludesNodeModules = /node_modules/.test(seg);
      const excludesGit = /\.git/.test(seg);
      if (!hasDepth && (!excludesNodeModules || !excludesGit)) {
        block(
          `Bare recursive "find ." without excluding node_modules and .git is blocked. Use "rg --files" or add -maxdepth / prune rules.`
        );
      }
    }

    if (/^ls\s+(?:-[a-zA-Z]*R[a-zA-Z]*|--recursive\b)/.test(seg)) {
      const excludesBoth = /node_modules/.test(seg) && /\.git/.test(seg);
      if (!excludesBoth) {
        block(
          `Recursive "ls -R" without excluding node_modules and .git is blocked. Use "rg --files" instead.`
        );
      }
    }
  }

  process.exit(0);
}

async function main() {
  const raw = await readStdin();
  if (!raw) process.exit(0);

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    process.exit(0);
  }

  const toolName = payload?.tool_name;
  const toolInput = payload?.tool_input ?? {};

  if (toolName === "Read") {
    handleRead(toolInput);
  } else if (toolName === "Bash") {
    handleBash(toolInput);
  } else {
    process.exit(0);
  }
}

main().catch(() => process.exit(0));

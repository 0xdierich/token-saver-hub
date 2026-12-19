#!/usr/bin/env node
import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

if (process.env.TOKEN_SAVER_GUARD_OFF === "1") {
  process.exit(0);
}

const MAX_READ_LINES = (() => {
  const raw = Number(process.env.TOKEN_SAVER_MAX_READ_LINES);
  return Number.isSafeInteger(raw) && raw > 0 ? raw : 200;
})();

const MAX_BLIND_BYTES = 65536; // 64 KB hard ceiling before readFileSync

const LOCKFILES = new Set([
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "cargo.lock",
  "poetry.lock",
  "uv.lock",
  "go.sum",
  "bun.lock",
  "bun.lockb"
]);

const BLOCKED_DIR_RE = /(^|\/)(node_modules|dist|build|\.next|\.venv|target|coverage)(\/|$)/i;
const MINIFIED_OR_MAP_RE = /\.(min\.[^.]+|map)$/i;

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

function getSessionKey(payload) {
  const rawSid = typeof payload?.session_id === "string" ? payload.session_id.trim() : "";
  const sanitized = rawSid.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  return sanitized || String(process.ppid);
}

function countLines(filePath) {
  const content = readFileSync(filePath, "utf8");
  if (content.length === 0) return 0;
  const parts = content.split("\n");
  return content.endsWith("\n") ? parts.length - 1 : parts.length;
}

function checkDuplicateRead(resolvedPath, displayPath, offset, limit, mtimeMs, sessionKey) {
  const normOffset = offset ?? null;
  const normLimit = limit ?? null;
  const logPath = path.join(os.tmpdir(), `token-saver-reads-${sessionKey}.jsonl`);

  let isDuplicate = false;
  if (existsSync(logPath)) {
    try {
      const raw = readFileSync(logPath, "utf8");
      for (const line of raw.split("\n")) {
        if (!line.trim()) continue;
        try {
          const rec = JSON.parse(line);
          if (
            rec.file_path === resolvedPath &&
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
        file_path: resolvedPath,
        offset: normOffset,
        limit: normLimit,
        mtimeMs
      }) + "\n",
      { encoding: "utf8", mode: 0o600 }
    );
  } catch {
    // Non-fatal if tmpdir is unwritable
  }

  if (isDuplicate) {
    const rangeDesc =
      normOffset === null && normLimit === null
        ? "full file"
        : `offset=${normOffset ?? 1}, limit=${normLimit ?? "eof"}`;
    const message = `NOTE: duplicate unchanged Read of ${displayPath} (${rangeDesc}). Reuse prior context instead of re-reading.`;
    process.stdout.write(
      JSON.stringify({
        systemMessage: message,
        hookSpecificOutput: {
          hookEventName: "PreToolUse",
          additionalContext: message
        }
      }) + "\n"
    );
  }
}

function checkPath(filePath, payload) {
  const baseCwd =
    typeof payload?.cwd === "string" && payload.cwd.trim() ? payload.cwd : process.cwd();
  const resolvedCwd = path.resolve(baseCwd);
  const resolvedFile = path.resolve(resolvedCwd, filePath);
  const normalized = filePath.replace(/\\/g, "/");
  const baseName = path.posix.basename(normalized);

  if (LOCKFILES.has(baseName.toLowerCase())) {
    block(
      `Reading lockfile "${baseName}" wastes thousands of tokens. Inspect package.json/Cargo.toml/pyproject.toml or grep specific entries instead.`
    );
  }

  const relPath = path.relative(resolvedCwd, resolvedFile).replace(/\\/g, "/");
  const isInsideCwd =
    relPath !== "" && !relPath.startsWith("../") && relPath !== ".." && !path.isAbsolute(relPath);
  const dirCheckTarget = isInsideCwd ? relPath : normalized;

  if (BLOCKED_DIR_RE.test(dirCheckTarget)) {
    block(
      `Reading build/vendor path "${filePath}" is blocked. Target source files outside node_modules/dist/build/.next/.venv/target/coverage.`
    );
  }

  if (MINIFIED_OR_MAP_RE.test(baseName)) {
    block(
      `Reading minified or source-map file "${baseName}" is blocked. Inspect the unminified source file instead.`
    );
  }
  return resolvedFile;
}

function handleRead(toolInput, payload, fromCat = false) {
  const filePath = toolInput?.file_path ?? toolInput?.path;
  if (typeof filePath !== "string" || !filePath.trim()) return;
  const resolvedFile = checkPath(filePath, payload);

  let st;
  try {
    st = statSync(resolvedFile);
  } catch {
    return;
  }

  if (!st.isFile()) return;

  const hasOffset = toolInput.offset !== undefined && toolInput.offset !== null;
  const hasLimit = toolInput.limit !== undefined && toolInput.limit !== null;
  const offsetNum = toolInput.offset;
  const limitNum = toolInput.limit;
  const validBoundedLimit = Number.isSafeInteger(limitNum) && limitNum > 0 && limitNum <= MAX_READ_LINES;

  if (st.size > MAX_BLIND_BYTES && !validBoundedLimit) {
    block(
      `${filePath} is ${Math.ceil(st.size / 1024)} KB (>64 KB). Do not blind-read large files or single-line blobs. Run Grep first, then call Read with an explicit limit <= ${MAX_READ_LINES} (e.g. offset: 1, limit: 100).`
    );
  }

  if (!validBoundedLimit) {
    let lines = 0;
    try {
      lines = countLines(resolvedFile);
    } catch {
      return;
    }

    if (lines > MAX_READ_LINES) {
      if (hasLimit) {
        block(
          `${filePath} has ${lines} lines. Call Read with a positive integer limit <= ${MAX_READ_LINES}.`
        );
      }

      if (!hasLimit) {
        const remainingFromOffset =
          hasOffset && Number.isSafeInteger(offsetNum) && offsetNum >= 1
            ? Math.max(0, lines - offsetNum + 1)
            : Number.POSITIVE_INFINITY;
        const nearEof = remainingFromOffset <= MAX_READ_LINES;

        if (!nearEof) {
          if (!hasOffset) {
            block(
              `${filePath} has ${lines} lines. Do not blind-read files >${MAX_READ_LINES} lines. Run Grep first to find target lines, then call Read with explicit offset and limit (e.g. offset: 1, limit: 100).`
            );
          } else {
            block(
              `${filePath} has ${lines} lines (${remainingFromOffset} remaining from offset ${offsetNum}). Provide an explicit limit <= ${MAX_READ_LINES} (e.g. offset: ${offsetNum}, limit: 100).`
            );
          }
        }
      }
    }
  }

  if (fromCat) return;
  checkDuplicateRead(
    resolvedFile,
    filePath,
    toolInput.offset,
    toolInput.limit,
    st.mtimeMs,
    getSessionKey(payload)
  );
}

function handleBash(toolInput, payload) {
  const command = toolInput?.command;
  if (typeof command !== "string" || !command.trim()) {
    process.exit(0);
  }

  const segments = command.split(/(?:&&|\|\||;|\n|\|)/);
  for (const rawSegment of segments) {
    const seg = rawSegment.trim();
    if (!seg) continue;

    const reader = seg.match(/^(?:\/(?:usr\/)?bin\/)?(cat|head|tail)(?=\s|<|$)/);
    if (reader) {
      const args = seg.slice(reader[0].length).match(/(?:>>?\s*)?(?:"[^"]*"|'[^']*'|[^\s<>]+)/g) ?? [];
      for (const arg of args) {
        if (arg.startsWith("-") || arg.startsWith(">")) continue;
        const filePath = arg.replace(/^["']|["']$/g, "");
        if (reader[1] === "cat") handleRead({ file_path: filePath }, payload, true);
        else checkPath(filePath, payload);
      }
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
    handleRead(toolInput, payload);
  } else if (toolName === "Bash") {
    handleBash(toolInput, payload);
  } else {
    process.exit(0);
  }
}

main().catch(() => process.exit(0));

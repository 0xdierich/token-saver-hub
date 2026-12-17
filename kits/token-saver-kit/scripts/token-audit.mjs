#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// Verified Dec 17, 2026 Artificial Analysis + OpenRouter USD rates per 1M tokens.
const MODEL_RATES = [
  { match: /fable/i, label: "claude-fable-5.2", input: 8.0, output: 40.0, cacheRead: 0.2, cacheWrite: 10.0 },
  { match: /gpt-6(?:\.\d+)?-astra/i, label: "gpt-6.3-astra", input: 8.0, output: 40.0, cacheRead: 0.4, cacheWrite: 8.0 },
  { match: /opus/i, label: "claude-opus-5.5", input: 4.0, output: 20.0, cacheRead: 0.2, cacheWrite: 5.0 },
  { match: /sonnet/i, label: "claude-sonnet-5.5", input: 2.0, output: 10.0, cacheRead: 0.1, cacheWrite: 2.5 },
  { match: /gemini-4-neon/i, label: "gemini-4-neon", input: 3.0, output: 15.0, cacheRead: 0.3, cacheWrite: 3.0 },
  { match: /haiku/i, label: "claude-haiku", input: 0.8, output: 4.0, cacheRead: 0.08, cacheWrite: 1.0 },
  { match: /gpt-6(?:\.\d+)?-luna/i, label: "gpt-6-luna", input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.1 },
  { match: /gpt-6(?:\.\d+)?-sol/i, label: "gpt-6.2-sol", input: 2.0, output: 10.0, cacheRead: 0.2, cacheWrite: 2.0 },
  { match: /deepseek-v4(?:\.\d+)?-flash/i, label: "deepseek-v4.1-flash-1214", input: 0.034, output: 0.46, cacheRead: 0.009, cacheWrite: 0.034 },
  { match: /qwen3-coder/i, label: "qwen3-coder", input: 0.3, output: 1.0, cacheRead: 0.1, cacheWrite: 0.3 }
];

const FALLBACK_RATE = {
  label: "fallback-mid-tier",
  input: 2.0,
  output: 10.0,
  cacheRead: 0.1,
  cacheWrite: 2.5,
  isFallback: true
};

function getRate(modelName) {
  const name = modelName || "unknown";
  for (const rate of MODEL_RATES) {
    if (rate.match.test(name)) return { ...rate, isFallback: false };
  }
  return FALLBACK_RATE;
}

function parseArgs(argv) {
  let jsonMode = false;
  let claudeRecent = null;
  const files = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      process.stdout.write(
        "Usage: node token-audit.mjs [path/to/session.jsonl ...] [--claude-recent N] [--json]\n"
      );
      process.exit(0);
    }
    if (arg === "--json") {
      jsonMode = true;
      continue;
    }
    if (arg === "--claude-recent") {
      const next = argv[i + 1];
      if (next && /^\d+$/.test(next)) {
        claudeRecent = Number.parseInt(next, 10);
        i += 1;
      } else {
        claudeRecent = 5;
      }
      continue;
    }
    if (arg.startsWith("--claude-recent=")) {
      claudeRecent = Number.parseInt(arg.slice("--claude-recent=".length), 10) || 5;
      continue;
    }
    files.push(arg);
  }

  if (files.length === 0 && claudeRecent === null) {
    claudeRecent = 5;
  }

  return { jsonMode, claudeRecent, files };
}

function findRecentClaudeSessions(limit) {
  const projectsRoot = path.join(os.homedir(), ".claude", "projects");
  if (!existsSync(projectsRoot)) return [];

  const found = [];
  function walk(dir) {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".jsonl")) {
        try {
          const st = statSync(fullPath);
          found.push({ path: fullPath, mtimeMs: st.mtimeMs });
        } catch {
          // Skip unreadable files
        }
      }
    }
  }

  walk(projectsRoot);
  return found
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, limit)
    .map((item) => item.path);
}

function measureContentChars(content) {
  if (typeof content === "string") return content.length;
  if (Array.isArray(content)) {
    return content.reduce((sum, part) => sum + measureContentChars(part), 0);
  }
  if (content && typeof content === "object") {
    if (typeof content.text === "string") return content.text.length;
    if (content.content !== undefined) return measureContentChars(content.content);
    return JSON.stringify(content).length;
  }
  return 0;
}

function summarizeToolInput(input) {
  if (!input || typeof input !== "object") return "";
  const candidate = input.file_path ?? input.path ?? input.command ?? input.pattern ?? "";
  if (typeof candidate !== "string") return "";
  return candidate.replace(/\s+/g, " ").trim().slice(0, 56);
}

function normalizeUsage(usage) {
  if (!usage || typeof usage !== "object") return null;

  const isAnthropic =
    usage.input_tokens !== undefined ||
    usage.output_tokens !== undefined ||
    usage.cache_read_input_tokens !== undefined ||
    usage.cache_creation_input_tokens !== undefined;

  if (isAnthropic) {
    const inputTokens = Number(usage.input_tokens ?? 0);
    const cacheReadTokens = Number(usage.cache_read_input_tokens ?? 0);
    const cacheWriteTokens = Number(usage.cache_creation_input_tokens ?? 0);
    const outputTokens = Number(usage.output_tokens ?? 0);
    const totalCheck = inputTokens + cacheReadTokens + cacheWriteTokens + outputTokens;
    return totalCheck > 0
      ? { inputTokens, cacheReadTokens, cacheWriteTokens, outputTokens, totalCheck }
      : null;
  }

  const isOpenAI =
    usage.prompt_tokens !== undefined || usage.completion_tokens !== undefined;

  if (isOpenAI) {
    const promptTokens = Number(usage.prompt_tokens ?? 0);
    const cachedTokens = Number(
      usage.prompt_tokens_details?.cached_tokens ?? usage.cached_tokens ?? 0
    );
    const cacheWriteTokens = Number(
      usage.prompt_tokens_details?.cache_write_tokens ?? usage.cache_creation_input_tokens ?? 0
    );
    const inputTokens = Math.max(0, promptTokens - cachedTokens);
    const cacheReadTokens = cachedTokens;
    const outputTokens = Number(usage.completion_tokens ?? 0);
    const totalCheck = inputTokens + cacheReadTokens + cacheWriteTokens + outputTokens;
    return totalCheck > 0
      ? { inputTokens, cacheReadTokens, cacheWriteTokens, outputTokens, totalCheck }
      : null;
  }

  return null;
}

function parseSessionFile(filePath) {
  const raw = readFileSync(filePath, "utf8");
  const lines = raw.split("\n");
  const usageByMsgId = new Map();
  const anonymousUsages = [];
  const toolUseLookup = new Map();
  const bloats = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;

    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }

    const msg = entry.message ?? entry;
    const content = msg?.content;

    if (Array.isArray(content)) {
      for (const block of content) {
        if (!block || typeof block !== "object") continue;
        if (block.type === "tool_use" && block.id) {
          const detail = summarizeToolInput(block.input);
          toolUseLookup.set(block.id, detail ? `${block.name}(${detail})` : block.name || "tool");
        }
        if (block.type === "tool_result") {
          const chars = measureContentChars(block.content);
          if (chars > 0) {
            const label = toolUseLookup.get(block.tool_use_id) || `tool_result line ${i + 1}`;
            bloats.push({
              source: path.basename(filePath),
              line: i + 1,
              label,
              chars,
              estTokens: Math.ceil(chars / 4)
            });
          }
        }
      }
    } else if (entry.toolUseResult) {
      const chars = measureContentChars(entry.toolUseResult);
      if (chars > 0) {
        bloats.push({
          source: path.basename(filePath),
          line: i + 1,
          label: `toolUseResult line ${i + 1}`,
          chars,
          estTokens: Math.ceil(chars / 4)
        });
      }
    }

    const rawUsage = entry.message?.usage ?? entry.usage ?? entry.result?.usage;
    const norm = normalizeUsage(rawUsage);
    if (norm) {
      const model = entry.message?.model ?? entry.model ?? entry.result?.model ?? "unknown";
      const record = {
        model,
        inputTokens: norm.inputTokens,
        cacheReadTokens: norm.cacheReadTokens,
        cacheWriteTokens: norm.cacheWriteTokens,
        outputTokens: norm.outputTokens
      };
      const msgId = entry.message?.id ?? entry.id;
      if (msgId) {
        const prev = usageByMsgId.get(msgId);
        const prevTotal = prev
          ? prev.inputTokens + prev.cacheReadTokens + prev.cacheWriteTokens + prev.outputTokens
          : -1;
        if (norm.totalCheck >= prevTotal) {
          usageByMsgId.set(msgId, record);
        }
      } else {
        anonymousUsages.push(record);
      }
    }
  }

  return {
    usages: [...usageByMsgId.values(), ...anonymousUsages],
    bloats
  };
}

function calcCost(u, rate) {
  return (
    (u.inputTokens / 1_000_000) * rate.input +
    (u.cacheReadTokens / 1_000_000) * rate.cacheRead +
    (u.cacheWriteTokens / 1_000_000) * rate.cacheWrite +
    (u.outputTokens / 1_000_000) * rate.output
  );
}

function formatNum(n) {
  return Math.round(n).toLocaleString("en-US");
}

function main() {
  const { jsonMode, claudeRecent, files } = parseArgs(process.argv.slice(2));
  const targetFiles = files.length > 0 ? files : findRecentClaudeSessions(claudeRecent ?? 5);

  if (targetFiles.length === 0) {
    const msg =
      "No JSONL transcripts found. Pass an explicit .jsonl path or run from a machine with ~/.claude/projects transcripts.";
    if (jsonMode) {
      process.stdout.write(JSON.stringify({ error: msg, files: [] }, null, 2) + "\n");
    } else {
      process.stderr.write(`[token-audit] ${msg}\n`);
    }
    process.exit(1);
  }

  const missing = targetFiles.filter((f) => !existsSync(f));
  if (missing.length > 0) {
    process.stderr.write(`[token-audit] File not found: ${missing.join(", ")}\n`);
    process.exit(1);
  }

  const totals = {
    calls: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 0
  };
  const byModel = new Map();
  const allBloats = [];
  let usedFallbackRate = false;

  for (const file of targetFiles) {
    const { usages, bloats } = parseSessionFile(file);
    allBloats.push(...bloats);

    for (const u of usages) {
      const rate = getRate(u.model);
      if (rate.isFallback) usedFallbackRate = true;
      const cost = calcCost(u, rate);

      totals.calls += 1;
      totals.inputTokens += u.inputTokens;
      totals.cacheReadTokens += u.cacheReadTokens;
      totals.cacheWriteTokens += u.cacheWriteTokens;
      totals.outputTokens += u.outputTokens;

      const entry = byModel.get(u.model) ?? {
        model: u.model,
        calls: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0
      };
      entry.calls += 1;
      entry.inputTokens += u.inputTokens;
      entry.cacheReadTokens += u.cacheReadTokens;
      entry.cacheWriteTokens += u.cacheWriteTokens;
      entry.outputTokens += u.outputTokens;
      entry.estimatedCostUsd += cost;
      byModel.set(u.model, entry);
    }
  }

  const promptDenom = totals.inputTokens + totals.cacheReadTokens + totals.cacheWriteTokens;
  const cacheHitRatePct = promptDenom > 0 ? (totals.cacheReadTokens / promptDenom) * 100 : 0;
  const modelList = Array.from(byModel.values()).sort(
    (a, b) => b.estimatedCostUsd - a.estimatedCostUsd
  );
  const estimatedCostUsd = modelList.reduce((sum, m) => sum + m.estimatedCostUsd, 0);
  const topBloats = allBloats.sort((a, b) => b.chars - a.chars).slice(0, 5);

  const recommendations = [];
  if (totals.calls > 0 && cacheHitRatePct < 60) {
    recommendations.push(
      "Cache hit rate is below 60%. Pin upstream provider order in openrouter-litellm.yaml and avoid mid-task context resets."
    );
  }
  if (topBloats.length > 0 && topBloats[0].chars >= 8000) {
    recommendations.push(
      `Largest tool output is ${formatNum(topBloats[0].chars)} chars (~${formatNum(topBloats[0].estTokens)} tokens) in ${topBloats[0].label}. Wrap noisy commands with run-lean.mjs and enforce context-guard.mjs.`
    );
  }
  const tier3Calls = modelList
    .filter((m) => /opus|fable|astra/i.test(m.model))
    .reduce((sum, m) => sum + m.calls, 0);
  if (totals.calls > 0 && tier3Calls / totals.calls > 0.25) {
    recommendations.push(
      `Tier 3 models account for ${Math.round((tier3Calls / totals.calls) * 100)}% of calls (target <= 10%). Offload exploration to scout and implementation to builder.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push("Healthy token profile — cache locality and tool-result sizes look lean.");
  }

  const report = {
    files: targetFiles,
    totals,
    cacheHitRatePct: Number(cacheHitRatePct.toFixed(1)),
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(4)),
    pricingNote: usedFallbackRate
      ? "Approximate Dec 2026 USD rates (fallback mid-tier rate applied to unrecognized model IDs)."
      : "Approximate Dec 2026 USD rates.",
    byModel: modelList.map((m) => ({
      ...m,
      estimatedCostUsd: Number(m.estimatedCostUsd.toFixed(4))
    })),
    topBloats,
    recommendations
  };

  if (jsonMode) {
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
    return;
  }

  const lines = [
    "=== Token Saver Audit ===",
    `Files audited     : ${targetFiles.length}`,
    `API calls         : ${formatNum(totals.calls)}`,
    `Uncached input    : ${formatNum(totals.inputTokens)} tokens`,
    `Cache read        : ${formatNum(totals.cacheReadTokens)} tokens`,
    `Cache write       : ${formatNum(totals.cacheWriteTokens)} tokens`,
    `Output            : ${formatNum(totals.outputTokens)} tokens`,
    `Cache Hit Rate    : ${report.cacheHitRatePct.toFixed(1)}%`,
    `Estimated Cost    : $${report.estimatedCostUsd.toFixed(4)} USD (approx. Dec 2026 rates)`,
    ""
  ];

  if (modelList.length > 0) {
    lines.push("By Model:");
    for (const m of modelList) {
      lines.push(
        `  - ${m.model}: ${m.calls} calls | $${m.estimatedCostUsd.toFixed(4)} | in=${formatNum(m.inputTokens)} cache_r=${formatNum(m.cacheReadTokens)} out=${formatNum(m.outputTokens)}`
      );
    }
    lines.push("");
  }

  lines.push("Top 5 Context Bloats:");
  if (topBloats.length === 0) {
    lines.push("  (no tool_result entries recorded)");
  } else {
    topBloats.forEach((b, idx) => {
      lines.push(
        `  ${idx + 1}. ${b.label} — ${formatNum(b.chars)} chars (~${formatNum(b.estTokens)} tokens) [${b.source}:${b.line}]`
      );
    });
  }

  lines.push("", "Recommendations:");
  for (const rec of recommendations) {
    lines.push(`  * ${rec}`);
  }

  process.stdout.write(lines.join("\n") + "\n");
}

main();

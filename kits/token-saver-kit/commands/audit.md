---
description: Run token-audit.mjs on recent Claude sessions and report cache hit rate, USD burn, and top bloats
argument-hint: [session count (default 5) or path/to/session.jsonl]
allowed-tools: Bash, Read
---

Audit recent token spend, cache locality, and tool-output bloats. Target argument: $ARGUMENTS

## Step 1 — Execute Deterministic Auditor
Run the bundled zero-dep auditor via Bash:
- If `$ARGUMENTS` is empty: `node .token-saver/scripts/token-audit.mjs --claude-recent 5`
- If `$ARGUMENTS` is an integer `N`: `node .token-saver/scripts/token-audit.mjs --claude-recent N`
- If `$ARGUMENTS` is a file path: `node .token-saver/scripts/token-audit.mjs "$ARGUMENTS"`

## Step 2 — Report Concrete Fixes (<= 20 Lines)
Summarize from actual command output only (never estimate):
1. **Cache Hit Rate:** exact % vs. `>=75%` target (if `<60%`, flag unpinned OpenRouter providers, mid-task resets, or >5m idle gaps).
2. **Tier Spend Split:** exact USD and call counts per model (flag if Tier 3 exceeds `<=10%` of calls).
3. **Top Context Bloats:** top 3 oversized `tool_result` entries with char/token counts.
4. **Actionable Fixes:** exact command or config change (e.g., wrap noisy command in `run-lean.mjs`, confirm `.claude/hooks/context-guard.mjs` in `.claude/settings.json`, pin `provider.order` in `configs/openrouter-litellm.yaml`).

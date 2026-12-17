# Token Saver Kit

Frontier coding agents burn monthly API budgets in four days because they dump entire lockfiles and 500-line modules into context, flood prompts with raw test logs, bounce across unpinned providers that kill 95% prompt caches, and bill `rg` searches to $4–$8 models. This kit stops all four deterministically using a `PreToolUse` hook (exit 2), bounded subagents, log compression, and provider-pinned 3-tier routing with zero npm dependencies.

`Zero Deps · Node 18+ · 14/14 Self-Tests · Claude Code + Cursor + OpenRouter`

---

## The Math (Verified Dec 17, 2026)

Artificial Analysis + OpenRouter live API rates ($ per 1M tokens):

| Tier / Alias | Verified Model | In / Out | Cache Read | Role |
| --- | --- | --- | --- | --- |
| **T1** `tier1-scout` | `deepseek/deepseek-v4.1-flash-1214` (fallback `openai/gpt-6-luna`) | $0.034 / $0.46 | $0.003–$0.009 | Read-only recon, `rg`, log triage, boilerplate (1.05M ctx, ~225 tok/s) |
| **T1** `local-gpu` | `qwen3.5:9b` · `gemma4:12b` · `qwen3-coder:30b` / `qwen3.6:27b` | $0.00 / $0.00 | $0.00 | Ollama `/v1` with `reasoning_effort: "none"` (16K–32K ctx) |
| **T2** `tier2-builder` | `anthropic/claude-sonnet-5.5` (fallback `openai/gpt-6.2-sol`) | $2.00 / $10.00 | $0.10 (95% off) | Scoped multi-file diffs once `file:line` spans are locked (1M ctx) |
| **T3** `tier3-architect` | `anthropic/claude-opus-5.5` | $4.00 / $20.00 | $0.20 (95% off) | Initial design or 2-strike escalation ONLY; read-only (1M ctx) |
| **T3** `tier3-heavy` | `openai/gpt-6.3-astra` / `anthropic/claude-fable-5.2` | $8.00 / $40.00 | $0.40 / $0.20 | Heavy escalation fallback (AA Eng 68.0 / 73.0, FC-AA 49.1%) |

**25-Turn Feature + Debug Benchmark:**
- **Naive single-model loop** (`claude-opus-5.5`, 1.12M in @ 50% cache, 50k out): **$3.35 / task** (**$6.70 / task** on naive `gpt-6.3-astra` or `claude-fable-5.2`).
- **3-Tier + Context Guard loop:** 10 turns `scout` on `deepseek-v4.1-flash-1214` ($0.008) + 13 turns `builder` on `claude-sonnet-5.5` @ 85% pinned cache ($0.40) + 2 turns read-only `architect` on `claude-opus-5.5` ($0.24) = **$0.64 / task**.
- **Delta:** `$3.35 -> $0.64 (-81%)` vs Naive Opus 5.5 | `$6.70 -> $0.64 (-90%)` vs Naive GPT-6.3 Astra.

---

## How It Enforces Savings (Not Just Markdown Rules)

```text
Task ─► PreToolUse: context-guard.mjs ──(lockfile / >64KB / >200L blind Read / find .)──► EXIT 2 BLOCKED
                 │
               PASS
                 ▼
        T1 scout (read-only, <=25L brief) ─► T2 builder (locked spans) + run-lean.mjs (<=60L logs)
                                                     │                           │
                                                PASS exit 0                 Strike 2 fail
                                                     │                           ▼
                                                 DONE (T1)      T3 architect (read-only, <=25L packet, max 4T)
                                                                                 │
                                                                         De-escalate ─► T2
```

| Component | What It Executes |
| --- | --- |
| `hooks/context-guard.mjs` | Claude Code `PreToolUse` hook (`Read|Bash`) hard-blocking lockfiles, build dirs, >64KB blobs, and blind >200-line reads with `exit 2`, plus duplicate-read `NOTE:` tracking. |
| `agents/{scout,builder,architect}.md` | Three isolated Claude Code subagents enforcing read-only T1 recon (max 8T), scoped T2 diffs (max 12T), and read-only T3 escalation (max 4T, `Write/Edit` disabled). |
| `commands/{scout,build,escalate,handoff,audit}.md` | Five slash commands installed into `.claude/commands/` for tier switching, <=25-line 2-strike packets, cache-gated `<40L state.md` handoffs, and spend audits. |
| `scripts/run-lean.mjs` + `token-audit.mjs` | Compresses verbose test/build output to <=60 lines while preserving exact child exit codes and full `/tmp` logs; audits Claude JSONL cache hit rates, USD burn, and top 5 bloats. |
| `routing-cheatsheet.pdf` + `openrouter-litellm.yaml` | Print-safe 2-page A4 field spec plus Dec 2026 LiteLLM proxy config pinning `provider.order` (`Anthropic -> Bedrock -> Vertex`, `OpenAI -> Azure`) to protect 95% cache hits. |

---

## 60-Second Install & Verify

Requires **Node.js 18+**. Pure ESM, zero `npm install` required inside the kit.

### Option A: Paste 1 Prompt Into Your Coding Agent

Paste into Claude Code, Cursor, Codex, OpenCode, or Hermes:

```text
Install Token Saver Kit into this repository cleanly (stay in this repo root; do NOT cd into /tmp):
1. Set KIT_DIR to my unzipped `token-saver-kit` folder if present locally; otherwise clone `https://github.com/Kidsonthedrugs/token-saver-hub` (depth 1) into `/tmp/token-saver-kit` and set KIT_DIR=`/tmp/token-saver-kit/kits/token-saver-kit`.
2. Run `node "$KIT_DIR/install.mjs" --dry-run --target all --dir .` from this repo root and summarize the exact files it will add/update.
3. Run `node "$KIT_DIR/install.mjs" --target <claude|cursor|generic|all> --dir .` matching my active environment into this repo root (never overwrite an existing root AGENTS.md).
4. Run `node "$KIT_DIR/scripts/test-kit.mjs"` to verify 14/14 self-tests pass, clean up `/tmp/token-saver-kit` if cloned, and report what was installed plus the test summary.
```

### Option B: Manual CLI

```bash
# 1. Preview every file the installer touches (writes nothing)
node kits/token-saver-kit/install.mjs --dry-run --target all --dir /path/to/your-repo

# 2. Install hooks, subagents, slash commands, Cursor .mdc rules & CLI tools
node kits/token-saver-kit/install.mjs --target all --dir /path/to/your-repo

# 3. Run all 14 deterministic self-tests (<3s, zero network)
node kits/token-saver-kit/scripts/test-kit.mjs
```

Daily CLI commands inside an installed repo:

```bash
# Compress noisy test/build runs (exact exit code preserved, full log saved to os.tmpdir())
node .token-saver/scripts/run-lean.mjs -- npm test

# Audit cache hit rate (target >=75%), Dec 2026 USD burn, and top 5 oversized tool_results
node .token-saver/scripts/token-audit.mjs --claude-recent 5
```

Hook overrides when needed: `TOKEN_SAVER_MAX_READ_LINES=350` or `TOKEN_SAVER_GUARD_OFF=1`.

---

## Landing Page & Self-Hosting (`packs.json`)

This repository also ships the zero-backend Vite + React + Tailwind landing hub for distributing kits via client-side X post verification and `localStorage` unlock state:

- **Auto-packaged downloads:** `npm run build` runs `scripts/build-kits.mjs` first, zipping every folder under `kits/<slug>/` into `public/downloads/<slug>.zip` and copying standalone `routing-cheatsheet.pdf` and `context-diet.skill.md`.
- **Add a new kit:** Drop files into `kits/<new-slug>/`, append an entry in `src/data/packs.json`, and link via `?pack=<new-slug>` (add `?debug=1` to expose the local lock reset button).
- **Deploy static output:** Connect this repo to **Cloudflare Pages** (`public/_headers`) or **Vercel** (`vercel.json`) with build command `npm run build` and output directory `dist`.

---

[MIT License](LICENSE) · Built by [@0xdierich](https://x.com/0xdierich)

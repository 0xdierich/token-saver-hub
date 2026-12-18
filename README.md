<div align="center">

<img src="./public/og-image.png" alt="Token Saver Kit — 3-Tier Routing & Context Guardrails" width="100%" />

<p>
  <img src="https://img.shields.io/static/v1?label=Cost%20Burn&message=-81%25%20to%20-90%25&color=10B981&style=flat-square" alt="Cost Burn: -81% to -90%" />
  <img src="https://img.shields.io/static/v1?label=Self-Tests&message=14%2F14%20Passing&color=0F766E&style=flat-square" alt="Self-Tests: 14/14 Passing" />
  <img src="https://img.shields.io/static/v1?label=Dependencies&message=Zero%20npm%20deps&color=18181B&style=flat-square" alt="Dependencies: Zero npm deps" />
  <img src="https://img.shields.io/static/v1?label=Engine&message=Gemini%204%20Neon%20High&color=2563EB&style=flat-square" alt="Engine: Gemini 4 Neon High" />
  <img src="https://img.shields.io/static/v1?label=Built%20In&message=Capy&color=D9381E&style=flat-square" alt="Built In: Capy" />
  <a href="./LICENSE"><img src="https://img.shields.io/static/v1?label=License&message=MIT&color=52525B&style=flat-square" alt="License: MIT" /></a>
</p>

<p>
  Frontier coding agents burn monthly API budgets in four days by dumping lockfiles and 500-line files into context, flooding turns with raw test logs, breaking 95% prompt caches across unpinned providers, and billing <code>rg</code> lookups to $4–$8 models. <strong>Token Saver Kit</strong> stops all four deterministically with an <code>exit 2</code> <code>PreToolUse</code> hook, isolated 3-tier subagents, CLI log compression, and cache-pinned routing — zero npm dependencies.
</p>

</div>

> [!NOTE]
> **Dedication — Liang Wenfeng**
>
> Dedicated to **Liang Wenfeng**, founder of DeepSeek. By shipping ultra-low-cost, high-speed open models — above all `DeepSeek V4.1 Flash` — DeepSeek rescued indie developers and builders from prohibitive frontier API bills and made real multi-tier engineering accessible to everyone.

---

## Architecture

```mermaid
flowchart TD
  Intake["Task Intake"]:::step --> Guard{"PreToolUse: context-guard.mjs"}:::step
  Guard -->|"Blind >200L / Lockfile / >64KB"| Block["EXIT 2 BLOCKED"]:::gate
  Guard -->|"Pass"| T1["Tier 1: Scout<br/>DeepSeek V4.1 Flash / $0 Local GPU<br/>Read-only recon · ≤25L brief"]:::tier1
  T1 --> T2["Tier 2: Builder<br/>Sonnet 5.5 · 85% Cache-Pinned<br/>Scoped diffs + run-lean.mjs ≤60L logs"]:::cache
  T2 --> Verify{"Verification"}:::step
  Verify -->|"Pass · exit 0"| Done["Done · Tier 1 tests & docs"]:::tier1
  Verify -->|"Strike 2 fail"| T3["Tier 3: Architect<br/>Opus 5.5 / GPT-6.3 Astra · Read-Only<br/>≤25L escalation packet · max 4 turns"]:::gate
  T3 -->|"De-escalate with locked plan"| T2

  classDef step fill:#18181B,stroke:#52525B,stroke-width:1.5px,color:#FAFAFA;
  classDef tier1 fill:#0F766E,stroke:#14B8A6,stroke-width:1.5px,color:#FFFFFF;
  classDef cache fill:#2563EB,stroke:#60A5FA,stroke-width:1.5px,color:#FFFFFF;
  classDef gate fill:#D9381E,stroke:#FB923C,stroke-width:1.5px,color:#FFFFFF;
```

---

## Dec 2026 Cost & Model Benchmarks

Verified against **Dec 17, 2026** Artificial Analysis + OpenRouter live API rates ($ per 1M tokens).

### 25-Turn Feature + Debug Benchmark

| Loop Strategy | Cost / Task | Delta |
| --- | ---: | --- |
| Naive `GPT-6.3 Astra` (1.12M in @ 50% cache, 50k out) | `$6.70` | Baseline |
| Naive `Claude Opus 5.5` (1.12M in @ 50% cache, 50k out) | `$3.35` | Baseline |
| **Token Saver Kit** (10T Flash + 13T Sonnet @ 85% cache + 2T Opus) | **`$0.64`** | **`-81%` vs Opus · `-90%` vs Astra** |

### 3-Tier Model Lineup

| Tier | Model (OpenRouter / Local) | In / Out | Cache Read |
| --- | --- | ---: | ---: |
| **T1 Scout** | `deepseek/deepseek-v4.1-flash-1214` | `$0.034 / $0.46` | `$0.003–$0.009` |
| **T1 Fallback** | `openai/gpt-6-luna` | `$0.10 / $0.50` | `$0.01` |
| **T1 Local ($0)** | `qwen3.5:9b` · `gemma4:12b` · `qwen3-coder:30b` | `$0.00 / $0.00` | `$0.00` |
| **T2 Builder** | `anthropic/claude-sonnet-5.5` (`openai/gpt-6.2-sol`) | `$2.00 / $10.00` | `$0.10` (`-95%`) |
| **T3 Architect** | `anthropic/claude-opus-5.5` | `$4.00 / $20.00` | `$0.20` (`-95%`) |
| **T3 Heavy** | `openai/gpt-6.3-astra` · `anthropic/claude-fable-5.2` | `$8.00 / $40.00` | `$0.40 / $0.20` |

### What Actually Enforces Savings

| Component | Enforcement |
| --- | --- |
| `hooks/context-guard.mjs` | `PreToolUse` (`Read\|Bash`) blocks lockfiles, build dirs, `>64KB` blobs & blind `>200L` reads (`exit 2`), plus duplicate-read `NOTE:` tracking. |
| `agents/{scout,builder,architect}.md` | Isolated subagents: read-only T1 recon (8T), scoped T2 diffs (12T), read-only T3 escalation (4T, `Write`/`Edit` disabled). |
| `commands/{scout,build,escalate,handoff,audit}.md` | 5 Claude Code slash commands for tier switching, `<=25L` 2-strike packets, `<40L` `state.md` handoffs & spend audits. |
| `scripts/run-lean.mjs` + `token-audit.mjs` | Compresses verbose test/build logs to `<=60L` (exact exit code + raw `/tmp` log); audits JSONL cache hits, USD burn & top 5 bloats. |
| `routing-cheatsheet.pdf` + `openrouter-litellm.yaml` | Print-safe 2-page A4 field spec + cache-pinned LiteLLM proxy (`Anthropic -> Bedrock -> Vertex`, `OpenAI -> Azure`). |

---

## 60-Second Install

Requires **Node.js 18+**. Pure ESM, zero `npm install` inside the kit.

### 1-Prompt Agent Install (Claude Code / Cursor / Codex / Hermes)

Paste this into your coding agent from your target repository root:

```text
Install Token Saver Kit into this repository cleanly (stay in this repo root for every command; do NOT cd into /tmp):
1. If my unzipped `token-saver-kit` folder isn't already present locally, clone `https://github.com/0xdierich/token-saver-hub` (depth 1) into `/tmp/token-saver-kit`.
2. From this repository root, run `node /tmp/token-saver-kit/kits/token-saver-kit/install.mjs --dry-run --target all --dir .` (or point to my local unzipped `token-saver-kit/install.mjs`) and summarize the exact files it will add/update.
3. From this repository root, run `node /tmp/token-saver-kit/kits/token-saver-kit/install.mjs --target <claude|cursor|generic|all> --dir .` matching my active environment (never overwrite an existing root AGENTS.md).
4. Run `node /tmp/token-saver-kit/kits/token-saver-kit/scripts/test-kit.mjs` to verify 14/14 self-tests pass, remove `/tmp/token-saver-kit` if cloned, and report what was installed plus the test summary.
```

<details>
<summary><strong>Manual CLI (3 Commands) + Daily Usage</strong></summary>

```bash
# 1. Preview every file the installer touches (writes nothing)
node kits/token-saver-kit/install.mjs --dry-run --target all --dir /path/to/your-repo

# 2. Install hooks, subagents, slash commands, Cursor .mdc rules & CLI tools
node kits/token-saver-kit/install.mjs --target all --dir /path/to/your-repo

# 3. Run all 14 deterministic self-tests (<3s, zero network)
node kits/token-saver-kit/scripts/test-kit.mjs
```

Daily commands inside an installed repository:

```bash
# Compress verbose test/build output (exact exit code preserved, full log saved to os.tmpdir())
node .token-saver/scripts/run-lean.mjs -- npm test

# Audit cache hit rate (target >=75%), Dec 2026 USD burn, and top 5 oversized tool_results
node .token-saver/scripts/token-audit.mjs --claude-recent 5
```

Hook overrides when needed: `TOKEN_SAVER_MAX_READ_LINES=350` or `TOKEN_SAVER_GUARD_OFF=1`.

</details>

<details>
<summary><strong>14/14 Self-Test Breakdown (<code>scripts/test-kit.mjs</code>)</strong></summary>

```text
PASS  0. AGENTS.md stays strictly <= 55 lines
PASS  1. context-guard blocks Read and Bash on package-lock.json (exit 2)
PASS  2. context-guard blocks blind Read on 260-line file (exit 2)
PASS  3. context-guard allows ranged Read on 260-line file (exit 0)
PASS  4. context-guard warns NOTE: on duplicate unchanged ranged Read (exit 0)
PASS  5. run-lean compresses 300-line failure to <= 65 lines and preserves exit code
PASS  6. install.mjs --dry-run and real install produce valid Claude & Cursor configs
PASS  7. token-audit.mjs computes Cache Hit Rate and USD cost from fixture JSONL
PASS  8. [regression] run-lean executes >130-char single-string shell command without truncation
PASS  9. [regression] context-guard tracks duplicate reads via payload.session_id
PASS  10. [regression] context-guard resolves blocked dirs relative to payload.cwd
PASS  11. [regression] context-guard blocks >64KB 1-line blobs and offset-without-limit / limit>200 bypasses
PASS  12. [regression] token-audit.mjs parses both Anthropic and OpenAI/OpenRouter usage schemas
PASS  13. install.mjs --target claude installs all 5 slash commands cleanly (and --target cursor does not)

Summary: 14 passed, 0 failed
```

</details>

<details>
<summary><strong>Sample <code>token-audit.mjs</code> Output</strong></summary>

```text
=== Token Saver Audit ===
Files audited     : 1
API calls         : 25
Uncached input    : 124,000 tokens
Cache read        : 940,000 tokens
Cache write       : 56,000 tokens
Output            : 42,500 tokens
Cache Hit Rate    : 83.9%
Estimated Cost    : $0.6384 USD (approx. Dec 2026 rates)

By Model:
  - anthropic/claude-sonnet-5.5: 13 calls | $0.3950 | in=72,000 cache_r=680,000 out=18,300
  - anthropic/claude-opus-5.5: 2 calls | $0.2356 | in=18,000 cache_r=140,000 out=6,780
  - deepseek/deepseek-v4.1-flash-1214: 10 calls | $0.0078 | in=34,000 cache_r=120,000 out=17,420

Top 5 Context Bloats:
  1. Bash(run-lean.mjs -- npm test) — 2,140 chars (~535 tokens) [session-01.jsonl:48]
  2. Read(src/auth/refresh.ts) — 1,890 chars (~473 tokens) [session-01.jsonl:19]
  3. Grep(refreshToken) — 1,120 chars (~280 tokens) [session-01.jsonl:11]

Recommendations:
  * Healthy token profile — cache locality and tool-result sizes look lean.
```

</details>

---

## Workflow & Credits

- **Model:** **Gemini 4 Neon High**
- **Environment:** Architected and shipped end-to-end inside **Capy** (`capy.ai`) via a disciplined 4-phase single-thread PR workflow:
  1. **Phase 1:** Zero-backend static unlock hub (Vite + React + Tailwind)
  2. **Phase 2:** Zero-dependency `PreToolUse` hook, 3 isolated subagents, CLI log/audit tools & 14 deterministic self-tests
  3. **Phase 3:** Print-safe 2-page Swiss A4 routing datasheet PDF & 5 Claude Code slash commands
  4. **Phase 4:** Dec 2026 model sync, OG hero card & pre-launch release polish

---

## Self-Hosting (`packs.json`)

This repo also bundles the static unlock hub (zero backend, `localStorage` state, `?pack=<slug>` routing, `?debug=1` reset). Add a kit under `kits/<slug>/`, register it in `src/data/packs.json`, and deploy `npm run build` -> `dist/` on **Cloudflare Pages** (`public/_headers`) or **Vercel** (`vercel.json`).

---

[MIT License](LICENSE) · Built by [@0xdierich](https://x.com/0xdierich) ([GitHub](https://github.com/0xdierich/token-saver-hub))

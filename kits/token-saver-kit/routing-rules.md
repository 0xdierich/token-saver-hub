# Routing Rules — Deep Reference (Load On Demand Only)

Do **not** auto-load this file into every turn. Consult it when tuning budgets, auditing spend with `token-audit.mjs`, or resolving a tier ambiguity.

---

## 1. Dec 17, 2026 Cost Math — Why 3-Tier + Prompt Caching Cuts Burn 81%

Verified December 17, 2026 Artificial Analysis + OpenRouter pricing ($ per 1M tokens):

| Tier & Alias | Verified Model | Uncached Input | Cache Read | Output | Context / Notes |
| --- | --- | --- | --- | --- | --- |
| **Tier 1** (`tier1-scout`) | `deepseek/deepseek-v4.1-flash-1214` | $0.034 | $0.003–$0.009 | $0.46 | 1.05M · ~225 tok/s, AA Coding Agent 49.0 |
| **Tier 1** (`tier1-fallback`) | `openai/gpt-6-luna` | $0.10 | $0.01 | $0.50 | 1.1M · lowest time-per-task on AA |
| **Tier 1** (local GPU) | `qwen3.5:9b` / `gemma4:12b` / `qwen3-coder:30b` / `qwen3.6:27b` | $0.00 | $0.00 | $0.00 | 16K–32K · Ollama `/v1`, `reasoning_effort: "none"` |
| **Tier 2** (`tier2-builder`) | `anthropic/claude-sonnet-5.5` | $2.00 | $0.10 (95% off) | $10.00 | 1M · `reasoning_effort: "medium"`, no `temperature` |
| **Tier 2** (`tier2-fallback`) | `openai/gpt-6.2-sol` | $2.00 | $0.11–$0.30 | $10.00 | 1.1M · pin `["OpenAI", "Azure"]` |
| **Tier 2** (fast-coding alt) | `google/gemini-4-neon` | $3.00 | $0.30 | $15.00 | Optional fast-coding T2 · AA Intelligence 62.0 (xhigh) |
| **Tier 3** (`tier3-architect`) | `anthropic/claude-opus-5.5` | $4.00 | $0.20 (95% off) | $20.00 | 1M · AA Engineering 65.0 · read-only |
| **Tier 3** (`tier3-heavy`) | `openai/gpt-6.3-astra` | $8.00 | $0.40 | $40.00 | 1.05M · AA Intel 64.0, Eng 68.0 |
| **Tier 3** (`tier3-heavy`) | `anthropic/claude-fable-5.2` | $8.00 | $0.20 | $40.00 | 1M · AA Intel 65.0, Eng 73.0, FrontierCode 49.1% |

### Concrete Session Comparison (25-Turn Feature + Debug Task)
- **Naive Single-Model Loop** (all 25 turns on `claude-opus-5.5`, 1.12M input @ 50% cache, 50k output, raw 400-line reads & test dumps):
  - 560k uncached @ $4.00 + 560k cached @ $0.20 + 50k out @ $20.00 = **$3.35 / task** (and **$6.70 / task** if run naively on `gpt-6.3-astra` or `claude-fable-5.2`).
- **3-Tier + Context Guard Loop**:
  - 10 turns `scout` on `deepseek-v4.1-flash-1214` (120k in, 8k out): **$0.008** (or **$0.00** local GPU)
  - 13 turns `builder` on `claude-sonnet-5.5` (300k in @ 85% pinned cache `$0.10`, 28k out): **$0.40**
  - 2 turns `architect` on `claude-opus-5.5` (30k in, 6k out, read-only): **$0.24**
  - **Total: $0.64 / task -> -81% vs Naive Opus 5.5 (-90% vs Naive GPT-6.3 Astra).**

Three mechanisms drive the savings:
1. **Subagent context isolation:** `scout` reads files and logs in its own short-lived window and returns only a <= 25-line brief to the main thread.
2. **Provider-pinned prompt caching:** Pinning upstream provider order (`Anthropic` -> `Amazon Bedrock` -> `Google Vertex`, `OpenAI` -> `Azure`) keeps prefix cache reads at **95% off** on Claude 5.5 instead of bouncing across providers and paying cold cache-write penalties.
3. **Deterministic guardrails:** `hooks/context-guard.mjs` physically blocks lockfile/blind-read bombs (exit 2) before they enter the prompt; `scripts/run-lean.mjs` caps noisy terminal output at <= 60 lines.

---

## 2. Task-to-Tier Classification Matrix

| Task | Tier / Subagent | Max Turns | Input Budget / Turn | Required Output |
| --- | --- | --- | --- | --- |
| Repo layout mapping, caller/symbol search | **Tier 1** (`scout`) | 4 | <= 12k | <= 25-line brief with `file:line` spans |
| CI / test / compiler log triage | **Tier 1** (`scout`) | 2 | <= 12k | Root error + top 5 app stack frames |
| Mechanical rename, copy tweak, docs, boilerplate tests | **Tier 1** (`scout` / `tier1-scout`) | 6 | <= 12k | Minimal verified diff |
| Scoped feature (1–5 files, plan & targets locked) | **Tier 2** (`builder`) | 12 | <= 32k | Verified diff + `run-lean.mjs` proof |
| Reproducible single-subsystem bug fix | **Tier 2** (`builder`) | 8 | <= 32k | Verified diff (escalate on Strike 2) |
| New subsystem architecture, DB migration, auth/crypto boundary | **Tier 3** (`architect`) | 4 | <= 32k | Locked file checklist + verification cmd |
| 2-strike bug, concurrency race, memory leak, deadlock | **Tier 3** (`architect`) | 4 | <= 32k | Root cause + minimal patch plan |

---

## 3. Mandatory 2-Strike Escalation Packet (<= 25 Lines)

Never drag a 40-turn conversation into Tier 3. Pass only this packet to `architect` / `tier3-architect`:

```markdown
## Escalation Packet
- **Goal:** <1 sentence>
- **Repro:** `node .token-saver/scripts/run-lean.mjs -- <cmd>` -> exits <code>
- **Failure Signal:** <first unique error + <= 5 app stack frames>
- **Strike 1:** Changed <X>; still failed with <observed result>.
- **Strike 2:** Changed <Y>; still failed with <observed result>.
- **Exact Spans:** `src/a.ts:42-95`, `src/b.ts:110-148`
```

---

## 4. Cache-Aware Reset Policy

Prompt caches expire after ~5 minutes of inactivity and give 90–95% input discounts when prefixes stay identical (`$2.00 -> $0.10` on `claude-sonnet-5.5`).

- **Keep the session warm** while iterating on the same feature/bug under ~60k tokens — resetting every 10 turns *increases* cost by forcing cold cache writes.
- **Flush to `state.md` (<40 lines) and reset** when:
  1. Switching to an unrelated task (old files become pure dead weight),
  2. Escalating to Tier 3 (start `architect` clean with the 25-line packet),
  3. Two failed attempts polluted history with contradictory dead-end patches, or
  4. Active context passes **~60k–80k tokens** (or `token-audit.mjs` shows cache hit rate < 60%).

---

## 5. Anti-Patterns — What NEVER Goes to Tier 3

1. **Repo exploration** ("look around and explain how auth works") -> run `scout` first.
2. **Raw test/CI logs or full `git diff`** -> compress with `run-lean.mjs` or `scout` first.
3. **Direct file editing on Opus 5.5 / Astra / Fable 5.2** -> `architect` is read-only; `builder` applies patches.
4. **Mechanical edits, CSS tweaks, lint fixes, docs, boilerplate tests** -> Tier 1.
5. **Re-prompting without new signal** ("still broken, try again") -> capture fresh compressed repro first.
6. **Mid-session model thrashing across unpinned providers** -> destroys prompt cache locality.

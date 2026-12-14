# Routing Rules — Deep Reference (Load On Demand Only)

Do **not** auto-load this file into every turn. Consult it when tuning budgets, auditing spend with `token-audit.mjs`, or resolving a tier ambiguity.

---

## 1. Dec 2026 Cost Math — Why 3-Tier + Prompt Caching Cuts Burn ~70%

Verified December 2026 OpenRouter API pricing ($ per 1M tokens):

| Tier & Alias | Verified Model | Uncached Input | Cache Read | Output | Context |
| --- | --- | --- | --- | --- | --- |
| **Tier 1** (`tier1-scout`) | `openai/gpt-6-luna` | $0.10 | $0.01 | $0.50 | 1.1M |
| **Tier 1** (fallback) | `deepseek/deepseek-v4.1-flash` | $0.10 | $0.01 | $0.40 | 262K+ |
| **Tier 1** (fallback) | `qwen/qwen3-coder` | $0.30 | $0.10 | $1.00 | 262K |
| **Tier 1** (local GPU) | `qwen3.5:9b` / `gemma4:12b` / `qwen3-coder:30b` | $0.00 | $0.00 | $0.00 | 16K–32K |
| **Tier 2** (`tier2-builder`) | `anthropic/claude-sonnet-5` / `openai/gpt-6-sol` | $2.00 | $0.20 | $10.00 | 1M–1.1M |
| **Tier 3** (`tier3-architect`) | `anthropic/claude-opus-5` | $5.00 | $0.50 | $25.00 | 1M |
| **Tier 3** (heavy fallback) | `anthropic/claude-fable-5.2` / `openai/gpt-6.3-astra` | $8.00 | $0.20 / $0.80 | $40.00 | 1M–1.1M |

### Concrete Session Comparison (25-Turn Feature + Debug Task)
- **Naive single-model frontier loop** (all 25 turns on `claude-opus-5`, raw 400-line reads & test dumps, avg 45k input/turn, cache thrashed across providers):
  - ~1.12M input tokens (50% uncached @ $5, 50% cached @ $0.50) ≈ $3.08 + 50k output @ $25 ≈ $1.25 → **~$4.33 / task**.
- **Token Saver Kit loop** (10 turns isolated in `scout` on `gpt-6-luna`/$0 local, 13 turns in `builder` on `claude-sonnet-5` with provider-pinned 85% cache hit rate and `run-lean.mjs` compressed logs, 2 turns in `architect` on `claude-opus-5`):
  - Scout: 120k in + 8k out on `gpt-6-luna` ≈ **$0.02** (or **$0.00** local)
  - Builder: 300k in (85% cache read @ $0.20 + 15% uncached @ $2.00) ≈ $0.14 + 28k out @ $10 ≈ $0.28 → **$0.42**
  - Architect (initial spec only): 30k in + 6k out on `claude-opus-5` ≈ **$0.30**
  - **Total: ~$0.74 / task (~83% reduction)** — and ~65–75% even on bug-heavy sessions with a 2-strike escalation.

Three mechanisms drive the savings:
1. **Subagent context isolation:** `scout` reads files and logs in its own short-lived window and returns only a ≤ 25-line brief to the main thread.
2. **Provider-pinned prompt caching:** Pinning upstream provider order (`Anthropic` → `Amazon Bedrock`, `OpenAI` → `Azure`) keeps prefix cache reads at **90% off** instead of bouncing across providers and paying cold cache-write penalties.
3. **Deterministic guardrails:** `hooks/context-guard.mjs` physically blocks lockfile/blind-read bombs before they ever enter the prompt; `scripts/run-lean.mjs` caps noisy terminal output at ≤ 60 lines.

---

## 2. Task-to-Tier Classification Matrix

| Task | Tier / Subagent | Max Turns | Input Budget / Turn | Required Output |
| --- | --- | --- | --- | --- |
| Repo layout mapping, caller/symbol search | **Tier 1** (`scout`) | 4 | ≤ 12k | ≤ 25-line brief with `file:line` spans |
| CI / test / compiler log triage | **Tier 1** (`scout`) | 2 | ≤ 12k | Root error + top 5 app stack frames |
| Mechanical rename, copy tweak, docs, boilerplate tests | **Tier 1** (`scout` / `tier1-scout`) | 6 | ≤ 12k | Minimal verified diff |
| Scoped feature (1–5 files, plan & targets locked) | **Tier 2** (`builder`) | 12 | ≤ 32k | Verified diff + `run-lean.mjs` proof |
| Reproducible single-subsystem bug fix | **Tier 2** (`builder`) | 8 | ≤ 32k | Verified diff (escalate on Strike 2) |
| New subsystem architecture, DB migration, auth/crypto boundary | **Tier 3** (`architect`) | 4 | ≤ 32k | Locked file checklist + verification cmd |
| 2-strike bug, concurrency race, memory leak, deadlock | **Tier 3** (`architect`) | 4 | ≤ 32k | Root cause + minimal patch plan |

---

## 3. Mandatory 2-Strike Escalation Packet (≤ 25 Lines)

Never drag a 40-turn conversation into Tier 3. Pass only this packet to `architect` / `tier3-architect`:

```markdown
## Escalation Packet
- **Goal:** <1 sentence>
- **Repro:** `node .token-saver/scripts/run-lean.mjs -- <cmd>` → exits <code>
- **Failure Signal:** <first unique error + ≤ 5 app stack frames>
- **Strike 1:** Changed <X>; still failed with <observed result>.
- **Strike 2:** Changed <Y>; still failed with <observed result>.
- **Exact Spans:** `src/a.ts:42-95`, `src/b.ts:110-148`
```

---

## 4. Cache-Aware Reset Policy

Prompt caches expire after ~5 minutes of inactivity and give ~90% input discounts when prefixes stay identical.

- **Keep the session warm** while iterating on the same feature/bug under ~60k tokens — resetting every 10 turns *increases* cost by forcing cold cache writes.
- **Flush to `state.md` (<40 lines) and reset** when:
  1. Switching to an unrelated task (old files become pure dead weight),
  2. Escalating to Tier 3 (start `architect` clean with the 25-line packet),
  3. Two failed attempts polluted history with contradictory dead-end patches, or
  4. Active context passes **~60k–80k tokens** (or `token-audit.mjs` shows cache hit rate < 60%).

---

## 5. Anti-Patterns — What NEVER Goes to Tier 3

1. **Repo exploration** ("look around and explain how auth works") → run `scout` first.
2. **Raw test/CI logs or full `git diff`** → compress with `run-lean.mjs` or `scout` first.
3. **Direct file editing on Opus/Fable** → `architect` is read-only; `builder` applies patches.
4. **Mechanical edits, CSS tweaks, lint fixes, docs, boilerplate tests** → Tier 1.
5. **Re-prompting without new signal** ("still broken, try again") → capture fresh compressed repro first.
6. **Mid-session model thrashing across unpinned providers** → destroys prompt cache locality.

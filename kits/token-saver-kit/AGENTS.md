# AGENTS.md — 3-Tier Routing & Cache-Aware Context Diet

## 1. Three-Tier Routing (Lowest Viable Tier First)
- **Tier 1 — Scout** (`scout` / `tier1-scout` — `deepseek-v4.1-flash-1214`, fallback `gpt-6-luna`, Haiku, or $0 local `qwen3.5:9b` / `gemma4:12b` / `qwen3-coder:30b`): read-only repo mapping, `rg` search, log triage, boilerplate tests, docs, mechanical edits.
- **Tier 2 — Builder** (`builder` / `tier2-builder` — `claude-sonnet-5.5`, fallback `gpt-6.2-sol`): scoped multi-file features and bug fixes **only after** target files and verification commands are locked.
- **Tier 3 — Architect** (`architect` / `tier3-architect` — `claude-opus-5.5`; heavy `gpt-6.3-astra` / `claude-fable-5.2`): initial subsystem architecture, high-risk schema/auth design, or **2-strike escalation ONLY**. Never edit files directly on Tier 3.

## 2. 2-Strike Escalation Rule
1. **Strike 1:** Fix fails verification -> compress output with `run-lean.mjs`, diagnose root cause, try a **distinct** hypothesis.
2. **Strike 2:** Second distinct attempt fails on the same bug -> **STOP**. Do not attempt Strike 3 on Tier 1/2.
3. **Escalate cleanly:** Pass a <= 25-line Escalation Packet (goal, repro command, compressed error, Strikes 1-2, exact `file:line` spans) to Tier 3 / `architect`.
4. **De-escalate immediately:** Return to Tier 2 once the patch/plan is locked, and Tier 1 for tests, lint, and docs.

## 3. Hard Context Diet (Enforced by Hooks & CLI)
- **No blind reads >200 lines:** Run `rg --files` / `rg -n` first, then read explicit line ranges (`offset` + `limit`). Enforced by `.claude/hooks/context-guard.mjs`.
- **Never touch noise:** Skip lockfiles, `node_modules/`, `dist/`, `build/`, `.next/`, `*.map`, and `*.min.*`.
- **Compress all verbose commands:** Wrap noisy test/build/lint runs with `node .token-saver/scripts/run-lean.mjs -- <cmd>` so only failure signals enter context (full log stays in `/tmp`).
- **No duplicate re-reads:** Reuse prior summaries instead of re-reading unchanged ranges.
- **Audit spend:** Run `node .token-saver/scripts/token-audit.mjs` periodically to track cache hit rate and top context bloats.

## 4. Cache-Aware Session Resets (`state.md`)
- **Do NOT wipe context mid-task while prompt cache is hot** (cached reads are 90-95% cheaper than cold rebuilds).
- Flush to a **<40-line `state.md`** (goal, completed files, blocker, exact next `file:line` + check) and start fresh **ONLY**:
  1. At task boundaries (switching to an unrelated feature/bug),
  2. Immediately before Tier 3 escalation,
  3. After a dead-end debugging loop polluting history, or
  4. When active context crosses ~60k-80k tokens.
- Keep `state.md` untracked (`.git/info/exclude`).

## 5. Verification & References
- Run the smallest relevant test/typecheck via `run-lean.mjs` after every final edit. Never weaken tests.
- Load `.token-saver/routing-rules.md` on demand only (never auto-load on every turn).

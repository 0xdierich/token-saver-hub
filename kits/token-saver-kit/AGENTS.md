# AGENTS.md — 3-Tier Model Routing & Execution Discipline

Drop this file into your repository root. Works across terminal harnesses (Claude Code, OpenCode, Codex, Hermes, Capy) and IDE agents (Cursor, Windsurf).

## 1. Three-Tier Model Routing Policy

Always run at the lowest tier capable of completing the current step. Never burn frontier tokens on search, boilerplate, or unpruned logs.

| Tier | Alias | Models (Examples) | Permitted Work |
| --- | --- | --- | --- |
| **Tier 1 — Scout & Grunt** | `tier1-scout` | DeepSeek V3/Chat, Qwen 2.5 Coder, local Gemma/Qwen via Ollama | Repo tree mapping, `rg`/`grep`/symbol search, error & CI log summarization, boilerplate unit tests, docs/comments, mechanical renames, routine single-file refactors |
| **Tier 2 — Builder** | `tier2-builder` | Fast mid-tier coding models (e.g., Claude Sonnet, GPT-4.1) | Scoped feature implementation, multi-file edits, API/UI wiring, and targeted bug fixes **once the plan and target file/line ranges are locked** |
| **Tier 3 — Escalation** | `tier3-architect` | Frontier reasoning models (e.g., Claude Opus, o3) | **Initial architecture design ONLY**, or automatic escalation strictly after Tier 1/2 fails on the exact same bug twice in a row (**2-strike rule**) |

See `routing-rules.md` for exact token/turn thresholds, escalation packets, and anti-patterns.

---

## 2. The 2-Strike Escalation Rule

Do not loop on a failing bug in Tier 1 or Tier 2, and do not escalate prematurely on Strike 1.

1. **Strike 1 (first failed verification):** Compress the failing output to ≤ 60 lines, identify the root cause, and try a **distinct** hypothesis. Never re-run the same patch hoping for a different result.
2. **Strike 2 (second failure on the same bug):** **STOP immediately.** Do not attempt a third fix on Tier 1/2.
3. **Escalate to Tier 3 with a compact packet (≤ 25 lines):**
   - Goal and exact repro command
   - Compressed error signal (top failing test/assertion + app stack frames only)
   - Hypothesis 1 (what failed and why) and Hypothesis 2 (what failed and why)
   - Exact `file:line` ranges to inspect
4. **De-escalate immediately after resolution:** Once Tier 3 locks the architecture or root-cause fix, drop back to Tier 2 for implementation and Tier 1 for tests, formatting, and docs.

---

## 3. Strict Execution Discipline

### Lock Scope Before Editing
- Never explore an unfamiliar repo on Tier 2 or Tier 3. Map the tree and locate target `file:line` spans on Tier 1 first.
- Before modifying code, state: (1) active tier, (2) exact files to touch, and (3) verification command.
- Keep diffs surgical. Do not refactor, reformat, or rewrite unrelated code outside the task scope.

### Enforce Context Diet
Follow `context-diet.skill.md` on every turn:
- **No blind full-file reads (>150 lines):** Always run `rg --files` / `tree` / `rg -n` first, then read only the relevant line range (`offset` + `limit`).
- **Compress all terminal & test logs:** Strip passing test output, spinners, ANSI noise, and duplicate stack frames before keeping output in context.
- **Skip generated bloat:** Never search or read lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `Cargo.lock`), `dist/`, `build/`, or minified bundles.
- **No redundant re-reads:** Do not re-read an unchanged file already summarized in the current session.

### Session Handoff (`state.md`)
- When a session reaches ~20 turns, exceeds ~60% of the active context budget, or finishes a milestone, write/update a concise `state.md` (**strictly <40 lines**): goal, completed files, current blocker, and exact next step.
- Start the next session clean by reading only `state.md` and the next target `file:line` range.
- Keep `state.md` out of git commits (add it to `.git/info/exclude` or `.gitignore`).

---

## 4. Verification Before Finishing

- Run the smallest typecheck, lint, or test command covering the touched files after every final edit.
- Report exact command outcomes; never claim a check passed without running it.
- Never weaken, skip, or delete an existing test to make a check pass.

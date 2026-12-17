---
name: context-diet
description: Cache-aware token conservation skill (deterministically enforced by context-guard.mjs in Claude Code, and by strict agent discipline in Cursor and other coding agents). Bans blind full-file reads over 200 lines, compresses verbose test/build logs via run-lean.mjs, preserves warm prompt caches mid-task, and writes <40-line state.md handoffs at task boundaries.
---

# Context Diet Skill

Prevent quadratic token compounding across agent turns without thrashing warm prompt caches.

## 1. Targeted Reads Only (No Blind Reads >200 Lines)

In **Claude Code**, `hooks/context-guard.mjs` deterministically blocks lockfiles, build directories, minified blobs, >64KB blind reads, and blind reads on files >200 lines. In **Cursor and other coding agents** without a `PreToolUse` hook, follow this exact 3-step read protocol by discipline on every turn:

1. **Locate files:** `rg --files` (respects `.gitignore`; never run bare `find .` or `ls -R`).
2. **Locate exact line numbers:** `rg -n "export |function |class |targetSymbol" src/`.
3. **Read bounded windows:** Call `Read` with explicit `offset` and `limit` (40–120 lines around the match).
4. **Never re-read unchanged ranges:** Reuse notes from earlier in the same session.

Hard-excluded paths (never read or search): `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `Cargo.lock`, `poetry.lock`, `go.sum`, `bun.lockb`, `node_modules/`, `dist/`, `build/`, `.next/`, `.venv/`, `target/`, `coverage/`, `*.map`, `*.min.js`, `*.min.css`.

---

## 2. Compress Every Noisy Terminal Command with `run-lean.mjs`

Never dump raw test runners, compilers, or build logs into context. Wrap them with `run-lean.mjs`:

```bash
node .token-saver/scripts/run-lean.mjs -- npm test
node .token-saver/scripts/run-lean.mjs --max-lines 40 -- npx tsc --noEmit
node .token-saver/scripts/run-lean.mjs -- pytest -q --tb=short
```

What `run-lean.mjs` guarantees:
- Writes the **complete unfiltered log** to `os.tmpdir()/run-lean-*.log` so nothing is lost.
- Strips ANSI codes, collapses consecutive duplicate lines as `[xN]`, and strips `node_modules/` stack frames.
- On exit `0`: prints only the last ≤ 12 meaningful lines + log path.
- On failure: prioritizes error/assertion lines + context capped to `--max-lines` (default 60) and preserves the **exact exit code**.

---

## 3. Cache-Aware Session Hygiene & `state.md` (<40 Lines)

Prompt caching discounts repeated prefix tokens by 90-95% ($2.00 -> $0.10 on Claude Sonnet 5.5). Do **not** blindly clear context in the middle of a clean, focused task while your cache is warm.

Write/update `state.md` (**strictly <40 lines**) and start a fresh session **only** when:
- Moving to an unrelated task or PR,
- Escalating to Tier 3 (`architect`) after Strike 2,
- Recovering from a noisy dead-end loop, or
- Active context exceeds ~60k–80k tokens.

### Exact `state.md` Template (<40 Lines)

```markdown
# Session State

## Goal
<1 sentence + acceptance criteria>

## Completed
- `src/fileA.ts`: <1-line summary>

## Current Blocker
<Exact error + file:line, or "None">

## Exact Next Step
1. Edit `src/fileB.ts:80-125` to <action>.
2. Run `node .token-saver/scripts/run-lean.mjs -- <verify command>`.

## Settled (Do Not Re-Read)
- `src/fileA.ts`
```

Keep `state.md` local-only (`.git/info/exclude`). Start the next session by reading **only** `state.md` plus the exact `file:line` range in **Exact Next Step**.

---

## 4. Measure Real Savings with `token-audit.mjs`

Audit your Claude Code sessions after installing to verify cache hit rate (target ≥ 75%) and eliminate recurring tool-output bloats:

```bash
node .token-saver/scripts/token-audit.mjs --claude-recent 5
node .token-saver/scripts/token-audit.mjs path/to/session.jsonl --json
```

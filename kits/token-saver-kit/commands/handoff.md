---
description: Cache-aware reset audit -> flush clean <40-line state.md only when warranted
argument-hint: [optional task switch or reason]
allowed-tools: Read, Write, Bash
---

Audit whether a session reset is actually cost-positive before flushing `state.md`. Note (if any): $ARGUMENTS

## Step 1 — Cache-Aware Reset Gate
Warm prompt caches cut input cost 95% ($2.00 -> $0.10 on Claude Sonnet 5.5). Resetting mid-task wastes money on cold cache rebuilds. Flush **ONLY** if at least one trigger holds:
1. **Task boundary:** Switching to an unrelated feature, bug, or PR.
2. **Pre-escalation:** Immediately before handing a Strike 2 packet to Tier 3 (`architect`).
3. **Dead-end pollution:** Failed patches corrupted active history.
4. **Context ceiling:** Active context exceeds ~60k-80k tokens or `token-audit.mjs` shows cache hit rate <60%.

If **none** apply (and no explicit task switch was requested), reply `KEEP SESSION WARM` with a 1-line reason and stop.

## Step 2 — Flush `state.md` (Strictly < 40 Lines)
Write `state.md` at repo root using this exact schema (verify `state.md` is in `.git/info/exclude` — never commit it):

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

End with the 1-line resume command: `Read state.md and <exact file:line> only, then execute Exact Next Step.`

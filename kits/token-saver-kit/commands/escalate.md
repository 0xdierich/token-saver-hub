---
description: Compress last 2 failed attempts into a strict <=25-line Escalation Packet for Tier 3 architect
argument-hint: [optional repro command or bug note]
allowed-tools: Read, Grep, Glob
---

Prepare a **Tier 3 Escalation Packet** with zero conversation baggage. Extra context (if any): $ARGUMENTS

## Constraints
1. **Trigger gate:** Use ONLY after 2 distinct failed fix attempts on the same bug (Strike 2), or for high-risk initial subsystem/auth/schema architecture.
2. **Zero baggage:** Do not paste chat history, full files, or raw logs. Strip `node_modules/` frames and keep <=5 app stack frames.
3. **Strictly read-only escalation:** Hand the packet below to the `architect` subagent (Tier 3, read-only, max 4 turns) or a fresh Tier 3 session. De-escalate immediately to `/build` once the checklist is locked.

## Required Output (Strictly <= 25 Lines)

```markdown
## Escalation Packet (2-Strike Stop)
- **Goal:** <1 sentence>
- **Repro:** `node .token-saver/scripts/run-lean.mjs -- <cmd>` -> exits <code>
- **Failure Signal:** <first unique error + <=5 app stack frames>
- **Strike 1:** Changed <X>; still failed with <observed result>.
- **Strike 2:** Changed <Y>; still failed with <observed result>.
- **Exact Spans:** `src/a.ts:42-95`, `src/b.ts:110-148`
```

---
description: Tier 2 scoped execution locked to stated file:line spans with run-lean verification and 2-strike stop
argument-hint: <locked plan or file:line spans>
allowed-tools: Read, Edit, Write, Grep, Glob, Bash
---

Execute in **Tier 2 Builder** mode (or delegate to the `builder` subagent) locked strictly to: $ARGUMENTS

## Constraints
1. **Locked scope only:** Read ONLY the stated `file:line` spans (or locate one missing symbol with `Grep` + bounded `Read`). Never blind-read files >200 lines.
2. **Surgical diffs:** Change only what the locked plan requires. Zero unrelated refactors, renames, or reformatting.
3. **Lean verification:** Verify every final edit with `node .token-saver/scripts/run-lean.mjs -- <smallest check>`. Never weaken, skip, or delete existing tests.
4. **Enforce the 2-Strike Stop:**
   - **Strike 1:** Verification fails -> inspect compressed output, try one **distinct** root-cause hypothesis.
   - **Strike 2:** Second distinct attempt fails on the same bug -> **STOP IMMEDIATELY**. Do not attempt Strike 3. Run `/escalate` and emit the <=25-line Escalation Packet for Tier 3 (`architect`).

## Required Output
- **Pass:** Changed files (1 line each) + exact `run-lean.mjs` verification command and exit status `0`.
- **Strike 2:** Strict <=25-line Escalation Packet only.

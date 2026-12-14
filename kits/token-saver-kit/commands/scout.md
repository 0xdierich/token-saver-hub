---
description: Tier 1 read-only recon (rg + bounded reads) -> <=25-line Scout Brief with file:line spans
argument-hint: <target symbol, feature, or failure>
allowed-tools: Read, Grep, Glob, Bash
---

Switch into **Tier 1 Scout** mode (or delegate to the `scout` subagent) for: $ARGUMENTS

## Constraints
1. **Strictly read-only:** Do not edit files, create files, or install dependencies.
2. **Search before reading:** Run `rg --files` / `rg -n` (or `Glob` / `Grep`) first. Never blind-read files >200 lines — always pass explicit `offset` and `limit` (<=120 lines per window) to `Read`.
3. **Skip noise:** Never touch lockfiles, `node_modules/`, `dist/`, `build/`, `.next/`, `*.map`, or `*.min.*`.
4. **Compress logs:** Wrap any verbose test/build/lint command in `node .token-saver/scripts/run-lean.mjs -- <cmd>`.

## Required Output (Strictly <= 25 Lines)

```markdown
## Scout Brief
### Files & Line Spans
- `path/to/file.ts:42-95` — <symbol / role>

### Root Signal
- <Exact finding, error, or call path in <=5 bullets; zero raw dumps>

### Recommended Tier
- **Tier 1 / Tier 2 / Tier 3** — <1-sentence reason + exact verify command>
```

---
name: context-diet
description: Enforce strict token conservation across coding sessions by banning blind full-file reads over 150 lines, compressing terminal and test logs to failure signals only, and writing a concise state.md handoff file under 40 lines at session boundaries.
---

# Context Diet Skill

Keep active prompt context lean, deterministic, and high-signal. Token bloat compounds quadratically across multi-turn agent loops—every unnecessary 1,000-line file read or raw test dump is re-billed on every subsequent turn.

## When to Apply

Apply these rules automatically on **every coding, debugging, review, or refactor session**, regardless of active model tier.

---

## Rule 1: Ban on Blind Full-File Reads (>150 Lines)

Never read an entire file longer than 150 lines unless you have already located the exact symbols you need and confirmed a full audit is required.

### Mandatory 3-Step Read Protocol

1. **Map structure first** (exclude build artifacts and dependencies):
   ```bash
   rg --files
   # or
   tree -L 3 -I 'node_modules|dist|build|.next|.git|coverage|target|__pycache__'
   ```
2. **Locate exact line numbers before opening any file:**
   ```bash
   rg -n "export (function|class|const|interface)|targetSymbol" src/
   ```
3. **Read targeted line ranges only:**
   - Check file length first if unsure: `wc -l path/to/file.ts`.
   - If `<= 150` lines: reading the whole file is allowed.
   - If `> 150` lines: read only `offset` + `limit` (typically **40–120 lines** around the matched line number).

### Hard Exclusions (Never Read or Search)
- Lockfiles: `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `Cargo.lock`, `poetry.lock`, `go.sum`
- Build/cache output: `dist/`, `build/`, `.next/`, `out/`, `coverage/`, `node_modules/`, `.venv/`
- Generated blobs: minified JS/CSS, source maps (`*.map`), large SQL dumps, raw SVG paths, base64 fixtures
- Diffs: always inspect `git diff --stat` before reading `git diff -- <specific-file>`

### Zero Re-Read Rule
Once you have read a range and summarized or edited it, do **not** re-read the same unchanged file later in the session.

---

## Rule 2: Mandatory Terminal & Test Log Compression

Never carry raw test runner, compiler, or CI logs into context. Passing tests, progress bars, asset tables, and repetitive framework stack frames add zero diagnostic value.

### Compression Target
Keep **≤ 60 lines** (hard ceiling: 80 lines) in context containing ONLY:
1. Exact command run and exit code
2. Failing test name(s) or compiler error code + `file:line`
3. First unique error message / expected-vs-actual diff
4. Top **5 application stack frames** (strip `node_modules/`, stdlib, and duplicate frames)

### Copy-Paste Shell Filters

```bash
# JavaScript / TypeScript (Vitest / Jest) — dot reporter + failure lines only
npx vitest run --reporter=dot 2>&1 | rg -A 12 "FAIL|AssertionError|Error:" | head -n 60
npx jest --onlyFailures --no-coverage 2>&1 | head -n 60

# TypeScript compiler — first 40 error lines only
npx tsc --noEmit 2>&1 | rg "error TS" | head -n 40

# Python (pytest) — quiet + short tracebacks, no passing noise
pytest -q --tb=short --maxfail=3 2>&1 | head -n 60

# Rust / Go — failures only
cargo test --quiet 2>&1 | rg -A 10 "FAILED|panicked at|error\[" | head -n 60
go test ./... 2>&1 | rg -A 10 "FAIL|Error:" | head -n 60

# Generic log deduplicator (strips ANSI codes + collapses duplicate lines)
<command> 2>&1 | sed -E 's/\x1B\[[0-9;]*[mK]//g' | awk '!seen[$0]++' | tail -n 60
```

If a full log is needed for deeper inspection, redirect it to a temp file (`> /tmp/test.log 2>&1`) and grep specific sections instead of printing the whole log.

---

## Rule 3: Session Handoff via `state.md` (<40 Lines)

Never drag a bloated multi-hour conversation across tasks or model switches. Write a compact `state.md` and start the next session clean with near-zero context cost.

### When to Write/Update `state.md`
- At the end of every coding session
- Before resetting context (>20 turns or >40k cumulative tokens)
- Before escalating from Tier 1/2 to Tier 3
- Immediately after completing a logical milestone

### Strict Format (<40 Lines Total)

```markdown
# Session State

## Goal
<1–2 sentences describing the concrete objective and acceptance criteria>

## Completed
- `src/path/a.ts`: <one-line summary of change>
- `src/path/b.ts`: <one-line summary of change>

## Current Blocker
<Exact error + file:line, or "None">

## Exact Next Step
1. Edit `src/path/c.ts:80-125` to <specific action>.
2. Run `<exact verification command>`.

## Settled (Do Not Re-Read)
- `src/path/a.ts`, `src/path/b.ts`
```

### Clean-Start Protocol (Next Session)
1. Read `state.md` first (costs ~200–400 tokens).
2. Read **only** the `file:line` range listed under **Exact Next Step**.
3. Never commit `state.md` — add `state.md` to `.git/info/exclude` (local-only ignore) or `.gitignore`.

---

## Rule 4: Quick Self-Audit Before Every Tool Call

Before invoking a read or shell tool, check:
- [ ] Did I grep/locate line numbers before reading a file >150 lines?
- [ ] Will my shell command suppress passing tests and cap output to ≤ 60 lines?
- [ ] Am I excluding lockfiles and build directories?
- [ ] If this session is past 20 turns or switching tasks, did I flush `state.md` (<40 lines)?

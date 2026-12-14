# Routing Rules — 3-Tier Matrix, Thresholds & Anti-Patterns

Companion specification to `AGENTS.md`. Use these concrete limits to keep ~70–85% of agent turns on Tier 1/2 and reserve Tier 3 strictly for high-leverage reasoning.

---

## 1. Detailed Routing Matrix

| Dimension | Tier 1 — Scout & Grunt | Tier 2 — Builder | Tier 3 — Escalation / Architect |
| --- | --- | --- | --- |
| **Router Alias** | `tier1-scout` | `tier2-builder` | `tier3-architect` |
| **Model Class** | Cheap cloud or local open-weight (DeepSeek V3/Chat, Qwen 2.5 Coder, local Gemma/Qwen via Ollama) | Fast mid-tier coding model (Claude Sonnet, GPT-4.1) | Frontier reasoning model (Claude Opus, o3) |
| **Target Share of Turns** | 45–60% | 30–45% | ≤ 10% |
| **Max Input Context / Turn** | 12k tokens (16k max local) | 24k tokens | 32k tokens (curated packet only) |
| **Max Output / Turn** | 2,048 tokens | 4,096 tokens | 8,192 tokens |
| **Max Turns / Subtask** | 8 turns | 12 turns | 4 turns |
| **Primary Inputs** | Repo tree, `rg` matches, raw logs to compress, single-file snippets | Locked plan + exact `file:line` ranges | Spec brief OR 2-strike escalation packet (≤ 25 lines) |
| **Expected Artifact** | File map, compressed log summary, boilerplate tests, docs, clean small diff | Working, verified feature or bug-fix diff | Locked architecture plan (file-level checklist) OR root-cause diagnosis |

---

## 2. Task-to-Tier Classification

| Task | Tier | Hard Budget | Notes |
| --- | --- | --- | --- |
| Map repo layout, locate symbols, list callers | **Tier 1** | ≤ 6k in / 2 turns | Use `rg --files` + `rg -n` |
| Summarize failing CI, build, or test logs | **Tier 1** | ≤ 12k in / 1 turn | Output ≤ 40-line compressed brief |
| Rename symbol/CSS class, update copy, sort imports | **Tier 1** | ≤ 8k in / 3 turns | Mechanical edit + verify |
| Write boilerplate unit tests from existing patterns | **Tier 1** | ≤ 12k in / 4 turns | Feed 1 reference test + target function |
| Write/update README, JSDoc, changelog, PR body | **Tier 1** | ≤ 10k in / 2 turns | Feed `git diff --stat` + targeted hunks |
| Implement scoped feature (1–5 files, plan locked) | **Tier 2** | ≤ 24k in / 10 turns | Must have target files identified first |
| Add API pagination, validation, UI component wiring | **Tier 2** | ≤ 20k in / 8 turns | Run targeted tests after edits |
| Fix reproducible single-subsystem bug | **Tier 2** | ≤ 20k in / 6 turns | Escalate on Strike 2 |
| Initial system architecture, DB schema, auth boundary | **Tier 3** | ≤ 32k in / 3 turns | Output must end with Tier 2 file checklist |
| Non-deterministic race condition, memory leak, deadlock | **Tier 3** | ≤ 24k in / 4 turns | Only after Tier 1 isolates repro + logs |
| Bug that failed 2 distinct fix attempts in Tier 1/2 | **Tier 3** | ≤ 24k in / 3 turns | Must pass 2-strike escalation packet |

---

## 3. Hard Token & Turn Thresholds

Enforce these cutoffs mechanically — do not let a session drift past them:

1. **Session Reset Cutoff:** If a conversation exceeds **20 turns** OR **40k cumulative prompt tokens** OR **60% of the active model's effective context window**, stop, write `state.md` (<40 lines), and start a fresh session.
2. **File Read Cutoff:** Never read a full file exceeding **150 lines**. Search with `rg -n` first and read only the matching 40–120 line window.
3. **Terminal Output Cutoff:** Never keep more than **80 lines** of test, build, or compiler output in context.
4. **Tier 3 Turn Cutoff:** A Tier 3 block must finish in **≤ 4 turns**. If it is still open after 4 turns, the problem statement is underspecified — drop back to Tier 1 to gather concrete facts/repro logs before re-invoking Tier 3.
5. **Spec Lock Handoff:** Every Tier 3 design turn must terminate with:
   - Exact files to create/modify
   - Public interfaces / data shapes
   - Edge cases to test
   - Exact verification command
   Then immediately hand off execution to Tier 2.

---

## 4. Concrete Escalation & De-escalation Triggers

### Escalate Tier 1 → Tier 2 when ANY of these hold:
- The edit crosses **≥ 3 coupled files** with shared state or type contracts.
- The task requires designing non-trivial control flow, error handling, or async state transitions.
- Tier 1 introduces a logic/type regression on its first fix attempt (not a trivial typo).

### Escalate Tier 1/2 → Tier 3 ONLY when ONE of these holds:
1. **2-Strike Rule:** Two **distinct** patches failed to resolve the exact same failing test, runtime error, or broken invariant.
2. **High-Blast-Radius Design:** Initial architecture for a new subsystem, irreversible database migration, security/auth/crypto boundary, or cross-service contract.
3. **Conflicting Evidence:** Logs and code contradict each other (e.g., concurrency race, subtle caching invalidation, compiler/bundler bug) after Tier 1 has already isolated a minimal repro.

### Mandatory Escalation Packet (≤ 25 Lines)
Never pass raw conversation history to Tier 3. Start a clean turn or sub-call with only:

```markdown
## Escalation Packet
- **Goal:** <1 sentence>
- **Repro:** `<exact command>` -> exits <code >
- **Signal:** <top error message + ≤ 5 app stack frames>
- **Strike 1:** Tried <change A>; failed because <observed outcome>.
- **Strike 2:** Tried <change B>; failed because <observed outcome>.
- **Targets:** `path/a.ts:42-95`, `path/b.ts:110-148`
```

### De-escalate Tier 3 → Tier 2/1 IMMEDIATELY when:
- Architecture checklist is approved -> switch to **Tier 2** to code.
- Root cause of a 2-strike bug is identified with a clear patch -> switch to **Tier 2** to apply and verify.
- Code is green and only tests, lint fixes, docs, or PR notes remain -> switch to **Tier 1**.

---

## 5. Anti-Patterns — What NEVER to Send to Tier 3

Sending any of the following to a frontier model is pure token waste:

1. **Blind Repo Exploration:** "Explore this codebase and tell me how auth works." → Always run on **Tier 1** first.
2. **Raw Logs or Full Diffs:** Pasting 800 lines of Vitest/Jest/pytest/CI output or a full `git diff` into Tier 3 → Summarize to ≤ 40 lines on **Tier 1** first.
3. **Mechanical Edits & Formatting:** Renames, import cleanup, ESLint/Prettier fixes, CSS tweaks, copy updates, or JSON edits → **Tier 1**.
4. **Boilerplate Tests & Docs:** Repetitive unit tests, mock fixtures, READMEs, JSDoc, or commit messages → **Tier 1**.
5. **Dirty 50-Turn Debug Loops:** Escalating while dragging 60k tokens of failed attempts and stale file reads → Write `state.md` + 25-line escalation packet, then call **Tier 3** clean.
6. **Retry Without New Evidence:** Re-prompting Tier 3 with "still broken, try again" without a compressed error diff or fresh observation → Gather signal on **Tier 1** first.
7. **Post-Fix Lingering:** Leaving the harness pinned to `tier3-architect` after the hard bug is solved → Switch back immediately.

---

## 6. Quick Manual Tier Switching (No Proxy Required)

If your harness does not auto-route via LiteLLM, switch models explicitly at phase boundaries:

- **Start of task (Explore/Triage):** Switch to Tier 1 (`/model tier1-scout` or cheap/local model) -> produce file map + compressed error brief.
- **Build phase (Plan locked):** Switch to Tier 2 (`/model tier2-builder`) -> implement and run targeted tests.
- **Design or Strike 2:** Switch to Tier 3 (`/model tier3-architect`) -> paste 25-line escalation packet -> get root cause/plan -> immediately switch back to Tier 2/1.

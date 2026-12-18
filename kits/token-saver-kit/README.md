# Token Saver Kit

Executable 3-tier model routing, deterministic context guardrails, log compression, and token/cache auditing for Claude Code, Cursor, and terminal coding agents (OpenCode, Codex, Hermes, Capy, Windsurf). Zero external npm dependencies — pure Node.js ESM.

## Contents

| Path | Purpose |
| --- | --- |
| `AGENTS.md` | ≤ 55-line drop-in root rules (3-tier policy, 2-strike rule, cache-aware resets) |
| `routing-rules.md` | On-demand deep reference with Dec 2026 cost math, budgets & anti-patterns |
| `context-diet.skill.md` | Cache-aware context conservation skill |
| `hooks/context-guard.mjs` | Claude Code `PreToolUse` hook hard-blocking lockfiles, build dirs & blind >200-line reads |
| `agents/{scout,builder,architect}.md` | Isolated Claude Code subagents (Haiku → Sonnet → Opus) |
| `commands/{scout,build,escalate,handoff,audit}.md` | 5 executable Claude Code slash commands (`/scout`, `/build`, `/escalate`, `/handoff`, `/audit`) |
| `scripts/run-lean.mjs` | CLI log compressor preserving full logs in `/tmp` and exact child exit codes |
| `scripts/token-audit.mjs` | Claude Code JSONL token, cache hit-rate & Dec 2026 USD cost auditor |
| `scripts/test-kit.mjs` | 14-check deterministic self-test suite (<3s, zero deps) |
| `install.mjs` | Safe cross-platform installer (`--dry-run`, `--target claude|cursor|generic|all`) |
| `configs/openrouter-litellm.yaml` | Dec 2026 OpenRouter + LiteLLM 3-tier proxy with provider cache-pinning |
| `configs/local-tier1-guide.md` | $0 local GPU setup for `tier1-scout` (`qwen3.5:9b`, `gemma4:12b`, `qwen3-coder:30b`) |
| `routing-cheatsheet.pdf` | Print-safe 2-page A4 Swiss field datasheet (routing matrix, SVG flowchart, commands & wireframes) |

---

## Install in 60 Seconds

Requires **Node.js 18+**. No `npm install` or `jq` needed.

```bash
# 1. Preview every file the installer will touch (writes nothing)
node install.mjs --dry-run --target all --dir /path/to/your-repo

# 2. Install into your repo (target: claude | cursor | generic | all)
node install.mjs --target all --dir /path/to/your-repo

# 3. Verify every hook, script, and installer check passes locally
node scripts/test-kit.mjs
```

### What `install.mjs` Configures
- **Claude Code (`--target claude`):** Installs `.claude/hooks/context-guard.mjs`, safely merges the `PreToolUse` `Read|Bash` hook into `.claude/settings.json` (idempotent, preserves existing hooks), installs `.claude/agents/{scout,builder,architect}.md`, `.claude/commands/{scout,build,escalate,handoff,audit}.md`, and `.claude/skills/context-diet/SKILL.md`, and appends `@AGENTS.md` to `CLAUDE.md`.
- **Cursor (`--target cursor`):** Generates a lean (<120 words) `.cursor/rules/token-saver.mdc` (`alwaysApply: true`) and an on-demand `.cursor/rules/context-diet.mdc` (`alwaysApply: false`, Apply Intelligently).
- **Generic coding agents (`--target generic`):** Installs `.agents/skills/context-diet/SKILL.md`, root `AGENTS.md` (never overwrites an existing one), and `.token-saver/` utilities.
- **Git hygiene:** Appends `state.md` to `.git/info/exclude` automatically.

---

## Daily CLI Usage

```bash
# Compress verbose test/build output (keeps full unfiltered log in os.tmpdir())
node .token-saver/scripts/run-lean.mjs -- npm test
node .token-saver/scripts/run-lean.mjs --max-lines 40 -- npx tsc --noEmit

# Audit cache hit rate, estimated USD spend & top 5 context bloats
node .token-saver/scripts/token-audit.mjs --claude-recent 5
node .token-saver/scripts/token-audit.mjs path/to/session.jsonl --json
```

### Hook Escape Hatches
- Raise line cap: `TOKEN_SAVER_MAX_READ_LINES=350`
- Temporarily bypass guard: `TOKEN_SAVER_GUARD_OFF=1`

---

## Optional: 3-Tier OpenRouter / Local GPU Proxy

```bash
pip install 'litellm[proxy]'
export OPENROUTER_API_KEY="sk-or-v1-your-key"
export LITELLM_MASTER_KEY="sk-local-secret"
litellm --config configs/openrouter-litellm.yaml --host 127.0.0.1 --port 4000
```

Set a hard USD spend limit on your key at `openrouter.ai/settings/keys`, and see `configs/local-tier1-guide.md` to run `tier1-scout` free on an 8–24 GB local GPU.

---

Source: [0xdierich/token-saver-hub](https://github.com/0xdierich/token-saver-hub) · Built by [@0xdierich](https://x.com/0xdierich)

# Token Saver Kit — 2-Minute Quick Start

Drop-in 3-tier model routing rules, context-diet skill, and OpenRouter/LiteLLM + local GPU configs to cut AI coding token burn by ~70%.

## What's Inside

- `AGENTS.md` — Drop-in root rules file (3-tier policy, 2-strike escalation rule, execution discipline).
- `routing-rules.md` — Full routing matrix, exact token/turn budgets, escalation packet format, and Tier 3 anti-patterns.
- `context-diet.skill.md` — Agent skill banning blind >150-line file reads, compressing terminal/test logs, and enforcing <40-line `state.md` handoffs.
- `configs/openrouter-litellm.yaml` — Copy-paste LiteLLM proxy routing `tier1-scout`, `tier2-builder`, and `tier3-architect` via OpenRouter.
- `configs/local-tier1-guide.md` — Plug Ollama, LM Studio, llama.cpp, or vLLM in as a free local `tier1-scout`.

---

## Install in Under 2 Minutes

### 1. Claude Code
```bash
# Copy root rules + routing reference into your repo
cp AGENTS.md routing-rules.md /path/to/your-repo/

# Link AGENTS.md from CLAUDE.md (or import it with @AGENTS.md)
echo "@AGENTS.md" >> /path/to/your-repo/CLAUDE.md

# Install the context-diet skill
mkdir -p /path/to/your-repo/.claude/skills/context-diet
cp context-diet.skill.md /path/to/your-repo/.claude/skills/context-diet/SKILL.md
```

### 2. Cursor (`.cursor/rules`)
```bash
mkdir -p /path/to/your-repo/.cursor/rules

# Wrap AGENTS.md as an always-applied Cursor rule
{
  printf -- "---\ndescription: 3-tier model routing and strict execution discipline\nalwaysApply: true\n---\n\n"
  cat AGENTS.md
} > /path/to/your-repo/.cursor/rules/token-saver.mdc

# Add context-diet as an always-applied rule
cp context-diet.skill.md /path/to/your-repo/.cursor/rules/context-diet.mdc
cp routing-rules.md /path/to/your-repo/routing-rules.md
```

*(For **Windsurf**, append `AGENTS.md` to `.windsurfrules` or save it under `.windsurf/rules/token-saver.md`.)*

### 3. Terminal Agents (OpenCode, Codex, Hermes, Capy)
```bash
# Most terminal harnesses auto-load root AGENTS.md + .agents/skills/
cp AGENTS.md routing-rules.md /path/to/your-repo/
mkdir -p /path/to/your-repo/.agents/skills/context-diet
cp context-diet.skill.md /path/to/your-repo/.agents/skills/context-diet/SKILL.md
```

### 4. Optional: Start the 3-Tier LiteLLM Proxy (60 Seconds)
```bash
pip install 'litellm[proxy]'
export OPENROUTER_API_KEY="sk-or-v1-your-key"
export LITELLM_MASTER_KEY="sk-local-proxy-secret"
litellm --config configs/openrouter-litellm.yaml --host 127.0.0.1 --port 4000
```
Point your harness's OpenAI-compatible base URL to `http://127.0.0.1:4000/v1` and use `tier1-scout`, `tier2-builder`, or `tier3-architect`. To run `tier1-scout` free on your own GPU (12GB+ VRAM), follow `configs/local-tier1-guide.md`.

---

## Verify It Works (30-Second Test Prompt)

Paste this into your agent after installing:

> Apply our 3-tier routing and context-diet rules to this repo: classify these 3 tasks into Tier 1/2/3 with target models and token budgets—(1) rename a CSS class, (2) add pagination to an API endpoint, (3) debug a race condition in auth refresh—then list which files you will read vs. skip to keep context under 8k tokens.

Keep `state.md` untracked by running:
```bash
echo "state.md" >> .git/info/exclude
```

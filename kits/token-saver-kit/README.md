# Token Saver Kit

Find the few lines that matter, make a change, then check it without pasting the entire test log into chat. The kit includes project instructions, two Node.js tools and optional Claude Code integrations. You can use all three roles with one model. No proxy or API key is required to install the kit.

## Install into a project

Use a supported Node.js LTS release. Unzip the kit **outside** the project. From the directory containing `install.mjs` (in a source checkout, `kits/token-saver-kit/`), replace `/path/to/project` with the project root and choose a target:

| `--target` | What it adds |
| --- | --- |
| `claude` | Claude Code agents, commands, a skill, a `PreToolUse` hook in `.claude/settings.json` and an `@AGENTS.md` import in `CLAUDE.md` |
| `cursor` | An always-on project rule and an on-demand context rule in `.cursor/rules/` |
| `generic` | A skill in `.agents/skills/context-diet/SKILL.md` for clients that support this convention |
| `all` | All three integrations |

Every target installs the scripts and reference files in `.token-saver/`. It creates root `AGENTS.md` only if missing. If it already exists, merge the parts you want from `.token-saver/AGENTS.md` yourself.

```sh
node install.mjs --target claude --dir "/path/to/project" --dry-run
```

Review the file list and back up any customizations at those paths. To apply the preview and run the kit's own tests:

```sh
node install.mjs --target claude --dir "/path/to/project"
node scripts/test-kit.mjs
```

The tests use temporary projects. To check **your installation**, open the target project and run:

```sh
node .token-saver/scripts/run-lean.mjs -- node --version
```

Expect a Node version and exit status 0. Review the project diff before committing. In Claude Code, start a new session, check `/hooks` for the `Read|Bash` hook and try `/scout Where are the tests configured?`

## Use the kit

The Claude Code [commands](https://code.claude.com/docs/en/skills) below are prompts. `/scout` and `/build` run in separate [subagent](https://code.claude.com/docs/en/sub-agents) contexts, so give each a self-contained task. In other clients, follow the same steps manually.

| Command | When to use it |
| --- | --- |
| `/scout` | Locate the relevant files, line ranges and check without editing. |
| `/build` | Specify the behavior, target files and test. Builder edits and verifies. |
| `/escalate` | Ask Architect to review a risky decision or diagnose two failed fixes. |
| `/handoff` | Prepare a short local `state.md` for the next session. |
| `/audit` | Inspect recent Claude transcripts or give a specific JSONL path. |

Claude Code's [model aliases](https://code.claude.com/docs/en/model-config) are `haiku` for Scout, `sonnet` for Builder and `opus` for Architect. Check availability on your account. To use the parent model instead, set `model: inherit` in the corresponding `.claude/agents/*.md` file.

The Claude hook flags common large reads and shell commands. It isn't a sandbox. If blocked, search for a symbol and request a short range with `offset` and `limit`. The default line threshold is 200; set `TOKEN_SAVER_MAX_READ_LINES` in the environment that starts Claude Code to change it.

### Terminal tools

Run these from the target project. Use the check your project actually defines in place of `npm test`.

```sh
node .token-saver/scripts/run-lean.mjs --max-lines 40 -- npm test
node .token-saver/scripts/token-audit.mjs path/to/session.jsonl --json
node .token-saver/scripts/token-audit.mjs --claude-recent 5
```

`run-lean` prints a summary and the location of the full log. Logs can contain sensitive data. `--claude-recent` looks under `~/.claude/projects` and may include other projects. Use a specific file for a scoped audit. Token counts depend on the usage fields recorded in the transcript; check your provider for billed amounts.

### Use your own prices

The audit includes example rates for comparison, not a live price feed. For an estimate based on your account, create `prices.json` with the **exact** model IDs from the report and your prices in USD per million tokens. Replace these sample values:

```json
{
  "my-model": { "input": 3, "output": 15, "cacheRead": 0.3, "cacheWrite": 3.75 }
}
```

```sh
node .token-saver/scripts/token-audit.mjs session.jsonl --rates prices.json
```

The file replaces all example rates. If a model is missing, the audit still reports usage but leaves total cost unavailable. This simple estimate does not model volume tiers or different cache lifetimes.

## Optional: route requests through LiteLLM

Skip this if you only need the kit. The [example configuration](configs/openrouter-litellm.yaml) maps three client-selected aliases to OpenRouter models. It does **not** change Claude Code, inspect tasks, enforce tool permissions or set spending limits. Remote requests send their content to OpenRouter and an upstream provider.

1. Install [uv](https://docs.astral.sh/uv/getting-started/installation/) if needed, then install [LiteLLM Proxy](https://docs.litellm.ai/docs/proxy/quick_start) with `uv tool install 'litellm[proxy]'`.
2. Use a secret manager to set `OPENROUTER_API_KEY` and a separate `LITELLM_MASTER_KEY` (a random admin secret starting with `sk-`). Keep both out of version control. Review limits in [OpenRouter key settings](https://openrouter.ai/settings/keys).
3. Pick chat model IDs from the [OpenRouter catalog](https://openrouter.ai/models). Check pricing, data policies and tool support. Use the same ID for multiple roles if appropriate.

From the kit directory in Bash, paste each `provider/model` ID **without** the `openrouter/` prefix. The exports add the [LiteLLM provider prefix](https://docs.litellm.ai/docs/providers/openrouter).

```bash
read -rp 'Scout ID: ' scout
read -rp 'Builder ID: ' builder
read -rp 'Architect ID: ' architect
export SCOUT_MODEL="openrouter/${scout:?}"
export BUILDER_MODEL="openrouter/${builder:?}"
export ARCHITECT_MODEL="openrouter/${architect:?}"
: "${OPENROUTER_API_KEY:?}" "${LITELLM_MASTER_KEY:?}" &&
  litellm --config configs/openrouter-litellm.yaml --host 127.0.0.1 --port 4000
```

In another Bash terminal with the same `LITELLM_MASTER_KEY`, list the aliases without sending an inference request:

```bash
curl -fsS http://127.0.0.1:4000/v1/models -H @- <<<"Authorization: Bearer $LITELLM_MASTER_KEY"
```

For a trusted local OpenAI-compatible client, use `http://127.0.0.1:4000/v1` and select `tier1-scout`, `tier2-builder` or `tier3-architect`. The master key grants admin access; don't share it. The listing confirms registration, not upstream access. A real completion may incur charges.

See also: [Local Scout with Ollama](configs/local-tier1-guide.md) · [Routing examples](routing-rules.md) · [Printable cheat sheet](routing-cheatsheet.pdf)

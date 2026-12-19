<div align="center">

[![Token Saver Kit — Context tools for coding agents](public/og-image.png)](https://token-saver-kit.vercel.app/)

[![Live Site](https://img.shields.io/badge/Live%20Site-token--saver--kit.vercel.app-8b6eff?style=for-the-badge)](https://token-saver-kit.vercel.app/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-22c55e?style=for-the-badge)](#pick-the-pieces-you-need)
[![Node.js LTS](https://img.shields.io/badge/Runtime-Node.js%20LTS-3b82f6?style=for-the-badge)](#install-into-a-project)
[![Agents](https://img.shields.io/badge/Works%20With-Claude%20Code%20%C2%B7%20Cursor%20%C2%B7%20Generic-a855f7?style=for-the-badge)](#pick-the-pieces-you-need)
[![License: MIT](https://img.shields.io/badge/License-MIT-64748b?style=for-the-badge)](LICENSE)

[Try the demo](#see-what-the-agent-gets) · [Download the ZIP](https://github.com/0xdierich/token-saver-hub/raw/refs/heads/main/public/downloads/token-saver-kit.zip) · [Installation guide](kits/token-saver-kit/README.md) · [Routing guide (PDF)](public/downloads/routing-cheatsheet.pdf)

</div>

> [!IMPORTANT]
> **Put your coding agent on a context diet.**
> Token Saver Kit stops coding agents from burning their context window on passing tests, generated build output, and lockfiles. Start with the log filter — it works in any editor and needs only Node.js.

## See what the agent gets

A test suite prints 296 passing checks before a single failure. The agent only needs the failing assertion and exit code — while you still keep the full log on disk.

> **300 lines in → 7 lines out.** Same exit code (`1`). No install, no API key, no inference request.

```sh
git clone https://github.com/0xdierich/token-saver-hub.git
cd token-saver-hub
npm run demo
```

This runs the [actual filter](kits/token-saver-kit/scripts/run-lean.mjs) on a [simulated failure](scripts/demo.mjs) and prints a status line, the five failure lines below, and the full log path:

```text
ok 296
FAIL cart.test.js:42
Expected: 24
Received: 29
1 failed, 296 passed
```

> [!TIP]
> **Try it on your own project without installing anything** — run this from your project root with the path to your extracted kit:
> ```sh
> node /path/to/token-saver-kit/scripts/run-lean.mjs -- npm test
> ```
> Replace `npm test` with any noisy test or build command. The full raw output stays in a local temporary log file (treat it like a build log: it may contain private data).

## Pick the pieces you need

| If you want to… | Use | Where it works |
| --- | --- | --- |
| Show failures without the entire log | [run-lean](kits/token-saver-kit/scripts/run-lean.mjs) | Any terminal with Node.js |
| Catch oversized reads before they enter context | [Read guard](kits/token-saver-kit/hooks/context-guard.mjs) | Claude Code `PreToolUse` |
| Split investigation, implementation and review | [Scout, Builder and Architect](kits/token-saver-kit/agents) and [five commands](kits/token-saver-kit/commands) | Claude Code |
| Teach an agent to search before reading whole files | [Project rules](kits/token-saver-kit/AGENTS.md) and [context skill](kits/token-saver-kit/context-diet.skill.md) | Cursor and compatible agents |
| Find the largest tool results and check cache use | [token-audit](kits/token-saver-kit/scripts/token-audit.mjs) | Local JSONL transcripts with usage data |

> [!NOTE]
> The Claude Code hook blocks common lockfiles and unbounded reads over 200 lines or 64 KiB by default, and flags repeated unchanged reads. In Cursor and other editors, the written rules guide the agent rather than enforcing hard limits.

## Install into a project

Use a supported Node.js LTS release. Replace `/path/to/project` with your target repo and choose `claude`, `cursor`, `generic`, or `all`:

```sh
node kits/token-saver-kit/install.mjs --target claude --dir "/path/to/project" --dry-run
```

> [!WARNING]
> **Extract the ZIP outside your project folder** and review the `--dry-run` file list first. The installer preserves an existing root `AGENTS.md`, but updates files at the kit’s own paths. Back up any local edits, then re-run without `--dry-run`.

For the downloaded ZIP, run `node install.mjs` with the same options from the extracted directory. See the [target-by-target guide](kits/token-saver-kit/README.md) for verification, slash commands, local Ollama setup, and optional LiteLLM routing.

## Check your own usage

From the project you installed into:

```sh
node .token-saver/scripts/token-audit.mjs path/to/session.jsonl
```

> Compare similar tasks before and after changing your workflow. The audit reports token counts from recorded usage — not provider invoices. Supply [your own rates](kits/token-saver-kit/README.md#use-your-own-prices) (`--rates prices.json` or `--rates=prices.json`) for an account-specific estimate; unknown models leave the total unavailable.

<details>
<summary>Develop and self-host the download site</summary>

Use Node.js 24 LTS and npm. The site dependencies are separate from the downloadable kit.

```sh
npm ci
npm run build
npm test
npm run dev
```

`npm run build` packages `kits/` into `public/downloads/` before building the static site in `dist/`. Run `npm run build:cheatsheet` with Chromium when editing the [print layout](scripts/cheatsheet/routing-cheatsheet.html). Commit the regenerated downloads with their sources.

Set pack details in [packs.json](src/data/packs.json). Use `?pack=token-saver-kit` to select a kit and `?debug=1` to show the reset control. The X flow checks the URL locally and remembers unlock state in browser storage. If you fork the site, update the social image and canonical URLs in `index.html`.

</details>

---

[MIT](LICENSE) · [@0xdierich](https://x.com/0xdierich) · With thanks to Liang Wenfeng and the DeepSeek team.

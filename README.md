[![Token Saver Kit — Context tools for coding agents](public/og-image.png)](https://token-saver-kit.vercel.app/)

**Token Saver Kit** keeps a coding agent from spending its context window on passing tests, generated files and lockfiles. Start with the log filter. It works with any editor and needs only Node.js.

[Try the demo](#see-what-the-agent-gets) · [Download the ZIP](https://github.com/0xdierich/token-saver-hub/raw/refs/heads/main/public/downloads/token-saver-kit.zip) · [Installation guide](kits/token-saver-kit/README.md) · [Routing guide (PDF)](public/downloads/routing-cheatsheet.pdf)

## See what the agent gets

A test suite prints 296 passing checks before a single failure. The agent needs the assertion and the exit code. You might still need the rest of the log.

```sh
git clone https://github.com/0xdierich/token-saver-hub.git
cd token-saver-hub
npm run demo
```

This runs the [actual filter](kits/token-saver-kit/scripts/run-lean.mjs) on a [simulated failure](scripts/demo.mjs). No install, API key or inference request. **300 lines in, 7 lines out** in this example: a status line, the five lines below, and the full log path. The test still exits with code `1`.

```text
ok 296
FAIL cart.test.js:42
Expected: 24
Received: 29
1 failed, 296 passed
```

To try it on your own project without installing anything, run this **from that project** with the path to your extracted kit:

```sh
node /path/to/token-saver-kit/scripts/run-lean.mjs -- npm test
```

Replace `npm test` with your test or build command. The original output goes to a temporary file on your machine. Treat it like a local build log: it may contain private data.

## Pick the pieces you need

| If you want to… | Use | Where it works |
| --- | --- | --- |
| Show failures without the entire log | [run-lean](kits/token-saver-kit/scripts/run-lean.mjs) | Any terminal with Node.js |
| Catch oversized reads before they enter context | [Read guard](kits/token-saver-kit/hooks/context-guard.mjs) | Claude Code `PreToolUse` |
| Split investigation, implementation and review | [Scout, Builder and Architect](kits/token-saver-kit/agents) and [five commands](kits/token-saver-kit/commands) | Claude Code |
| Teach an agent to search before reading whole files | [Project rules](kits/token-saver-kit/AGENTS.md) and [context skill](kits/token-saver-kit/context-diet.skill.md) | Cursor and compatible agents |
| Find the largest tool results and check cache use | [token-audit](kits/token-saver-kit/scripts/token-audit.mjs) | Local JSONL transcripts with usage data |

The Claude Code hook blocks common lockfiles and unbounded reads over 200 lines or 64 KiB by default. It checks some shell commands, not every way to read a file. In Cursor and other editors the written rules guide the agent; they don't enforce limits.

## Install into a project

Use a supported Node.js LTS release. From this checkout, replace `/path/to/project` with the target repo. Choose `claude`, `cursor`, `generic` or `all`.

```sh
node kits/token-saver-kit/install.mjs --target claude --dir "/path/to/project" --dry-run
```

Check the proposed file list first. The installer preserves an existing root `AGENTS.md`, but can replace files at the kit's other paths. Back up local edits, then repeat the command without `--dry-run`. For the ZIP, run `node install.mjs` with the same options from the extracted directory.

See the [target-by-target guide](kits/token-saver-kit/README.md) for verification, commands and optional LiteLLM routing.

## Check your own usage

From the project you installed into:

```sh
node .token-saver/scripts/token-audit.mjs path/to/session.jsonl
```

Compare similar tasks before and after changing your workflow. A shorter log doesn't translate directly to a smaller bill. The audit reports token counts from recorded usage, not invoices. Supply [your own rates](kits/token-saver-kit/README.md#use-your-own-prices) for a cost estimate; the built-in rates are examples. Unknown models leave the total unavailable.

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

Set pack details in [packs.json](src/data/packs.json). Use `?pack=token-saver-kit` to select a kit and `?debug=1` to show the reset control. The X flow checks the URL locally, opens a follow page and remembers the step in browser storage. It cannot verify a follow or restrict access to public files. If you fork the site, update the social image URL in `index.html`.

</details>

[MIT](LICENSE) · [@0xdierich](https://x.com/0xdierich) · With thanks to Liang Wenfeng and the DeepSeek team.

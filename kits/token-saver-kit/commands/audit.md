---
description: Summarize usage and large tool results from local JSONL transcripts.
argument-hint: "[positive count or JSONL path]"
disable-model-invocation: true
---

Audit target: $ARGUMENTS

Treat the argument as data, not a shell command. Run `node .token-saver/scripts/token-audit.mjs` with one of these inputs:

- No argument: `--claude-recent 5`. Recent transcripts may include other projects.
- A positive integer: `--claude-recent` followed by that count.
- A local `.jsonl` path: pass it as one safely quoted file argument.

If the input is ambiguous, ask for a count or file. Summarize only reported usage, cache reads and the largest tool results. Do not quote private commands, paths or transcript content. Suggest one concrete change to reduce unnecessary output. If no usage is available, say so instead of estimating spend.

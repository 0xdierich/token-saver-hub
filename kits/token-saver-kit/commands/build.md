---
description: Make one scoped change and run its verification command.
argument-hint: "<expected behavior, target files and check>"
disable-model-invocation: true
context: fork
agent: builder
---

Implement and verify this change: $ARGUMENTS

Stay within the stated scope. Use `node .token-saver/scripts/run-lean.mjs -- <command>` for noisy checks. Report the diff summary and actual result. If two different fixes fail on the same bug, stop and return an Escalation Packet for `/escalate`.

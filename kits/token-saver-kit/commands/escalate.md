---
description: Ask Architect to review a risky design or two failed fixes.
argument-hint: "[decision or reproduction details]"
disable-model-invocation: true
---

Use the current conversation and these details: $ARGUMENTS

Prepare an **Escalation Packet** of at most 25 lines. For a bug, include the goal, reproduction command and exit status, first relevant error, both distinct attempts and their results, and exact `file:line` references. For a design review, give the decision, constraints, alternatives and affected code instead. Ask for missing evidence rather than inventing it.

Send only the packet to the `architect` subagent. If unavailable, return the packet for a separate review. Report the proposed plan and check for `/build`; do not implement changes.

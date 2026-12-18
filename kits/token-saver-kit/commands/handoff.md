---
description: Write a short, local resume note for the next session.
argument-hint: "[what to resume]"
disable-model-invocation: true
---

Prepare a handoff for: $ARGUMENTS

Keep it under 40 lines. Include the goal, completed changes by file, last check and result, unresolved question, next `file:line` range and command. Leave out secrets, logs and chat history.

From the repository root, confirm `git check-ignore -q -- state.md` succeeds. Do not overwrite an unrelated file or follow a symlink. If you cannot confirm the note is safe to save locally, return it in chat instead. Otherwise write or update `state.md` and leave it uncommitted. End with a one-sentence instruction for resuming.

---
inclusion: fileMatch
fileMatchPattern: "proof/**/*.lean"
---
## What a file is
- A Lean file models one function of the app, or the acceptance criteria of one spec. One domain per file.
- It is made with the prove-in-lean skill of the proof-kit power.
- It begins with a header that names the source file and the lines it models.

## What it may use
- Only Lean's own core library.
- No `sorry`, no `admit`, no axiom of this project's own.
- A proof file reads no file and runs no IO. Only the runner `proof/Run.lean` reads standard input.

## Text the check reads
- The `lean_check` tool reads the whole text of a file, comments and strings included. No comment and no string names any word it refuses.
- Where a criterion says "THE System", the comment says "the app".

## Each theorem
- One comment line in plain words above it.
- One `#print axioms` line for it, or the check says incomplete.
- One concrete input that meets its assumptions.

## Checking
- Check every change with the `lean_check` tool, given the file's full path. Never use a shell command.
- Stop after eight failed checks of a file.
- Never weaken a theorem to make it pass.
- A proof says something about the model only. The differential test ties the model to the code.

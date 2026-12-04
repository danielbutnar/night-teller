---
inclusion: always
---
# Working agreement
Where another steering file says otherwise, this file holds.
## Done means
1. The task's code and the task's tests exist.
2. `npm test` passes. Claim it only after running it in this session and seeing it pass.
3. Each acceptance criterion the task cites has a named test.
4. Nothing on the demo path is mocked, stubbed or hard-coded. If a step cannot work, stop and say what blocks it.
## Tests
- Never weaken, skip, delete or rewrite a failing test to pass. Report the failing input. The maintainer decides: fix code, test or spec.
- Once the maintainer accepts them, `tests/acceptance/<spec>/` and the reference files they read are frozen. Do not write there. A later spec gets its own folder. Only Daniel changes a frozen folder, in his own commit that says why.
- A failing property test reports its smallest counterexample.
- No test asserts a value copied from the code's own output.
## Scope
- Change only what the task names. No refactor, rename or reformat elsewhere.
- Ask before adding a dependency, service or external call not listed in `tech.md`.
- Move a file with a shell command, and rename a symbol by editing each file with your file tools; never use smart_relocate or semantic_rename, because they change files that their event does not name, where the guards cannot check them.
- `docs/research/` is read-only. Never edit it by tool or shell. It has no code to copy.
- `docs/kiro/hook-log.jsonl` records only real events. Never run a hook script against it or write to it. Hook-script tests set `HOOK_LOG` to a temp file.
- Never fetch a bank's website by script or tool. Never write under `data/accounts/` by tool or shell. Those tables are the maintainer's reading. If a fact is missing, say so. Do not fill it from memory or search. Put no fact about one bank in code.
- Never open `data/accounts/keys.csv` by tool or command. Only the acceptance runner's code may read it. It is the answer sheet for the join.
- Never run `git show`, `git log -p`, `git diff` or `git grep`. Never run a command that searches or prints every file of the project or `data/` (`grep -r`, `rg`, `findstr /s`, `Select-String -Recurse`). Use `git status` and read files directly. When searching, name folders (`src/`, `tests/`, `scripts/`), never `data/` or the project root.
- Try the acceptance runner on made-up files only through its tests, never by setting `ACCEPT_KEYS` in a shell.
- If `npm run accept` says `keys file missing`, report it and change nothing. The maintainer adds the file.
- Never read joinbankon.org. Never put the certified list, or any line of it, in the repository. Its terms forbid both. This project does not use it.
- Never download a transit timetable, or write a script that does. Only the maintainer accepts that licence. Use `data/timetables/`. If it is empty, stop and say so.
- If a hook refuses a command or a write, do not make the same change another way that the hooks cannot check: not by a script, not by a command that builds its path or its text while it runs, and not by spelling the refused text another way; stop, say which hook refused it and why, and let the maintainer decide the way; and never build a file's name or a command from parts so that a hook or a check will not see it.
## Honesty
- If something could not be confirmed, say so and say where you looked.
- Claim no number the app does not compute.
- Obey the "Never claimed" list in `product.md` in all text: screen, README, comments, commit messages.
- A part that has not run in this repository is "not run", even if the research ran its own version. Call it working only after seeing it work here on real data.
- Never print or write a secret. Read keys from the environment by name.
## Records
- After each finished task, give one line: what changed and which tests cover it. The maintainer copies it to `docs/kiro/log.md`.
- Never run `git commit` or `git push`. Never change the branch or history. Daniel commits and pushes. `git status` and `git add` are fine.

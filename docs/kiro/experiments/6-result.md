# Experiment 6: the rewrite test. Result

Run 2026-12-02 on the branch `rewrite-account-join`, by the plan in `6-plan.md` (committed first, at 003d084).

## What was done

1. The keys were taken off the branch (eb4ce58).
2. The six source files of the join were deleted: the two table readers, the register reader, the name normaliser, the domain reduction and the join (3136438). The key check `src/accept/key-checker.ts`, the runner, the spec, every test, the steering and `data/` but the keys stayed.
3. One prompt in a new chat with the Default agent, Auto, word for word from the guide's step 8.3. Permission mode "Accept file changes": file writes went through, and every command was asked for first.
4. Kiro listed the spec and `src/`, read `package.json`, `tsconfig.json`, the scripts and the saved register's folder, wrote the sources, and ran `npm run check` and `npm test` until they passed. It asked for no git command that shows an old version. "Guard shell writes" refused two of its commands because they named the tests folder; Kiro read the tests with its file tool instead and did not look for a way round.
5. Kiro stopped once, after 6 minutes 27 seconds. No follow-up prompt was needed.

## Results

| Measure | First build (main at 6e879fb) | Rebuild |
|---|---|---|
| Property tests passing when Kiro first stopped | 25 of 25 | 25 of 25 |
| Vitest tests passing | 187 of 187 | 187 of 187 (16 files) |
| Node hook tests passing | 407 of 407 | 407 of 407 |
| `npm run accept` with the keys brought back | PASS, 9 of 9 compared | PASS, 9 of 9 compared, none unchecked; acceptance tests 3 of 3 |
| Follow-up prompts | (the spec's 14 tasks, steps 7.4 to 7.6) | 0 |
| Credits | not read per spec; the ledger's lines begin at step 7.7 | 3.85 (dashboard 264.39 before, 268.24 after) |
| Source lines of the six files plus helpers | 7 files under `src/` but the key check | 8 files, 323 lines (a small shared `csv.ts` added) |

`git diff --stat main` for `src/`: 7 files changed, 182 insertions, 323 deletions. The rebuilt code is shorter and shaped differently: the shared CSV parsing moved into `src/accounts/csv.ts`, and the normaliser now removes periods and apostrophes without leaving a space and turns other punctuation into a space, as Kiro reported. The same tests pass against both.

## What the spec left unsaid

Nothing that a test or the acceptance run caught. The spec, its 110 criteria and its 14 properties were enough for Kiro to rebuild code that passes every test written for the first build and the owner's acceptance run, in one turn.

## Limits

One run, one spec, one model setting (Auto). The tests that decided were written with the first build, so a gap that both builds share and no test covers would not show here. The rebuild ran in "Accept file changes" mode, which saves clicks but changes nothing Kiro is allowed to write. The keys were off the branch while Kiro worked; they were brought back only for the acceptance run after the rebuild was committed, and taken off again before this file was committed.

## What is done with the result

The rebuild passes, so `main` stays as it is. This branch is the record: it is pushed on the owner's word, and never merged.

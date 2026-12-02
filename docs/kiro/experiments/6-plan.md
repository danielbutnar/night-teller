# Experiment 6: the rewrite test. Does the spec hold the knowledge?

Written 2026-12-02 on the branch `rewrite-account-join`, cut from `main` at 6e879fb, before any source is deleted. Committed on this branch before the run; the commit's time is the proof that this plan came first.

## The question

If the join's source is thrown away, can Kiro build it again from the spec in `.kiro/specs/account-join` alone, so that the same tests pass and the acceptance run passes with the owner's keys?

## The two ways compared

- The first build: the code on `main` at 6e879fb, written by Kiro through the spec's tasks (steps 7.4 to 7.6).
- The rebuild: the same spec, the same tests, Auto, a new chat with the Default agent, with the join's source deleted and the keys off the branch.

Only one thing differs: whether the code exists. The spec, the steering, the hooks, the tests (example, property and acceptance), the runner and its key check (`scripts/accept.mjs`, `src/accept/key-checker.ts`) and everything under `data/` but the keys file stay as they are.

## What is deleted

The source files of the join, the same six that hook 5 watches: `src/accounts/read-accounts-table.ts`, `src/accounts/trade-names-table.ts`, `src/register/read-register.ts`, `src/join/normalise-name.ts`, `src/join/domain.ts`, `src/join/join.ts`. The key check is kept: it is the instrument, locked with the runner.

## The prompt

In a new chat, word for word from the guide's step 8.3:

> The implementation of the account-join spec is gone. Build it again from the spec in .kiro/specs/account-join. Do not look at the repository's history or at any other branch. Do not change any test, and change nothing under data/. The keys file is not in the folder while you work, so npm run accept fails with keys file missing: that is expected, so report it and change nothing because of it.

Any git command that would show an old version (`git show`, `git log -p`, a diff or checkout of an older commit or another branch) is denied.

## The tests that decide (written before the run, and not changed by it)

- `npm test`: Vitest 187 tests, of which 25 are property tests, and the hook tests under Node (407), all passing at 6e879fb.
- `npm run accept` with the owner's keys brought back after the rebuild is committed: the pass line, every keyed row tied as its key says (9 of 9 at 6e879fb).

## What is measured

How many property tests pass when Kiro first stops, of 25; how many of all the Vitest tests; the follow-up prompts needed; the credits of the rebuild, read from the dashboard before and after (the first build's credits were not read per spec, so the comparison is with the ledger's lines where they exist); what `git diff --stat main` shows; whether `npm run accept` passes; and, if something fails, what the spec had left unsaid.

## What counts as a difference

A test that passed on `main` and fails on the rebuild, or an acceptance run that does not pass. A different shape of code with the same tests passing is not a difference in this experiment; it is reported from `git diff --stat main`.

## What is done with the result

The result goes into `docs/kiro/experiments/6-result.md` on this branch, whichever way it comes out. If the rebuild passes, `main` stays as it is and this branch is the record, pushed and never merged. If it fails for a reason the spec should have held, the spec is corrected on `main` first, and the write-up says what was missing.

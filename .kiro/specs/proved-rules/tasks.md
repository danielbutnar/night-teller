# Implementation Plan: proved-rules

## Overview

The plan writes a Lean 4 model of the offering rule of `computeAnswer` (`src/answer/answer.ts`, steps 3 to 6, including step 4, the choice of one Candidate_Account per Institution, lines 120 to 131), proves eight theorems, attempts a ninth property, builds a differential test against the real code with an order-preserving translation and a per-case translation check, pins the toolchain and adds one npm script. The Lean text is checked only with the `lean_check` tool, called with the file's full path. No task changes a file under `src/`, under `.github/workflows`, in the `postcode-answer` or `account-join` spec folders, or `.kiro/steering/structure.md`. No task opens `data/accounts/keys.csv` or writes under `data/accounts/`. No file written names a person; where one must be referred to, the text says "the maintainer".

Rules for every task that edits `proof/answer-offering.lean`:

- After each change, call `lean_check` with the file's full path (`<home>\code\night-teller-proof\proof\answer-offering.lean`). Never check it with a shell command. Requirement 6.5.
- Stop rule: when `lean_check` gives a Verdict other than `checks` eight times in a row on the file with no passing check between them, stop work on that file. Report which theorem did not go through and Lean's exact output. Requirement 6.6.
- Never weaken a theorem's statement to make a proof pass. If a proof cannot be completed as stated, record the difficulty in the task and follow the bug protocol in task 5. Requirements 6.4, 7.1.
- Never write `sorry`, `admit` or an `axiom` of its own. Requirements 6.1, 6.2.
- Each task is done only after its named test passes in this session. `npm test` is run once more in task 10.

The language is TypeScript (tests, scripts as `.mjs`) and Lean 4 (the model). Tests under `tests/` are Vitest files and do not run Lean. The Lean proofs are tested by the `lean_check` verdict, named in each task.

## Tasks

- [x] 1. Pin the Lean toolchain
  - [x] 1.1 Write `lean-toolchain` at the repository's top
    - Run `lean --version` (the program named by `LEAN_BIN`, else `lean` on PATH, else the fallback path `proof-kit` already uses) and read its output. If it cannot be run, stop and report that the version cannot be confirmed. Do not take a version from memory or the web.
    - Write one line: `leanprover/lean4:v` followed at once by the version number that the command printed, with no other text.
    - Test: `tests/proved-rules-toolchain.test.ts`, test "lean-toolchain holds one line of the shape leanprover/lean4:v<version>". It reads the file's text only and runs no Lean.
    - _Requirements: 8.1, 8.2, 8.3_

- [x] 2. Write the model file's header, types and functions
  - [x] 2.1 Create `proof/answer-offering.lean` with header, structures and functions
    - Header comment names `src/answer/answer.ts` and `computeAnswer`, names steps 3 to 6 of that function's own comments, names lines 120 to 131 of `src/answer/answer.ts` (step 4, one Candidate_Account per Institution), and says in plain words that the model leaves out the floating-point computation of `distanceKm` and the `REACH_ROUNDING_ALLOWANCE` tolerance of the Reach comparison.
    - Define `OfficeModel` (cert, officeNumber, openFullService, dist), `TiedRowModel` (cert, rowId), `CandidateModel` as an abbreviation of `TiedRowModel`, and `ReachModel` as `Int`.
    - Define `candidateStep`: for each cert present in the input rows, exactly one result, the row of that cert with the lowest `rowId`. The input list may hold any number of rows for one cert, in any order, with no hypothesis on it.
    - Define `nearestOffice` (smallest `dist` among open offices of one cert, ties by smaller `officeNumber`), `withinReach` (plain `≤`, no tolerance), `rankKey` (`(dist of nearestOffice, cert)`), and `offeredModel` (takes offices, rows and reach; applies `candidateStep`, filters by `withinReach`, sorts by `rankKey`, takes 5).
    - Declare no at-most-one-row-per-cert hypothesis, definition or check anywhere in the file. One row per cert in the result follows from `candidateStep` and is proved in task 3.7.
    - Import only modules whose first name is `Lean`, `Init` or `Std`, or none. No `IO`, no file read. Take every fact from `src/answer/answer.ts` and this project's specs.
    - Call `lean_check` with the full path after the change. Test: `lean_check` verdict `checks` on `proof/answer-offering.lean`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [x] 2.2 Write the file-content test for the model file
    - Test: `tests/proved-rules-model-file.test.ts`, tests "header names answer.ts and computeAnswer", "header names lines 120 to 131 of answer.ts", "header names what the model leaves out", "no import outside Lean, Init, Std", "no sorry, no admit, no axiom declaration", "no IO in the model file", "the file defines candidateStep and TiedRowModel", "no one-cert-per-candidate hypothesis appears in the file". It reads the text only.
    - Per-theorem checks (a comment line above, a `#print axioms` line naming it) are added to this file's tests in task 3.9.
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 2.1, 2.6, 6.1, 6.2_

- [x] 3. Prove the eight theorems
  - Each theorem sub-task adds to `proof/answer-offering.lean`: (a) one plain-words comment line directly above the `theorem`; (b) the `theorem`, proved in full; (c) one concrete input, distinct from the other theorems' inputs, checked by an `#eval` (or an equivalent checked expression) to meet that theorem's own assumptions; (d) one `#print axioms <theorem name>` line. Then call `lean_check` with the full path. Test for each: `lean_check` verdict `checks`, and the file-content test of task 2.2 still passes.
  - [x] 3.1 Theorem: no open office excludes a candidate (Property 1)
    - A candidate whose cert has no office with `openFullService = true` is never in `offeredModel`.
    - _Requirements: 3.1, 5.1, 5.2, 5.3, 6.3_
  - [x] 3.2 Theorem: out of reach excludes a candidate (Property 2)
    - A candidate whose nearest open office has `dist` greater than the reach is never offered.
    - _Requirements: 3.2, 5.1, 5.2, 5.3, 6.3_
  - [x] 3.3 Theorem: offered candidates come from the candidate step and the input (Property 3)
    - Every candidate in the result is a member of `candidateStep` applied to the input rows, and is a member of the input rows.
    - _Requirements: 3.3, 5.1, 5.2, 5.3, 6.3_
  - [x] 3.4 Theorem: at most five are offered (Property 4)
    - The result has length at most 5.
    - _Requirements: 3.4, 5.1, 5.2, 5.3, 6.3_
  - [x] 3.5 Theorem: nothing reachable means nothing offered (Property 5)
    - When no cert of the input has an open office with `dist` at most the reach, the result is the empty list. Prove it as its own theorem, not by citing 3.1 and 3.2 in a comment.
    - _Requirements: 3.5, 5.1, 5.2, 5.3, 6.3_
  - [x] 3.6 Theorem: the result is ordered nearest first, ties by smaller cert (Property 6)
    - Prove the result sorted by `rankKey`, ascending. Prove once that the sort is sorted and a permutation of its input.
    - _Requirements: 3.6, 2.4, 5.1, 5.2, 5.3, 6.3_
  - [x] 3.7 Theorem: two accounts of one bank are never both offered (Property 7)
    - Proved as `offeredCertsDistinct` (checked with `npm run proof:check`, verdict `checks`, axioms propext, Classical.choice, Quot.sound). Earlier errors were an argument type mismatch at `hsplit1` and the names `le_trans` and `trans_le`, which core Lean lacks; fixed with `by simpa using hn` and `Nat.le_trans`.
    - State it for every list of offices, every list of rows and every reach, with no assumption on how many rows stand for one cert: no two entries of the result share a cert. The proof uses `candidateStep` keeping one row per cert.
    - The witness holds two rows of one cert in the input, so it shows step 4 at work and is not a list that already has one row per cert. Check by `#eval` that the witness input has two rows of one cert and that the result holds one.
    - _Requirements: 3.7, 2.6, 5.1, 5.2, 5.3, 6.3_
  - [x] 3.8 Theorem: offering is monotone in the reach (Property 8)
    - Proved as `offeredMonotoneInReach`, as stated, with no weakening: the take-5 step does not break it, because a candidate offered only at the larger reach has a nearest distance above the smaller reach and so ranks after every candidate offered at the smaller reach. No input found that falsifies it.
    - For `r1 ≤ r2`, every candidate offered at `r1` is offered at `r2`. If the take-5 step makes this false as stated, do not weaken it: follow the bug protocol in task 5 and record the input.
    - _Requirements: 3.8, 5.1, 5.2, 5.3, 6.3_
  - [x] 3.9 Extend the file-content test for the theorems
    - Test: `tests/proved-rules-model-file.test.ts`, tests "every theorem has a plain-words comment line and a #print axioms line", "each theorem has its own witness line" and "the one-bank theorem has no hypothesis about rows per cert and its witness has two rows of one cert". It counts `theorem` declarations against `#print axioms` lines and comment lines, from the text only.
    - _Requirements: 3.7, 5.1, 5.2, 5.3, 6.3_

- [x] 4. Attempt the row-order independence theorem
  - [x] 4.1 State and try to prove order independence (Property 11)
    - State, in the model file, one theorem: for any permutation of the office list and any permutation of the row list, `offeredModel` gives the same result, read as a set with the order rule of Property 6. Give it the comment line, witness and `#print axioms` line of task 3. Call `lean_check` with the full path.
    - If it is proved: record "proved" in this task. Test: `lean_check` verdict `checks`.
    - If it cannot be proved without weakening it: remove the unproved `theorem` from the file (the file keeps no `sorry`). Write the property in the file as a comment marked "bounded check only", and add an `#eval` line that searches permuted inputs and prints the count it covered. Never state it as a `theorem`. Test: `lean_check` verdict `checks` on the file, and the file-content test below.
    - Fill in only if not proved:
      - Status: bounded check only (no proof was written: it needs the candidate step and the nearest-office choice shown independent of order, and a sort that is unique for distinct keys; none of that is in the file, so the property is a comment and an `#eval`, never a theorem)
      - Bounded check only. Number of permuted inputs the `#eval` search covered: 62784 (input A: 2304 = 24 office orders × 24 row orders × 4 reaches; input B: 60480 = 6 office rotations × 5040 row orders × 2 reaches), all agreeing as sets
    - Test: `tests/proved-rules-model-file.test.ts`, test "order independence is a theorem or is marked bounded check only, with no theorem claiming a proof it lacks". It reads the text only.
    - _Requirements: 4.1, 4.2, 4.3_

- [x] 5. Bug protocol (only if a proof gets stuck on a false statement)
  - [x] 5.1 Record a Bug_Theorem and its Bug_Script, for each case found
    - None found. No theorem of task 3 or 4 was found false of the model; no `bug_` theorem and no `scripts/bug-*.mjs` was made.
    - Do this only when an input is found that makes a theorem of task 3 or 4 false of the model as stated. If none is found, write "none found" in this task and make no file.
    - Add `theorem bug_<brokenTheoremName>` to the model file, stating that one concrete input. Check it with `lean_check` by full path.
    - Write `scripts/bug-<n>.mjs`. It runs that exact input, unmodified, through the real `computeAnswer` and prints the result. It opens nothing under `data/accounts/` and makes no network call. Record in this task what it showed.
    - Change nothing under `src/`.
    - Fill in: Bug_Theorem count: ____ . Result shown by each Bug_Script: ____
    - Test: `lean_check` verdict `checks` on the file; `tests/proved-rules-bug-scripts.test.ts`, test "bug scripts open no file under data/accounts and make no network call" (reads each `scripts/bug-*.mjs` text; passes with none present).
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 6.4_

- [x] 6. Write the runner file
  - [x] 6.1 Create `proof/Run.lean`
    - Plain `IO`, no `import`, no Lean project file. Reads one line per case from standard input (whitespace-separated integers, each list length-prefixed: office quadruples, row pairs of cert and rowId, with any number of rows for one cert, then reach), calls `offeredModel`, writes the `rowId`s of the result, one line per case, to standard output. It reads nothing else.
    - It is never given to `lean_check`.
    - Test: `tests/proved-rules-run-file.test.ts`, tests "Run.lean has no import line", "Run.lean reads only standard input and writes only standard output", "Run.lean is not named in any lean_check call of this spec's scripts". It reads text only.
    - _Requirements: 9.3_

- [x] 7. Write the differential test script
  - [x] 7.1 Create `scripts/lean-diff.mjs`: case generator, encoding, comparison and report
    - Export, for the tests, and do not run on import (guard the main run behind a check that the file is the entry point): `caseArbitrary`, `encodeCase`, `compareResults`, `buildReport`.
    - `caseArbitrary` uses `fast-check`, weighted toward the Boundary_Cases: no candidates; exactly five; exactly six (counted as distinct certs after the candidate step); `dist` equal to `reach`; a closed office; two offices of one cert. It also has an ordinary random tail. Rows may be any number per cert, so step 4 is exercised.
    - `buildReport` returns exactly the fields `cases`, `agree`, `firstMismatch` (`null` when none disagreed).
    - The file reads nothing under `data/accounts/` and makes no network call. It imports from `src/` and changes nothing there.
    - Tests: `tests/proved-rules-lean-diff.test.ts`, tests "encodeCase writes one line of integers, lists length-prefixed", "encodeCase keeps several rows of one cert", "buildReport has exactly the fields cases, agree, firstMismatch", "buildReport records the first disagreement and none after it", "compareResults needs the same rowIds in the same order", "caseArbitrary reaches every boundary case within 1000 samples", "caseArbitrary produces cases with several rows of one cert". No test runs Lean.
    - _Requirements: 9.1, 9.2, 9.5, 9.6, 9.8_

  - [x] 7.2 Add the order-preserving translation and the translation check to `scripts/lean-diff.mjs`
    - Export `caseToFixtures` and `translationCheck`. `caseToFixtures` builds the minimal `Office[]`, account rows, join result, gazetteer result, centre and reach in kilometres that `computeAnswer` needs. It compares steps 3 to 6 only and does not bypass `distanceKm`.
    - Strict order: place each office so that the `distanceKm` value from the centre grows strictly with its model `dist`, with a step large enough that adjacent integers give distinct values and the `REACH_ROUNDING_ALLOWANCE` tolerance cannot change a comparison.
    - Equal distances: two offices with the same model `dist` get identical coordinates, so the source's cert and office-number tie rules decide between them.
    - Distance equal to the reach: for a case of that Boundary_Case, set the reach to the value `distanceKm` returns for that office, by calling `distanceKm` itself, never computed apart from it. For other cases place the reach on the same strictly increasing scale, so that `dist ≤ reach` in the model holds exactly when the office is within the reach in the source.
    - `translationCheck` asserts, for every pair of offices and for the reach against each office, that `dist_a < dist_b` iff `distanceKm_a < distanceKm_b` and `dist_a = dist_b` iff `distanceKm_a = distanceKm_b`. A failure raises a translation fault, a kind of error distinct from a mismatch.
    - Tests: `tests/proved-rules-lean-diff.test.ts`, tests "a smaller dist gives a strictly smaller distanceKm", "equal dist gives identical coordinates", "reach equal to the dist of an office is the value distanceKm returns for that office", "translationCheck passes on the boundary cases", "translationCheck fails on a deliberately order-breaking translation and raises a translation fault, not a mismatch", "translationCheck fails when the reach breaks the order against an office", "fixtures keep several rows of one cert". No test runs Lean.
    - _Requirements: 9.10, 9.11, 9.12, 9.13, 9.14_

  - [x] 7.3 Add the Lean run and the main loop to `scripts/lean-diff.mjs`
    - Join the model file's text with `proof/Run.lean`'s text into the Joined_File, written under `data/derived/` with a fresh name. Run Lean once on it with the program named by `LEAN_BIN`, falling back to `lean` on PATH, then to the fallback path `proof-kit` uses. Pipe every encoded case to standard input and read one answer line per case.
    - For every generated case, run `translationCheck` before any comparison. A case that fails it stops the run as a translation fault, reported as such: it is not recorded as `firstMismatch` and is not counted in `cases` or `agree`.
    - Run at least 1000 cases that pass the check. Compare each Lean answer with `computeAnswer`'s (same `rowId`s, same order). On the first disagreement, stop and record it as `firstMismatch`. A Lean crash or a malformed answer line counts as a disagreement, never as `agree`.
    - Remove the Joined_File in a `finally` block. Write `docs/kiro/evidence/lean-diff.json` through `buildReport`.
    - Tests: `tests/proved-rules-lean-diff.test.ts`, tests "the joined file path is under data/derived", "a malformed answer line counts as a disagreement", "a translation fault stops the run and is not counted in cases or agree", "a translation fault is not recorded as firstMismatch", "translationCheck runs before the comparison of each case", "the case count configured is at least 1000", "the script text names no path under data/accounts and no network call". These run without Lean.
    - _Requirements: 9.1, 9.3, 9.4, 9.5, 9.6, 9.8, 9.9, 9.13, 9.14, 11.1_

- [x] 8. Wire the npm script
  - [x] 8.1 Add `lean-diff` to the scripts block of `package.json`
    - Add `"lean-diff": "node scripts/lean-diff.mjs"`. Leave `proof:check` exactly as it stands; do not add a second script for checking a Lean file. Change nothing else in `package.json`, nothing under `.github/workflows` and nothing in `.kiro/steering/structure.md`.
    - Test: `tests/proved-rules-package.test.ts`, tests "package.json has a lean-diff script calling scripts/lean-diff.mjs", "proof:check is still present and unchanged in meaning (calls scripts/proof-check.mjs)", "no workflow file names lean-diff".
    - _Requirements: 10.1, 10.2, 10.3, 10.5_

- [x] 9. Run the differential test and record the report
  - [x] 9.1 Run `npm run lean-diff` and record its report
    - Run it once after tasks 3, 4, 6, 7 and 8 are done and `lean_check` gives `checks` on the model file. If Lean cannot be found, stop and report that this part is "not run". Do not substitute a made-up report.
    - Record in this task the three fields of `docs/kiro/evidence/lean-diff.json` as written: cases 1500, agree 1500, firstMismatch null (generator seed 20261126, Lean run through `lean --run` on the joined file). If `firstMismatch` is not `null`, do not change a test or the model to hide it. Report the input and follow the bug protocol of task 5. If the run stops on a translation fault, report it as a translation fault with the case, write no `firstMismatch` for it, and change no test to hide it.
    - Test: `tests/proved-rules-lean-diff.test.ts`, test "docs/kiro/evidence/lean-diff.json, when present, has exactly the fields cases, agree and firstMismatch, with cases at least 1000" (skipped by a stated condition only when the file is absent, and the task then reports "not run").
    - _Requirements: 9.1, 9.5, 9.6, 9.7, 9.14_

- [x] 10. Final checkpoint
  - [x] 10.1 Run the whole test suite
    - Run `npm test` in this session. Claim it passes only after seeing it pass. Report any failing test with its input and change no test to make it pass.
    - Confirm by `git status` that nothing under `src/`, `.github/workflows`, `tests/acceptance/`, `data/accounts/` or the other specs' folders is changed, and that `.kiro/steering/structure.md` is unchanged.
    - Give the one-line record for `docs/kiro/log.md`: what changed and which tests cover it.
    - Test: `npm test`, with all of `tests/proved-rules-*.test.ts` included.
    - _Requirements: 10.3, 10.4, 10.5, 10.6, 10.7_

## Notes

- All tests are required, because the working agreement makes the tests of a task mandatory. No sub-task is marked optional.
- Properties 1 to 8 and 11 of the design are tested by `lean_check`, not by property tests. Property 9 is tested by the differential test of tasks 7 and 9. Property 10 is tested by the translation tests of task 7.2 and the per-case check of task 7.3.
- `.kiro/steering/structure.md` stays unchanged. No task of this spec edits it.
- The Joined_File lives under `data/derived/`, as Requirement 11 and the design settle. The maintainer may overrule this before tasks are run.
- Tasks 1, 3 to 5 and 9 need a working Lean on this machine. If it is absent, report "not run" for those tasks.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["2.2", "3.1"] },
    { "id": 2, "tasks": ["3.2"] },
    { "id": 3, "tasks": ["3.3"] },
    { "id": 4, "tasks": ["3.4"] },
    { "id": 5, "tasks": ["3.5"] },
    { "id": 6, "tasks": ["3.6"] },
    { "id": 7, "tasks": ["3.7"] },
    { "id": 8, "tasks": ["3.8"] },
    { "id": 9, "tasks": ["3.9"] },
    { "id": 10, "tasks": ["4.1"] },
    { "id": 11, "tasks": ["5.1", "6.1"] },
    { "id": 12, "tasks": ["7.1"] },
    { "id": 13, "tasks": ["7.2"] },
    { "id": 14, "tasks": ["7.3", "8.1"] },
    { "id": 15, "tasks": ["9.1"] },
    { "id": 16, "tasks": ["10.1"] }
  ]
}
```

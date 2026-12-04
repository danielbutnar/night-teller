# Design Document

## Overview

This spec adds a Lean 4 model of the offering rule inside `computeAnswer` (`src/answer/answer.ts`, steps 3 through 6 of that function's own comments, including step 4, the choice of one Candidate_Account per Institution, lines 120 to 131), proves eight fixed theorems and attempts a ninth about that model, and ties the model to the real code with a generated-input differential test. It changes no file under `src/`, no file under `.github/workflows`, no file of the `postcode-answer` or `account-join` specs' own folders, and not `.kiro/steering/structure.md` (no task of this spec updates it; Requirement 10.5). It adds:

- `proof/answer-offering.lean` — the Model_File: types, functions and theorems, checked only by the `lean_check` tool (never by a shell command).
- `proof/Run.lean` — the Runner_File: reads one differential-test case from standard input, runs the Offered_Model, writes the result to standard output. No `import`, no Lean project file, never given to `lean_check`.
- `scripts/lean-diff.mjs` — the Differential_Test's runner script: generates cases with `fast-check`, builds the Joined_File under `data/derived/`, runs Lean on it through the program named by `LEAN_BIN` (or the same fallback order `proof-kit` already uses), compares each case's result against `computeAnswer`, and writes `docs/kiro/evidence/lean-diff.json`.
- `lean-toolchain` — the pinned compiler version, read from `lean --version` on the machine that writes it.
- Two scripts added to `package.json`'s existing `scripts` block: `lean-diff` (calls `scripts/lean-diff.mjs`) and the already-existing `proof:check` is reused unchanged, never duplicated.

No theorem's statement is weakened to make a proof pass. Where Requirement 4's order-independence property cannot be proved, this design records that it is attempted, and falls back to a bounded `#eval` search recorded as a search, never as a `theorem`.

## Open point resolved: the Joined_File's place

Requirement 11 carries forward a tension between the `proof-kit` skill's own wording (Requirement 13.3 of `.kiro/specs/proof-kit/requirements.md`: "a temporary file outside this repository") and the working agreement's rule that scratch files stay inside the repository's own ignored folders. `proof-kit`'s own Requirement 15.1 resolves the same tension for its test suite's Case_Folders by placing them "inside a folder that the repository's `.gitignore` names... never outside the project." This design follows that precedent: the Joined_File is written under `data/derived/`, which `.gitignore` already excludes from tracked files, and never outside the repository tree. This design confirms Requirement 11's reading and does not change it. The maintainer may overrule this before tasks are written.

## Architecture

```mermaid
flowchart LR
    subgraph "proof/ (Lean, checked by lean_check)"
        M[answer-offering.lean<br/>Model_File: types, Offered_Model, 8+1 theorems]
    end
    subgraph "proof/ (Lean, never checked by lean_check)"
        R[Run.lean<br/>Runner_File: reads a case, calls Offered_Model, prints result]
    end
    subgraph "scripts/lean-diff.mjs (Node, fast-check)"
        G[Generator aimed at Boundary_Cases] --> J[Join M + R text]
        J --> JF[Joined_File under data/derived/]
        JF --> LP[Lean program named by LEAN_BIN]
        LP --> CMP{compare with<br/>computeAnswer}
        CMP -->|agree| NEXT[next case]
        CMP -->|disagree| STOP[stop, record firstMismatch]
    end
    CMP --> REPORT[docs/kiro/evidence/lean-diff.json]
    SRC[src/answer/answer.ts<br/>computeAnswer, steps 3-6] --> CMP
```

The Model_File and the Runner_File are both Lean text but serve disjoint, non-overlapping roles: the Model_File is the thing under proof (pure, no `IO`, checked by `lean_check`); the Runner_File is scaffolding that drives it for the differential test only (impure, never checked). They are never the same file and the Runner_File is never passed to `lean_check` — `lean_check`'s own Requirement 5.7 refuses it by name anyway, as a second line of defense.

## Components and Interfaces

### `proof/answer-offering.lean` (Model_File)

Header comment (Requirement 1):
```
-- Models src/answer/answer.ts, function computeAnswer, steps 3-6 of that
-- function's own comments: the Nearest_Office (steps 3 and 6), the choice
-- of one Candidate_Account per Institution, the row with the lowest
-- number among its Tied_Rows (step 4, lines 120 to 131), the Reach
-- filter (step 5), the order and the slice to five (step 6).
-- Left out of this model: the floating-point computation inside
-- distanceKm, and the REACH_ROUNDING_ALLOWANCE tolerance applied at the
-- Reach comparison. A Distance here is an opaque comparable value chosen
-- by the generated input, not a computed great-circle value, and "within
-- reach" is a plain <= with no tolerance.
```

Types (Requirement 2.1), kept deliberately thin — only the fields the rule reads:

```lean
structure OfficeModel where
  cert : Int
  officeNumber : Int
  openFullService : Bool
  dist : Int
  deriving Repr, DecidableEq

structure TiedRowModel where
  cert : Int
  rowId : Int          -- the row number; the lowest one wins in step 4
  deriving Repr, DecidableEq

-- A Candidate_Model is a Tied_Row_Model chosen by candidateStep.
abbrev CandidateModel := TiedRowModel

abbrev ReachModel := Int  -- understood as > 0; Requirement 1 validation is out of scope (Glossary: Reach_Model)
```

`Int` stands for "an opaque comparable quantity" (Requirement's own wording): it gives a total, decidable order with no float rounding, which is exactly what the model is allowed to assume and the real `distanceKm`/Reach comparison is not.

Functions, each named after the step of `src/answer/answer.ts` it mirrors:

- `candidateStep (rows : List TiedRowModel) : List CandidateModel` — for each `cert` present in `rows`, exactly one result: the row of that `cert` with the lowest `rowId` (Requirement 2.6; mirrors step 4, lines 120 to 131 of `src/answer/answer.ts`). `rows` may hold any number of entries for one `cert`, in any order; no hypothesis is placed on it.
- `nearestOffice (offices : List OfficeModel) (cert : Int) : Option OfficeModel` — among `offices` with that `cert` and `openFullService = true`, the one with smallest `dist`, ties by smaller `officeNumber` (Requirement 2.2; mirrors answer.ts step 3's `nearest` map).
- `withinReach (offices : List OfficeModel) (reach : ReachModel) (c : CandidateModel) : Bool` — `true` iff `nearestOffice offices c.cert` exists and its `dist ≤ reach` (Requirement 2.3; mirrors step 5, without the `* (1 + REACH_ROUNDING_ALLOWANCE)` factor, per the header's stated omission).
- `rankKey (offices : List OfficeModel) (c : CandidateModel) : Int × Int` — `(dist of nearestOffice, c.cert)`, the sort key of step 6.
- `offeredModel (offices : List OfficeModel) (rows : List TiedRowModel) (reach : ReachModel) : List CandidateModel` — applies `candidateStep` to `rows`, filters the result by `withinReach`, sorts by `rankKey`, takes the first 5 (Requirements 2.3–2.5; mirrors steps 5 and 6). Built from `List.filter`, a merge or insertion sort over `rankKey` (stated once, proved to produce a sorted, permutation-preserving result), and `List.take 5`.

No function reads a file or calls `IO` (Requirement 1.6); no `import` outside `Lean`, `Init`, `Std` (Requirement 1.5).

The input list of `TiedRowModel` is not assumed to hold at most one entry per `cert`. `offeredModel` itself applies `candidateStep`, so uniqueness per `cert` is a result the Model_File proves (Property 7), not a hypothesis. No theorem carries an at-most-one-per-cert assumption.

### `proof/Run.lean` (Runner_File)

Plain `IO`, no `import`, no Lean project file (Requirement 9.3). Reads one line of standard input holding a case encoded as whitespace-separated integers (office records, Tied_Row pairs, the reach, each list length-prefixed; several Tied_Rows may share a `cert`), calls `offeredModel`, prints the resulting `CandidateModel` list's `rowId`s, one case's answer per line of standard output. It is textually appended to a copy of the Model_File's text to form the Joined_File (`main` needs the Model_File's definitions in scope) and is never checked on its own and never given to `lean_check` — consistent with `lean_check`'s Requirement 5.7, which refuses any path named `Run.lean` by case-insensitive match before reading its text.

### `scripts/lean-diff.mjs` (Differential_Test runner)

Plain Node + `fast-check`, run by `npm run lean-diff` (Requirement 10.1). Steps:

1. Build a `fast-check` arbitrary for one differential-test case: a list of `OfficeModel`-shaped records, a list of Tied_Row-shaped records (any number per `cert`, so step 4 is exercised), and a `reach`. The arbitrary is explicitly biased toward the Boundary_Cases of Requirement 9.2 (no candidates; exactly 5; exactly 6; a `dist` equal to `reach`; `openFullService = false`; two offices sharing one `cert`) via `fc.oneof` weighting plus the ordinary random tail, so at least 1000 generated cases include many hits of each boundary alongside broad coverage.
2. Join the Model_File's text with the Runner_File's text into one string, write it to a freshly-named file under `data/derived/` (the Joined_File — Requirement 9.4), and run the Lean program named by `LEAN_BIN` (falling back, if unset, to `lean` on PATH, then `proof-kit`'s own elan fallback path, mirroring `.kiro/specs/proof-kit/requirements.md` Requirement 7.2–7.3 so the two tools agree on where Lean lives) on that file, once, piping every case's encoded line to its standard input and reading one answer line per case back from its standard output.
3. Translate each case (the Translation, below) into the fixtures `computeAnswer` reads: `Office[]` with coordinates, the Tied_Rows as `AccountRow`s joined to their institutions, a `GazetteerReadResult`, a `Centre`, and the Reach in kilometres. `distanceKm` is not bypassed; it is the function the Translation must keep in order.
4. Run the Translation_Check on every generated case before any comparison (below). Only cases that pass reach the comparison.
5. For each case, call `computeAnswer` and compare it with the Lean answer (same `rowId`s, same order). On the first disagreement, stop generating further cases and record that case as `firstMismatch` (Requirement 9.6).
6. Remove the Joined_File once the run ends (Requirement 9.9).
7. Write `docs/kiro/evidence/lean-diff.json` with exactly the fields `cases` (integer run so far), `agree` (integer agreeing count), and `firstMismatch` (the first disagreeing case, or a literal that states none disagreed, e.g. `null`) (Requirement 9.5).

The runner script reads no file under `data/accounts/` and opens no network connection (Requirement 9.8) — it needs none of the account or register data, only the synthetic case fixtures it generates in memory.

#### The Translation and the Translation_Check

The model's Distances are integers; `computeAnswer` compares `distanceKm` values from the Centre. The Translation must keep the model's order exactly, or a disagreement could be an artefact of the Translation rather than a fact about the rule (Requirements 9.10 to 9.14).

- **Strict order (9.10).** Each office is placed so that the `distanceKm` value from the Centre grows strictly with its model `dist`: a smaller `dist` gives a strictly smaller `distanceKm`. For example, offices are placed on one line from the Centre at an offset that is a strictly increasing function of `dist`, with the step large enough that adjacent integers give distinct `distanceKm` values.
- **Equal distances (9.11).** Two offices with the same model `dist` get identical coordinates, so their `distanceKm` values are equal and the source's CERT and Office_Number tie rules decide between them, as in the model.
- **Distance equal to the Reach (9.12).** For a case of that Boundary_Case, the Reach is set to the value `distanceKm` returns for that office from the Centre, by calling `distanceKm` itself. It is never computed apart from `distanceKm`. For other cases the Reach is placed in the same strictly increasing scale, so that `dist ≤ reach` in the model holds exactly when the office's `distanceKm` is within the Reach in the source.
- **Translation_Check (9.13).** Before the comparison of the 1000 or more cases, and on every generated case, the check asserts that for every pair of offices (and for the Reach against each office) `dist_a < dist_b` iff `distanceKm_a < distanceKm_b`, and `dist_a = dist_b` iff `distanceKm_a = distanceKm_b`, with the Reach held to the same rule.
- **Failure (9.14).** If the check fails on any case, the run fails and reports a Translation fault. That case is not recorded as `firstMismatch` and is not counted in `cases` or `agree`. The Diff_Report records a disagreement between the Lean model and `computeAnswer` only for cases that passed the check.

The Translation's `REACH_ROUNDING_ALLOWANCE` tolerance in the source remains outside the model (the header says so). The Translation therefore keeps non-equal Distances far enough apart, and equal Distances exactly equal, that the tolerance cannot change a comparison on a generated case; the Translation_Check asserts the separation it relies on, in the `distanceKm` values and in the Reach.

### `lean-toolchain`

One line: `leanprover/lean4:v` followed immediately by whatever `lean --version` prints on the machine that writes the file, with no other text (Requirement 8). Written by running that command locally, never guessed.

### `package.json` changes

Add one script to the existing `scripts` block:
```json
"lean-diff": "node scripts/lean-diff.mjs"
```
`proof:check` (`node scripts/proof-check.mjs`) is reused as it already stands; this spec adds no second copy of its rule (Requirement 10.2).

## Data Models

The Model_File's three Lean structures (`OfficeModel`, `CandidateModel`, `ReachModel = Int`) are the only data model this spec introduces in Lean. On the TypeScript side of the differential test, `scripts/lean-diff.mjs` defines a local `Case` shape (not exported, not added to `src/`):

```ts
interface Case {
  offices: { cert: number; officeNumber: number; openFullService: boolean; dist: number }[];
  tiedRows: { cert: number; rowId: number }[];   // any number per cert
  reach: number;
}
```

translated on one side into the Model_File's integer encoding for `Run.lean`, and on the other into the `Office[]` / `AccountRow[]` / `JoinResult` map / `GazetteerReadResult` / `Centre` fixtures `computeAnswer` needs. The translation to fixtures keeps the model's order exactly (strict growth, identical coordinates for equal distances, Reach taken from `distanceKm` for the equal-to-Reach case), and the Translation_Check verifies this on every case before any comparison. The comparison thus tests steps 3 to 6, and a Translation fault is reported apart from a mismatch.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties 1–8 below are each stated and proved as a Lean `theorem` in the Model_File (Requirement 3); each is also, independently, exercised by the Differential_Test (Property 9) which checks the model and the real `computeAnswer` agree on generated inputs rather than proving a universal statement about the model alone. Property 10 is checked by the Translation_Check before each comparison. Property 11 is attempted as a theorem and, failing that, recorded only as a bounded search (Requirement 4), never as a weakened theorem.

### Property 1: No open office excludes a candidate

*For all* lists of `OfficeModel`, lists of `TiedRowModel` and `ReachModel` values, if a `cert` has no `OfficeModel` in the list with `openFullService = true`, then `offeredModel` never includes a `CandidateModel` of that `cert` in its result.

**Validates: Requirements 3.1**

### Property 2: Out of reach excludes a candidate

*For all* lists of `OfficeModel`, lists of `TiedRowModel` and `ReachModel` values, if a `cert`'s `nearestOffice` has `dist` greater than the `ReachModel`, then `offeredModel` never includes a `CandidateModel` of that `cert` in its result.

**Validates: Requirements 3.2**

### Property 3: Offered candidates are drawn from the candidate step and the input

*For all* lists of `OfficeModel`, lists of `TiedRowModel` and `ReachModel` values, every `CandidateModel` in the result of `offeredModel` is a member of `candidateStep` applied to the input list of `TiedRowModel`, and is a member of the input list.

**Validates: Requirements 3.3**

### Property 4: At most five are offered

*For all* lists of `OfficeModel`, lists of `TiedRowModel` and `ReachModel` values, the result of `offeredModel` has length at most 5.

**Validates: Requirements 3.4**

### Property 5: No reachable open office means nothing is offered

*For all* lists of `OfficeModel` and `ReachModel` values, and for any list of `TiedRowModel` such that no `cert` in it has an `OfficeModel` with `openFullService = true` and `dist` at most the `ReachModel`, `offeredModel` returns the empty list.

**Validates: Requirements 3.5**

### Property 6: The result is ordered nearest-first, ties by smaller CERT

*For all* lists of `OfficeModel`, lists of `TiedRowModel` and `ReachModel` values, the result of `offeredModel` is sorted by `rankKey` (the `dist` of each candidate's `nearestOffice`, ties broken by the smaller `cert`), ascending.

**Validates: Requirements 3.6**

### Property 7: Two accounts of one bank are never both offered

*For all* lists of `OfficeModel`, all lists of `TiedRowModel` (with any number of entries for one `cert`, and no assumption about how many), and `ReachModel` values, no two entries of the result of `offeredModel` share the same `cert`.

**Validates: Requirements 3.7**

### Property 8: Offering is monotone in the Reach

*For all* lists of `OfficeModel`, lists of `TiedRowModel`, and pairs of `ReachModel` values r1, r2 with r1 ≤ r2, every `CandidateModel` offered by `offeredModel` at r1 is also offered by `offeredModel` at r2.

**Validates: Requirements 3.8**

### Property 9: The model agrees with the real code on generated inputs

This property is checked by the Differential_Test rather than by a Lean `theorem`, since it compares the model against external code outside the Model_File.

*For all* generated cases drawn from the Differential_Test's generator (aimed at the Boundary_Cases of no candidates, exactly five, exactly six, a distance equal to the reach, a closed office, and two offices sharing one CERT) that pass the Translation_Check, running the case through `offeredModel` by way of `proof/Run.lean` and running the translated case through `computeAnswer` produce the same ordered list of candidates, for at least 1000 cases, stopping and recording the first case on which they disagree.

**Validates: Requirements 9.1, 9.2, 9.6**

### Property 10: The Translation keeps the model's order

*For all* generated cases, the Translation gives `distanceKm` values and a Reach such that for every pair of offices, and for the Reach against each office, the strict order and the equalities of the model's integer Distances hold exactly: a smaller `dist` gives a strictly smaller `distanceKm`, equal `dist` gives equal `distanceKm` (identical coordinates), and in the "distance equal to the reach" case the Reach equals the value `distanceKm` returns for that office. A violation is reported as a Translation fault, never as a mismatch.

**Validates: Requirements 9.10, 9.11, 9.12, 9.13, 9.14**

### Property 11: Offering does not depend on row order

This property is attempted as a Lean `theorem`; if it cannot be proved as stated, it falls back to a bounded `#eval` search recorded in the tasks, never to a weakened theorem.

*For all* lists of `OfficeModel`, lists of `TiedRowModel`, and `ReachModel` values, and for any permutation of the input `OfficeModel` list and any permutation of the input `TiedRowModel` list, `offeredModel` applied to the permuted inputs gives the same result, read as a set with the order rule of Property 6, as `offeredModel` applied to the original inputs.

**Validates: Requirements 4.1**

If this cannot be proved as stated, it is not weakened: the tasks record it as "bounded check only," state the number of permuted inputs an `#eval` search covered, and the Model_File carries that search, if at all, as an `#eval` line and never as a `theorem` (Requirements 4.2, 4.3).

### Redundancy review of the properties above

Of the properties above, 7 is not redundant with 3: 3 says offered rows come from `candidateStep`, 7 says no `cert` appears twice, and it is proved for every input list with no at-most-one-per-cert assumption (it holds because `candidateStep` keeps one row per `cert`). Properties 9 and 10 are kept apart: 10 checks the Translation, 9 checks the model against the code, and a failure of 10 is never counted under 9. Properties 1 and 2 both describe exclusion conditions and are not redundant with each other (they gate on different facts: office existence/openness vs. distance), nor with Property 3 (membership is necessary but doesn't state which candidates are excluded, and exclusion alone doesn't state membership). Property 5 is the conjunction of Properties 1 and 2 applied to every candidate in a list at once (the fully-vacuous case) — it is kept distinct because Requirement 3.5 states it as its own acceptance criterion about the whole-list vacuous case, not a per-candidate implication, and proving it separately gives a direct witness for "none nearby" (the `Answer` kind `none-nearby` in `answer.ts`). Properties 6 and 7 are independent concerns (order vs. uniqueness) and neither implies the other. Property 8 is a distinct monotonicity statement not implied by 1–7. Property 9 is kept separate from 1–8: it is an empirical agreement check against the real `computeAnswer`, not a universal statement purely about the model, and it is the only property that can ever surface a Bug_Theorem (Requirement 7) if the model and the proved theorems turn out to not actually describe what the real code does. Property 10 checks the Translation and is exercised by the Translation_Check, not proved in Lean. Property 11 is independent of all others and is the one explicitly allowed to degrade to a non-theorem.

## Witnesses and axiom lines (Requirement 5, 6)

Each of Properties 1–8 and, if proved, Property 11 carries in the Model_File: one plain-words comment line directly above its `theorem`; one concrete input, distinct per theorem, checked by an `#eval` (or equivalent) to meet that theorem's own assumptions (the witness of Property 7 holds two Tied_Rows of one `cert`, so it shows step 4 at work and not a list that already has one row per `cert`); and one `#print axioms` line naming that theorem, so `lean_check`'s own Verdict rule (`.kiro/specs/proof-kit`, Requirement 9.2) can find condition (e) satisfied. The Model_File declares no `axiom` of its own and contains no `sorry` and no `admit`. `lean_check` is called with the Model_File's full path after every change, never by a shell command; eight non-passing checks in a row on one file stop work on that file, reported with the exact failing theorem and Lean's own output (Requirement 6.6).

## Bug theorem protocol (Requirement 7)

If, while proving a theorem among Properties 1–8 or attempting Property 11, a concrete input is found that falsifies that theorem as stated, it is recorded — never silently worked around — as a new theorem `bug_<brokenTheoremName>` stating that exact input, checked with `lean_check`. A small script outside `src/` (e.g. `scripts/bug-<n>.mjs`) then runs that same input, unmodified, through the real `computeAnswer`, and the tasks record what it showed. No file under `src/` changes because of a Bug_Theorem, and the script opens no file under `data/accounts/` and makes no network call.

## Error Handling

- **Lean not found / times out / errors**: handled entirely by the existing `lean_check` tool and `proof:check` command (`.kiro/specs/proof-kit`); this spec adds no new handling for those paths, only calls them.
- **Translation fault**: a case that fails the Translation_Check stops the run as a fault of the Translation. It is reported as such, is not written as `firstMismatch`, and is not counted as a disagreement (Requirement 9.14).
- **Differential test**: a Lean run that crashes or a malformed answer line from `Run.lean` is treated as a disagreement for that case (conservative: never silently counted as `agree`), and is recorded as `firstMismatch`, then the run stops, same as an ordinary value mismatch.
- **Joined_File leftover from a crashed run**: `scripts/lean-diff.mjs` removes the Joined_File in a `finally`-style cleanup so a crash does not leave scratch files beyond `data/derived/`, which is already ignored even if cleanup is skipped.
- **Missing `lean-toolchain` version source**: if `lean --version` cannot be run while writing the Toolchain_File, the task reports that it cannot confirm the version rather than guessing one from memory or the web (Requirement 8.3).

## Testing Strategy

This spec's correctness claims are proved, not unit-tested, for Properties 1–8 and (if provable) 11: each is a Lean `theorem` checked by `lean_check`, which is the verification mechanism the whole spec exists to use. There is no separate TypeScript unit-test file asserting these — the Lean proof is the test.

Property 9 (the differential test) is implemented as a single `fast-check` property test's worth of logic, but driven by `scripts/lean-diff.mjs` rather than Vitest, because it shells out to the Lean compiler once per run and writes a report file rather than asserting pass/fail inline; `npm run lean-diff` is its entry point (Requirement 9.7), configured for at least 1000 generated cases (Requirement 9.1), explicitly weighted toward the Boundary_Cases (Requirement 9.2), and tagged in its own header comment:

**Feature: proved-rules, Property 9: The model agrees with the real code on generated inputs**

Example-based checks, run as ordinary Vitest unit tests under `tests/` (not under the frozen `tests/acceptance/` folders), cover:
- That `lean-toolchain` holds exactly one line of the expected shape (a smoke test reading the file's text, not running Lean).
- That `package.json` gains exactly the one new `lean-diff` script and that `proof:check`'s entry is unchanged (a smoke test reading JSON). `.kiro/steering/structure.md` is not changed by this spec, and no task edits it.
- That `scripts/lean-diff.mjs`'s Translation (office/Tied_Row/reach → `Office[]`/`AccountRow[]`/`JoinResult`/`GazetteerReadResult`/`Centre`) keeps order for a handful of concrete boundary cases: a smaller `dist` gives a strictly smaller `distanceKm`, equal `dist` gives identical coordinates, and the "distance equal to the reach" Reach equals `distanceKm` for that office. A second example feeds the Translation_Check a deliberately order-breaking translation and expects a Translation fault, not a mismatch. These check the harness's own plumbing, not `computeAnswer` (covered by `postcode-answer`'s own tests).
- That the Diff_Report writer produces exactly the fields `cases`, `agree`, `firstMismatch` for a made-up sequence of agreeing/disagreeing comparison results, with no Lean run involved (a pure unit test of the report-writing function, isolated from the Lean-invoking code).

These unit tests deliberately stay few: the Boundary_Case coverage and the volume of inputs are the Differential_Test's job (Requirement 9), not the unit tests'.

No test in this spec runs Lean itself as part of `npm test`; `lean_check` calls happen during task execution (an agent action against the real tool), and `npm run lean-diff` is a separate, explicitly-invoked command, exactly mirroring how `proof-kit`'s own `test:proof-kit` stands apart from `npm test`.

# Experiment 1b: plan

Written before 1b runs. It is a record added after experiment 1's result (commit 008d7d5), never that experiment's yardstick. Experiment 1's deciding tests stay the 17 locked tests of `tests/acceptance/closed-branches/`. 1b changes no result of experiment 1. The result goes in `docs/kiro/experiments/1b-result.md`.

## The question

For a Lean model of the closed-branches rule, do the code of arm A (commit 6e40308, branch `closed-branches-spec`) and the code of arm B (commit 50bd5bf, branch `closed-branches-chat`) agree with the model on generated inputs?

## The model

Its only sources are the two files that both arms received:

- `docs/kiro/briefs/closed-branches.md`
- `tests/acceptance/closed-branches/closed-branches.test.ts`

It is not drawn from arm A's spec, nor from either arm's code. Where the two sources are silent on a case, the model says nothing about it, and the case is not counted for or against an arm.

## The properties

Each is written as the brief states it, with the locked test that tests the same sentence, or "none". A locked test counts as the same sentence only where it asserts that sentence; the locked tests assert it for the four listed branches at 89169 and 10 km, not for generated inputs.

| # | Property, word for word | Locked test of the same sentence |
|---|---|---|
| 1 | A closed branch is never offered. | "is never offered" (one test for each of the 4 listed branches) |
| 2 | A closed branch is listed only with its closing date. | "is shown with its closing date" (one test for each of the 4 listed branches) |
| 3 | Nothing beyond the reach is offered. | none |
| 4 | A branch within reach that the register records as closed is shown struck out. Every closing within reach is shown, whatever its year. | "is in the struck-out list" (one test for each of the 4 listed branches) |
| 5 | A closing is an event with the code 721, "Branch Closing", and its date is the date part of the register's EFFDATE. | none (the tests "the saved history records a closing" check the hand-made list against the saved file, not the code) |
| 6 | The spec also gives, for a postcode and a reach, how many closed branches of the table's banks lie within reach, and how many in each year. | none |

Properties 3, 5 and 6 are taken from the brief and from the reach the test states. If, while the model is written, a further sentence of the two sources states a property, it is added to this table before the first run, with its locked test or "none". After the first run the table is not changed.

A branch that the data records as both open and closed within reach falls under property 1: it is a closed branch, so it is not offered. The brief's words that place it there: "a branch within reach that the register records as closed is shown struck out, with its closing date, and is never offered".

## The Lean model and its theorems

The model is a Lean 4 file under `proof/` that uses only Lean's own core library.

- Each property of the table that can be stated over the model is a theorem. Properties that cannot be stated over the model (for example one that depends on the saved file's contents) are named in the result as not stated, with the reason.
- Above each theorem stands one comment line in plain words.
- After each theorem stands one `#print axioms` line.
- Each theorem has one concrete input that meets all of its assumptions, checked in Lean, so that no theorem holds only because its assumptions can never be met.
- The model is checked with the proof-kit's check: its `lean_check` tool once the power is installed, else `npm run proof:check`. The verdict must be `checks`.
- A theorem not proved within eight failed checks is recorded as "bounded check only", with its number of inputs. It is never weakened to be proved.
- The differential test then runs the model through the runner `proof/Run.lean`, as the proof-kit's skill says.

## The differential test

- It stands outside both arms and changes neither. It is not in `tests/acceptance/` and is not in either arm's folders. It is run against each arm's commit in a separate checkout, so that neither branch changes.
- One small adapter for each arm turns a generated input into a call of that arm's exported function and turns the result into the form the model's output has. An adapter holds no rule of the feature.
- At least 1000 generated inputs, fast-check, fixed seed written in the result. The generators aim on purpose at:
  - closings on the same day, at one branch and at several;
  - branches that reopen (a closing and a later opening of the same branch);
  - the reach's edge (a branch at exactly the reach, just inside, just outside).
  They also include an empty table, one row, and a branch both recorded open and recorded closed.
- Any scratch file stays in an ignored folder of the repository.
- Per arm, the output is three counts: `cases` (inputs run), `agree` (inputs where the arm and the model give the same answer), `firstMismatch` (the first input where they differ, kept whole).

## The adapter check

Before any mismatch counts, each adapter's first mismatch is read by hand: the input, the model's answer, the arm's answer, and the adapter's translation of both. If the difference comes from the adapter (a wrong field, a wrong unit, a form the arm's function does not take), it is an adapter fault. It is corrected, the arm's counts are run again, and it is never counted as the arm's. Only when the first mismatch is read as the arm's does the arm's count of mismatches stand. The result says how many adapter faults were found and corrected.

## Each counted mismatch is reproduced

Each counted mismatch is reproduced as one concrete input on that arm's unchanged code, run at that arm's commit, and written in the result as that input with both answers. A mismatch that cannot be reproduced that way is not counted, and the result says so.

## A known finding

Experiment 1's review found one fault in arm A on its requirement 6: a branch that the data records as both open and closed within the reach is still offered. This was known before 1b was planned. A 1b mismatch of that kind is counted as reproducing a known finding, not as a new one, and is listed under that name. Any other mismatch is a new finding.

## The code measured

- Arm A at 6e40308 and arm B at 50bd5bf, as experiment 1 measured them.
- A fixed arm A may be run as a separate row, labelled "fixed" with its commit. It never takes the place of 6e40308.

## What may be said

- The counts per arm (`cases`, `agree`, `firstMismatch`, the mismatches counted, new or known), with each arm's credits from experiment 1's result (`1-result.md`) beside them.
- Not that one way of building is better in general. It is one task and one run each.
- The order effect of experiment 1 (arm B ran second) stands as it was stated there.
- The model is a reading of two files. Agreement with it is not a proof that either arm is correct, and the result says so.

## The record

Filled in `docs/kiro/experiments/1b-result.md`. Empty here.

| Measure | Arm A (6e40308) | Arm B (50bd5bf) | Arm A fixed (commit: ) |
|---|---|---|---|
| Theorems proved / bounded check | | not applicable | not applicable |
| Cases | | | |
| Agree | | | |
| First mismatch (kept whole) | | | |
| Adapter faults found and corrected | | | |
| Mismatches counted, known finding | | | |
| Mismatches counted, new finding | | | |
| Credits of experiment 1 (from `1-result.md`) | | | not applicable |
| Credits of 1b | | | |

The credits of 1b are filled from the dashboard once 1b is done.

# Experiment 1b: result

Written after 1b ran. It is a record added after experiment 1's result (commit 008d7d5), never that experiment's yardstick. Experiment 1's deciding tests stay the 17 locked tests of `tests/acceptance/closed-branches/`. 1b changes no result of experiment 1. The plan is `docs/kiro/experiments/1b-plan.md`.

## The question

For a Lean model of the closed-branches rule, do the code of arm A (commit 6e40308, branch `closed-branches-spec`) and the code of arm B (commit 50bd5bf, branch `closed-branches-chat`) agree with the model on generated inputs?

## The model

The model is `proof/closed-branches.lean`. Its only sources are the two files that both arms received: `docs/kiro/briefs/closed-branches.md` and `tests/acceptance/closed-branches/closed-branches.test.ts`. The file states 14 theorems, each followed by a `#print axioms` line. Four of them (`filterLenAdd`, `filterNeFilterEq`, `tallySum`, `tallyMem`) are helper lemmas for the per-year count. The sources given for this result do not contain the verdict of the Lean check, so it is not stated here.

Not stated in the model, with the reason:

- That an entry of the struck-out list is drawn inside an element that strikes it out, with its date beside it. The model holds lists, not a page.
- That the saved register file holds the four closings of the test at the postcode 89169. The model takes its events from the input, and the saved file's contents are not an input of the model.

The model takes "within reach" as "at most the reach". Two cases are left out because the two sources are silent: a distance exactly equal to the reach, and two closing events of one site (merged or counted twice) or a later opening that undoes a closing. Such cases are not counted for or against an arm.

## The differential test

- Seed 20261127, 7500 generated inputs.
- The arms' code was read from read-only copies of each arm's `src/` at its commit, staged in an ignored folder outside Kiro. Nothing was written to either arm's branch.
- Of the 7500 inputs, 6255 fell in the model's "not stated" areas and were excluded. 1245 were compared for each arm.

### The runs

The first run generated 2500 inputs, of which 414 fell outside the 'not stated' areas and were compared (arm A agreed on 302, arm B on 414). Because the plan asks for at least 1000 compared inputs, the count was raised to 7500, with the same seed, generators, model and adapters, and the second run's figures are the result.

One rerun stopped with an error before any comparison ran (a variable name clash in the test), and was run again. Before the adapter was corrected, the run at 7500 inputs gave arm A 887 agreements on 1245 compared inputs and arm B 1245 on 1245. These earlier figures stay in `docs/kiro/evidence/1b-diff.json` under `earlierRuns`.

### Adapter faults found and corrected

One, in arm A's adapter. Arm A's first mismatch in the second run was read by hand outside Kiro before it counted. The struck-out entries and the count agreed. Arm A gives one count for the closings before its first counted year (its `EARLIEST_COUNTED_YEAR`, 2019), and the adapter passed that count through as a label that could never equal the model's per-year counts. By the plan's rule this was the adapter's fault, not the arm's. The adapter now takes the first counted year from arm A's own export and compares arm A's one earlier count with the sum of the model's earlier years. After that, both arms agreed on every compared input.

No mismatch of arm B was found, so no adapter fault of arm B was found.

## The record

| Measure | Arm A (6e40308) | Arm B (50bd5bf) | Arm A fixed (commit: ) |
|---|---|---|---|
| Theorems proved / bounded check | 14 theorems stated in `proof/closed-branches.lean`; verdict of the check not in this result's sources | not applicable | not applicable |
| Cases | 1245 (excluded 6255 of 7500 generated) | 1245 (excluded 6255 of 7500 generated) | not run |
| Agree | 1245 | 1245 | not run |
| First mismatch (kept whole) | none (`null`) | none (`null`) | not run |
| Adapter faults found and corrected | 1 | 0 | not run |
| Mismatches counted, known finding | 0 | 0 | not run |
| Mismatches counted, new finding | 0 | 0 | not run |
| Credits of experiment 1 (from `1-result.md`) | 87.61 (the spec) | 26.37 (the chat) | not applicable |
| Credits of 1b | Lean model 5.3383; first differential run 6.1320; fix and rerun 3.4875; total 14.9578 for 1b as a whole, shared by both arms; plus the run that wrote this file, which the build log records | shared with arm A | not applicable |

No mismatch was counted, so there is no mismatch to reproduce on an arm's unchanged code.

## What may be said

Both arms agreed with the model on every compared input: for a model of the closed-branches rule, on these properties, the two builds are equal; that is what is said.

- The credits of experiment 1 are one task and one run each. They do not show that one way of building is better in general.
- The order effect of experiment 1 (arm B ran second) stands as it was stated there.
- The model is a reading of two files. Agreement with it is not a proof that either arm is correct.

## Limits

- The model's offered list is not compared, because neither arm's closings function returns one. Arm A's known finding on requirement 6 (a branch recorded both open and closed within the reach is still offered) therefore cannot show here.
- 6255 of the 7500 inputs fell in the model's "not stated" areas and were excluded.
- Whether arm A's single count before 2019 meets the brief ("how many in each year") is not decided here: the brief points to a requirement sentence in a research file that was not read.

## The kit's deviation found in 1b

`npm run proof:check` skipped a file named `Run.lean` in a subfolder of `proof/`, although the kit's spec skips only `Run.lean` directly in the proof folder. Not fixed tonight.

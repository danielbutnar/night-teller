# Experiment 8, result: the proof kit against the spec's own property tests

Written from 8-plan.md, whichever way it came out. Every figure comes from the numbers recorded outside Kiro as a hand step, or from `proof/answer-offering.lean`, `docs/kiro/evidence/lean-diff.json` and `.kiro/specs/proved-rules/tasks.md`. A cell with no source stays empty. Every sentence here about a proof is about a proof for a model, not about the real function.

The guard's path rule was not run: not run tonight: ring 3 was replaced by experiment 1b.

## What was run

- The check on the check was a hand step done outside Kiro: uncommitted hand edits of `src/answer/answer.ts` line 137 in the lane's folder, each undone with `git checkout` of that file and of `lean-diff.json`. Nothing was committed, merged or pushed. Base commit f59e6fa.
- Prediction, written before any run: fault A gives 0 mismatches because the allowance absorbs equality. It came out so.
- Fault A, the planned fault: line 137 `n.km > reach * (1 + REACH_ROUNDING_ALLOWANCE)` became `n.km >= reach * (1 + REACH_ROUNDING_ALLOWANCE)`.
  - `npm run lean-diff`: cases 1500, agree 1500, firstMismatch null.
  - The ten `tests/answer-*.property.test.ts` files (13 tests): all 13 pass.
- Fault B, added after fault A because neither way could find A: line 137 became `n.km >= reach`. This is the plan's "less than" in place of "within", without the allowance. It is not the plan's planned fault.
  - `npm run lean-diff`: cases 1, agree 0, firstMismatch at reach 3 with offices of certs 7, 6, 1 and 8 at model distance 3 and cert 4 at distance 2. The model offered rows [42, 3, 97, 92, 5]. The code offered [42]. Exit code 1.
  - The property tests: 1 of 13 fail, `tests/answer-nearest.property.test.ts`, Property 13, "every listed account is within the Reach, and every unlisted in-reach candidate ranks after every listed one". The other 12 pass.
- With no fault: `npm run lean-diff` gives cases 1500, agree 1500, firstMismatch null.
- The model file `proof/answer-offering.lean` holds 8 theorems, each with a `#print axioms` line, and one bounded check (order independence). For a model, the 8 theorems are proved with no `sorry` and no axiom of the project's own. Task 5 of the proved-rules spec records "none found": no `bug_` theorem was made.
- How the model was checked: `lean_check` through Kiro's command line on small files. On the 793-line model file Kiro returned "Tool 'lean_check' does not exist on server 'power-proof-kit-lean-check'", while the server, called by hand, answered correctly in 16.9 s. From then on the model was checked with `npm run proof:check`, the same code. The cause, a per-call time limit in Kiro, is not confirmed.

## The record

Codebase of every row: this project. The base commit of the hand check is f59e6fa. The commit of the plan is not among the numbers given, so it is not entered.

The properties are the plan's eight sentences. The kit writes sentence 4 as two theorems (`offeredAtMostFive`, `offeredCertsDistinct`). Sentence 8 is a bounded check only in the file: no theorem claims it, and the file's search covered 62784 permuted inputs (2304 and 60480), all agreeing as sets (tasks.md, task 4.1).

| | Codebase | Functions | Properties | Proved | Bounded check | Edge cases found | Partial or observation | Lean theorems | Test cases |
|---|---|---|---|---|---|---|---|---|---|
| Offering rule, the spec's tests | this project | the offering rule (`computeAnswer`, step 5) | 8 | 0 | 7 | 0 | | not applicable | |
| Offering rule, the kit | this project | the offering rule, as a model | 8 | 7, for a model | 1 | 0 | 0 | 8 | 0 |
| Guard's path rule, the spec's tests | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not applicable | not run tonight: ring 3 was replaced by experiment 1b |
| Guard's path rule, the kit | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b | not run tonight: ring 3 was replaced by experiment 1b |
| Postcode-answer criteria as Lean statements (a record, set against nothing) | | | | | | | | | 0 |

Notes on the offering rule's rows:

- The tests' way: sentences 1, 2, 3, 4, 6, 7 and 8 each have a property test in the plan's table; the 7 are entered as bounded checks. Sentence 5 has none in the plan's table (the plan says Property 10 does not test it), so it is entered in no column. The re-reading of `tests/` that the plan asks for before the run is not among the numbers given, so it is not recorded here. The number of test cases is left empty: the sum of the runs is not among the numbers given.
- The kit's way: "Proved" is for a model. The model leaves out the floating-point computation of `distanceKm` and the `REACH_ROUNDING_ALLOWANCE` tolerance (header of the model file). A theorem for a model says nothing of what the allowance does at the edge.
- Edge cases found: 0 for both ways. There is no case that the property tests had not met, so the plan's sentence 3 applies, not an edge. No `bug_` theorem exists, so no kit edge case is counted.
- The criteria record: no figure was given for it, so its cells are empty. The 0 in the last column is the plan's own.

| Measure | Offering rule | Guard's path rule |
|---|---|---|
| Planted fault seen by the spec's tests | Planned fault A: no (13 of 13 pass). Added fault B: yes, 1 of 13 fail, `tests/answer-nearest.property.test.ts`, Property 13 | not run tonight: ring 3 was replaced by experiment 1b |
| Planted fault seen by the kit | Planned fault A: no (`npm run lean-diff`: cases 1500, agree 1500, firstMismatch null). Added fault B: yes, by the differential test (cases 1, agree 0, firstMismatch at reach 3; model [42, 3, 97, 92, 5], code [42]; exit code 1). The theorems, for a model, do not read the code and were not rerun on it | not run tonight: ring 3 was replaced by experiment 1b |
| File 1 (false axiom) refused by the kit | Yes. Plain `lean`: exit 0, no output. `lean_check`: "does not check", reasons (c) the file declares an axiom at line 1 and (e) no `#print axioms` line | not run tonight: ring 3 was replaced by experiment 1b |
| File 2 (`sorry`) refused by the kit | Yes. Plain `lean`: exit 0, warning "declaration uses sorry" and `sorryAx`. `lean_check`: "does not check", reason (b) the file uses `sorry` | not run tonight: ring 3 was replaced by experiment 1b |
| File 3 (clean, no `#print axioms`): the kit's verdict | "incomplete", reason (e), as the plan expected. Plain `lean`: exit 0, no output | not run tonight: ring 3 was replaced by experiment 1b |

The three files were written by hand in a throwaway project outside the repository and each was checked with plain `lean` (exit code) and with the `lean_check` tool of the proof-kit power through Kiro's command line. They do not depend on either function. Plain `lean` accepted files 1 and 2; only the kit's verdict read their text.

Faults seen, of the two in the plan: the guard's fault was not run, so only the offering rule's fault can be counted. The planned fault A was seen by neither way. Fault B was seen by both ways, which is counted once for each.

## What counts as a difference

- Between the two ways, for the offering rule: none. Fault A was seen by neither way. Fault B was seen by both. No edge case was found by one way and not by the other.
- Between the number of properties, proved and runs: reported, not judged. The tests' way has a property test for 7 of the 8 sentences. The kit has a theorem for a model for 7 and a bounded check for 1. The two ways do not count in the same unit.
- Between a model and the real code: none found. No `bug_` theorem exists. The differential test agreed on 1500 of 1500 cases with no fault, which is the model against the code on generated cases, not a proof about the code.
- The planted fault A is a change the model cannot show, since the model has no allowance and the differential test compares the model with the code only on generated cases. That test found no mismatch on A.
- The criteria record gives no difference, and no input was given that breaks one of its theorems.

## What is done with the result

The kit found nothing that the property tests missed on the offering rule, and the tests found nothing that the kit missed on it. The kit refused files 2 and 1 where plain `lean` accepted them, and gave "incomplete" for file 3. No claim goes beyond one function and two faults on it, one of which was added after the plan. They do not measure the kit on other code.

## The credits

The slots of the plan are left as they stand, for the owner:

- Credits set for this experiment: ______
- Credits used, offering rule: ______
- Credits used, guard's path rule: ______

Kiro credits recorded for the proved-rules spec and its tasks: 12.3959, 8.3875, 4.8866, 18.6501, 5.6202, 1.2634, 8.7157 and 14.3503, total 74.2726.

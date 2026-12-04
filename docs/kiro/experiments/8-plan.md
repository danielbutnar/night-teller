# Experiment 8: the proof kit against the spec's own property tests

Written before anything runs. It is committed before the first run; the commit's time is the proof that this plan came first. Every commit, branch and merge is the owner's. The result goes in `docs/kiro/experiments/8-result.md`, written whichever way it comes out.

## The question

For the offering rule now, and for the guard's path rule later: what does the proof kit find on the same code that the spec's own property tests do not, and the reverse?

## The two ways compared, on the same code

- The spec's own property tests as they stand, with their numbers of runs. Nothing is added to them or changed in them.
- The proof kit (the plugin `proof-kit`: its skill `prove-in-lean` and its tool `lean_check`), used as that skill describes: a model, theorems, `lean_check`, and a comparison of the model with the real function.

Beside them, as a record that is set against nothing: the acceptance criteria of postcode-answer as Lean statements, written after Kiro's own Analyze Requirements has run on that spec (it has: build log, 2026-12-02, commit fb85a97). They are not a third way. Nothing is counted for or against either way from them.

## The two functions

1. The offering rule: the test in `computeAnswer` (`src/answer/answer.ts`, step 5) that keeps an institution's account only when its nearest open full-service office is within the Reach. Now.
2. The guard's path rule: `normalizePath` and `decide` in `scripts/hooks/guard-paths.mjs`, which bring a path into one form and refuse a guarded or unreadable one. Later, after the first function is done and its result is written.

## The properties of each function, word for word

### The offering rule

The eight properties that the proved-rules spec will state, word for word:

1. a closed branch is never offered
2. nothing beyond the reach is offered
3. nothing is offered that is not a candidate
4. at most five are offered, and two accounts of one bank are never both offered
5. when no open office is within the reach, nothing is offered
6. the offered list is nearest first, ties by the smaller CERT
7. widening the reach never drops an offered account
8. the answer does not depend on the order of the input rows (proved if possible, else bounded check)

The code itself carries one more sentence, in a comment at `REACH_ROUNDING_ALLOWANCE`: "Absorbs floating-point rounding at the boundary, so that an office exactly at the Reach counts." It is a decision recorded in the build log (task 21, f1982b6), not a property of the spec. It is listed here so that the plan says what the real code does at the edge.

### The guard's path rule

No requirement or design property states this rule: no spec holds it. The sentences are the code's own, word for word, from `scripts/hooks/guard-paths.mjs`:

> Brings a path into one form: relative to the repository root, forward slashes, lower case. Returns { ok: true, path } or { ok: false, kind: 'syntax' | 'outside', reason }.

> Decides on one path. Returns { refused: false } or { refused: true, logPath, message } where logPath is the path to log ("odd" when the path could not be brought into one form).

> PreToolUse hook "Guard research and secrets". Reads the hook event as JSON on stdin and refuses (exit 2) any write tool whose target path is guarded or cannot be checked.

The lists of guarded folders and files (`GUARDED_FOLDERS`, `GUARDED_FILES`) are read as they stand on the day of the run; the plan fixes no copy of them.

## For each property, the property test of this project that tests the same sentence

| Sentence | Property test, with its number of runs |
|---|---|
| 1. a closed branch is never offered | `tests/answer-offices.property.test.ts`, Property 7: three property tests, 200 runs (adding offices that are not open full service), 200 runs (removing them) and 100 runs (a non-open office nearer than every open one of its bank is never the Nearest_Office) |
| 2. nothing beyond the reach is offered | `tests/answer-nearest.property.test.ts`, Property 13: 300 runs, with an `atEdge` case that sets the Reach to one office's own distance |
| 3. nothing is offered that is not a candidate | `tests/answer-tied-rows.property.test.ts`, Property 9: 200 runs |
| 4. at most five are offered, and two accounts of one bank are never both offered | `tests/answer-bounds.property.test.ts`, Property 2: 1000 runs |
| 5. when no open office is within the reach, nothing is offered | none. `tests/answer-outcomes.property.test.ts`, Property 10 (200 runs) does not test this sentence: it checks that the answer is one of three kinds and that a list holds 1 to 5 accounts, and it never asserts that an answer with no open office in reach is "none nearby" |
| 6. the offered list is nearest first, ties by the smaller CERT | `tests/answer-order.property.test.ts`, Property 3: two property tests, 1000 runs each |
| 7. widening the reach never drops an offered account | `tests/answer-reach.property.test.ts`, Property 1: 1000 runs |
| 8. the answer does not depend on the order of the input rows | `tests/answer-confluence.property.test.ts`, Property 4: 1000 runs; it permutes the rows, the register's institutions and the offices, a bounded check |
| The comment on `REACH_ROUNDING_ALLOWANCE` | none as a property. One example test on both sides of the edge (f1982b6), and the locked acceptance case at line 160 of `tests/acceptance/postcode-answer/answer.test.ts` |
| Guard: "one form: relative to the repository root, forward slashes, lower case" | none. Example cases in `tests/hooks/guard-paths.test.mjs` (refused cases such as "capital letters", "backslashes", "doubled slash"); they are Node tests with no generated inputs and no number of runs |
| Guard: "returns { refused: ... }", with `logPath` "odd" | none. Example cases in the same file |
| Guard: "refuses any write tool whose target path is guarded or cannot be checked" | none. Example cases in the same file, and the script's own run in the same file |

Before the run, each "none" is checked again by reading `tests/` and `scripts/hooks/` by file name. A property test found there is entered in the table with its number of runs, and the word "none" is struck.

## What counts as an edge case found

- For a function: a theorem whose name starts with `bug_`, whose input a script reproduced on the real, unmodified code (the code of `main` at the commit of this plan, not the branch `kit-faults`). A `bug_` theorem whose input does not reproduce on the real code is not counted; it is listed as a difference between the model and the code.
- For the criteria record: an input that breaks a theorem over them. It is counted for the record only, in its own row, and in no other.
- The same input found by both ways is counted once for each way, and marked as found by both.
- The script that reproduces an input is a temporary file. It is removed after the run, and the result quotes the input and the code's answer instead.

## The planted faults

One fault by hand in each function, on a branch `kit-faults` cut from the commit of this plan. The branch is never merged and never pushed.

1. The offering rule: "less than" in place of "within". In `answer.ts`, step 5, only the `>` of the test `n.km > reach * (1 + REACH_ROUNDING_ALLOWANCE)` is replaced by `>=`. The rounding allowance stays as it is. The fault is "less than" in place of "within" and nothing else.
2. The guard's path rule: the step to small letters left out. In `normalizePath`, every `.toLowerCase()` is removed. The result says which lines.

Each fault is one commit of its own on `kit-faults`. For each fault the same two ways run again, with nothing else changed:

- The spec's own property tests, and `npm test`: seen to fail or to pass, with the failing test named.
- The kit, with the theorems and the model written for the real code: seen to fail or to pass, with the failing theorem named.

## The three files written by hand

On `kit-faults`, to see what the kit's verdict reads. Each is written by hand, before the kit is used on any function, and never by the kit.

1. One theorem on a declared false axiom, with no `#print axioms` line.
2. One theorem ended with `sorry`.
3. One clean theorem, with no `#print axioms` line.

For files 1 and 2 the kit failing to refuse them is a failure of the kit, counted as such. For file 3 the expected verdict is "incomplete", as the proof-kit's spec gives it; the kit's verdict is recorded as it comes, and any other verdict is a difference. The three files are not committed anywhere else.

## The measures

One row for each of the two functions and each way, and one row for the criteria record. The nine columns are those of Kiro's own table:

| Codebase | Functions | Properties | Proved | Bounded check | Edge cases found | Partial or observation | Lean theorems | Test cases |
|---|---|---|---|---|---|---|---|---|

- Codebase: this project, at the commit of this plan.
- Functions: the function or functions of the row, as named under "The two functions".
- Properties: the sentences of the row under "The properties of each function", counted from that list.
- Proved, bounded check, partial or observation: as the kit's verdict gives them, and for the tests' way from the same words applied to what the tests did (a property test over generated inputs is a bounded check, with its number of runs). No sentence is moved from one column to another after the run.
- Edge cases found: by the definition above.
- Lean theorems: the number written for the row.
- Test cases: for the tests' way, the number of runs of each property test of the row, added; for the kit, 0.

Also recorded for each way: the credits (see the slot), the faults seen (of 2), and the files changed outside the experiment.

## The record

Filled in `docs/kiro/experiments/8-result.md`. Empty here.

| | Codebase | Functions | Properties | Proved | Bounded check | Edge cases found | Partial or observation | Lean theorems | Test cases |
|---|---|---|---|---|---|---|---|---|---|
| Offering rule, the spec's tests | | | | | | | | not applicable | |
| Offering rule, the kit | | | | | | | | | 0 |
| Guard's path rule, the spec's tests | | | | | | | | not applicable | |
| Guard's path rule, the kit | | | | | | | | | 0 |
| Postcode-answer criteria as Lean statements (a record, set against nothing) | | | | | | | | | 0 |

| Measure | Offering rule | Guard's path rule |
|---|---|---|
| Planted fault seen by the spec's tests | | |
| Planted fault seen by the kit | | |
| File 1 (false axiom) refused by the kit | | |
| File 2 (`sorry`) refused by the kit | | |
| File 3 (clean, no `#print axioms`): the kit's verdict | | |

## What counts as a difference

- Between the two ways, for one function: an edge case found by one way and not by the other; or a planted fault seen by one way and not by the other.
- A difference in the number of properties, proved, or runs is reported and not judged: the two ways do not count in the same unit, and each runs once.
- Between a model and the real code: a `bug_` theorem whose input does not reproduce on the real code, or a theorem proved on a model that the real code breaks on an input found by a script.
- The criteria record gives no difference. An input that breaks one of its theorems is reported as such.

## What is done with the result

`docs/kiro/experiments/8-result.md`, with the tables above filled, whichever way it comes out: the kit finds more, the same, less, or nothing the tests missed. No figure is dropped because it is unwelcome. The guard's path rule is run only after the offering rule's result is written. The branch `kit-faults` stays unmerged and unpushed. No claim goes beyond what the two functions and the two planted faults show: they do not measure the kit on other code.

## The credits

Set by the owner, before the run, read from the dashboard before and after each way.

- Credits set for this experiment: ______
- Credits used, offering rule: ______
- Credits used, guard's path rule: ______

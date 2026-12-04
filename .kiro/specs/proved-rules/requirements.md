# Requirements Document

## Introduction

This spec covers a machine-checked Lean 4 model of the offering rule of `computeAnswer` in `src/answer/answer.ts`: the steps, once a Postcode's Centre is known, that decide which accounts an Answer lists. The model is written and checked with the `prove-in-lean` skill and the `lean_check` tool of the `proof-kit` power (`.kiro/specs/proof-kit/`), exactly as that power's skill directs. This spec writes the Lean files, the differential test, the toolchain pin and two npm scripts. It changes nothing in `src/`, nothing under `.github/workflows`, nothing of the postcode-answer spec's own files, and nothing in `.kiro/steering/structure.md`.

The rule modeled is the part of `computeAnswer` from the Nearest_Office step to the final slice to five: building each Institution's Nearest_Office among its Open_Full_Service_Offices (steps 3 and 6 of the source's own comments), choosing one Candidate_Account per Institution by keeping its lowest-numbered Tied_Row (step 4, lines 120 to 131 of `src/answer/answer.ts`), keeping a candidate only when its Nearest_Office is within the Reach (step 5), ordering the kept candidates nearest first with ties broken by the smaller CERT (step 6), and taking the first five (step 6). The Lean model leaves out, and says in its header that it leaves out, at least: the floating-point arithmetic of `distanceKm` itself, and the `REACH_ROUNDING_ALLOWANCE` tolerance applied at the Reach comparison. The Lean model represents a Distance as an opaque comparable quantity (for instance an integer or a rational) supplied by the generated input, not as a computed great-circle value, and represents the "within reach" test as a plain less-than-or-equal comparison with no tolerance.

This spec resolves one open point before design: the brief that requested it asks for the Lean model to run, for the differential test, "by way of `proof/Run.lean` ... joined with the model's text in a temporary file outside this repository," which is the proof-kit skill's own instruction (`.kiro/specs/proof-kit/requirements.md`, Requirement 13.3) and is carried over unchanged, while the general working agreement asks that a scratch file stay inside the repository's own ignored folders. This spec decides, for its own differential-test runner, to place that temporary joined file under `data/derived/`, which `.gitignore` already excludes, rather than outside the repository tree, and carries this as an open point for the design to confirm or for the maintainer to overrule.

This spec does not run Lean, does not run the differential test, and does not run `npm test`, `npm run proof:check` or `npm run lean-diff`. Writing and checking the Lean files with the `lean_check` tool, and running the differential test, are later tasks.

## Glossary

- **System**: the Lean 4 model and its supporting files that this spec adds, together with the differential-test runner and the two npm scripts. The design step may give it a shorter name.
- **Source_Function**: `computeAnswer` in `src/answer/answer.ts`, as it stands at this spec's start.
- **Model_File**: the Lean 4 file this spec adds under `proof/` that states the model and the theorems about it, using only Lean's own core library (`Lean`, `Init`, `Std`), with no `import` of anything else.
- **Runner_File**: `proof/Run.lean`, the one Lean text of this spec that may use `IO`, by the proof-kit skill's own rule (`.kiro/specs/proof-kit/requirements.md`, Requirement 13.2). It has no `import` and no Lean project file, reads only standard input and writes only standard output, does not check by itself, and is never given to the `lean_check` tool.
- **Lean_Check_Tool**: the MCP tool `lean_check` of the `proof-kit` power, which this spec calls, with a file's full path, after every change to the Model_File, and never by a shell command.
- **Office_Model**: the Lean type that stands for one Office of `src/offices/read-offices.ts` as `computeAnswer` reads it: at least a CERT, an Office_Number, an open-full-service flag, and a Distance from the Centre already given, with no position and no address.
- **Tied_Row_Model**: the Lean type that stands for one Tied_Row of the join: at least a CERT and a row number, with no other field of `AccountRow`. The input list of Tied_Row_Models may hold any number of entries for one CERT.
- **Candidate_Model**: the Lean type that stands for one Candidate_Account: a Tied_Row_Model chosen by the Candidate_Step_Model.
- **Candidate_Step_Model**: the function of the Model_File that, from a list of Tied_Row_Models, keeps for each CERT the one with the lowest row number, mirroring step 4 of the Source_Function (lines 120 to 131 of `src/answer/answer.ts`).
- **Reach_Model**: the Lean type for the Reach: a value of the same ordered type as a Distance, understood as greater than zero; the Lean model does not re-state Requirement 1 of `postcode-answer` that rejects a Reach that is not a finite number greater than zero, because that check runs before the Centre is known and is out of this model's scope.
- **Nearest_Office_Model**: the Office_Model, among the Office_Models of one CERT with the open-full-service flag set, with the smallest Distance, ties broken by the smaller Office_Number, mirroring `src/answer/answer.ts`, step 3.
- **Offered_Model**: the function, or the relation, of the Model_File that takes a list of Office_Models, a list of Tied_Row_Models and a Reach_Model, applies the Candidate_Step_Model, and gives the list of Candidate_Models that the model offers, in the order it offers them.
- **Translation**: the code of the Differential_Test that turns a generated input of the model, with integer Distances, into the fixtures `computeAnswer` reads (offices with coordinates, a Reach in kilometres, Tied_Rows).
- **Translation_Check**: the check that runs before the 1000 cases of the Differential_Test and asserts, on every generated case, that the Translation keeps the order and the equalities of the model's Distances.
- **Differential_Test**: the check that runs the same generated inputs through the Offered_Model, by way of the Runner_File, and through the Source_Function, and reports whether they agree.
- **Joined_File**: the temporary Lean text that the Differential_Test's runner script builds by joining the Model_File's text with the Runner_File's text, to run Lean once over both; placed under `data/derived/`, never outside the repository.
- **Diff_Report**: the file `docs/kiro/evidence/lean-diff.json`, written by the Differential_Test, holding the fields `cases`, `agree` and `firstMismatch`.
- **Bug_Theorem**: a theorem named `bug_` followed by the name of the theorem it breaks, stating one concrete input at which a proof is stuck because the property is false of the Model_File, checked by the Lean_Check_Tool; recorded only together with a Bug_Script and its result, and with no change to `src/`.
- **Bug_Script**: a small script, outside `src/`, that runs the exact input of a Bug_Theorem through the Source_Function unmodified, and reports its result; this spec writes one for each Bug_Theorem it records, and none otherwise.
- **Toolchain_File**: `lean-toolchain` at the repository's top, holding the text `leanprover/lean4:v` followed by the version that `lean --version` prints on the machine that writes it.
- **LEAN_BIN**: the environment variable the proof-kit power already reads to find the Lean program (`.kiro/specs/proof-kit/requirements.md`, Requirement 7.2); this spec does not change that rule and names the variable only where its own differential-test runner must find the same program.
- **Diff_Command**: the command `npm run lean-diff`, calling the Differential_Test's runner script.
- **Check_Command**: the command `npm run proof:check`, already wired in `package.json` to `scripts/proof-check.mjs` and to the `proof-kit` power's Check_Module; this spec adds no second copy of it and uses it only as the way a maintainer may check a Model_File from a terminal.
- **Boundary_Case**: one of the kinds of generated input the Differential_Test aims at: no candidates; exactly five candidates; exactly six candidates; a Distance equal to the Reach; a closed office (the open-full-service flag unset); and two offices of one CERT.

## Requirements

### Requirement 1: State the model from this project's own source, with a header that names what it leaves out

**User Story:** As the maintainer, I want the Lean model's header to point at the exact source lines it stands for and to say plainly what it leaves out, so that nobody mistakes the model for a proof about floating-point distances.

**Source:** the brief of this spec; `.kiro/specs/proof-kit/requirements.md`, Requirement 12.2 (a header naming the source file and the lines it models).

#### Acceptance Criteria

1. THE Model_File SHALL begin with a header comment that names the file `src/answer/answer.ts` and the Source_Function `computeAnswer`.
2. THE Model_File SHALL state in its header which lines, or which numbered steps of the Source_Function's own comments, it models, and SHALL name lines 120 to 131 of `src/answer/answer.ts` (step 4, one Candidate_Account per Institution) among them.
3. THE Model_File SHALL state in its header, in plain words, at least that the model leaves out the floating-point computation of a Distance and the `REACH_ROUNDING_ALLOWANCE` tolerance of the Reach comparison.
4. THE Model_File SHALL take every fact about the Source_Function's behavior from `src/answer/answer.ts` and from this project's own specs, and SHALL NOT take a fact about the rule from any file outside this repository.
5. THE Model_File SHALL import no module other than one whose first name, before the first dot, is `Lean`, `Init` or `Std`.
6. THE Model_File SHALL read no file and SHALL run no `IO`.

### Requirement 2: Model the steps that decide which accounts are offered

**User Story:** As the maintainer, I want the model to state the same steps as the code, so that the proof is about this project's own rule and not a simplification of it.

**Source:** `src/answer/answer.ts`, steps 3 to 6 of its own comments; the brief of this spec.

#### Acceptance Criteria

1. THE Model_File SHALL define the Office_Model, the Tied_Row_Model, the Candidate_Model and the Reach_Model.
2. THE Model_File SHALL define the Nearest_Office_Model of one CERT as the Office_Model, among the Office_Models of that CERT with the open-full-service flag set, with the smallest Distance, and, WHERE two or more such Office_Models of that CERT share the smallest Distance, as the one among them with the smaller Office_Number.
3. THE Model_File SHALL define the Offered_Model so that a Candidate_Model is offered only WHEN its CERT has a Nearest_Office_Model, and that Nearest_Office_Model's Distance is at most the Reach_Model.
4. THE Model_File SHALL define the Offered_Model so that the Candidate_Models it offers are ordered by the Distance of their CERT's Nearest_Office_Model, smallest first, and, WHERE two offered Candidate_Models' CERTs share that Distance, by the smaller CERT.
5. THE Model_File SHALL define the Offered_Model so that it offers no more than five Candidate_Models, keeping the five that come first in the order of criterion 4.
6. THE Model_File SHALL define the Candidate_Step_Model so that, for each CERT present in the input list of Tied_Row_Models, exactly one Candidate_Model results, the Tied_Row_Model of that CERT with the lowest row number, and SHALL define the Offered_Model to offer only Candidate_Models so chosen, with no assumption on the input list about how many Tied_Row_Models stand for one CERT.

### Requirement 3: Prove the rules that must hold for every input

**User Story:** As the maintainer, I want eight theorems that each state one rule the offering step must never break, so that a change to the real code can be checked against a fixed, proven statement of the rule.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE Model_File SHALL state and prove a theorem, true for every list of Office_Models, every list of Tied_Row_Models and every Reach_Model, that a Candidate_Model whose CERT has no Office_Model with the open-full-service flag set is never offered.
2. THE Model_File SHALL state and prove a theorem, true for every list of Office_Models, every list of Tied_Row_Models and every Reach_Model, that a Candidate_Model is never offered when its CERT's Nearest_Office_Model's Distance is greater than the Reach_Model.
3. THE Model_File SHALL state and prove a theorem, true for every list of Office_Models, every list of Tied_Row_Models and every Reach_Model, that every Candidate_Model the Offered_Model offers is a member of the Candidate_Step_Model's result for the input list of Tied_Row_Models, and that each such Candidate_Model is a member of the input list.
4. THE Model_File SHALL state and prove a theorem, true for every list of Office_Models, every list of Tied_Row_Models and every Reach_Model, that the Offered_Model offers no more than five Candidate_Models.
5. THE Model_File SHALL state and prove a theorem, true for every list of Office_Models and every Reach_Model, that WHEN no CERT of the input list of Tied_Row_Models has an Office_Model with the open-full-service flag set and a Distance at most the Reach_Model, THE Offered_Model offers no Candidate_Model.
6. THE Model_File SHALL state and prove a theorem, true for every list of Office_Models, every list of Tied_Row_Models and every Reach_Model, that the list the Offered_Model offers is ordered by the rule of Requirement 2, criterion 4: nearest first, ties by the smaller CERT.
7. THE Model_File SHALL state and prove a theorem, true for every list of Office_Models, every list of Tied_Row_Models and every Reach_Model, with no assumption on how many Tied_Row_Models stand for one CERT, that the Offered_Model never offers two Candidate_Models of the same CERT ("two accounts of one bank are never both offered").
8. THE Model_File SHALL state and prove a theorem, true for every list of Office_Models, every list of Tied_Row_Models and every pair of Reach_Models r1 and r2 with r1 at most r2, that every Candidate_Model the Offered_Model offers for r1 is offered for r2.

### Requirement 4: Attempt and record the row-order independence property

**User Story:** As the maintainer, I want to know, with a proof if possible and a bounded check if not, whether the model's answer depends on the order of the input lists.

**Source:** the brief of this spec; `.kiro/steering/spec-conventions.md` (the answer does not depend on the order of the table's rows or of the register's rows).

#### Acceptance Criteria

1. IF the Model_File's definitions let the Offered_Model's result, read as a set with its order rule rather than as a list, be shown equal for any two permutations of the input list of Office_Models and any two permutations of the input list of Tied_Row_Models, THEN THE Model_File SHALL state and prove that theorem.
2. IF criterion 1's theorem cannot be proved without weakening it, THEN the tasks SHALL record the property as "bounded check only", name the number of permuted inputs an `#eval` search covered, and SHALL NOT weaken the theorem's statement to make a proof pass.
3. THE Model_File SHALL NOT claim a proof of order-independence that it has not proved; a bounded `#eval` search is recorded in the tasks and, where the Model_File itself carries it, as an `#eval` line, never as a `theorem`.

### Requirement 5: Give each theorem a plain-words line and a checked witness

**User Story:** As a reader who does not read Lean, I want one plain sentence above each theorem and one concrete example that satisfies it, so that I can tell what is claimed without reading the proof.

**Source:** `.kiro/specs/proof-kit/requirements.md`, Requirement 12.3 and 12.4; the brief of this spec.

#### Acceptance Criteria

1. THE Model_File SHALL carry, directly above each `theorem`, one comment line that states in plain words what that theorem says.
2. THE Model_File SHALL give, for each `theorem`, one concrete input that meets all of that theorem's assumptions, and SHALL check in Lean, by an `#eval` or an equivalent checked expression, that the concrete input does meet those assumptions.
3. THE Model_File SHALL give a distinct concrete input for each theorem of Requirement 3 and, where proved, Requirement 4, so that no theorem is left with an input that could not occur under its own assumptions.

### Requirement 6: Keep the file free of forbidden content and admit no gap

**User Story:** As the maintainer, I want every theorem to be genuinely proved, so that a passing check means the rule holds and not that a gap was hidden.

**Source:** `.kiro/specs/proof-kit/requirements.md`, Requirements 6, 9 and 12.6, 12.7; the brief of this spec.

#### Acceptance Criteria

1. THE Model_File SHALL contain no `sorry` and no `admit`.
2. THE Model_File SHALL contain no `axiom` declaration of its own.
3. THE Model_File SHALL carry, for each `theorem`, one `#print axioms` line naming that theorem.
4. THE Model_File SHALL NOT be changed to make a theorem pass by weakening that theorem's statement; WHEN a proof cannot be completed as stated, the tasks SHALL record the difficulty rather than change the theorem's claim.
5. THE Lean_Check_Tool SHALL be called, with the Model_File's full path, after every change to the Model_File, and SHALL NOT be called by a shell command.
6. WHEN the Lean_Check_Tool gives a Verdict other than `checks` on the Model_File eight times in a row with no passing check between them, THE System SHALL stop attempting that file, and SHALL report exactly which theorem did not go through and exactly what the Lean_Check_Tool's output said.

### Requirement 7: Record a stuck proof as a bug theorem, without changing the program

**User Story:** As the maintainer, I want a genuine counterexample recorded as its own theorem and checked against the real code, rather than papered over, so that a true defect of the model or of my understanding of the rule is visible.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. IF, while proving a theorem of Requirement 3 or 4, an input is found that makes that theorem false of the Model_File as stated, THEN THE System SHALL state that input as a Bug_Theorem named `bug_` followed by the broken theorem's name, and SHALL check the Bug_Theorem with the Lean_Check_Tool.
2. WHEN a Bug_Theorem is recorded, THE System SHALL write a Bug_Script that runs the Bug_Theorem's exact input through the Source_Function, unmodified, and SHALL report in the tasks what the Bug_Script showed.
3. THE System SHALL NOT change `src/answer/answer.ts`, or any other file under `src/`, because of a Bug_Theorem.
4. THE Bug_Script SHALL read no file under `data/accounts/` and SHALL open no network connection.

### Requirement 8: Pin the Lean toolchain

**User Story:** As the maintainer, I want the Lean version pinned to the one installed on this machine, so that the Lean_Check_Tool and the Differential_Test run the same compiler every time.

**Source:** the brief of this spec.

#### Acceptance Criteria

1. THE System SHALL add a file `lean-toolchain` at the repository's top.
2. THE Toolchain_File SHALL hold the single line `leanprover/lean4:v` followed immediately by the version string that the command `lean --version` prints on the machine that writes the file, with no other text.
3. THE System SHALL take the version string of criterion 2 by running `lean --version` and reading its output, and SHALL NOT take the version string from memory or from a web source.

### Requirement 9: Run a differential test of at least 1000 generated inputs aimed at the boundaries

**User Story:** As the maintainer, I want the Lean model checked, on many generated inputs, against the real `computeAnswer` logic it stands for, so that proofs about the model are tied to the code they claim to describe.

**Source:** the brief of this spec; `.kiro/specs/proof-kit/requirements.md`, Requirements 13.1, 13.3, 13.4.

#### Acceptance Criteria

1. THE Differential_Test SHALL run at least 1000 generated inputs, each a list of Office_Models or their equivalent, a list of Tied_Row_Models or their equivalent, and a Reach_Model or its equivalent, through the Offered_Model and through the Source_Function, and SHALL compare the two results for each input.
2. THE Differential_Test SHALL generate inputs aimed at each Boundary_Case: no candidates; exactly five candidates; exactly six candidates; a Distance equal to the Reach; a closed office; and two offices of one CERT.
3. THE Differential_Test SHALL run the Offered_Model by way of the Runner_File, `proof/Run.lean`, which has no `import` and no Lean project file, reads only standard input and writes only standard output, and is never given to the Lean_Check_Tool.
4. THE Differential_Test's runner script SHALL build the Joined_File by joining the Model_File's text with the Runner_File's text, SHALL place the Joined_File under `data/derived/`, and SHALL run Lean on the Joined_File with the program named by `LEAN_BIN`.
5. THE Differential_Test SHALL write the Diff_Report to `docs/kiro/evidence/lean-diff.json`, with the fields `cases` (the number of inputs run), `agree` (the number of inputs on which the Lean model and the Source_Function gave the same result) and `firstMismatch` (the first input, if any, on which they disagreed, or a value that states that none disagreed).
6. WHEN the Lean model and the Source_Function disagree on an input, THE Differential_Test SHALL stop generating further inputs and SHALL record that input as `firstMismatch` in the Diff_Report.
7. THE Differential_Test SHALL be run by the Diff_Command, `npm run lean-diff`.
8. THE Differential_Test SHALL read no file under `data/accounts/` and SHALL make no network call.
9. THE Differential_Test's runner script SHALL remove the Joined_File, or leave it only under `data/derived/`, and SHALL NOT write a Lean file outside the repository's own ignored folders.
10. THE Translation SHALL place each office so that the value `distanceKm` returns for it from the Centre grows strictly with the model's integer Distance of that office: a smaller model Distance gives a strictly smaller `distanceKm` value.
11. WHERE two offices have the same model Distance, THE Translation SHALL give them the same coordinates, so that their `distanceKm` values are equal and the CERT tie rule of the Source_Function decides between them.
12. WHERE a generated case is of the Boundary_Case "a Distance equal to the Reach", THE Translation SHALL set the Reach to the value `distanceKm` returns for that office, and SHALL NOT compute that Reach apart from `distanceKm`.
13. THE Translation_Check SHALL run before the comparison of the inputs of criterion 1 and SHALL assert, on every generated case, that the Translation keeps the strict order of the model's Distances and keeps their equalities, in the `distanceKm` values and in the Reach.
14. IF the Translation_Check fails on a generated case, THEN THE Differential_Test SHALL fail, SHALL report the failure as a fault of the Translation, and SHALL NOT record that case as `firstMismatch` or count it as a disagreement between the Lean model and the Source_Function.

### Requirement 10: Add the two npm scripts and change nothing else in the project's wiring

**User Story:** As the maintainer, I want the new commands added without touching the build, the workflows or the existing scripts, so that this spec's work stays inside its own files.

**Source:** the brief of this spec; `.kiro/steering/working-agreement.md` (scope).

#### Acceptance Criteria

1. THE System SHALL add the script `lean-diff` to the scripts block of `package.json`, calling the Differential_Test's runner script.
2. THE System SHALL use the existing script `proof:check` as it stands in `package.json`, and SHALL NOT add a second script or a second copy of its rule for checking a Lean file.
3. THE System SHALL change nothing under `.github/workflows`.
4. THE System SHALL change no file under `src/`, no file of the `postcode-answer` spec's own folder, and no file of the `account-join` spec's own folder.
5. THE System SHALL leave `.kiro/steering/structure.md` unchanged, and no task of this spec SHALL update it.
6. THE System SHALL NOT open `data/accounts/keys.csv` and SHALL NOT write under `data/accounts/`.
7. THE System SHALL name no person in any file this spec writes; where a person must be referred to, the text SHALL say "the maintainer".

### Requirement 11: Resolve the scratch-file location and leave the result open for design confirmation

**User Story:** As the maintainer, I want the tension between "outside this repository" and "inside the repository's ignored folders" written down and settled one way, so that the Differential_Test's own scratch file does not violate either rule by surprise.

**Source:** the brief of this spec; `.kiro/specs/proof-kit/requirements.md`, Requirement 13.3; `.kiro/steering/working-agreement.md` (scratch files stay inside the repository's ignored folders).

#### Acceptance Criteria

1. THE System SHALL place the Joined_File, and any other scratch file the Differential_Test's runner script creates, under `data/derived/`, which `.gitignore` already excludes from the repository's tracked files.
2. THE System SHALL record, as an open point for the design step, that the proof-kit skill's own wording ("a temporary file outside this repository") is read, for this spec, as satisfied by a file under `data/derived/` rather than by a path outside the repository's own folder tree, and that the maintainer may overrule this reading before design is final.
3. THE design document SHALL confirm or change the location of criterion 1 before tasks are written against it.

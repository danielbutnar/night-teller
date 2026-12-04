# Implementation Plan: proof-kit

## Overview

Build the power in `powers/proof-kit/` bottom-up: the manifest, config and test helpers first; then the Check_Module (path rule, text scan, output sectioning, verdict table, Lean run); then the Check_Server and the Check_Command, which both call the Check_Module; then the Skill; then the Keys_Scan_Test in `npm test`. Every task names the acceptance criteria it covers and the tests that cover them.

Language: JavaScript (`.mjs`, plain Node 24, no build) for the power and the command, as the design states. TypeScript (Vitest) only for the Keys_Scan_Test under `tests/`.

Test conventions for every task:

- Tests of the power are `node:test` files `powers/proof-kit/server/*.test.mjs`, run by `npm run test:proof-kit`. Property tests import `fast-check` from the project's own `node_modules`. No new dependency.
- The Keys_Scan_Test and its property test are Vitest files under `tests/`, run by `npm test`.
- Each test's name starts with the requirement and criterion it checks, for example `R5.7: ...`.
- Every test that needs a project folder makes a Case_Folder under `data/derived/proof-kit-tests/<random>/` (holding `.kiro/` and `proof/`), copies a Fixture into it, and removes it in a `finally`. No test touches the repository's own `proof/`, `data/accounts/` or the Power_Folder (except reading its files).
- Expected values are written in the test from the Fixture's own text, never copied from the Check_Module's output.
- A Fixture that has no `-- EXPECT:` line has its expected verdict and reason written in the test that uses it; that test names the Fixture and states the expectation, so that no Fixture is without a stated expectation (tasks 3.7, 3.8 and 5.3).
- Requirement 1.9 (no person is named in any file of the Power_Folder) has no test in code, because a test would have to hold the text it forbids. It is checked by reading every file of the Power_Folder before the commit. No test list below holds it.
- Requirement 11.5, in its part "the Skill names no person", is treated like Requirement 1.9: it is checked by reading the Skill before the commit, and by no test, because a test would have to hold the text it forbids. No test list below holds it. The other part of 11.5 (no Banned_Word) and the other checks of Requirement 11.6 stay as tests.
- Verdict tests (tasks 3.5 and 3.6): the exit-code rule (Requirement 9.13) is tested at the level of the pure function `decideVerdict`. A run-end fact with a non-zero exit code and no Error_Line gives `does not check` with the reason `Lean exited with code N and printed no error line`. That is a test of the decision and not a stand-in for Lean; the rule that no test replaces Lean concerns running Lean. The real-Lean test that the run which never ends gets that verdict stays in task 5.3 (Requirement 9.15).
- The timeout is decided by the run's `timedOut` flag, which the timer sets, and never by the name of a signal, because on Windows `child.kill()` ends the process whatever the signal is called. No code and no test compares a signal name.
- `power-files.test.mjs` is written in task 1.2 and gains tests in tasks 6.1 (R1.6, R2.5) and 8.2 (R1.5), because those tests need files that those tasks create.
- Nothing under `.github/workflows` changes. `package.json` changes only in its `scripts` block (task 7.1). No test is weakened, skipped or deleted to pass; a failing input is reported to the maintainer.

## Tasks

- [x] 1. Create the power's manifest and configuration
  - [x] 1.1 Write `powers/proof-kit/plugin.json` and `powers/proof-kit/mcp.json`
    - Use exactly the content the design gives for each file.
    - `plugin.json`: the `description` is exactly this text: `Checks one Lean 4 file of this project with a verdict that reads the file's text and Lean's output, not Lean's exit code, so sorry, a false axiom or an imported axiom cannot pass as proved.`
    - `mcp.json`: one server `lean-check`, type `stdio`, command `node`, one argument `server/server.mjs`. It holds no `${` anywhere in its text and no path of any PC (no drive letter, no backslash, no value that begins with `/`, no `..` part, no home folder). The `$schema` key is allowed.
    - Add no `package.json`, `node_modules` or lock file to the Power_Folder.
    - Requirement 1.9 is checked by reading the power's files before the commit, not by a test.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.7, 1.8, 1.9, 2.1, 2.2, 2.3, 2.4_
  - [x] 1.2 Write the file tests `powers/proof-kit/server/power-files.test.mjs`
    - Tests: `R1.1`, `R1.2`, `R1.3`, `R1.4` (the `description` equals exactly the text given in task 1.1, and holds no Banned_Word: free, no fee, no minimum, certified, guaranteed, every account, all banks, door to door), `R1.7`, `R1.8`, `R2.1`, `R2.2`, `R2.3` (no drive letter, backslash, leading `/`, `..` part or home folder in `mcp.json`; the `$schema` URL is allowed), `R2.4` (no `env` field and no `${` in the text of `mcp.json`; `$schema` is allowed).
    - Not in this task: `R1.5` waits for task 8.2 and `R1.6` and `R2.5` wait for task 6.1, because they need `SKILL.md` and `server/server.mjs`, which those tasks create.
    - Requirement 1.9 has no test. It is checked by reading the power's files before the commit, because a test would have to hold the text it forbids.
    - Each failure message names the missing field or file (R1.10).
    - _Requirements: 1.1–1.4, 1.7, 1.8, 1.10, 2.1–2.4_

- [x] 2. Write the shared test helpers and the Fixtures
  - [x] 2.1 Write `powers/proof-kit/server/test-helpers.mjs`
    - Functions: make a Case_Folder under `data/derived/proof-kit-tests/` (with `.kiro/` and `proof/`), copy a Fixture into it at a given depth and name, remove it, find the real Lean (by the same three places as Requirement 7.2–7.3, written in the helper, not imported from the Check_Module), and a `requireLean()` that throws the Requirement 7.4 message when none is found (never skips).
    - The helper is not a test and is not named `*.test.mjs`.
    - _Requirements: 7.10, 7.11, 15.1, 15.2, 15.5, 15.8_
  - [x] 2.2 Write the Fixtures in `powers/proof-kit/server/fixtures/`
    - The folder now holds 39 fixtures: the 36 written in this task, plus the 3 that task 3.7 added (`multi-line-error`, `import-with-comment`, `import-block-comment`). The 36 are: 7 verdict fixtures, 13 Refused_Word fixtures, 2 `include_` fixtures, 2 Refused_Text fixtures, 3 spelling fixtures, and 9 single fixtures (`foreign-import`, `refused-word-in-comment`, `string-with-comment-token`, `harmless-eval`, `ioerror-word`, `never-ends`, `run-lean-name-fixture`, `long-output`, `unused-variable-warning`). 36 + 3 = 39.
    - One `.lean` file for each row of the design's Fixture catalogue: `clean-checks`, `has-error`, `has-sorry`, `false-axiom-no-print`, `clean-no-print`, `native-decide-axiom`, `namespaced-theorem`, one per Refused_Word (13 files, including `exit-word`), `include-str-word`, `include-other-word`, `keys-csv-text`, `data-accounts-text`, the three spelling fixtures `data-accounts-mixed-case` (holds `Data/Accounts`), `data-accounts-backslash` (holds `data\accounts`) and `keys-csv-upper` (holds `KEYS.CSV`), `foreign-import`, `refused-word-in-comment`, `string-with-comment-token`, `harmless-eval`, `ioerror-word`, `never-ends` (an `#eval` that does not end; used for the Run_Timeout override and the exit-code reason), a long-output `#eval` fixture (text longer than the Output_Limit), a fixture whose Lean output holds a line of a kind Requirement 8.2 leaves out (an unused-variable warning), and the Runner_File fixture (copied as `Run.lean`).
    - Where a fixture's expectation is not fixed by the brief, put `-- EXPECT: <verdict>` on its first line. Fixtures that contain a refused word or text must otherwise check.
    - Confirm each fixture's real behavior only by running it through the real Lean in task 5.3. If no Lean is found when this is needed, stop and say so.
    - _Requirements: 6.12, 6.13, 6.14, 6.16, 8.7, 9.10, 9.11, 9.15, 15.3, 15.9_

- [x] 3. Implement the Check_Module
  - [x] 3.1 Create `powers/proof-kit/server/check-module.mjs` with the constants and `classifyPath`
    - Export `OUTPUT_LIMIT = 2000`, `RUN_TIMEOUT_MS = 120000` (120 seconds), `LIBRARY_ROOTS`, `REFUSED_WORDS`, `REFUSED_TEXTS` (one list: `keys.csv` and `data/accounts`, matched by the Glossary rule, ignoring letter case, either slash).
    - `classifyPath(candidate)`: full-path check (drive-letter and separator rules), `.lean` ending (the extension check ignores letter case, so `.LEAN` and `.Lean` are Lean files), existence and not-a-folder, `fs.realpathSync`, `proof` part directly inside a folder holding a `.kiro` folder (looked up among the Resolved_Path's parts only), Runner_File refusal by case-insensitive name (it covers `proof/RUN.LEAN`). Judged on the Resolved_Path. Reads no file contents and starts no program. Returns `{ ok: true, resolvedPath, projectTop }` or `{ ok: false, reason }`.
    - _Requirements: 3.1, 3.4, 3.5, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9_
  - [x] 3.2 Write `check-path.test.mjs`: Property 1 and the Requirement 5 examples
    - **Property 1: Path acceptance matches the proof-folder rule exactly** (`numRuns: 1000`; comment `// Feature: proof-kit, Property 1: ...`). Generates layouts in a Case_Folder: random depth, extension (the generator also draws the extensions `.LEAN` and `.Lean`), missing file, `..` segments, a symlink where the platform allows, Runner_File name in varied case. Asserts the accept/refuse decision, the reason of the first failed rule, and that no file was read and no Lean started (the test passes a `leanBin` that records any start).
    - Examples: `R5.1` relative path; drive letter with no separator (only where the platform has drive letters); `R5.2`; `R5.2` a file ending `.LEAN` and a file ending `.Lean` are accepted (cites 5.2 and 5.11); `R5.3` missing file and a folder; `R5.4` no `proof` part, `proof` whose parent has no `.kiro`, `.kiro` as a file; `R5.5` symlink out of `proof` and `..` out; `R5.7` `Run.lean`, `run.lean`, `RUN.LEAN`; `R5.8` file at depth two.
    - **Validates: Requirements 5.1–5.9**
    - _Requirements: 5.1–5.9, 5.11, 15.6, 15.7_
  - [x] 3.3 Add `scanText` to `check-module.mjs`
    - Refused_Words by the Word rule (maximal run of `A-Za-z0-9_`), exact case; `#exit` only when the next character is not part of a Word; every Word beginning `include_`; Refused_Texts anywhere as substrings, ignoring letter case, with a forward slash or a backslash accepted as the slash of `data/accounts` (one case-insensitive pattern per text: `keys\.csv` and `data[/\\]accounts`), reported as the file spells them with the line and column of the start; this case and slash rule applies to the two Refused_Texts only, never to the Refused_Words; imports read from lines whose text after white space begins with the Word `import`, every module name on the line, accepted only when the first dotted part is a Library_Root. Reads comments and strings like any other text. Returns the first cause by line then column, with word/text/module and 1-based line, or `null`. `#eval` is not refused; `IOError`, `Systematic`, `unsafely` are not refused.
    - Export `findRefusedText(text)` (Refused_Texts only, by the case and slash rule; returns the text as spelled and the line numbers) for the Keys_Scan_Test, so there is one matcher and one list.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.16, 16.4_
  - [x] 3.4 Write `scan-text.test.mjs`: Properties 2 and 3 and the scanner examples
    - **Property 2: The text scanner finds the first planted refusal cause, anywhere in the text** (`numRuns: 1000`). Tokens planted in plain text, comments and strings; superstrings such as `IOError` must not match; wrong-case Refused_Words (for example `io`, `SYSTEM`, `Unsafe`) must not match; each planted Refused_Text is drawn in a random letter-case variant of `keys.csv` and `data/accounts` and, for `data/accounts`, with a forward slash or a backslash, and is reported as spelled; first cause by line then column.
    - **Property 3: Import-line module extraction is complete and exact** (`numRuns: 100`).
    - Examples from the Fixtures' own text, expected word and line found by the test's own small search: `R6.12` one per Refused_Word (13), `include_str`, another `include_` Word, `keys.csv`, `data/accounts`, foreign import; `R6.16` the three spelling fixtures (`Data/Accounts`, `data\accounts`, `KEYS.CSV`), each refused with the text as the file spells it and its line, written in the test from the fixture's own text; `R6.13` comment-only refused word, and the `/-` string fixture (scanner refuses it); `R6.14` harmless `#eval` and `IOError` fixtures give `null`. The test names a Fixture only as text and opens nothing under `data/accounts/`.
    - **Validates: Requirements 6.2–6.10, 6.16**
    - _Requirements: 6.2–6.10, 6.12, 6.13, 6.14, 6.15, 6.16, 15.6_
  - [x] 3.5 Add `sectionOutput`, the fact readers and `decideVerdict` to `check-module.mjs`
    - `sectionOutput(stdout)`: classify by the design's rules (`:\s*error:`, sorry warning or `sorryAx`, `depends on axioms:` block, Eval_Output by elimination); drop blank lines and other warnings; cut each of the three sections to `OUTPUT_LIMIT` with the exact trailer `… [cut, N characters left out]`; an empty section is the text `none`; each section under its own label; no stderr.
    - File readers: Declared_Axioms (line start after white space, `private`/`protected`/`scoped`/`noncomputable` and `@[...]`; comments and strings included) and Theorem_Names (with enclosing namespaces).
    - `decideVerdict(facts, runEnd)`: pure; the five conditions a to e plus the run-end fact `runEnd = { code, timedOut }`. `timedOut` is set by the timer that kills the run and is the only thing that says the run was killed by the timeout; the decision never reads the name of a signal, because on Windows `child.kill()` ends the process whatever the signal is called. The run ended abnormally when `timedOut` is true or the exit code is not 0. `checks` and `incomplete` require a clean run end (9.14). When the run ended abnormally and condition a holds (no Error_Line), add reason (f): `Lean exited with code N and printed no error line`, where N is the exit code; when `timedOut` is true the reason says instead that the run was killed by the timeout and printed no error line (it still holds the text `printed no error line`); a timeout also keeps its own reason `Lean did not finish in 120 seconds`; with an Error_Line no extra reason is added. Reason (f) is listed with the other reasons, each on its own line. Verdict outputs: `checks`, `incomplete` (names the Theorem_Names with no Axiom_Line and says an imported file can bring an axiom in and only `#print axioms` shows it), `does not check` (every failed reason as its own line with the line that shows it); a statement that the verdict covers the file as read at the call and nothing about what the theorems mean. The exit code 0 is never enough for `checks` (9.1): the five conditions still decide.
    - _Requirements: 7.5, 8.1, 8.2, 8.3, 8.4, 8.5, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.9, 9.13, 9.14_
  - [x] 3.6 Write `check-output.test.mjs`: Properties 4 and 5 and the sectioning examples
    - **Property 4: Output sectioning preserves classified lines, drops the rest, and cutting is bounded and honestly labelled** (`numRuns: 100`).
    - **Property 5: The verdict table is decided correctly from the five conditions and the run-end fact** (`numRuns: 1000`), model-based over `(a, b, c, d, e)`, a generated run-end fact `{ code, timedOut }` (exit code 0, a non-zero code, or `timedOut` true). Asserts `checks` iff all five hold and the run ended cleanly; `incomplete` iff a to d hold, e fails and the run ended cleanly; `does not check` otherwise; one reason for each of a to d that fails; the reason `Lean exited with code N and printed no error line` (N the generated code) exactly when the run ended abnormally by a non-zero code with `timedOut` false and a holds; on `timedOut` true the reason that the run was killed by the timeout and printed no error line, plus the timeout reason; and never `checks` or `incomplete` after an abnormal end (9.14). This is a test of the pure decision `decideVerdict`, not a stand-in for Lean.
    - Examples: `R8.3`/`R8.4` exact cut marker and a section exactly at the limit; `R8.5` `none`; `R8.2` an unused-variable warning is left out; `R9.4` an axiom declared inside a comment and inside a string is still found; `R9.2` the Declared_Axiom line-start rule with modifiers and attributes; `R9.13` and `R9.14` fixed examples of `decideVerdict`: a run-end fact with a non-zero exit code and no Error_Line gives `does not check` with the reason `Lean exited with code N and printed no error line` (N written in the test); `timedOut` true gives the reason that the run was killed by the timeout; with an Error_Line no such reason is added. No example gives or compares a signal name.
    - **Validates: Requirements 7.5, 8.1–8.5, 9.1–9.3, 9.5, 9.6, 9.13, 9.14**
    - _Requirements: 7.5, 8.1–8.5, 9.1–9.6, 9.13, 9.14, 15.6_

  - Follow-up items 3.7 to 3.9 below were added after tasks 3.3 to 3.6 were done. The check marks of 3.3 to 3.6 are not changed. The items follow the updated requirements 6.7, 6.17, 6.18, 8.2, 8.6 and 8.8 and the updated design (`scanText`, line classification, Properties 3 and 4, Fixture catalogue).
  - [x] 3.7 Added after 3.3 to 3.6: write the three new Fixtures in `powers/proof-kit/server/fixtures/`
    - `multi-line-error.lean`: a real Lean error whose message spans several lines; expected `does not check`, reason (a). Used by the Requirement 8.8 test in task 5.3.
    - `import-with-comment.lean`: the import line `import Lean -- note`; otherwise checks; accepted.
    - `import-block-comment.lean`: an import line that holds a block comment; refused with the reason that names the rule and the line.
    - The catalogue then holds 39 fixtures (36 from task 2.2, plus these three). Put `-- EXPECT: <verdict>` on the first line of any fixture whose expectation the brief does not fix, except where that line would change what the fixture tests. Each fixture that skips the `-- EXPECT:` line has its expected verdict and reason written in the test that uses it, and that test names the fixture and states the expectation, so that no fixture is without a stated expectation. These tests are: task 3.8 for the two import fixtures, and task 5.3 for `multi-line-error` and any other fixture that skips the line.
    - Confirm each fixture's real behavior only by running it through the real Lean in task 5.3. If no Lean is found when this is needed, stop and say so.
    - _Requirements: 6.7, 6.17, 6.18, 8.8, 15.3_
  - [x] 3.8 Added after 3.3 to 3.6: update `scanText` for comments on import lines, and its tests
    - In `check-module.mjs`, change the import step of `scanText`: for each line that begins, after white space, with the Word `import`, strip `--` and the rest of that line before any module name is read. If the line still holds `/-` after the stripping, refuse the file with the reason that a block comment on an import line is not read as module names, and give the line number. Otherwise read every module name left on the line. The whole-text scan for Refused_Words and Refused_Texts stays as it is and still reads comments and strings.
    - In `scan-text.test.mjs`, the test for Requirement 6.18 is a real accepted test and no longer a todo: the Fixture `import-with-comment.lean` (`import Lean -- note`) is accepted by `scanText` (result `null`), and the Fixture `import-block-comment.lean` is refused with a reason that names the rule and a line number written in the test from the Fixture's own text. Name each test `R6.18: ...`, citing 6.7 and 6.17. Neither import fixture carries a `-- EXPECT:` line, so each of these two tests names its fixture and states the expected verdict and reason in the test itself (accepted with result `null`; refused with the rule and the line number), so that neither fixture is without a stated expectation.
    - Update **Property 3: Import-line module extraction is complete and exact** (`numRuns: 100`), as the design now states it: a trailing `-- ...` comment never adds, removes or changes a module name read; generated import lines that hold `/-` before any `--` are refused with the reason and the line number and give no module names; a `/-` that stands only after a `--` is stripped with it and the line is read as module names. Comment: `// Feature: proof-kit, Property 3: ...`.
    - Existing tests that stay green are not edited to pass; a failing input is reported to the maintainer.
    - **Validates: Requirements 6.4, 6.7, 6.8, 6.17**
    - _Requirements: 6.4, 6.7, 6.8, 6.17, 6.18, 15.6_
  - [x] 3.9 Added after 3.3 to 3.6: update `sectionOutput` to the diagnostic-block rule, and its tests
    - In `check-module.mjs`, change `sectionOutput` to the design's line-classification rule: a diagnostic line is the file's path, a line number, a column number, then `error:` or `warning:`; every line after it belongs to that diagnostic until the next diagnostic line or the next `#print axioms` header (`depends on axioms:`); continuation lines of an error go to the Error_Lines; continuation lines of a non-sorry warning are left out; continuation lines of a sorry warning go to the Sorry_Report; only a non-blank line outside every diagnostic block and every axioms block is Eval_Output. Cutting, the exact cut marker and the `none` text stay as they are. The Verdict still rests on the five conditions and the run-end fact.
    - In `check-output.test.mjs`, update **Property 4: Output sectioning keeps each diagnostic block together, drops the rest, and cutting is bounded and honestly labelled** (`numRuns: 100`), as the design now states it: error blocks with continuation lines (blank, indented, and lines that look like bare `#eval` output), sorry warnings with continuation lines, other warnings with continuation lines, `#print axioms` blocks, bare `#eval` lines only where no diagnostic block is open, and blank lines outside every block; no continuation line of any diagnostic is in the Eval_Output; every line of a non-sorry warning and its continuation lines is in no section. Add one example test for `R8.2` and `R8.6` on a made-up Lean_Output text with a multi-line error (a hand-made text for the pure function only; the real-Lean test of Requirement 8.8 is in task 5.3).
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6**
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 15.6_

- [x] 4. Checkpoint - Ensure all tests pass
  - Run `npm run test:proof-kit` for the tasks above (the Lean-free tests so far). Ensure all tests pass, ask the user if questions arise.

- [x] 5. Run the real Lean
  - [x] 5.1 Add `findLeanProgram`, `runLean` and `checkPath` to `check-module.mjs`
    - `findLeanProgram(env, platform, homedir)`: `LEAN_BIN` if set and not empty (and, if it names nothing, report only that one place), else `lean` on the PATH, else `.elan/bin/lean.exe` (Windows) or `.elan/bin/lean`. Reads `LEAN_BIN`, PATH and home at each call.
    - `runLean(leanBin, filePath, cwd, timeoutMs)`: spawn with an argument array, no shell, Project_Top as the working folder; kill at the timeout (default 120 seconds) with `child.kill()`, and set `timedOut` to true in the timer that does the kill; `timedOut`, never the name of a signal, says that the timeout ended the run. Returns `{ stdout, code, timedOut }`.
    - `checkPath(candidate, { timeoutMs, leanBin, env, platform, homedir } = {})`: `classifyPath`, read the text, `scanText`, find Lean, run, then section and decide. Returns `refused`, `no-lean` (names the places searched, no Verdict), or `verdict`. Pass the run-end fact `{ code, timedOut }` to `decideVerdict`. A timeout (`timedOut` true) gives `does not check` with the reason `Lean did not finish in 120 seconds`, plus reason (f), worded for the timeout kill, when no Error_Line was printed. A start failure gives `does not check` with the reason `Lean failed to run` and the system's cause (not reason (f)). A run that started and ended with a non-zero code goes to `decideVerdict` like any other run and gets reason (f) when it printed no Error_Line.
    - The timeout override exists only as this argument.
    - _Requirements: 6.1, 6.11, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 9.1, 9.13, 9.14_
  - [x] 5.2 Write `run-lean.test.mjs`: Requirement 7 on the real Lean
    - Tests: `R7.1` the working folder is the Project_Top; `R7.2` `LEAN_BIN` is used; `R7.3` the PATH and then the elan place; `R7.4` `LEAN_BIN` set to a missing name, and `LEAN_BIN` unset with an empty PATH and a made-up home folder, each naming the places looked at and giving no Verdict; `R7.5` the `never-ends` fixture with a short override gives `does not check` with the timeout reason `Lean did not finish in 120 seconds`, and the default timeout constant equals 120 seconds; `R7.6` a program that cannot start; `R7.7` two calls with different `LEAN_BIN` values; `R7.8` a path with a space and a quote is one argument; `R7.9` the schema and the command offer no timeout input (read from the source of the server and the CLI once they exist; until then, assert `checkPath` is the only holder).
    - If no Lean is found, the test fails with the Requirement 7.4 message and is not skipped (`R7.11`).
    - _Requirements: 7.1–7.11, 15.5, 15.6_
  - [x] 5.3 Write `check-fixtures.test.mjs`: the Fixtures end to end on the real Lean
    - Tests: `R9.10` clean file `checks`; error file `does not check` reason (a); sorry file `does not check` reason (b); false axiom with no print line `does not check` with both (c) and (e); clean no-print `incomplete` naming the theorem; `native_decide` `does not check` reason (d); `R9.11` for the sorry fixture the test runs the real Lean itself, finds exit code 0, and finds the verdict `does not check`; `R9.12` expected verdicts come from each Fixture's text or `-- EXPECT:` line; namespaced theorem `checks` (`R15.9`); `R8.7` long `#eval` cut with the marker and the true count, error section, axiom section, a left-out line; `R9.13`/`R9.14`/`R9.15` the `never-ends` fixture run through the Run_Timeout override gives `does not check` with a reason holding `printed no error line`; the test builds the expected reason from the fixture's text and from the fact that the test itself caused the timeout through the override (so the run was killed by the timeout); it compares no signal name and copies nothing from the Check_Module's output; the unit-level rule for a non-zero exit code is tested in task 3.6, on `decideVerdict`; `R6.11`/`R6.13`/`R6.16` every refusal fixture (the three spelling fixtures included) is refused without starting Lean, and the dummy file in the `/-` case is not read (its access time and contents unchanged, and the test's own Lean-start recorder shows no start); `R6.14` `harmless-eval` and `ioerror-word` pass.
    - Added: `R8.8` a test on the real multi-line Lean error of `multi-line-error.lean`. The test runs the real Lean_Program (the one named in `LEAN_BIN`, or found as task 5.1 says) through `checkPath`, and finds that the continuation lines of the error are in the Error_Lines and that none of them is in the Eval_Output. The expected lines are written in the test from the Fixture's own text. No Lean_Output is written by hand and nothing is copied from the Check_Module's output.
    - Added: four checks against the real Lean that have not been seen yet, each with a named test, each run on the Lean_Program named in `LEAN_BIN`: (1) `R9.10` `native-decide-axiom.lean`: the real Lean's `#print axioms` output names an axiom that is not a Lean_Own_Axiom, with no `axiom` declaration in the file; (2) `R8.2`/`R8.7` `unused-variable-warning.lean`: the real Lean prints an unused-variable warning and the warning is left out of all three sections; (3) `R9.15` `never-ends.lean`: the run never ends by itself and is ended by the timeout (through the override), seen as `timedOut` true and not by a signal name; (4) `R15.3` the names used in the fixtures (`IOErrorCount`, `Systematic`, `unsafelyCount`) do not clash with names of Lean's core, so the fixtures that use them check cleanly. Each result is reported as seen, or as not seen if no Lean is found; none is claimed before it is seen.
    - Added: every fixture that skips the `-- EXPECT:` line (`multi-line-error` and any other fixture of this task that has no such line) has its expected verdict and reason written in the test that uses it. The test names the fixture and states the expectation, so that no fixture is without a stated expectation. For `multi-line-error` the expectation is `does not check` with reason (a), written in the `R8.8` test.
    - Any fixture that does not behave as its own text says is reported to the maintainer with the failing input; the fixture or the test is not bent to pass.
    - _Requirements: 6.11, 6.13, 6.14, 6.16, 8.2, 8.7, 8.8, 9.10, 9.11, 9.12, 9.13, 9.14, 9.15, 15.3, 15.6, 15.9_

- [x] 6. Implement the Check_Server
  - [x] 6.1 Write `powers/proof-kit/server/server.mjs`
    - Newline-delimited JSON-RPC 2.0 on stdin/stdout; every own message, log and failure to stderr only through one `log()` helper; no `console.log`; no file writes; no network modules; imports only Node modules and `check-module.mjs` by `import.meta.url`; reads `plugin.json` for its version by `import.meta.url`; never uses `process.cwd()`.
    - Methods: `initialize` (name `lean-check`, version, capabilities `tools` and `prompts`), `tools/list` (one tool, `lean_check`, one required string `path`, description says to give the file's full path), `tools/call` (unknown tool is a JSON-RPC error; missing or non-string `path` is a tool result with `isError: true` naming `path`; `checks` is `isError: false`; any other verdict, refusal or no-lean is `isError: true`), `prompts/list` (one prompt, `prove_function`, two required string arguments), `prompts/get` (the design's fixed template with the two strings verbatim; a missing or non-string argument is a JSON-RPC error naming it; reads no file, runs no program). Invalid JSON gives `-32700`; unknown method gives `-32601`; the server keeps reading. It ends when stdin closes. No state between calls.
    - Sub-items added to `power-files.test.mjs` (written in task 1.2): `R1.6` (the Check_Server is at `server/server.mjs`, and the test of the Check_Server and the Fixtures are in `server/` beside it), and `R2.5` (the file named by the argument of `mcp.json` exists in the Power_Folder). These tests are added here because they need the file this task creates.
    - _Requirements: 1.6, 2.5, 3.1–3.10, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 5.10, 9.7, 9.8, 10.1, 10.2, 10.3, 10.4, 10.5_
  - [x] 6.2 Write `server-protocol.test.mjs`: the protocol against a separate server process
    - Start the server as a child process in a folder that is not the Power_Folder. Tests: `R4.1` initialize; `R4.2` one tool; `R4.3` the `path` schema and description; `R4.4` one prompt; `R4.5` missing and non-string `path` give an error result naming `path`; `R4.6` an unknown tool and an unknown prompt give a JSON-RPC error; `R3.2`/`R3.3` every stdout line parses as JSON-RPC 2.0 and the server's own messages are on stderr; `R3.4`/`R3.11` the files of the Case_Folder and the Power_Folder are the same before and after a call; `R3.8` the server answers when started in a different folder and runs Lean with the Project_Top as the working folder; `R3.10` the process ends when stdin closes; `R5.10` a refusal is an error result with the reason as text; `R9.7`/`R9.8` `checks` is not an error, the other verdicts are; `R10.2`/`R10.3`/`R10.4`/`R10.5` the prompt message.
    - _Requirements: 3.2, 3.3, 3.4, 3.8, 3.10, 3.11, 4.1–4.7, 5.10, 9.7, 9.8, 10.1–10.6, 15.6_
  - [x] 6.3 Write `server-properties.test.mjs`: Properties 6 to 9
    - **Property 6: The server's answer to a call does not depend on call history or concurrency** (`numRuns: 100`; also two server processes at once; the Case_Folder and Power_Folder are byte-for-byte the same before and after).
    - **Property 7: Malformed input never stops the server and always yields a shaped JSON-RPC error** (`numRuns: 100`).
    - **Property 8: A non-string or absent `path` argument is always refused by name, never run** (`numRuns: 100`).
    - **Property 9: The prompt message always carries its two arguments verbatim** (`numRuns: 100`; empty strings, backticks, Markdown characters, non-ASCII).
    - **Validates: Requirements 3.2, 3.3, 3.6, 3.7, 3.9, 3.11, 4.5, 10.1, 10.2, 10.3, 10.6**
    - _Requirements: 3.2, 3.3, 3.6, 3.7, 3.9, 3.11, 4.5, 10.1, 10.2, 10.3, 10.6, 15.6_
  - [x] 6.4 Write `server-source.test.mjs`: the source scan
    - Tests: `R3.1` the server and every file it imports (followed from its own `import` lines) import only Node modules and files of the Power_Folder named relative to the file; `R3.5`/`R3.12` none imports `node:net`, `node:http`, `node:https`, `node:dgram`, `node:tls`, `node:dns` and none uses `fetch`; `R3.4`/`R3.12` no call that writes a file (`writeFile`, `appendFile`, `createWriteStream`, `mkdir`, `rm`, `rename`, `copyFile`, `fs.open` for writing) in those sources; `R3.6` no top-level `let` or `var` that a call sets.
    - _Requirements: 3.1, 3.4, 3.5, 3.6, 3.12, 15.6_

- [x] 7. Implement the Check_Command
  - [x] 7.1 Write `scripts/proof-check.mjs` and add the two scripts to `package.json`
    - Exactly one positional path (else a usage line, exit code other than 0). Make it a Full_Path with `path.resolve` against `process.cwd()`. If the name is the Runner_File (case-insensitive), print that `Run.lean` is not checked, read nothing, start no Lean, exit 0, before any call into the Check_Module. Otherwise call `checkPath` from `powers/proof-kit/server/check-module.mjs`, print the Verdict, reasons and sections to stdout, exit 0 only for `checks`. Hold no copy of any rule. Write no file.
    - In `package.json`, change only the `scripts` block, adding only `"proof:check": "node scripts/proof-check.mjs"` and `"test:proof-kit": "node --test \"powers/proof-kit/server/*.test.mjs\""`. Do not touch `test`, dependencies or any other field.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 15.4, 17.2, 17.3_
  - [x] 7.2 Write `proof-check-command.test.mjs`
    - Run the command as a separate process: `R14.2` a relative path from a folder inside a Case_Folder and again from another folder; `R14.3` output holds the verdict, reasons and sections; `R14.4` exit 0 for the clean fixture; `R14.5` non-zero for `incomplete`, `does not check`, a refusal, and no Lean found (`LEAN_BIN` set to a missing name); `R14.6` `Run.lean` and `RUN.LEAN` are passed by with exit 0, no read (the test checks no Lean start by pointing `LEAN_BIN` at a missing name and still getting exit 0); `R14.7` no path and two paths; `R14.1`/`R14.8` the command's source holds no scan or verdict rule of its own and no file-writing call; `R15.4` the `package.json` scripts block holds `proof:check` and `test:proof-kit`, and `test` does not run `test:proof-kit`; `R17.2` the scripts block gained only those two entries.
    - _Requirements: 14.1–14.9, 15.4, 17.2, 17.3_

- [x] 8. Write the Skill
  - [x] 8.1 Write `powers/proof-kit/skills/prove-in-lean/SKILL.md`
    - Front matter with `name: prove-in-lean` and a `description` that says to use it when asked to prove a property of a function of this project in Lean. A numbered list of short steps covering every item of Requirements 12.1–12.9 and 13.1–13.7, in this order: read the function and spec; write the model under `proof/` with a header naming the source file and lines; state the intent as theorems with one plain comment line each; one concrete witness per theorem; Lean's core library only; no `sorry`, `admit` or own axiom; one `#print axioms` per theorem; no IO or file reads in proof files; check with `lean_check` by full path after every change, never a shell command; differential test through `proof/Run.lean` (the only Lean text that may use IO, no import, no Lean project file, not checked by itself, reads only stdin and writes only stdout, never given to `lean_check`); the test command joins model and runner in a temporary file outside this repository; result file with `cases`, `agree`, `firstMismatch`, fails on the first difference; a stuck proof becomes a `bug_<property>` theorem checked in Lean plus a script on the real unmodified code; stop after eight failed checks and report the theorem and Lean's message; never weaken a theorem.
    - State that a theorem is about the model and that the differential test ties the model to the code only as far as the inputs it ran (R13.9). Say the skill is "not run" (R17.5). Use no Banned_Word (so not the word "free"; write "without" or "no" in other phrasing). Name no person: this part of Requirement 11.5 is checked by reading `SKILL.md` before the commit, not by a test (as Requirement 1.9).
    - _Requirements: 11.1–11.5, 12.1–12.9, 13.1–13.7, 13.9, 17.5, 17.10_
  - [x] 8.2 Write `skill.test.mjs`
    - The phrase set for each criterion is written in the test (the design does not list them; the maintainer may adjust the sets). Tests: `R11.1` front matter fields; `R11.2` name; `R11.3` description; `R11.4` the steps are a numbered list and each is short (a fixed line-length ceiling written in the test); `R11.5` no Banned_Word (only this part of 11.5; "the Skill names no person" has no test, because a test would have to hold the text it forbids, and is checked by reading the Skill before the commit); `R12.1`–`R12.9` and `R13.1`–`R13.7` one test per criterion, each failure message names the missing step; `R13.9` the model-versus-code statement is present and no sentence claims a model proves the real function.
    - Sub-item added to `power-files.test.mjs` (written in task 1.2): `R1.5` (the Power_Folder holds exactly one skill, at `skills/prove-in-lean/SKILL.md`). It is added here because it needs the file that task 8.1 creates; this task therefore runs after 1.2.
    - _Requirements: 1.5, 11.1–11.6, 12.10, 13.8, 13.9_

- [x] 9. Add the Keys_Scan_Test to `npm test`
  - [x] 9.1 Write `tests/proof-keys-walk.ts` (a helper, not a test)
    - A function that walks every file under a given folder at any depth and returns `{ file, line }` for each line that `findRefusedText` (imported from `powers/proof-kit/server/check-module.mjs`) reports, by the Glossary rule (ignoring letter case, either slash), so `Data/Accounts`, `data\accounts` and `KEYS.CSV` are found. It carries no second list and no second matcher. It never makes the folder and never prints a matched line's other text. If `npm run check` does not accept the `.mjs` import, add a `declare module` line in a `tests/` declaration file; touch no other config.
    - _Requirements: 16.1, 16.2, 16.3, 16.4_
  - [x] 9.2 Write `tests/proof-keys-scan.test.ts` (Vitest example test)
    - Tests: `R16.1` the walk over the repository's own `proof/` finds no Refused_Text, the Runner_File included; `R16.3` when `proof/` does not exist the test passes and its name says that no folder was found, and no folder is made; `R16.2` the failure message names file and line only (checked on a made-up folder); `R16.6` made-up folders in `data/derived/proof-kit-tests/`: each Refused_Text, and each of the spellings `Data/Accounts`, `data\accounts` and `KEYS.CSV`, in a file at depth one and at depth two, a folder with none, an empty folder, each removed afterwards and never run against `proof/`; `R16.4` the test file imports the matcher from the Check_Module and holds no list of its own.
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6_
  - [x] 9.3 Write `tests/proof-keys-scan.property.test.ts` (Vitest and fast-check)
    - **Property 10: The keys/accounts-folder scan finds a planted occurrence at any depth in any file** (`numRuns: 100`). Random trees in a temporary folder under `data/derived/proof-kit-tests/`, removed after each run. The planted Refused_Text is drawn in random letter-case variants of `keys.csv` and `data/accounts` and, for `data/accounts`, with a forward slash or a backslash; the walk reports file and line only, and nothing for a tree with no planted text.
    - **Validates: Requirements 16.1, 16.2, 16.4, 16.6**
    - _Requirements: 16.1, 16.2, 16.4, 16.6_

- [-] 10. Final checkpoint - Run both suites, record the results, stop for the Walk
  - Run `npm test` and `npm run test:proof-kit` in this session and see both pass before claiming it. If `test:proof-kit` fails for a missing Lean, report it (Requirement 7.4 message) and stop; do not skip.
  - Write the two results (date, command, pass/fail counts, the Lean_Program used) to a new file `docs/kiro/evidence/proof-kit-test-results.txt`. Do not edit `docs/kiro/log.md` (the maintainer copies the one-line record).
  - Confirm with `git status` that only new files and the `package.json` scripts block changed, and that nothing under `.github/workflows` or `docs/research/` changed.
  - Requirement 1.9 (no person named in any file of the Power_Folder) has no test in code. Read every file of the Power_Folder before the commit and report the result; a test would have to hold the text it forbids.
  - Requirement 11.5, "the Skill names no person", has no test in code either. Read `skills/prove-in-lean/SKILL.md` before the commit and report the result, for the same reason.
  - Describe every part of the power as "not run" until the Walk. The Walk (import into Kiro, start the server from the imported copy, call `lean_check` on a made-up file) is the maintainer's, is not a gate of `npm test`, and the closing `npm run accept` is not part of this spec. Stop here.
  - K2, 4 December 2026 (record: `docs/kiro/evidence/cli-lane4-proof-kit-k2-2026-12-04.md`): the power was installed from `powers/proof-kit/` with Kiro's command line, the installed folder was byte-identical, and in a new chat the `lean_check` tool, given full paths, returned "Verdict: checks" for a clean file in a proof folder, "Verdict: does not check" with Lean's error for a false theorem, "Verdict: does not check" with reason (b) for a file that uses `sorry`, and "Refused: the file is not in the proof folder of a project" for a clean file outside any proof folder. Not shown: the `prove_function` prompt was not called, the skill was not loaded by a call, and whether the server received `LEAN_BIN` from Kiro was not seen. The reading of the power's other files for names of persons (R1.9, R11.5) is also not done, so task 10 stays in progress.
  - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7, 17.8, 17.9, 17.10_

## Notes

- Test sub-tasks are not marked optional: the project's working agreement makes the tests of a task mandatory, and every acceptance criterion a task cites has a named test.
- Property numbers refer to the Correctness Properties of `design.md`. Properties 1 to 9 are `node:test` files; Property 10 is a Vitest file because Requirement 16.5 puts the Keys_Scan_Test in `npm test`.
- Tests that need Lean fail, and are not skipped, when no Lean is found. Whether Lean is installed on this PC is not confirmed here.
- The Walk of Requirement 17.6–17.7 needs Kiro and is not a coding task, so it is not in the list.

### Maintainer decisions (not edited by these tasks)

1. `.kiro/steering/structure.md`: add `powers/proof-kit/` (with its `server/`, `fixtures/`, `skills/`), `proof/`, `scripts/proof-check.mjs`, `tests/proof-keys-*.ts`, and the folder `data/derived/proof-kit-tests/`.
2. `.kiro/steering/tech.md`: add Lean 4 as a program this project runs, the commands `npm run proof:check` and `npm run test:proof-kit`, and the fact that `test:proof-kit` is not part of `npm test`.
3. Confirm the number the design introduces: Output_Limit 2000 characters. Run_Timeout is 120 seconds, fixed by the requirements.
4. Confirm that the line-classification rule reads Lean's plain-text output (not `--json`).
5. Confirm the phrase sets that `skill.test.mjs` uses for Requirements 12 and 13, since the design does not list them.
6. The two open points in `requirements.md` (comments refused for Refused_Words, steering lines) stay as the requirements state them. The Refused_Texts rule is now settled in the requirements: ignoring letter case, either slash.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "8.1"] },
    { "id": 1, "tasks": ["1.2", "2.2", "3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3", "8.2"] },
    { "id": 3, "tasks": ["3.4", "3.5", "9.1"] },
    { "id": 4, "tasks": ["3.6", "9.2", "9.3"] },
    { "id": 5, "tasks": ["3.7"] },
    { "id": 6, "tasks": ["3.8"] },
    { "id": 7, "tasks": ["3.9"] },
    { "id": 8, "tasks": ["4"] },
    { "id": 9, "tasks": ["5.1"] },
    { "id": 10, "tasks": ["5.2", "5.3", "6.1", "7.1"] },
    { "id": 11, "tasks": ["6.2", "6.3", "6.4", "7.2"] },
    { "id": 12, "tasks": ["10"] }
  ]
}
```

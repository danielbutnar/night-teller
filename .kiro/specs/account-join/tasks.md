# Implementation Plan: account-join

## Overview

The join is built in TypeScript (the design names TypeScript files under `src/`; Node 24, Vitest, fast-check, all already in `package.json`). Each component follows the same order: its example tests first, then the code, then its property tests. No task adds a dependency, calls the network, opens `data/accounts/keys.csv`, writes under `data/accounts/`, or edits `docs/research/`. Only `scripts/accept.mjs` opens the keys file. No test holds a bank name: names come from the saved register at run time, or are made-up placeholders that appear in neither `accounts.csv` nor `trade-names.csv`.

Every test sub-task is required. A criterion counts as covered only when a named test cites it; each test sub-task below names its file and the criteria it checks.

Task 10.2 needs one choice the design leaves open: how the runner hands rows and key lines to the acceptance tests without those tests opening a file. Use Vitest's own programmatic API, which is already installed. If that does not work, stop and ask Daniel before choosing anything that needs a new dependency.

## Tasks

- [x] 1. Update `structure.md` for the new layout
  - Edit `.kiro/steering/structure.md` only. Add `src/` with `accounts/`, `register/`, `join/`, `accept/`, as in the design's file layout.
  - Add `scripts/accept.mjs`, `accept-result.json` at the project root (written by the runner), and under `tests/`: `*.test.ts`, `*.property.test.ts`, `acceptance/account-join/`, and the folder of fixtures.
  - Remove the line "No source directory exists yet".
  - Test: none needed for a steering file. Check by reading the file back; `npm test` still passes.
  - _Requirements: 7.1 (Source_Files are under `src/` and `scripts/`)_

- [x] 2. Read the accounts table (`src/accounts/read-accounts-table.ts`)
  - [x] 2.1 Write example tests in `tests/read-accounts-table.test.ts`
    - Test "reads quoted commas and takes the first line as column names": Requirement 1.1.
    - Test "rejects a row with the wrong cell count, names its row number and cells found, and keeps parsing the rest": 1.2, 1.3, 1.4.
    - Test "reads row number, legal name, page address and trade-name column from the named columns": 1.5, 1.6, 1.7, 1.8.
    - Test "a rejected row is not in `rows`": 1.11.
    - Test "a row whose first cell is not a whole number is rejected with `row: null` and its line number (column names are line 1)": 1.13.
    - Test "a rejected row keeps its row number so the keys check can still pair it": 1.12 (the failing outcome itself is tested in 9.1).
    - Use made-up table text built in the test. Do not read `accounts.csv`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.11, 1.12, 1.13_
  - [x] 2.2 Implement `parseAccountsTable(csvText)` with the types `AccountRow`, `RejectedRow`, `ReadAccountsTableResult`
    - Pure: text in, result out. No file access.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.11, 1.13_
  - [x] 2.3 Write property tests in `tests/read-accounts-table.property.test.ts`
    - **Property 1: Malformed rows are rejected, named, and never tied.** At least 100 cases. Validates 1.2, 1.3, 1.4, 1.9, 1.11.
    - **Property 2: Parsing does not depend on row order.** At least 1,000 cases. Rejected rows without a number are compared by their cells, sorted. Validates 1.10.
    - _Requirements: 1.2, 1.3, 1.4, 1.9, 1.10, 1.11_

- [x] 3. Read the trade-names table (`src/accounts/trade-names-table.ts`)
  - [x] 3.1 Write example tests in `tests/trade-names-table.test.ts`
    - Test "reads the three columns in order": Requirement 12.1.
    - Test "a file holding only the header returns an empty table": 12.2.
    - Test "a wrong header throws and names the line": 12.5, 12.6.
    - Test "a line with the wrong cell count throws and names the line": 12.5, 12.6.
    - Made-up tables only.
    - _Requirements: 12.1, 12.2, 12.5, 12.6_
  - [x] 3.2 Implement `parseTradeNamesTable(csvText)` and `TradeNameLine`
    - Pure. It never writes any file (12.3, 12.4 are checked in 8.1).
    - _Requirements: 12.1, 12.2, 12.5_

- [x] 4. Read the register (`src/register/read-register.ts`)
  - [x] 4.1 Write example tests in `tests/read-register.test.ts`
    - Test "parseRegister keeps NAME, CERT, WEBADDR and drops CITY and STALP": Requirement 2.1, 2.3. Varying CITY or STALP on otherwise identical institutions changes nothing the parser returns.
    - Test "parseRegister on invalid JSON, or on JSON that is not an array of objects with NAME, CERT, WEBADDR, throws naming `data/cache/fdic-institutions.json`": 2.5, 2.7.
    - Test "parseRegisterNote returns `requestedAt`": 2.4.
    - Test "parseRegisterNote on invalid JSON or a missing field throws naming `data/cache/fdic-institutions.note.json`": 2.6, 2.7.
    - Test "made-up missing and unreadable files make the runner's file-reading helper report the right file name": 2.5, 2.6, 2.7. The helper lives in `scripts/accept.mjs` (task 10.2); this test is written in 10.1 and cited here.
    - Made-up fixtures only. No network.
    - _Requirements: 2.1, 2.3, 2.4, 2.5, 2.6, 2.7_
  - [x] 4.2 Implement `parseRegister(json)`, `parseRegisterNote(json)`, `Institution`, `RegisterNote`
    - Pure parsers. No file access, no network.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

- [x] 5. Normalise names (`src/join/normalise-name.ts`)
  - [x] 5.1 Write example tests in `tests/normalise-name.test.ts`
    - Test "National Association and N.A. normalise alike": Requirement 3.1.
    - Test "every entry of the approved legal-tail list is removed when it closes the name, including two tails in a row": 3.1, 3.5.
    - Test "a closing word not on the list (made-up) stays in place": 3.6.
    - Test "a tail in the middle of a name stays": 3.5.
    - Test "a name that normalises to empty returns the empty string": 3.5.
    - Test "the approved list holds no distinguishing word such as Bank or Trust": 3.7 (assert on the exported list).
    - Test "a row whose closing words are not on the list and that no step ties is reported Untied": 3.8, checked through the join in 7.1 and cited there.
    - _Requirements: 3.1, 3.5, 3.6, 3.7, 3.8_
  - [x] 5.2 Implement `normaliseName(name)` with the approved legal-tail list exported from the same module
    - Use exactly the list Daniel approved in the design.
    - _Requirements: 3.1, 3.3, 3.5, 3.6, 3.7_
  - [x] 5.3 Write property tests in `tests/normalise-name.property.test.ts`
    - Generators draw names from `data/cache/fdic-institutions.json` through `parseRegister`; they also find register names that end in two approved tails at run time (3.4).
    - **Property 3: Normalisation collapses case, punctuation and an approved legal tail.** At least 1,000 cases. Validates 3.1, 3.5, 3.6.
    - **Property 4: Normalisation is idempotent.** At least 100 cases. Validates 3.3.
    - **Property 5: Distinct institutions normalise to distinct names.** At least 100 cases. A failing pair is reported, not skipped. Validates 3.2. Do not weaken the test if it fails: report the pair.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 6. Reduce web addresses to domains (`src/join/domain.ts`)
  - [x] 6.1 Write example tests in `tests/domain.test.ts`
    - Test "scheme, port, path, leading www. and case are ignored": Requirement 4.3.
    - Test "a sub-domain is not equal to its parent host": 4.4.
    - Test "an empty or unparseable address returns null": 4.2, 4.6.
    - _Requirements: 4.2, 4.3, 4.4, 4.6_
  - [x] 6.2 Implement `reduceDomain(address)`
    - _Requirements: 4.2, 4.3, 4.4_

- [x] 7. The join (`src/join/join.ts`)
  - [x] 7.1 Write example tests in `tests/join.test.ts`
    - Build every Institution at test time from the saved register through `parseRegister`; no bank name is typed in the test.
    - Test "a row whose address equals exactly one institution's domain is tied to it": Requirement 4.1.
    - Test "an institution with an empty WEBADDR is never tied by domain": 4.2.
    - Test "a row on a sub-domain is not tied by that domain": 4.4 (design example c).
    - Tests of the narrowing rule (made-up institutions that share a web address and differ in name; written again in task 14): the legal name narrows the domain's fits to one and ties; the trade name narrows them to one and ties; a legal name that fits none of them leaves the row Untied naming the domain's fits; a legal name that narrows them to two and a trade name that fits none of those leaves the row Untied naming the two; two that remain after the last step are named in ascending CERT order: 4.5, 5.1, 5.2, 5.3, 5.4, 5.8, 5.9.
    - Test "a row with an empty page address is matched by names only and carries `addressMissing: true`": 4.6.
    - Test "a row whose address fits nothing is tied by its legal name": 5.1 (design example b).
    - Test "N.A. against National Association ties": 3.1 (design example d).
    - Test "a brand the register holds under another name stays Untied until a made-up trade-names line holds it, then ties to the parent": 5.2, 3.8 (design example a).
    - Test "an empty `legal_name_on_page` skips the legal-name step": 5.6.
    - Test "once a step ties a row no later step runs", including a row tied by narrowing whose later trade-name line would point to another institution: 5.3, 5.7.
    - Test "no step ties a row: Untied with `fitting: []`, no guess": 5.5.
    - Test "two institutions sharing a CERT both fit and the row names both": 5.8, 5.10 (the legal-name step is the last that runs, so both remain).
    - Test "a name that normalises to empty fits no institution": 6.3.
    - Test "CITY and STALP varied on otherwise identical institutions never change a tie": 2.3.
    - Test "the join makes no network call and `src/` imports no network module": 2.2.
    - _Requirements: 2.2, 2.3, 3.1, 3.8, 4.1, 4.2, 4.4, 4.5, 4.6, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 6.3_
  - [x] 7.2 Implement `joinRow` and `joinAccounts` with `JoinResult`
    - Pure. No `keys` parameter, no file-system import, no network import.
    - Order: domain, legal name, trade name. Each step looks among the Candidates (the whole register until a step fits at least one institution, then those that fit). `fitting` in ascending CERT, then NAME, then WEBADDR. Changed to the narrowing rule in task 14.
    - _Requirements: 4.1, 4.2, 4.4, 4.5, 4.6, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 8.1, 8.2_
  - [x] 7.3 Write property tests in `tests/join.property.test.ts`
    - Generators draw names and addresses from the saved register.
    - **Property 6: Domain reduction and exact-match tying.** At least 100 cases. Validates 4.1, 4.2, 4.3, 4.4.
    - **Property 7: A step that fits two or more narrows the next step, and the row is tied when exactly one remains.** At least 100 cases. Validates 4.5, 5.3, 5.4, 5.8, 5.9, 5.10.
    - **Property 8: The three steps run in order, each over the Candidates the steps before left.** At least 100 cases. Validates 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9.
    - **Property 9: End-to-end confluence, case/punctuation/tail invariance, valid ties, and idempotence.** At least 1,000 cases. Part (b) fails the test unless some generated names tie. Validates 6.1, 6.2, 6.3, 6.4.
    - **Property 10: The join's result does not depend on any keys file.** At least 100 cases. Runs the join in three scenarios (a made-up keys file, none, wrong keys) and asserts only that the three results equal each other, never against an expected tie. Uses made-up keys; runs without Daniel's keys. Validates 8.3, 8.4, 8.5, 8.6.
    - **Property 14: A trade-names line ties its own rows and no others.** At least 100 cases. Validates 5.2, 5.3, 12.1, 12.2.
    - A failing property reports its smallest counterexample. Do not edit the test to pass.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 6.1, 6.2, 6.3, 6.4, 8.3, 8.4, 8.5, 8.6, 12.1, 12.2_
  - [x] 7.4 Write the integration test in `tests/join.integration.test.ts`
    - Name the file `*.test.ts` so Vitest runs it in `npm test`.
    - Test "the join completes over the whole real register with a made-up table and every row gets exactly one outcome": Requirements 6.5, 6.6, 6.13.
    - Build the table at run time from `data/cache/fdic-institutions.json` with a fixed seed. Size: at least the real accounts table's row count (read the count from the table's text in the test) and at most the register's institution count: 6.12.
    - Most rows take an institution's name and address (6.7); some take a name changed beyond what the Normaliser removes (6.8); some take a name and address that fit nothing (6.9).
    - Build made-up trade-names lines at run time (6.10). Write no file.
    - Assert the run completes, and that all four paths occur: domain tie, legal-name tie, trade-name tie, Untied (6.11). Assert nothing about which institution a row ties to (6.13).
    - Test "the test opens no network connection and no keys file": 6.14.
    - Runs in `npm test` (6.15).
    - _Requirements: 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12, 6.13, 6.14, 6.15_

- [x] 8. Keep bank names and file writes out of the source
  - [x] 8.1 Write `tests/source-hygiene.test.ts`
    - Test "name test: no string of `accounts.csv` or `trade-names.csv` appears in a file of `src/` or `scripts/`": Requirement 7.1, 7.2, 7.3, 7.4. The test reads those two tables and the source folders only, never the keys file and never a recursive search over `data/`. Compare cell values of the name columns that are longer than a few characters; state the minimum length in the test and explain why.
    - Test "no file of `src/` imports a write or network function (writeFile, appendFile, createWriteStream, fetch, http, https, net)": 12.3, 12.4, 2.2.
    - Test "`src/join/join.ts` imports no file-system module": 8.1, 8.2.
    - Test "no file names the keys file outside the allowed ones": 8.1, 9.10. The test reads every file under `src/` and under `tests/acceptance/` and fails if one of them names `keys.csv`. Among the files under `scripts/`, only `scripts/accept.mjs` and the hook scripts under `scripts/hooks/` may name it. Reason: the hook scripts, their tests and the runner's own tests name the file on purpose. Build the pattern from parts so this test file does not name the keys file itself.
    - _Requirements: 2.2, 7.1, 7.2, 7.3, 7.4, 8.1, 8.2, 9.10, 12.3, 12.4_

- [x] 9. The key checker (`src/accept/key-checker.ts`)
  - [x] 9.1 Write example tests in `tests/key-checker.test.ts`
    - Made-up tables, made-up joins results and made-up keys lines. No `keys.csv`.
    - Test "empty keys file fails": Requirement 9.2.
    - Test "a table row with no line fails and reports the row number": 9.3.
    - Test "a line naming a row the table lacks fails and reports the line's number in the Keys_File": 9.4.
    - Test "a row number that is not a whole number fails": 9.5.
    - Test "a key that is neither a whole number nor `none`, or a wrong cell count, fails, names the line by its number in the Keys_File as malformed, and the output holds none of its cells": 9.6.
    - Test "a row number repeated fails and reports the numbers of both lines in the Keys_File": 9.7.
    - Test "a keys file with its two columns swapped, and a line that holds only a nine-digit key, each fail the run, and no key appears in the result or its reasons": 9.14.
    - Test "no row compared with a Key fails": 9.8.
    - Test "row numbers compare as whole numbers (`07` equals `7`)": 9.9.
    - Test "the checker has no file access": 9.10 (call it with no file system available and check the signature takes only values).
    - Test "a rejected row without a number fails the run and is reported by line number as a row without a number": 9.13, 1.13.
    - Test "a Tie equal to the Key is right": 10.1.
    - Test "a Tie different from the Key fails and is named by the Tie, never by the Key": 10.2.
    - Test "an Untied keyed row fails and is named Untied, without the institutions that fit": 10.3, 10.6.
    - Test "a `none` line is unchecked, not failed": 10.4, 10.5.
    - Test "a rejected row that carries a Key fails as rejected with cells found, and is not treated as missing": 10.7, 1.12.
    - Test "counts: table rows, key lines (plain count of non-empty lines), compared, unchecked; unequal first and second counts fail": 11.4, 11.7.
    - Test "a pass needs at least one compared row": 11.1, 13.3.
    - Test "no Key value appears anywhere in the result": 10.6, 11.6.
    - Test "all of the above run without Daniel's keys": 9.11, 10.8.
    - _Requirements: 1.12, 1.13, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 9.13, 9.14, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 11.1, 11.4, 11.6, 11.7, 13.3_
  - [x] 9.2 Implement `checkKeys` and its types (`KeyedLine`, `RowCheck`, `KeyCheckResult`)
    - Pure. No file access. The result holds no Key and, for an Untied row, no institution that fits.
    - _Requirements: 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.13, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 11.1, 11.4, 11.5, 11.6, 11.7_
  - [x] 9.3 Write property tests in `tests/key-checker.property.test.ts`
    - Freely generated tables, lines and keys files.
    - **Property 11: Reported counts always reconcile.** At least 100 cases. Validates 9.9, 11.4, 11.7.
    - **Property 12: Every keyed row is classified exactly once, and no Key appears in the output.** At least 100 cases. Validates 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7.
    - **Property 13: A passing key check means every row was paired and compared.** At least 100 cases. Validates 9.2, 9.3, 9.4, 9.7, 9.8, 9.13, 11.4, 11.7.
    - _Requirements: 9.2, 9.3, 9.4, 9.7, 9.8, 9.9, 9.13, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 11.4, 11.7_

- [x] 10. The acceptance runner and `npm run accept`
  - [x] 10.1 Write tests in `tests/accept-runner.test.ts` (runner exercised as a child process or imported function, against made-up files in a temp folder)
    - Point `ACCEPT_KEYS` at a made-up keys file in a temp folder. Never open `data/accounts/keys.csv`.
    - Write this test first. Test "given through `ACCEPT_KEYS` a made-up keys file in a temporary folder whose keys have nine digits, so that no row is tied as its key says, the runner prints none of those keys on standard output or standard error, and its result file holds none of them, also when the made-up file's two columns are swapped": 9.14, 10.6, 11.6.
    - Test "when the keys file path does not exist the runner exits non-zero, prints `keys file missing`, and writes no `accept-result.json`": Requirements 9.1, 13.1, 13.2.
    - Test "`ACCEPT_KEYS` selects the keys file; unset, the default path is `data/accounts/keys.csv`" (assert on the resolved path value only, without opening the default): 9.12.
    - Test "a missing or unreadable register file and note file make the run fail naming the file": 2.5, 2.6, 2.7.
    - Test "the register's `requestedAt` appears in `accept-result.json` as `registerReadAt`": 2.4.
    - Test "result file holds pass or fail, the four counts, the unchecked rows, and failing rows named as the checker names them, and holds no Key": 11.2, 11.3, 11.4, 11.5, 11.6.
    - Test "exit code is non-zero when any row failed or the run failed, and zero when all conditions pass": 11.8, 11.9.
    - Test "the runner does not claim a pass when no row was compared": 13.3.
    - Test "the runner writes only `accept-result.json`; it never writes the accounts table or the trade-names table": 12.3, 12.4.
    - _Requirements: 2.4, 2.5, 2.6, 2.7, 9.1, 9.12, 9.14, 10.6, 11.2, 11.3, 11.4, 11.5, 11.6, 11.8, 11.9, 12.3, 12.4, 13.1, 13.2, 13.3_
  - [x] 10.2 Implement `scripts/accept.mjs` and add `"accept": "node scripts/accept.mjs"` to `package.json` scripts
    - The only code that opens a keys file: path from `ACCEPT_KEYS`, else `data/accounts/keys.csv`.
    - Reads the accounts table, register, note and trade-names table; calls `parseAccountsTable`, `parseRegister`, `parseRegisterNote`, `parseTradeNamesTable`, `joinAccounts`, `checkKeys`; writes `accept-result.json` at the project root; sets the exit code.
    - If the keys file is missing: print `keys file missing`, exit non-zero, change nothing else. Do not create the file, do not substitute made-up keys, do not skip the check. Daniel adds the file.
    - Runs every folder under `tests/acceptance/` and hands the account-join tests their data as values (see Overview). Imports `.ts` sources through Node 24's type stripping; if that does not work in this repository, report it and ask before adding a build step.
    - Prints no Key and no institution named by a Key.
    - Does not run the acceptance step against `data/accounts/keys.csv` inside this task. Running it for real is task 13.
    - _Requirements: 2.4, 2.5, 2.6, 9.1, 9.12, 11.2, 11.3, 11.4, 11.5, 11.6, 11.8, 11.9, 13.1, 13.2, 13.3_

- [x] 11. Acceptance tests for the wiring (`tests/acceptance/account-join/`)
  - [x] 11.1 Write `tests/acceptance/account-join/wiring.test.ts`
    - Test "the tests receive the table's rows and the keys lines as values from the runner and open no file": Requirement 11.10.
    - Test "join results and the key checker agree with `accept-result.json` for the same data": 11.1, 11.4.
    - Test "no row of either table and no Key is written in the test file": 11.10.
    - Tell Daniel when this is written. He accepts it, and after that the folder is frozen: no later task writes there.
    - _Requirements: 11.1, 11.4, 11.10_

- [x] 12. Checkpoint - Ensure all tests pass
  - Run `npm run check` and `npm test`. Claim a pass only after seeing both pass in this session.
  - Ask Daniel if any test fails. Report the failing input; do not edit a test to make it pass.
  - _Requirements: 9.11, 10.8_

- [-] 13. Run `npm run accept` and record the result
  - Run `npm run accept`.
  - If it prints `keys file missing`, report that and change nothing. Do not create, copy or fake a keys file. Do not read it. Daniel adds it.
  - If it runs, report only what `accept-result.json` holds: pass or fail, the four counts, the unchecked row numbers, and each failing row as named there. Do not open `keys.csv` to explain a failure.
  - Give the one-line record for `docs/kiro/log.md`: what changed and which tests cover it.
  - _Requirements: 9.1, 11.1, 11.2, 11.8, 11.9, 13.1, 13.2, 13.3_

- [x] 14. Change the join to the narrowing rule (Daniel's decision to change the spec)
  - Added after task 13's first run.
  - The requirements (4.5, 5.1 to 5.10), the glossary and the design (Property 7, Property 8, the `join.ts` section) are already changed. This task changes the tests, then the code.
  - [x] 14.1 Rewrite the tests of the old rule, before the code
    - `tests/join.test.ts`: replace the test "two institutions with the same reduced domain leave the row Untied naming both, in ascending CERT order" with the narrowing examples listed in 7.1, and rewrite the "multi" part of "once a step ties a row no later step runs".
    - `tests/join.property.test.ts`: rewrite Property 7 and the reference of Property 8 to the new rule.
    - Every institution in the new tests is made up: they share a web address and differ in name. No bank is named.
    - Run `npx vitest run join` and show the new tests fail against the unchanged `src/join/join.ts`. Do not change `tests/acceptance/`.
    - Covered by, in `tests/join.test.ts`, the describe "a step that fits two or more narrows the next step" (the legal name narrows to one; the trade name narrows to one; the legal name looks only among the domain's fits; a trade-name line that fits none leaves the row Untied naming them all; the legal name narrows to two and a trade name fits none; two that remain are named in ascending CERT order; institutions that share a CERT; a page address no institution holds) and "once a step ties a row no later step runs", "no step ties a row: Untied with fitting: [], no guess", and "two institutions sharing a CERT both fit and the row names both"; in `tests/join.property.test.ts`, the describe "property 7" (eight tests) and "property 8: the result equals trying domain, then legal name (if not empty), then trade name, each among the institutions the steps before kept". Done in the spec-change chat, committed in 532463c. The failing run against the old `join.ts` was not repeated here.
    - _Requirements: 4.5, 5.1, 5.2, 5.3, 5.4, 5.5, 5.8, 5.9, 5.10_
  - [x] 14.2 Change `src/join/join.ts` to the narrowing rule
    - Keep the signature of `joinRow` and `joinAccounts` and the shape of `JoinResult`. No bank fact in the code.
    - Covered by the tests named in 14.1, and for 5.6 and 5.7 by `tests/join.test.ts` "an empty legal_name_on_page skips the legal-name step" and "once a step ties a row no later step runs"; for the whole register by `tests/join.integration.test.ts` "the join completes over the whole real register with a made-up table and every row gets exactly one outcome"; for no bank fact in the code by `tests/source-hygiene.test.ts`. Done in the spec-change chat, committed in 532463c.
    - _Requirements: 4.5, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10_
  - [x] 14.3 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test and its input; do not weaken one.
    - Seen in this session: `npm run check` exit 0; `npm test` 187 Vitest tests in 16 files and 197 Node tests, none failing. Criteria 5.1 to 5.10 are covered by the tests named in 14.1 and 14.2.
    - _Requirements: 5.1 to 5.10_

## Notes

- Every test sub-task is required. None is optional.
- Tests are written before the code they test (2.1 before 2.2). A property-test task follows the task it checks.
- Daniel makes every commit. No task runs `git commit` or `git push`.
- `accept-result.json` is written to the project root by the runner. Whether it goes in `.gitignore` is Daniel's call; no task changes `.gitignore`.
- Requirement 6.5's full-size run reads the real register under `data/cache/` and writes no file.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1", "5.1", "6.1"] },
    { "id": 2, "tasks": ["2.2", "3.2", "4.2", "5.2", "6.2"] },
    { "id": 3, "tasks": ["2.3", "5.3"] },
    { "id": 4, "tasks": ["7.1"] },
    { "id": 5, "tasks": ["7.2"] },
    { "id": 6, "tasks": ["7.3", "7.4", "8.1", "9.1"] },
    { "id": 7, "tasks": ["9.2"] },
    { "id": 8, "tasks": ["9.3", "10.1"] },
    { "id": 9, "tasks": ["10.2"] },
    { "id": 10, "tasks": ["11.1"] },
    { "id": 11, "tasks": ["12"] },
    { "id": 12, "tasks": ["13"] },
    { "id": 13, "tasks": ["14.1"] },
    { "id": 14, "tasks": ["14.2"] },
    { "id": 15, "tasks": ["14.3"] }
  ]
}
```

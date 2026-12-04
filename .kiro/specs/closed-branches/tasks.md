# Implementation Plan: closed-branches

## Overview

The design is in TypeScript, so every task uses TypeScript on Node 24, Vitest and fast-check. Tests come before the code they test, and each property test comes right after the task it checks. Every test task is required. The new code lives under `src/closings/`. The plain page changes only where Requirement 10.5 allows. No task writes in `tests/acceptance/closed-branches/`, `docs/research/` or `data/accounts/`, and no task commits or pushes (the maintainer commits). Nothing is mocked on the demo path. Until the Walk and the Hand_Check are both recorded, every text about closed branches outside the tests says "not run".

Every test name carries the number of the Requirement and of the criterion it checks (Requirement 15.9). Every property test carries the comment `Feature: closed-branches, Property <n>: <title>`, names the requirements it validates, and uses 1,000 cases for Properties 1, 2 and 3 and at least 100 for the others (Requirement 12.7). A failing property test keeps its shrunk counterexample as an example test and is never loosened (Requirement 12.8). Each task ends with the one-line record of the working agreement: what changed and which tests cover it. The maintainer copies it to `docs/kiro/log.md`.

## Tasks

- [x] 1. Read the closings copy and its note
  - [x] 1.1 Write the example tests of the reader
    - Create `tests/closings-read.test.ts` on made-up texts held in memory: an empty array, one record, an `EFFDATE` with a time of day near midnight, a null `OFF_LATITUDE`, a null `FRM_CERT`, records of other codes (one in a later year than every closing), two records of one `UNINUM` and one date, two records of one `UNINUM` on different dates, and each failure of criteria 4 to 6 (message names the file; criterion 5 also names the record's position).
    - Derive each expected value from the made-up input by a separate calculation, never from the reader's output.
    - The tests fail until task 1.2 is done.
    - Finish with the one-line record.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.10_

  - [x] 1.2 Implement `src/closings/read-closings.ts`
    - Export `CLOSINGS_FILE`, `CLOSINGS_NOTE_FILE`, `CLOSING_CODE`, `ClosingEvent`, `ClosingsReadResult`, `parseClosings` and `parseClosingsNote` as the design gives them.
    - Pure: no file access, no network, no key. Keep only `CHANGECODE` 721, de-duplicate on `UNINUM` and Closing_Date keeping the smaller `TRANSNUM`, take the date as the first ten characters of `EFFDATE`, check it is a calendar date, compute `latestYear` over every Closing_Event.
    - Read no `FRM_` field. Hold no bank name and no CERT.
    - Make the tests of 1.1 pass.
    - Finish with the one-line record.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2.1, 2.4, 2.6_

  - [x] 1.3 Write the property test for the reader round trip
    - **Property 7: The reader round-trips the closings**
    - Create `tests/closings-read.property.test.ts`: the test's own writer turns made-up Closing_Events into records of the saved file's shape (including times near midnight, null positions and duplicates by `UNINUM` and date); reading gives the same Closing_Events.
    - **Validates: Requirements 1.1, 1.8, 1.9**
    - Finish with the one-line record.

- [x] 2. Compute the Closed_Branch_List and the Closed_Summary
  - [x] 2.1 Write the shared generators and the example tests of the computation
    - Create `tests/closings-generators.ts` (not a test) with the generators of Requirement 12.7: an empty Accounts_Table, one row, two rows of one institution, a closing exactly at the edge of the Reach, a closing without position, two closings of one institution, closings in one year, two records of one `UNINUM` and one date, a closing without position whose postcode is not in the gazetteer, a closing at the address of an open office, names differing only in case, punctuation or a legal tail, and a row with no page address.
    - Create `tests/closings-compute.test.ts` on made-up files: a code-721 event of a tied institution; one of an institution no row ties to; one whose `FRM_CERT` is tied and `CERT` is not; an event of another code; a table whose only row is Untied; a closing exactly at the Reach and one just beyond; a null latitude and a null longitude with `OFF_PZIP5` in the made-up gazetteer; an Unplaced closing counted in `unplacedCount`; closings in 2018, 2019, the Latest_Year and a year between with none; `EFFDATE` of 2019-01-01T00:00:00 and 2018-12-31T23:59:59; a copy with no History_Event; an open office at a closing's address (the Answer's offices unchanged, the closing still in the list); the order of Requirement 5.2.
    - Derive expected distances and counts by a separate calculation.
    - The tests fail until task 2.2 is done.
    - Finish with the one-line record.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.11, 5.2, 7.4, 7.7_

  - [x] 2.2 Implement `src/closings/compute-closings.ts`
    - Export `EARLIEST_COUNTED_YEAR`, `ClosedBranch`, `ClosedSummary`, `ClosedResult` and `computeClosed` as the design gives them.
    - Pure, no DOM. Build the tied CERTs from the JoinResult map as the plain page holds them (no tie rule of its own). Use `distanceKm` of `src/distance/great-circle.ts` with no factor, and `REACH_ROUNDING_ALLOWANCE` of `src/answer/answer.ts`. Return the `unplacedCount` and never show it.
    - Change no file of `src/answer/`, `src/join/`, `src/offices/`, `src/accounts/`, `src/register/`, `src/gazetteer/`, `src/distance/` or `src/accept/`. Hold no bank name and no CERT.
    - Make the tests of 2.1 pass.
    - Finish with the one-line record.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 5.2, 7.1, 7.5_

  - [x] 2.3 Write the property test that every closed branch is a tied code-721 closing within reach
    - **Property 4: Every closed branch is a tied code-721 closing within reach**
    - Create `tests/closings-compute-membership.property.test.ts`.
    - **Validates: Requirements 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 12.4**
    - Finish with the one-line record.

  - [x] 2.4 Write the property test of the summary
    - **Property 6: The summary conserves and splits the total by year**
    - Create `tests/closings-compute-summary.property.test.ts`.
    - **Validates: Requirements 4.1, 4.3, 4.4, 4.5, 4.7, 4.9, 12.5**
    - Finish with the one-line record.

  - [x] 2.5 Write the property test that widening the Reach never removes a closed branch
    - **Property 2: Widening the Reach never removes a closed branch**
    - Create `tests/closings-compute-reach.property.test.ts`, 1,000 cases.
    - **Validates: Requirements 12.2**
    - Finish with the one-line record.

  - [x] 2.6 Write the property test that input order does not matter
    - **Property 3: The closed branches do not depend on the order of any input's rows**
    - Create `tests/closings-compute-order.property.test.ts`, 1,000 cases, shuffling the Accounts_Table, Trade_Names_Table, Register, Offices_Copy and the closings records.
    - **Validates: Requirements 3.7, 5.2, 12.3**
    - Finish with the one-line record.

  - [x] 2.7 Write the property test that irrelevant records change nothing
    - **Property 5: Irrelevant records never change the closed branches**
    - Create `tests/closings-compute-irrelevant.property.test.ts`: add a record of another code, a code-721 record of an untied CERT, or a duplicate by `UNINUM` and date; change any `FRM_` field.
    - **Validates: Requirements 1.1, 2.4, 2.5, 12.6**
    - Finish with the one-line record.

- [x] 3. Build the DOM-free view model
  - [x] 3.1 Write the example tests of the view model
    - Create `tests/closings-view-model.test.ts`: the kinds `shown`, `not-loaded` and `hidden`; an empty list gives the None_Closed_Statement with the Reach and Postcode as typed and a Closed_Total of 0; the Closings_Date_Label carries a distinct made-up `requestedAt`; the Closings_Not_Loaded_Statement names the first failing closings file in loader order; a non-Located_Answer gives `hidden`; no distance and no forbidden field in a branch view; the wording of the None_Closed_Statement never says that no bank has a closed branch or that the history is complete.
    - The tests fail until task 3.2 is done.
    - Finish with the one-line record.
    - _Requirements: 5.7, 6.3, 8.1, 8.2, 8.3, 8.4, 8.5, 9.3, 9.4, 9.5, 11.4, 11.5_

  - [x] 3.2 Implement `src/closings/view-model.ts`
    - Export `ClosedBranchView`, `ClosedSummaryView`, `ClosedView` and `buildClosedView` as the design gives them. Pure, no DOM, no import of `src/page/`.
    - Write the Closed_Label, Position_Note, None_Closed_Statement, Closings_Date_Label and Closings_Not_Loaded_Statement in the fixed words of Requirement 11: "closed" only in the Closed_Label, no Banned_Word, "account" only after "low-cost".
    - Make the tests of 3.1 pass.
    - Finish with the one-line record.
    - _Requirements: 5.4, 5.7, 6.1, 6.3, 8.1, 8.2, 8.3, 8.4, 8.5, 9.2, 9.3, 9.4, 9.5, 10.1, 10.3, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

  - [x] 3.3 Write the property test of System_Text
    - **Property 13: System_Text stays inside the allowed claims**
    - Create `tests/closings-system-text.property.test.ts` over every kind of Answer and every loadability. Do not scan the fields of a History_Event for Banned_Words.
    - **Validates: Requirements 11.1, 11.2, 11.3, 11.5, 11.6, 11.7**
    - Finish with the one-line record.

  - [x] 3.4 Write the property test of the date label
    - **Property 12: The Closings_Date_Label carries the note's date unchanged**
    - Create `tests/closings-date-label.property.test.ts` with distinct made-up `requestedAt` strings.
    - **Validates: Requirements 8.4**
    - Finish with the one-line record.

- [x] 4. Render the closed branches
  - [x] 4.1 Write the example tests of the rendering
    - Create `tests/closings-render.test.ts` on `tests/page-fake-dom.ts`: each branch is one list item with its address in an `<s>` element, its date inside that element and so in its item, and its address nowhere outside struck-out elements; the summary shows the Closed_Total, then "before 2019", then each year ascending; the Position_Note stands in the item outside the `<s>` only for a closing without position; fields holding angle brackets, an ampersand, a script-shaped text and a web address give no anchor and no `href`; `not-loaded` writes one message; `hidden` writes nothing; no distance is shown.
    - The tests fail until task 4.2 is done.
    - Finish with the one-line record.
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 6.1, 6.2, 6.3, 6.4, 8.6, 10.4_

  - [x] 4.2 Implement `src/closings/render.ts`
    - Export `renderClosed(doc, root, view)`. Set every string as text, never as markup; create no anchor and no `href`; use `<s>`; no import of `src/page/`; no name of `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon`.
    - Make the tests of 4.1 pass.
    - Finish with the one-line record.
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 6.1, 6.2, 6.3, 10.1, 10.2, 10.4_

  - [x] 4.3 Write the property test of the struck-out display
    - **Property 8: Every closed branch is shown struck out with its date, and nowhere else**
    - Create `tests/closings-render.property.test.ts` on the made-up document; include that the Closed_Total equals the number of struck-out entries.
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.6, 5.7, 5.8, 4.2, 4.10**
    - Finish with the one-line record.

  - [x] 4.4 Write the property test of text-only insertion
    - **Property 9: No field of a closing is ever rendered as markup or a link**
    - Create `tests/closings-render-text.property.test.ts`.
    - **Validates: Requirements 5.5, 10.4**
    - Finish with the one-line record.

  - [x] 4.5 Write the property test of the Position_Note
    - **Property 10: The Position_Note shows exactly when the position is not recorded, and no distance is shown**
    - Create `tests/closings-render-position.property.test.ts`.
    - **Validates: Requirements 6.1, 6.2, 6.3**
    - Finish with the one-line record.

- [x] 5. Source hygiene and structure notes
  - [x] 5.1 Write the source-text scans
    - Create `tests/closings-source-hygiene.test.ts`: files under `src/closings/` import no file of `src/page/`; none names `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon`; `compute-closings.ts` and `view-model.ts` name no DOM type; no file holds a bank name or a CERT.
    - Check, by reading, whether the existing name test of `account-join` (Requirement 7 there) reaches `src/closings/`. If it lists its folders in a file outside `tests/acceptance/`, add `src/closings/` to it. If it sits in a frozen folder, change nothing there and report it.
    - Finish with the one-line record.
    - _Requirements: 2.6, 2.8, 10.2, 10.3, 10.10_

  - [x] 5.2 Update `.kiro/steering/structure.md`
    - List `src/closings/` with its four modules and the new `tests/closings-*` files, in the same change that adds them. Change nothing else in the file.
    - Finish with the one-line record.
    - _Requirements: 10.7_

- [x] 6. Checkpoint - Ensure all tests pass
  - Run `npm test` in this session. Ensure all tests pass, ask the user if questions arise.

- [x] 7. Ask for the two closings files
  - [x] 7.1 Write and change the loader tests, nine to eleven
    - Change the plain-screen tests that count or order the saved files (`tests/page-loading.test.ts`, `tests/page-loading.property.test.ts`, `tests/page-load.test.ts`, `tests/page-requests.property.test.ts`, `tests/page-state.test.ts` and the submit helpers that build nine-file maps) only so that they name eleven files, the two closings paths last. Change no other expectation of them. Where a helper builds a state, give it made-up closings texts.
    - Add example tests: `FILE_ORDER` holds eleven paths with the first nine unchanged; `firstFailure` looks at the first nine only; a failing closings file never fails the load.
    - Check, by reading, that `.kiro/specs/plain-screen/requirements.md` already holds the dated note of 4 December 2026 that names `closed-branches`. Write nothing there. If the note is missing, report it.
    - The new expectations fail until task 7.2 is done.
    - Finish with the one-line record.
    - _Requirements: 9.1, 9.3, 9.9_

  - [x] 7.2 Change `src/page/loading.ts`
    - Add the two paths `data/cache/fdic-closings.json` and `data/cache/fdic-closings.note.json` to `FILE_ORDER` as the tenth and eleventh. Export `CORE_FILES` (first nine) and `CLOSINGS_FILES` (last two). `firstFailure` walks `CORE_FILES` only. Change nothing else on the plain page in this task.
    - Make the tests of 7.1 pass.
    - Finish with the one-line record.
    - _Requirements: 9.1, 9.3, 9.6, 10.5_

  - [x] 7.3 Write the property test of the requested files
    - **Property 14: The requested files are the eleven fixed paths and never vary with the boxes**
    - Create `tests/closings-requests.property.test.ts` with a made-up loader that records requests: the same eleven paths, once on load, never the keys file, a file of `data/timetables/` or `data/derived/`, and never the typed text; a made-up storage object fails the test if the typed text appears in a call.
    - **Validates: Requirements 9.6, 9.7, 13.1, 13.2, 13.4, 13.5**
    - Finish with the one-line record.

  - [x] 7.4 Check that the Dev_Server serves the two files
    - Read `scripts/dev-server.mjs` and confirm that `data/cache/` is served. Add an example test with a made-up cache file if the existing tests have none. If `data/cache/` is not served, stop and ask the maintainer before changing the Dev_Server.
    - Finish with the one-line record.
    - _Requirements: 13.3, 13.6_

- [x] 8. Wire the closed branches into the plain page
  - [x] 8.1 Write the example tests of the wiring
    - Create `tests/closings-page.test.ts` with a made-up file loader that fails for each closings file in turn, answers with invalid JSON, answers with a refusal, fails for a closings file and one of the first nine together, and serves a Closings_Copy the reader refuses for a bad `CERT`. Check: the Listed_Accounts are the same, in the same order, with and without the closings; the not-loaded statement shows once and only with a Located_Answer, naming the first failing closings file; it never shows with not-in-gazetteer, invalid input or a first-nine failure; no closed content when the closings are unusable; the Disclaimer shows once; a Located_Answer of "none nearby" still shows the closed block; the requests recorded are the eleven paths; every existing element keeps its spelling, label and order.
    - The tests fail until task 8.2 is done.
    - Finish with the one-line record.
    - _Requirements: 7.2, 7.3, 8.1, 8.5, 8.6, 8.7, 9.2, 9.3, 9.4, 9.5, 9.8, 10.6, 13.5_

  - [x] 8.2 Change `src/page/dom.ts` and `src/page/view-model.ts`
    - `PageState` gains a `closings` field, built in `buildPageState` from the two closings texts with `parseClosings` and `parseClosingsNote`; a failure there sets `closings.ok = false` with the first failing path and never fails the page. `answerFor` calls `computeClosed` and `buildClosedView` for a Located_Answer only and carries the `ClosedView` on the view model as an optional `closings` field. `render` calls `renderClosed` into a closings container after the Answer.
    - Change `index.html` only if a container is needed; otherwise `render` appends one. Change no other file of `src/page/`.
    - Make the tests of 8.1 pass and keep every other plain-screen test passing.
    - Finish with the one-line record.
    - _Requirements: 7.1, 7.3, 8.1, 8.5, 9.2, 9.3, 9.4, 9.5, 10.3, 10.5, 10.6, 13.1, 13.2, 13.4_

  - [x] 8.3 Write the property test that a closed branch is never offered
    - **Property 1: A closed branch is never offered**
    - Create `tests/closings-never-offered.property.test.ts`, 1,000 cases, through `buildPageState` and `answerFor`: no entry of the Closed_Branch_List is a Listed_Account, no Closed_Branch is a Nearest_Office or has a Bank_Distance, and the Listed_Accounts are the same with and without the closings.
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.6, 12.1**
    - Finish with the one-line record.

  - [x] 8.4 Write the property test of the closed outcome
    - **Property 11: The page shows exactly one closed outcome, matched to the Answer and to whether the files loaded**
    - Create `tests/closings-outcome.property.test.ts` over every Answer kind and every loadability of the two files.
    - **Validates: Requirements 8.1, 8.5, 8.6, 9.2, 9.4, 9.5**
    - Finish with the one-line record.

  - [x] 8.5 Run the locked acceptance test
    - Ran outside Kiro, because the guard refuses any command that names `tests/acceptance`: the locked acceptance tests passed 17 of 17 with the runner's own options (record of commit 94797fc).
    - Run `npm run test` for `tests/acceptance/closed-branches/closed-branches.test.ts` and record that it passes. Write nothing in that folder. If it fails, report the failing input and change nothing in the test.
    - Finish with the one-line record.
    - _Requirements: 5.11, 9.1_

  - [x] 8.6 Record the files changed outside `src/closings/`
    - Run `git status` (never `git diff`) and list, by name only, the files of `src/page/` and `index.html` this spec changed, and confirm that none of `src/answer/`, `src/join/`, `src/offices/`, `src/accounts/`, `src/register/`, `src/gazetteer/`, `src/distance/` or `src/accept/` is among the changes. Put the list in this task's one-line record. Add no package and no script to `package.json`.
    - _Requirements: 7.5, 7.8, 10.5, 10.8, 10.9_

- [x] 9. Checkpoint - Ensure all tests pass
  - Run `npm test` in this session. Ensure all tests pass, ask the user if questions arise.

- [x] 10. README
  - [x] 10.1 Write the README tests
    - Create `tests/closings-readme.test.ts` reading the repository's own `README.md`: "Not built yet" no longer lists closed branches and keeps its other items; none of the Banned_Words appears in any sentence; the disclaimer sentence is still there; "What it does today" says "not run" of closed branches.
    - The tests fail until task 10.2 is done.
    - Finish with the one-line record.
    - _Requirements: 14.2, 14.3, 14.5, 14.6, 15.1_

  - [x] 10.2 Change the three README parts
    - Change "What it does today", "Not built yet" and "Sources and credits" only. The first says the page shows the closed branches that the FDIC register's saved history records for the banks of the table within the Reach, each struck out with its date, never offered, with their count and their count by year, and says "not run" (this is the Not_Run_Marker). The second drops the closed-branches line and keeps the others. The third names the FDIC register's history of branch events as the source, with the date the Closings_Note gives, and repeats no claim the register does not make. Keep the disclaimer sentence.
    - Make the tests of 10.1 pass.
    - Finish with the one-line record.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 15.1_

- [x] 11. Verify the whole build
  - [x] 11.1 Run the checks
    - Run `npm run check`, `npm run build` and `npm test` in this session and record that each passes, or report the failing input and change nothing to hide it.
    - Finish with the one-line record.
    - _Requirements: 4.10, 10.8, 15.7, 15.9_

  - [x] 11.2 Run `npm run accept` and record the result
    - Run `npm run accept` and record its result. If it says `keys file missing`, report that and change nothing. Never set `ACCEPT_KEYS` and never open the keys file.
    - Finish with the one-line record.
    - _Requirements: 15.8_

- [ ] 12. Walk, Hand_Check and the marker
  - Left open: the Walk needs the browser server, which this command line does not start, so it runs later in the IDE.
  - [ ] 12.1 Make the Walk
    - The maintainer starts `npm run dev` in a terminal. Kiro walks the page in a real browser through the playwright MCP server, for the Postcode 89169 with the Reach 10 (the locked test's Postcode), and not 89115. Naming step 1 of `.kiro/steering/demo-path.md`, and step 4 so far as the closed label is concerned.
    - Save a report under `docs/kiro/evidence/` that names no bank and records, for each Postcode: the Closed_Total, the Before_Count, the Year_Counts, the Closings_Date_Label, whether each closed branch stood struck out with its date, and whether any stood outside a struck-out element. Save a screenshot there only if it shows no bank's name; otherwise save none and say why in the report.
    - If a step cannot work, stop and say what blocks it. Add no browser-test package.
    - Finish with the one-line record.
    - _Requirements: 15.2, 15.3, 15.4, 15.6, 15.7_

  - [ ] 12.2 Stop for the Hand_Check
    - Stop. The maintainer makes the Hand_Check outside Kiro, in a browser, on the real saved files through the Dev_Server, for the same Postcodes, and records that the page shows each closed branch as the saved copy holds it, struck out, with its date, and never offered, naming step 1 of `demo-path.md` and step 4 for the closed label. Keep the Not_Run_Marker at "not run" until the Walk and the Hand_Check are both recorded. No code changes in this task.
    - _Requirements: 15.1, 15.5, 15.6, 15.8_

  - [ ] 12.3 Turn the marker to "run"
    - Only after the Walk's report and the Hand_Check are both recorded, change the Not_Run_Marker from "not run" to "run" with the date of the Hand_Check in every text that holds it (the README's "What it does today" and any other text of this spec). Update the README test of 10.1 only for this one word and date, and run `npm test`.
    - Finish with the one-line record.
    - _Requirements: 14.2, 15.1, 15.8_

- [x] 13. Final task - run `npm run accept` and record the result
  - Run `npm run accept` and record its result. If it says `keys file missing`, report it and change nothing. Never set `ACCEPT_KEYS` and never open the keys file. Finish with the one-line record.
  - _Requirements: 15.8_

## Notes

- Every task is required. No task is optional, including the property tests.
- Requirement 15.8 puts the first `npm run accept` before the Walk, and the project's conventions put one last. Task 11.2 and task 13 do both.
- Tasks 12.1 and 12.2 need the maintainer. Kiro does not make the Hand_Check.
- The Unplaced_Count stays in the computation's result and is never shown. The open-office check is held by the locked test's "never offered" check and is not repeated by a script.
- Each task ends with the one-line record (what changed, which tests cover it). The maintainer copies it to `docs/kiro/log.md` and makes every commit.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3", "2.1"] },
    { "id": 3, "tasks": ["2.2"] },
    { "id": 4, "tasks": ["2.3", "2.4", "2.5", "2.6", "2.7", "3.1"] },
    { "id": 5, "tasks": ["3.2"] },
    { "id": 6, "tasks": ["3.3", "3.4", "4.1"] },
    { "id": 7, "tasks": ["4.2"] },
    { "id": 8, "tasks": ["4.3", "4.4", "4.5", "5.1", "5.2"] },
    { "id": 9, "tasks": ["6"] },
    { "id": 10, "tasks": ["7.1"] },
    { "id": 11, "tasks": ["7.2"] },
    { "id": 12, "tasks": ["7.3", "7.4", "8.1"] },
    { "id": 13, "tasks": ["8.2"] },
    { "id": 14, "tasks": ["8.3", "8.4", "8.5", "8.6"] },
    { "id": 15, "tasks": ["9"] },
    { "id": 16, "tasks": ["10.1"] },
    { "id": 17, "tasks": ["10.2"] },
    { "id": 18, "tasks": ["11.1"] },
    { "id": 19, "tasks": ["11.2"] },
    { "id": 20, "tasks": ["12.1"] },
    { "id": 21, "tasks": ["12.2"] },
    { "id": 22, "tasks": ["12.3"] },
    { "id": 23, "tasks": ["13"] }
  ]
}
```

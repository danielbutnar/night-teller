# Implementation Plan: account-terms

## Overview

The page is TypeScript under `src/page/` (Node 24, Vitest, fast-check, `typescript` 7.0.2, all already in `package.json`). This spec changes two production files and no others: `src/page/view-model.ts` and `src/page/dom.ts`. It adds no dependency, no file under `src/`, no load-order entry, no route and no fetch.

Order, fixed by Requirement 9.19:

1. Task 1 applies the changes of Requirement 9, criteria 1 to 16, to `plain-screen`'s `requirements.md` and `design.md` with the agent's file tool. Nothing else starts before it.
2. Task 2 extends the shared generators in `tests/page-generators.ts` (not a test file).
3. Tasks 3 and 4 add the behaviours one at a time: the Standards_Cell on a normal row (3), the Unread_Row (4). In each, the changed and new example tests are written and seen to fail first, then the code, then the property tests.
4. Task 5 holds the words (Requirements 5 and 6) to the two new strings. It has no production code, because the strings exist after tasks 3 and 4. Each test there is shown to fail on a planted made-up string.
5. Task 6 reads the Built_Page (Requirements 7 and 8). Task 7 is the checkpoint. Task 8 runs `npm run accept`. Task 9 is the Walk. Task 10 is the stop for the Hand_Check.

**Test files of `plain-screen` that reach the terms cells of a `ListedAccountView` (Requirement 9.17).** The list comes from reading the files under `tests/` one by one. `grep_search` over `tests/` was refused by a hook, and no other way round it was tried. Files I read and found to reach the terms cells:

- Changed assertions, named by Requirement 9 (criteria 6, 8, 18):
  - `tests/page-view-model.test.ts`: the test "Req 3.10, 3.11, 3.12" (criterion 6), the test "Req 4.1, 4.2, 4.3, 4.5, 4.6" (criterion 8).
  - `tests/page-view-model-excluded.property.test.ts`: Property 3 (criterion 18).
- Access path only, never what they assert:
  - `tests/page-view-model.test.ts`: every other test that reads `CELLS`, `monthlyFee`, `whoMayOpen` or the labels ("Req 3.1, 3.2, 3.4, 3.5", "Req 3.7, 3.13", "Req 3.8", "Req 5.1, 5.2, 5.4, 5.5", "Req 11.2, 11.9", and the label scan inside `systemStrings`).
  - `tests/page-view-model-cells.property.test.ts`
  - `tests/page-view-model-banned.property.test.ts` (`cellLabels`, and the test "Req 11.2, 11.10")
  - `tests/page-view-model-distance.property.test.ts` (the label list of the second test)
  - `tests/page-naming.property.test.ts` (`labels()` walks only the cells that sit directly on the account; after the shape change it would skip the terms labels without failing, so it must be changed in the same step)
- Read and found not to reach them: `tests/page-render.test.ts`, `tests/page-render-markup.property.test.ts` (changed by criterion 10, not by path), `tests/page-render-disclaimer.property.test.ts`, `tests/page-render-dates.property.test.ts`, `tests/page-render-rule.property.test.ts`, `tests/page-view-model-order.property.test.ts`, `tests/page-view-model-outcomes.property.test.ts`, `tests/page-model.property.test.ts`, `tests/page-state.test.ts`, `tests/page-submit.test.ts`, `tests/page-build.test.ts`.
- Not read, so not confirmed either way: `tests/page-index.test.ts`, `tests/page-load.test.ts`, `tests/page-loading*.test.ts`, `tests/page-request*.test.ts`, `tests/page-requests.property.test.ts`, `tests/page-rule*.test.ts`, `tests/page-scripts.test.ts`, `tests/page-addresses.property.test.ts`, `tests/page-submit-private.property.test.ts`, `tests/rule-words.test.ts`, `tests/source-hygiene-plain-screen.test.ts`, `tests/dev-server*.test.ts`. The names do not suggest they read a `ListedAccountView`. Task 7.1 would show it if one does.

After task 3.6 the existing generator `rowArb` in `tests/page-generators.ts` will already make Unread_Rows, because its `pageAddress` and `dateRead` cells can be empty. Task 4.1 therefore updates `tests/page-view-model-cells.property.test.ts` before the Unread_Row code.

No task writes under `data/accounts/`, `docs/research/` or any `tests/acceptance/<spec>/` folder, opens `data/accounts/keys.csv`, edits `src/accounts/`, `src/register/`, `src/offices/`, `src/gazetteer/`, `src/join/`, `src/distance/`, `src/answer/`, `src/accept/` or `scripts/accept.mjs`, runs a fetch script, starts the Dev_Server, or runs `git commit` or `git push`. No task moves a file or renames a symbol with a tool that edits other files. Every test sub-task is required. A criterion counts as covered only when a named test cites it. Each new test's name starts `account-terms Req N.M:` so it is told apart from `plain-screen`'s `Req N.M:` (Requirement 8.4).

**Demo path.** Part of step 6 of `.kiro/steering/demo-path.md`. Until the Walk (task 9) and the Hand_Check (task 10) are both recorded, every comment and text outside the tests that this spec adds says the Standards_Cell, the Standards_Heading and the Terms_Not_Read_Text are "not run" (Requirement 10.1).

**Task record.** After each finished task the agent gives one line: what changed and which tests cover it. It goes into `docs/kiro/log.md` outside the tasks. The agent does not write that file.

## Tasks

- [x] 1. Change `plain-screen`'s requirements and design first
  - [x] 1.1 Edit `.kiro/specs/plain-screen/requirements.md`
    - Use the agent's file tool. Apply, in the exact words of Requirement 9, criteria 1 to 15: the Glossary's Shown_Cell; 3.4; 3.5; 3.8; 3.10; 3.12; 4.1; 4.5; 5.5; 6.7; 11.1; 11.9; 11.11 (with the Standards_Phrase exception); 11.12; the Introduction's out-of-scope sentence.
    - Change nothing else. Read each criterion in the file before editing it, and keep its own wording where criteria 1 to 15 do not name it (Requirement 9.17).
    - Run `validate_spec_format` on the file and fix errors.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 9.11, 9.12, 9.13, 9.14, 9.15, 9.17, 9.19_
  - [x] 1.2 Edit `.kiro/specs/plain-screen/design.md`
    - Use the agent's file tool. Add a dated note (3 December 2026, naming `account-terms`) in the line itself, as the design of `postcode-answer` does, in three places: the comment on the view's type (about line 148: the view carries `page_says_meets_standards` since `account-terms` and never `legal_name_on_page`); Property 3 (about line 420: drop `pageSaysMeetsStandards` from the values the view must not hold); the test of Property 3 (about line 544: no marker for that cell as a value to look for and not find). Read the file first and find the lines by their text, since the numbers may have moved.
    - Change nothing else. Run `validate_spec_format` on the file and fix errors.
    - _Requirements: 9.16, 9.17, 9.19_

- [x] 2. Extend the shared generators (`tests/page-generators.ts`)
  - [x] 2.1 Extend `tests/page-generators.ts`
    - Not a test file. `makeRow` already sets `pageSaysMeetsStandards` to `MEETS-MARK-n`; keep it.
    - Make `rowArb` also generate `pageSaysMeetsStandards` from `anyCellArb`, with `"yes"` and `"no"` and a text with end spaces, doubled spaces and mixed case as explicit cases.
    - Add `unreadRowArb(n)`: a row whose `pageAddress`, `dateRead`, or both is empty or whitespace only (the four shapes of Requirement 3.6), every other cell a distinct made-up text. Add `normalRowArb(n)`: `pageAddress` and `dateRead` both non-blank.
    - Add one helper `normalTerms(view)` that returns the six terms cells of an account whose `terms.unread` is false, and `undefined` for an Unread_Row, so the tests of `plain-screen` change only their access path.
    - Make-up data only: no bank name, no real figure. Do not edit `tests/answer-generators.ts`.
    - _Requirements: 1.6, 2.5, 3.6, 9.17_

- [x] 3. Show the Standards_Cell on a normal row (`view-model.ts`, `dom.ts`)
  - [x] 3.1 Change the `plain-screen` tests of the view model that name the cell
    - `tests/page-view-model.test.ts`: change the test "Req 3.10, 3.11, 3.12" so it finds each row's `pageSaysMeetsStandards` text and does not find `legalNameOnPage` (criterion 6); the key list becomes `accountName`, `bankDistanceKm`, `bankName`, `branchAddress`, `dateRead`, `pageAddress`, `terms`. Change the other tests of the file only by their access path (`terms.monthlyFee` etc., through `normalTerms`) and let `CELLS` hold the standards pair.
    - `tests/page-view-model-cells.property.test.ts`: add `['standards', 'pageSaysMeetsStandards']` to `SOURCE`; reach the terms cells through `normalTerms` and compare only normal rows (Unread_Rows come in task 4.1).
    - `tests/page-view-model-excluded.property.test.ts`: Property 3 now finds the `meets` markers of the listed rows and does not find the `legal` markers, the extra rows' markers or the left-out counts (criterion 18). The last line (`XQZ-EXCL-` found nowhere) stops holding for the `meets` markers: narrow it to the markers that must not appear.
    - Run them and see them fail on the present code. Report the failing output. Do not weaken, skip or rewrite a test to make it pass.
    - _Requirements: 1.1, 1.3, 1.5, 9.6, 9.17, 9.18, 9.19_
  - [x] 3.2 Change the access path in the three other `plain-screen` tests
    - `tests/page-view-model-banned.property.test.ts`: `cellLabels` and the test "Req 11.2, 11.10" read the terms cells through `normalTerms`.
    - `tests/page-view-model-distance.property.test.ts`: the label list of the second test does the same.
    - `tests/page-naming.property.test.ts`: `labels()` also collects the labels inside `terms`, so no terms label is skipped. Add a check that its label walk reaches all ten labels of a normal row, so that a later change cannot make it skip them without a failure (Requirement 9.17).
    - What the tests assert does not change. Run them and see them fail on the present code.
    - _Requirements: 9.17, 9.19_
  - [x] 3.3 Write `tests/account-terms-standards.test.ts`
    - Made-up tables only; expected entries are derived from the inputs by a separate calculation (Requirement 1.7).
    - Test "account-terms Req 1.1, 1.2: the Standards_Heading stands exactly once under each normal account, with the page address and the date read, and is exactly `Does the bank's page say this low-cost account meets the national account standards?`": 1.1, 1.2.
    - Test "account-terms Req 1.3, 1.6: a Standards_Cell of yes, no, end spaces, doubled spaces and mixed case is shown character for character": 1.3, 1.6.
    - Test "account-terms Req 1.4: yes and no change no order and no count, and add no symbol, colour, badge or filter": 1.4.
    - Test "account-terms Req 1.5, 1.6: a made-up `legal_name_on_page` is looked for in the view and not found": 1.5, 1.6.
    - Test "account-terms Req 2.1, 2.2, 2.5: an empty cell and a whitespace-only cell show the Empty_Cell_Text, and a cell holding it inside a longer text is unchanged": 2.1, 2.2, 2.5.
    - Test "account-terms Req 2.3, 2.4, 2.5: a cell of no is shown as no and no System sentence says the account does or does not meet the standards": 2.3, 2.4, 2.5.
    - Run it and see it fail on the present code.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.1, 2.2, 2.3, 2.4, 2.5_
  - [x] 3.4 Write `tests/account-terms-render.test.ts`
    - Uses `tests/page-fake-dom.ts`. Made-up data only.
    - Test "account-terms Req 4.1, 4.2, 4.4: each terms cell in turn holding free, no fee, no minimum, certified, a made-up web address, angle brackets with an ampersand, or the sentence you will be accepted appears unchanged under its own label, with no flag": 4.1, 4.2, 4.4.
    - Test "account-terms Req 4.3, 7.3: the Standards_Cell holding a web address, angle brackets, an ampersand or a script-shaped text is plain text, in no link, and `innerHTML` is never set": 4.3, 7.3.
    - Test "account-terms Req 1.1: the Standards_Heading and its cell render in the same entry as the page address and the date read": 1.1.
    - Run it and see it fail on the present code.
    - _Requirements: 1.1, 4.1, 4.2, 4.3, 4.4, 7.3_
  - [x] 3.5 Change `tests/page-render-markup.property.test.ts`
    - Criterion 10: `rowWith` also plants a hostile text in `pageSaysMeetsStandards` (a tenth cell, `p[9]`), the generator arrays grow to ten, and the text check covers it. Keep `normalRowArb`-like rows by the non-blank `pageAddress` and `dateRead` that `hostileArb` already gives.
    - Run it and see it fail on the present code. Do not loosen the property.
    - _Requirements: 4.3, 7.3, 9.10, 9.17, 9.19_
  - [x] 3.6 Implement the Standards_Cell in `src/page/view-model.ts` and `src/page/dom.ts`
    - `view-model.ts`: export `STANDARDS_HEADING` (exactly as the Glossary gives it). Change `ListedAccountView`: the five terms cells and `whoMayOpen` move under `terms: { unread: false; monthlyFee; feeWaivedHow; openingDeposit; overdraftRule; whoMayOpen; standards }`, with `standards` from `shownCell(STANDARDS_HEADING, r.pageSaysMeetsStandards)`. Only the `unread: false` branch exists in this task; task 4.3 adds the other. `legalNameOnPage` stays unread by `src/page/`.
    - `dom.ts`: `accountItem` reads the terms through `a.terms` and writes the standards line with the existing `cellLine`, before the page address and the date read. `textContent` and text nodes only.
    - Comments on the new code say "not run" (Requirement 10.1). Edit no other file of `src/`.
    - In `tests/page-naming.property.test.ts`, `bare()` strips one occurrence of the exact phrase `national account standards` before the scan, with 5.1's example cases. Moved here from 5.1: the naming test cannot pass once the Standards_Heading exists.
    - In `tests/page-view-model.test.ts`, `systemStrings()` takes the label of every pair of `CELLS`, the standards pair included, and in the test "Req 11.11, 11.12" `bad()` strips the same phrase once, with the case that a text holding the phrase and, elsewhere, a bare "account" still fails. Moved here from 5.3, for the same reason.
    - Run the tests of 3.1 to 3.5 and see them pass. Then run `npm test`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 4.1, 4.2, 4.3, 5.3, 5.4, 5.6, 7.3, 9.14, 10.1_
  - [x] 3.7 Write `tests/account-terms-standards.property.test.ts`
    - **Property 18: The Standards_Cell is copied character for character, or replaced exactly when empty, for any non-Unread row.** At least 1,000 cases. Rows from `normalRowArb`; expected text from the raw cell alone. Validates 1.3, 2.1, 2.2, 2.3.
    - Property 20 is `plain-screen`'s Property 3 as task 3.1 changes it, and its extra case (the markers of rows not listed are looked for and not found) is already in it. This task holds Property 18 only.
    - _Requirements: 1.3, 2.1, 2.2, 2.3_

- [x] 4. Show an Unread_Row as "terms not read" (`view-model.ts`, `dom.ts`)
  - [x] 4.1 Change the `plain-screen` tests that meet an Unread_Row
    - `tests/page-view-model.test.ts`: the test "Req 4.1, 4.2, 4.3, 4.5, 4.6" (criterion 8): where the target cell is `pageAddress` or `dateRead` the row is an Unread_Row, so the other cells keep their assertions and the terms cells are not asserted; for every other target the assertions stay. Include `pageSaysMeetsStandards` as a target. Add the whitespace-only case and the longer-text case.
    - `tests/page-view-model-cells.property.test.ts`: for each generated row, a normal row has `terms.unread === false` and the old assertions; an Unread_Row is skipped here and covered by Property 19.
    - Run them and see them fail on the code of task 3.6. Report the failing output.
    - _Requirements: 2.1, 3.2, 9.7, 9.8, 9.17, 9.19_
  - [x] 4.2 Write `tests/account-terms-unread.test.ts`
    - Made-up rows, each unread row beside a normal row, with distinct made-up texts in the terms cells that the test looks for in the output.
    - Test "account-terms Req 3.1, 3.6: a row with an empty `page_address` shows the Terms_Not_Read_Text once, and none of its terms cells, Who_Heading or Standards_Heading; the normal row beside it shows all": 3.1, 3.6.
    - The same test body, in one test each, for an empty `date_read`, for both empty, and for a cell of whitespace only: 3.1, 3.6.
    - Test "account-terms Req 3.2: the unread row still shows its bank, account, branch, distance, and an empty `page_address` or `date_read` as the Empty_Cell_Text": 3.2.
    - Test "account-terms Req 3.3, 3.4: no normal row shows the Terms_Not_Read_Text, and the text is exactly `terms not read; see the bank's page`, with no link": 3.3, 3.4.
    - Test "account-terms Req 3.5: the unread row is neither dropped nor reordered, and no sentence says its fee, deposit or rule does not exist": 3.5.
    - Test "account-terms Req 3.7: no test of this file reads a file under `data/accounts/`": 3.7.
    - Render checks use `tests/page-fake-dom.ts`. Run it and see it fail on the code of task 3.6.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_
  - [x] 4.3 Implement the Unread_Row in `src/page/view-model.ts` and `src/page/dom.ts`
    - `view-model.ts`: export `TERMS_NOT_READ_TEXT` (exactly as the Glossary gives it). Widen `terms` to the union of the design (`unread: false` with the six cells, or `unread: true` with `termsNotReadText`). Add `isUnreadRow(row)` (not exported): true when `pageAddress` or `dateRead` is empty or whitespace only. `pageAddress` and `dateRead` still go through `shownCell`.
    - `dom.ts`: `accountItem` switches once on `a.terms.unread`: the fixed text in an element of its own, or the six cells.
    - Comments say "not run". Run the tests of 3.1 to 4.2 and see them pass. Then run `npm test`.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 10.1_
  - [x] 4.4 Write `tests/account-terms-unread.property.test.ts`
    - **Property 19: An Unread_Row shows the Terms_Not_Read_Text once, in place of all six terms cells and their headings; every other row shows its six; no row is dropped, reordered or shown both ways.** At least 1,000 cases. Rows from `unreadRowArb` and `normalRowArb`, any subset, any order; other fields of the view are unaffected by the row being Unread. Validates 3.1, 3.2, 3.3, 3.5.
    - _Requirements: 3.1, 3.2, 3.3, 3.5_
  - [x] 4.5 Add Property 22 to `tests/account-terms-unread.property.test.ts`
    - **Property 22: The Disclaimer appears exactly once with a list and not otherwise, for tables that mix Unread_Rows and normal rows.** At least 100 cases. Add it to the file of task 4.4, with the same shared generators and the fake document of `tests/page-fake-dom.ts`. Do not touch `tests/page-render-disclaimer.property.test.ts`: its tests stay as they are (Requirement 9.17). Validates 7.4.
    - _Requirements: 7.4_

- [x] 5. Hold the page's own words to the two new strings
  - No production code in this task: the two strings exist after tasks 3.6 and 4.3. Each check is shown to fail on a made-up string, as the criteria require.
  - [x] 5.0 Create `tests/page-words.ts`, the one home of the two claim lists
    - Not a test file (Vitest runs only `tests/**/*.test.ts`). It exports `FORBIDDEN_CLAIMS`, taken word for word as it stands from `tests/page-view-model-banned.property.test.ts`, and the list `claims`, taken word for word as it stands from `tests/page-view-model.test.ts`. Read both files first and copy nothing from memory.
    - Add to `FORBIDDEN_CLAIMS` the one word "safe" (`/\bsafe\b/i`), and to no other list (Requirement 6.3).
    - Change `tests/page-view-model-banned.property.test.ts` and `tests/page-view-model.test.ts` to import the two lists from `tests/page-words.ts` in place of holding them. What those tests assert does not change (Requirement 9.17). The new tests of this spec import the lists from the same file and hold no copy (Requirement 5.5).
    - In the same change, add one line for `tests/page-words.ts` to `.kiro/steering/structure.md`, in the `tests/` block beside the lines for `answer-generators.ts`, `page-fake-dom.ts` and `page-generators.ts`, in their form: `  page-words.ts        Shared claim-word lists for the page's tests (not a test)`. Read those lines first and copy their spacing. Change no other line of `structure.md` (`plain-screen` Requirement 13.9).
    - Run `npm test` and see it pass before task 5.1 starts.
    - _Requirements: 5.5, 6.3, 9.17; `plain-screen` 13.9_
  - [x] 5.1 Change `tests/page-naming.property.test.ts`
    - **Property 24: No System-written sentence says "account" without "low-cost" before it, except the Standards_Phrase's own occurrence.** The strip and its example cases moved to 3.6. Add `STANDARDS_HEADING` and `TERMS_NOT_READ_TEXT` to the strings of the constants test, and the labels of an Unread_Row's and a normal row's view to the generated test. No second naming rule.
    - _Requirements: 5.3, 5.4, 5.5, 5.6, 9.13, 9.14_
  - [x] 5.2 Change `tests/page-view-model-banned.property.test.ts`
    - **Property 23: No System-written string, the two new strings included, holds a Banned_Word or a forbidden claim; a cell or the Rule_Text that holds one appears unchanged.** Add `STANDARDS_HEADING` and `TERMS_NOT_READ_TEXT` to the scanned strings, rows that are Unread among them. Import `FORBIDDEN_CLAIMS` from `tests/page-words.ts` (task 5.0, which holds the added `safe`). Cells holding Banned_Words, including the Standards_Cell, still appear unchanged.
    - Example cases: `violations()` fails on a made-up text holding each of `free`, `no fee`, `no minimum`, `certified`, and on one holding `safe`.
    - _Requirements: 2.4, 5.1, 5.2, 5.5, 5.7, 6.1, 6.2, 6.3, 9.11, 9.12_
  - [x] 5.3 Change `tests/page-view-model.test.ts`
    - The test "Req 11.1, 11.3, 11.4, 11.5, 5.3, 9.7": `systemStrings()` also holds the two new strings; the `claims` list, imported from `tests/page-words.ts` (task 5.0), is applied to them and is not given a new word. The strip in the test "Req 11.11, 11.12" and its case moved to 3.6. The test "Req 11.2, 11.9": a made-up Standards_Cell holding Banned_Words appears unchanged.
    - Add the test "account-terms Req 6.1, 6.2: the Standards_Heading and the Terms_Not_Read_Text say nothing of eligibility, acceptance, advice, safety, approval or guarantee, for every kind of Answer and message".
    - _Requirements: 5.1, 5.2, 5.5, 6.1, 6.2, 6.3, 9.9, 9.12_

- [x] 6. Read the Built_Page
  - [x] 6.1 Extend `tests/page-build.test.ts`
    - Reuse the one build of its `beforeAll` (a temporary `--outDir`); run no second build; write nothing to the repository's `dist/` (Requirement 8.1). Import the built `view-model.js` and `dom.js` from the temporary folder by file URL and render with the made-up document of `tests/page-fake-dom.ts`. The test makes no network call and runs no browser.
    - Test "account-terms Req 7.1, 7.2: `index.html` and the built modules hold no anchor, no `href`, no image element, no icon `link`, no reference to an image file, no `src` or `action` that names a scheme or a host, and no style that loads an address": 7.1, 7.2.
    - Test "account-terms Req 7.3, 7.5: a made-up table whose cells hold a web address, angle brackets with an ampersand and a script-shaped text renders the Standards_Cell as plain text with no link": 7.3, 7.5.
    - Test "account-terms Req 7.4, 7.5: the Disclaimer is found once": 7.4.
    - Test "account-terms Req 8.2: for a made-up Answer listing a normal row and an Unread_Row, the built page holds the Standards_Heading once and the Terms_Not_Read_Text once, and the word and naming checks of Requirements 5 and 6 hold on it": 5.1, 5.3, 6.1, 8.2.
    - Test "account-terms Req 7.6, 8.3, 8.5: none of the above is skipped or guarded; no test of the file writes under `data/` or opens the keys file": 7.6, 8.3, 8.5.
    - The word lists and the naming rule are not copied (Requirement 5.5): `BANNED_WORDS` of `tests/page-view-model-banned.property.test.ts` and `bare()` of `tests/page-naming.property.test.ts`, its one strip of the Standards_Phrase included, move word for word into `tests/page-words.ts` as exports; those two files and `tests/page-build.test.ts` import them, and no copy stays. What every test asserts does not change (Requirement 9.17).
    - _Requirements: 5.1, 5.3, 5.5, 6.1, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.2, 8.3, 8.4, 8.5, 9.17_
  - [x] 6.2 Add Property 25 to `tests/page-build.test.ts`
    - **Property 25: Every check made on the fake-DOM render also holds on the Built_Page.** At least 100 cases. Generated hostile cells in the Standards_Cell and the other cells, rows mixing normal and Unread; the checks of Properties 21, 22, 23 and 24 on the built modules' output. The same build as 6.1. The property stays in `tests/page-build.test.ts`, with the one build of Requirement 8.1. A comment there says it is a property test kept beside that build for Requirement 8.1's sake.
    - `hostileArb` of `tests/page-render-markup.property.test.ts` moves word for word into `tests/page-generators.ts` as an export; that file and `tests/page-build.test.ts` import it, and no copy stays. In each generated row, Property 25 puts hostile text from it in the Standards_Cell and the other cells, except the blank page address or date read that makes a row an Unread_Row. What every test asserts does not change (Requirement 9.17).
    - _Requirements: 7.5, 8.1, 8.2, 8.4, 9.17_

- [x] 7. Checkpoint - Ensure all tests pass
  - [x] 7.1 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test and its smallest counterexample; do not weaken, skip or edit a test to make it pass. Ask Daniel if a test fails.
    - _Requirements: 8.3, 9.19_
  - [x] 7.2 Check the untouched files with `git status`
    - Run `git status` only (no `git diff`, `git log` or `git show`). Report whether anything under `src/accounts/`, `src/register/`, `src/offices/`, `src/gazetteer/`, `src/join/`, `src/distance/`, `src/answer/`, `src/accept/`, `tests/acceptance/`, `scripts/accept.mjs`, `data/accounts/`, `docs/research/` or `tsconfig.json` shows a change from this spec's work. The expected changes are `src/page/view-model.ts`, `src/page/dom.ts`, the two `plain-screen` spec files of task 1, and the test files named above. Change nothing.
    - `git status` shows only what is not yet committed. The files that this spec's branch changed, by name, are listed outside the tasks and recorded in the build log (`docs/kiro/log.md`), as `plain-screen` Requirement 13.19 has it.
    - _Requirements: 8.5, 9.17_

- [x] 8. Run `npm run accept` and record the result
  - Run `npm run accept`. If it prints `keys file missing`, report that and change nothing. Do not create, copy or fake a keys file. Do not open it. If it runs, report only what it prints.
  - Give the one-line record for `docs/kiro/log.md`: what changed and which tests cover it. The agent does not write that file.
  - _Requirements: 10.7_

- [x] 9. The Walk
  - Kiro walks the page in a real browser through the playwright MCP server, on the Page that the Dev_Server serves for the Postcode 89169 with the Reach 10. `npm run build` and `npm run dev` are started outside the tasks; the agent does not start the Dev_Server. If it is not running, stop and say so.
  - Save the report and one screenshot under `docs/kiro/evidence/`. Change no other file. The report names no bank. It names the demo-path step it covers: part of step 6.
  - It lists the values the Standards_Cell shows, each with its count of Listed_Accounts: yes, no, "not stated on the bank's page", "other text" (counted, not copied), and "terms not read" for an Unread_Row. It states whether the page showed the Standards_Heading under each Listed_Account, the Standards_Cell as shown, the address of the account's page and the date read beside it, no link to a bank and no bank logo.
  - The Walk is not a gate of `npm test`. Say "not run" if the Dev_Server is down.
  - _Requirements: 10.2, 10.4, 10.5, 10.6_

- [ ] 10. Stop for the Hand_Check
  - Stop. The Hand_Check is made after the Walk, in a browser outside Kiro and its tests, on the real saved files through the Dev_Server, for the Postcode 89169 with the Reach 10. The Walk and the Hand_Check are recorded in `docs/kiro/log.md` with the counts of task 9. The agent writes nothing and does not call the cell working.
  - Until both are recorded, every text says the Standards_Cell, the Standards_Heading and the Terms_Not_Read_Text are "not run". Set no time limit and test no time.
  - _Requirements: 10.1, 10.3, 10.4, 10.5, 10.6, 10.8_

## Notes

- Every test sub-task is required. None is optional.
- Example tests and changed tests are written, and seen to fail, before the code they test (3.1 to 3.5 before 3.6; 4.1 and 4.2 before 4.3). New property tests follow the task they check (3.7, 4.4, 4.5).
- No task runs `git commit` or `git push`. No task runs a fetch script or starts the Dev_Server.
- The tasks of task 5 and 6 add no production code. If a test of them fails, the wording of an earlier task is wrong; report it and ask Daniel.
- `src/page/view-model.ts` is written in 3.6 and 4.3, and `src/page/dom.ts` in the same two, in different waves.
- `tests/page-view-model.test.ts` is written in 3.1, 4.1, 5.0 and 5.3; `tests/page-view-model-cells.property.test.ts` in 3.1 and 4.1; `tests/page-naming.property.test.ts` in 3.2 and 5.1; `tests/page-view-model-banned.property.test.ts` in 3.2, 5.0 and 5.2; `tests/account-terms-unread.property.test.ts` in 4.4 and 4.5; `tests/page-build.test.ts` in 6.1 and 6.2. No two of these are in one wave.
- The two claim lists live in `tests/page-words.ts` (task 5.0). No test holds a copy (Requirement 5.5).
- The tasks of `plain-screen` (`.kiro/specs/plain-screen/tasks.md`) stay unchanged, as the record of what was built then.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5"] },
    { "id": 3, "tasks": ["3.6"] },
    { "id": 4, "tasks": ["3.7"] },
    { "id": 5, "tasks": ["4.1", "4.2"] },
    { "id": 6, "tasks": ["4.3"] },
    { "id": 7, "tasks": ["4.4"] },
    { "id": 8, "tasks": ["4.5"] },
    { "id": 9, "tasks": ["5.0"] },
    { "id": 10, "tasks": ["5.1", "5.2", "5.3"] },
    { "id": 11, "tasks": ["6.1"] },
    { "id": 12, "tasks": ["6.2"] },
    { "id": 13, "tasks": ["7.1"] },
    { "id": 14, "tasks": ["7.2"] },
    { "id": 15, "tasks": ["8"] },
    { "id": 16, "tasks": ["9"] },
    { "id": 17, "tasks": ["10"] }
  ]
}
```

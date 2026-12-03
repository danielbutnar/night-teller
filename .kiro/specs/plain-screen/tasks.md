# Implementation Plan: plain-screen

## Overview

The page is built in TypeScript (the design names TypeScript files under `src/page/`; Node 24, Vitest, fast-check and `typescript` 7.0.2 are already in `package.json`). The tasks follow the design's layout and the order the brief asks for:

1. Scaffolding first: the scripts `build` and `dev`, `dist/` in `.gitignore`, `tsconfig.page.json`, and the `structure.md` update, in one change.
2. The pure modules next, each with its example tests first, then the code, then its property tests: `rule.ts`, `request.ts`, `loading.ts`, `view-model.ts`.
3. Then `dom.ts` in three slices (render, loading and boxes, submit), `index.html`, `scripts/dev-server.mjs`, the build test, the rule-words test, the name-hygiene test, a checkpoint, and the last task.

No task adds a dependency (no `jsdom`, no bundler, no browser-test package), edits any file of `src/` that `postcode-answer` or `account-join` owns, edits `data/accounts/*` or `docs/research/*`, opens `data/accounts/keys.csv`, runs a fetch script, fetches any address, runs `git commit` or `git push`, or writes under `data/`. The Dev_Server is never started by a test against the repository's `data/`: its tests use a made-up root under a temporary path. The one test that reads `data/accounts/low-cost-rule.txt` is task 13.1, by that path alone (Requirement 14.6, 15.8).

Every test sub-task is required. A criterion counts as covered only when a named test cites it. Each test's name starts with the Requirement and criterion it checks, for example `Req 6.1: ...` (Requirement 14.8).

Choices the design leaves open, made here:

- Property tests each have their own file, so tasks in one wave never write the same file. Shared generators extend `tests/answer-generators.ts` only by a new file `tests/page-generators.ts` (not a `*.test.ts` file); `tests/answer-generators.ts` is not edited.
- The made-up document is `tests/page-fake-dom.ts`, written in task 6.1. It implements only what `dom.ts` uses (`createElement`, `createTextNode`, `getElementById`, `textContent`, children, attributes) and an `innerHTML` setter that throws. It is test code, not a package.
- Properties 5, 6, 7 and 16 each need a rendered page, so their property tasks follow task 6.2 (`render`). Property 16's `readRuleText` half follows task 2.2.
- Requirement 2.6's model property is tested through the whole path (readers, Join, `computeAnswer`, `buildViewModel`) in task 8.3.
- The Walk and the Hand_Check are not tasks of `npm test`. Requirement 14.5: no browser, no headless browser, no browser-test package in the test suite.

**Demo path.** `.kiro/steering/demo-path.md` step 2 (type 89169, the accounts in reach, nearest first) and part of step 6 (what the bank's page says, the address as text, the date read, what "low-cost" means here). Tasks 6, 7, 9, 10 and 11 touch these steps. The page can first be opened when tasks 9, 10 and 11 are all done. After them, the page is built and served with `npm run build` and `npm run dev` outside the tasks and opened in a browser once, and what was seen goes into the build log; the tasks do not stop for it. That check is not the Hand_Check. The agent does not start the Dev_Server. Until the Hand_Check is recorded (task 16), every text about the page says "not run".

## Tasks

- [x] 1. Scaffold the build, the scripts and the structure file
  - [x] 1.1 Write `tests/page-scripts.test.ts`
    - Reads the repository's own `package.json` and `.gitignore` as text. Written before task 1.2, so it fails until then.
    - Test "Req 13.2: `.gitignore` names `dist/`": 13.2.
    - Test "Req 13.7: `package.json` `dependencies` and `devDependencies` hold no package beyond `@types/node`, `fast-check`, `typescript` and `vitest`, and no DOM-testing or browser-test package": 13.7, 14.5.
    - Test "Req 13.8: `build` is `tsc -p tsconfig.page.json` and `dev` is `node scripts/dev-server.mjs`, and the scripts `check`, `test`, `test:examples`, `test:props`, `accept`, `fetch:offices` and `fetch:gazetteer` are present and not changed from the values the test names": 13.8. Read each current value from the file before editing it in task 1.2 and write it into the test as text.
    - _Requirements: 13.2, 13.7, 13.8, 14.5, 14.8_
  - [x] 1.2 Change `package.json`, `.gitignore`, add `tsconfig.page.json`, update `.kiro/steering/structure.md`
    - Add the two scripts `build` and `dev` under those names. Change no other script. Add no package.
    - Add `dist/` to `.gitignore`.
    - Create `tsconfig.page.json` as the design gives it (extends `./tsconfig.json`, `module` ES2022, `moduleResolution` Bundler, `outDir` `dist`, `rootDir` `src`, `lib` ES2024 and DOM, `types` empty, the include list of the design).
    - Update `structure.md` in the same change: `src/page/` (`view-model.ts`, `request.ts`, `loading.ts`, `rule.ts`, `dom.ts`), `index.html` at the root, `tsconfig.page.json`, `scripts/dev-server.mjs`, `dist/` (ignored by git), and under `tests/` the new `page-fake-dom.ts` and `page-generators.ts` helpers.
    - Do not edit `tsconfig.json`.
    - _Requirements: 13.2, 13.7, 13.8, 13.9_

- [x] 2. Read the Rule_File's text (`src/page/rule.ts`)
  - [x] 2.1 Write example tests in `tests/page-rule.test.ts`
    - Made-up text only. The real Rule_File is not read here.
    - Test "Req 15.2: a made-up text ending in `\n` returns without that one line break, and with spaces, doubled spaces, a line break inside and upper and lower case unchanged": 15.2, 15.7.
    - Test "Req 15.2: a text ending in `\r\n` loses only that `\r\n`": 15.2, 15.7.
    - Test "Req 15.2: a text ending in two line breaks loses only one": 15.2.
    - Test "Req 10.7: an empty text, and a text of spaces and line breaks only, give `ok: false` with a message that names `data/accounts/low-cost-rule.txt` and says it holds no text": 10.7, 10.8.
    - Test "Req 15.1: `RULE_HEADING` is exactly `What \"low-cost\" means here`": 15.1.
    - _Requirements: 10.7, 10.8, 15.1, 15.2, 15.7, 14.8_
  - [x] 2.2 Implement `RULE_HEADING`, `RULE_FILE_PATH`, `readRuleText` and the type `RuleRead`
    - Pure. No file access. The file holds none of the rule's words.
    - _Requirements: 10.7, 11.10, 15.1, 15.2, 15.5_
  - [x] 2.3 Write property test in `tests/page-rule.property.test.ts`
    - **Property 16 (reading half): for any text ending in a line break, `readRuleText` returns it with that one final line break removed and every other character unchanged; for any text of whitespace only it reports no text.** At least 100 cases. Validates 15.2, 10.7, 11.10.
    - _Requirements: 10.7, 11.10, 15.2_

- [x] 3. Trim and parse the two boxes (`src/page/request.ts`)
  - [x] 3.1 Write example tests in `tests/page-request.test.ts`
    - Test "Req 9.6: five digits with spaces, tabs and a line break at the two ends are passed as the five digits alone": 9.6, 9.9.
    - Test "Req 9.6: a space between two digits, and five digits of another script, are passed as typed and rejected by `validatePostcodeText`": 9.6, 9.9.
    - Test "Req 9.3: four digits, six digits, letters and nothing are rejected": 9.3, 9.9.
    - Test "Req 9.4: `parseReachInput` gives NaN for an empty text, and `validateReach` rejects 0, a negative number, `abc` and NaN": 9.4, 9.9.
    - Test "Req 9.3, 9.4: `INVALID_POSTCODE_MESSAGE` and `INVALID_REACH_MESSAGE` exported by `request.ts` are the very values of `src/answer/answer.ts`": 9.3, 9.4.
    - _Requirements: 9.3, 9.4, 9.6, 9.9, 14.8_
  - [x] 3.2 Implement `trimPostcodeText`, `parseReachInput` and the re-exports
    - Re-export `validatePostcodeText`, `validateReach` and the two messages from `src/answer/answer.js`; write none of them again. Do not edit `answer.ts`.
    - _Requirements: 9.3, 9.4, 9.6_
  - [x] 3.3 Write property test in `tests/page-request.property.test.ts`
    - **Property 9: Only the two ends of the postcode text are ever trimmed.** At least 100 cases. Validates 9.6.
    - _Requirements: 9.6_

- [x] 4. Choose which saved file to name (`src/page/loading.ts`)
  - [x] 4.1 Write example tests in `tests/page-loading.test.ts`
    - Test "Req 10.7: `FILE_ORDER` holds nine paths and the Rule_File is the third, right after the trade-names table": 10.7.
    - Test "Req 10.1: all nine files present give `ok: true` with every text": 10.1.
    - Test "Req 10.1, 10.2: each file in turn failing is named, with no none-nearby wording": 10.1, 10.2.
    - Test "Req 10.3: several failing files name the first in `FILE_ORDER`": 10.3.
    - Test "Req 10.6: a refusal (an `Error` from a refused request) and an invalid-content `Error` give the same message shape": 10.6.
    - Test "Req 10.5: the accounts table or the trade-names table failing is named": 10.5.
    - Test "Req 10.7, 10.8: the Rule_File missing, holding no character, and holding only whitespace are each named, and the Rule_File failing with an earlier file names the earlier file, and with a later file names the Rule_File": 10.7, 10.8.
    - _Requirements: 10.1, 10.2, 10.3, 10.5, 10.6, 10.7, 10.8, 14.8_
  - [x] 4.2 Implement `FILE_ORDER` and `firstFailure`
    - Pure. Uses `readRuleText` for the Rule_File's text. Messages say a file is missing or unreadable (for the Rule_File: missing, unreadable or holds no text) and use "low-cost accounts" wherever they name the accounts the Page lists.
    - _Requirements: 10.1, 10.2, 10.3, 10.5, 10.7, 11.11_
  - [x] 4.3 Write property test in `tests/page-loading.property.test.ts`
    - **Property 10: The first file to fail, in the fixed loading order, is the one named.** At least 100 cases. Generated subsets of the nine paths with generated reasons; for the Rule_File also empty and whitespace-only text. Validates 10.1, 10.2, 10.3, 10.5, 10.7.
    - _Requirements: 10.1, 10.2, 10.3, 10.5, 10.7_

- [x] 5. Build the view model (`src/page/view-model.ts`)
  - [x] 5.1 Write example tests in `tests/page-view-model.test.ts`, and the generators in `tests/page-generators.ts`
    - Made-up `Answer` values, `AccountRow` values and Rule_Texts only. Expected entries are derived in the test from the made-up inputs by a separate calculation, never from the view model's own output (Requirement 2.7).
    - Test "Req 3.1, 3.2, 3.4, 3.5: a listed Answer gives the bank, the account, the branch address, city and ZIP, the five terms cells, the page address and the date read, each under its label": 3.1, 3.2, 3.4, 3.5.
    - Test "Req 3.6: the source of the terms and the page address is labelled `the bank's own website`": 3.6.
    - Test "Req 3.7, 3.13: cells with leading and trailing spaces, doubled spaces, upper and lower case, a dollar sign and `$5 or $0` are unchanged": 3.7, 3.13.
    - Test "Req 3.3, 3.9: the distance is the Answer's distance rounded to one decimal, in the Answer's order, with the straight-line sentence once and no 'walking' or 'door to door'": 3.3, 3.9.
    - Test "Req 3.10, 3.11, 3.12: the cells `page_says_meets_standards` and `legal_name_on_page` hold distinct made-up texts that are not found in the view model": 3.10, 3.11, 3.12.
    - Test "Req 3.14, 3.15: a made-up Answer with a non-zero Left_Out_Count and a made-up table with an Untied and a rejected row: neither the counts nor those texts are found": 3.14, 3.15.
    - Test "Req 4.1, 4.2, 4.3, 4.5, 4.6: each Shown_Cell in turn empty, and one whitespace only, shows the Empty_Cell_Text under its label; a cell that holds the Empty_Cell_Text inside a longer text is unchanged": 4.1, 4.2, 4.3, 4.5, 4.6.
    - Test "Req 5.1, 5.2, 5.4, 5.5: `who_may_open_on_page` stands under `WHO_HEADING`, unchanged, for differing cells including one with a Banned_Word and one empty, and the order of the accounts does not depend on it": 5.1, 5.2, 5.4, 5.5.
    - Test "Req 8.1, 8.2, 8.5: the three Source_Dates (distinct made-up texts) are carried, each labelled with its source, for a list, for none nearby and for a postcode not in the gazetteer": 8.1, 8.2, 8.5, 8.6.
    - Test "Req 8.3, 8.4: `date_read` stands beside each account and no date is typed or reformatted": 8.3, 8.4.
    - Test "Req 9.1, 9.2: the statements of none nearby and of a postcode not in the gazetteer are carried as the Answer gives them, with no account, no Disclaimer, no Rule_Heading and no Rule_Text": 9.1, 9.2, 9.8, 15.3.
    - Test "Req 9.3, 9.4, 9.5: an invalid postcode gives `INVALID_POSTCODE_MESSAGE`, an invalid reach gives `INVALID_REACH_MESSAGE`, both invalid give the postcode message only": 9.3, 9.4, 9.5.
    - Test "Req 7.1, 7.4: a listed view of one account and of five accounts carries `showDisclaimer: true`, and the other kinds do not": 7.1, 7.4, 9.8.
    - Test "Req 15.1, 15.3: only the listed kind carries the Rule_Heading and the Rule_Text, unchanged, including a made-up Rule_Text with a Banned_Word": 15.1, 15.2, 15.3, 11.10.
    - Test "Req 11.1, 11.3, 11.4, 11.5, 5.3, 9.7: the sentences, labels and headings the System writes for every kind of Answer and every message of Requirements 9 and 10 hold no Banned_Word, no 'every' or 'all banks', no claim of eligibility or advice": 11.1, 11.3, 11.4, 11.5, 11.9, 5.3, 9.7. The Shown_Cells and the Rule_Text are not scanned.
    - Test "Req 11.2, 11.9: a made-up account name and fee cell holding Banned_Words appear unchanged": 11.2, 11.9.
    - Test "Req 11.11, 11.12: every sentence, label and heading the System writes that names the accounts says 'low-cost account' or 'low-cost accounts'; the test fails on each 'account' with no 'low-cost ' before it; the Shown_Cells, the Rule_Text, the two `INVALID_*` messages and file paths are not scanned; the two `postcode-answer` statements (none nearby, and postcode not in the gazetteer) are scanned too": 11.11, 11.12.
    - Test "Req 3.8: a made-up fee `$5` and deposit `$25` are shown as typed and nothing is added, compared or classified": 3.8.
    - _Requirements: 2.7, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13, 3.14, 3.15, 4.1, 4.2, 4.3, 4.5, 4.6, 5.1, 5.2, 5.3, 5.4, 5.5, 7.1, 7.4, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 9.1, 9.2, 9.3, 9.4, 9.5, 9.7, 9.8, 11.1, 11.2, 11.3, 11.4, 11.5, 11.9, 11.10, 11.11, 11.12, 15.1, 15.2, 15.3, 14.8_
  - [x] 5.2 Implement `shownCell`, `buildViewModel`, the constants and the types of `view-model.ts`
    - Pure and DOM-free. Looks up each Listed_Account's row by its row number; throws naming the row number when it is missing. Takes the two invalid-request messages as parameters from the caller. Rounds only for display with `toFixed(1)` from the unrounded distance. Holds no bank name and no fact about a bank. Does not edit `src/answer/answer.ts`.
    - Demo path: step 2 and part of step 6. After this task the page cannot yet be opened: it has no glue until task 9. Say "not run".
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.14, 4.1, 4.2, 4.3, 4.4, 4.6, 5.1, 5.2, 5.4, 6.6, 7.1, 8.1, 8.2, 8.3, 8.4, 8.5, 9.1, 9.2, 9.3, 9.4, 9.5, 9.7, 9.8, 11.7, 11.11, 15.1, 15.3_
  - [x] 5.3 Write `tests/page-view-model-order.property.test.ts`
    - **Property 1: The page shows exactly the Answer's listed accounts, in its order.** At least 1,000 cases. Validates 2.1 to 2.6, 5.2.
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6, 5.2_
  - [x] 5.4 Write `tests/page-view-model-cells.property.test.ts`
    - **Property 2: Every Shown_Cell is copied character for character, or replaced exactly when empty.** At least 1,000 cases. Validates 3.7, 4.1, 4.2, 4.3, 4.6, 5.4.
    - _Requirements: 3.7, 4.1, 4.2, 4.3, 4.6, 5.4_
  - [x] 5.5 Write `tests/page-view-model-excluded.property.test.ts`
    - **Property 3: Excluded data never reaches the view model.** At least 1,000 cases. The searched values carry a marker that no fixed string of the view model holds. Validates 3.10, 3.11, 3.14.
    - _Requirements: 3.10, 3.11, 3.14_
  - [x] 5.6 Write `tests/page-view-model-distance.property.test.ts`
    - **Property 4: The Bank_Distance shown is the Answer's own distance, rounded only for display.** At least 100 cases. Validates 3.3, 3.9.
    - _Requirements: 3.3, 3.9_
  - [x] 5.7 Write `tests/page-view-model-outcomes.property.test.ts`
    - **Property 8: Exactly one of four outcomes is shown, each with its one fixed or reused message.** At least 100 cases. Validates 9.1 to 9.5.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_
  - [x] 5.8 Write `tests/page-view-model-banned.property.test.ts`
    - **Property 11: No Banned_Word and no forbidden claim in any System-written string.** At least 100 cases. Cells and Rule_Texts that hold a Banned_Word still appear unchanged and are not scanned. Validates 5.3, 9.7, 11.1, 11.2, 11.10.
    - _Requirements: 5.3, 9.7, 11.1, 11.2, 11.10_

- [x] 6. Render the view model (`src/page/dom.ts`, first part)
  - [x] 6.1 Write `tests/page-fake-dom.ts` and the example tests in `tests/page-render.test.ts`
    - `page-fake-dom.ts` is the test-local made-up document of the design. It is not a `*.test.ts` file.
    - Test "Req 6.1, 6.4: a `page_address` cell shaped like a web address is plain text in an element that is not a link and holds none": 6.1, 6.4.
    - Test "Req 6.2, 6.3: the rendered page holds no anchor, no `href`, no image, no frame and no address outside the Page's own origin": 6.2, 6.3, 6.7.
    - Test "Req 6.5, 15.4: a cell with angle brackets and an ampersand, and a cell shaped like a script element, appear as those characters; `innerHTML` is never set (the made-up `innerHTML` setter throws)": 6.5, 6.7, 6.8, 15.4.
    - Test "Req 6.6, 11.11: the label of `page_address` is 'the address of the low-cost account's page'": 6.6, 11.11.
    - Test "Req 7.1, 7.2, 7.3, 7.4: the Disclaimer is found exactly once, as text without a link, below the list, for an Answer of one account and of five": 7.1, 7.2, 7.3, 7.4.
    - Test "Req 9.8: a statement, a rejected message and a load-error message render with no Disclaimer": 9.8.
    - Test "Req 15.1, 15.3, 15.6: a made-up Rule_Text is found exactly once under the Rule_Heading with a list, and not at all with a statement, a rejected message or a load-error message": 15.1, 15.3, 15.6.
    - Test "Req 15.4, 15.6: a Rule_Text holding markup and a web address appears as text and holds no link": 15.4, 15.6.
    - Test "Req 8.1, 8.2, 8.3, 8.5: the three dates and `date_read` appear, each beside its source's name": 8.1, 8.2, 8.3, 8.5.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 7.1, 7.2, 7.3, 7.4, 8.1, 8.2, 8.3, 8.5, 9.8, 11.11, 15.1, 15.3, 15.4, 15.6, 14.8_
  - [x] 6.2 Implement `render` in `src/page/dom.ts`
    - Start the file with `/// <reference lib="dom" />` so that `npm run check` passes with the unchanged `tsconfig.json`. Set text only with `textContent` or text nodes. Create no `<a>` and no element with `href`. Write the Rule_Heading and the Rule_Text once, only for a listed view.
    - Demo path: step 2 and part of step 6. Not run: the page cannot be opened until tasks 9, 10 and 11 are done.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 7.1, 7.2, 7.3, 8.1, 8.2, 8.3, 8.5, 9.8, 15.1, 15.3, 15.4_
  - [x] 6.3 Write `tests/page-render-markup.property.test.ts`
    - **Property 5: No Shown_Cell, statement or label is rendered as a link or as markup.** At least 100 cases. URL-shaped, angle-bracket and ampersand, and script-shaped strings planted in generated cells. Validates 6.1, 6.2, 6.4, 6.5.
    - _Requirements: 6.1, 6.2, 6.4, 6.5_
  - [x] 6.4 Write `tests/page-render-disclaimer.property.test.ts`
    - **Property 6: The Disclaimer appears exactly once when, and only when, the page lists accounts.** At least 100 cases. Validates 7.1, 7.3, 9.8.
    - _Requirements: 7.1, 7.3, 9.8_
  - [x] 6.5 Write `tests/page-render-dates.property.test.ts`
    - **Property 7: Every source date is shown, labelled, and taken only from the Answer.** At least 100 cases. Three distinct made-up date texts. Validates 8.1 to 8.5.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_
  - [x] 6.6 Write `tests/page-render-rule.property.test.ts`
    - **Property 16 (rendering half): The Rule_Text and its heading appear once with a list and nowhere else, as text only.** At least 100 cases. Generated Rule_Texts with a Banned_Word, markup, a web address, spaces and a line break inside; generated view models of every kind. Validates 15.1, 15.2, 15.3, 15.4, 11.10.
    - _Requirements: 11.10, 15.1, 15.2, 15.3, 15.4_

- [x] 7. Load the nine files, read the boxes, remove the disk notice (`src/page/dom.ts`, second part)
  - [x] 7.1 Write example tests in `tests/page-load.test.ts`
    - Uses the made-up document of task 6.1 and a made-up `fetch` that records its calls.
    - Test "Req 13.15: `resolveFileUrl` returns each `FILE_ORDER` path as it is, and neither it nor `resolveModuleUrl` returns an address that begins with a slash, holds `../` or names a scheme or a host": 13.14, 13.15, 13.16.
    - Test "Req 12.3, 12.9: `loadAllFiles` asks for exactly the nine `FILE_ORDER` paths, Rule_File included, with the same request every time, whatever else is in the page": 12.3, 12.7, 12.9.
    - Test "Req 12.4, 12.5: no request names `keys.csv`, another file of `data/accounts/`, `data/timetables/` or `data/derived/`": 12.4, 12.5.
    - Test "Req 10.1, 10.6: a made-up fetch that refuses, fails or answers with invalid content for each file in turn is returned as an `Error` for that path, and `firstFailure` names it": 10.1, 10.4, 10.6.
    - Test "Req 9.6: `readBoxes` trims only the two ends of the postcode text and passes the reach text on raw": 9.6.
    - Test "Req 13.11: `removeDiskNotice` removes the element `disk-notice` on `http:`, leaves it on `file:`, and fetches nothing": 13.11.
    - _Requirements: 9.6, 10.1, 10.4, 10.6, 12.3, 12.4, 12.5, 12.7, 12.9, 13.11, 13.14, 13.15, 13.16, 14.8_
  - [x] 7.2 Implement `resolveFileUrl`, `resolveModuleUrl`, `loadAllFiles`, `readBoxes` and `removeDiskNotice` in `src/page/dom.ts`
    - Each takes its `fetch`, document or location as a parameter. Addresses are relative, never built from `location.origin`. Nothing varies with the postcode or the reach.
    - _Requirements: 9.6, 12.3, 12.4, 12.5, 12.7, 12.9, 13.11, 13.14, 13.15_

- [x] 8. Build the page state from the loaded files (`src/page/dom.ts`, third part)
  - [x] 8.1 Write example tests in `tests/page-state.test.ts`
    - Made-up file texts as strings; no file is read.
    - Test "Req 2.1: `buildPageState` parses the nine texts with the existing readers, calls `joinAccounts`, and `answerFor` calls `computeAnswer` for the typed postcode and the chosen reach": 2.1.
    - Test "Req 10.4: a reader that throws on a made-up file gives a load-error view that carries the reader's own message and lists nothing": 10.1, 10.4, 10.5.
    - Test "Req 10.7: a Rule_File of no text gives a load-error view naming `data/accounts/low-cost-rule.txt`, with no account and no none-nearby statement": 10.7, 10.8.
    - Test "Req 1.4: a second `answerFor` with another reach uses the new reach and reads no file again": 1.4, 12.9.
    - Test "Req 2.5, 3.14: the state holds no filter or count limit of its own, and the Left_Out_Count is not passed to the view": 2.5, 3.14.
    - _Requirements: 1.4, 2.1, 2.5, 3.14, 10.1, 10.4, 10.5, 10.7, 10.8, 12.9, 14.8_
  - [x] 8.2 Implement `PageState`, `buildPageState` and `answerFor` in `src/page/dom.ts`
    - Uses `parseAccountsTable`, the trade-names reader, the register, offices and gazetteer readers, `joinAccounts` and `computeAnswer` exactly as they stand. Parsed once, reused by every submit. Catches a reader's throw and turns it into a load-error view. Do not edit any of those files.
    - _Requirements: 1.4, 2.1, 2.5, 10.1, 10.4, 10.5, 10.7, 12.9_
  - [x] 8.3 Write `tests/page-model.property.test.ts`
    - **Requirement 2.6 model property: for any made-up Accounts_Table, Register, Offices_Copy, Gazetteer_Copy, Postcode and Reach, the entries the page shows are, in the same order, those of the Listed_Accounts of `computeAnswer` for the same inputs.** At least 100 cases. The expected entries come from calling `computeAnswer` on the generated inputs, never from the page's own output.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

- [x] 9. Wire the submit (`src/page/dom.ts`, last part)
  - [x] 9.1 Write example tests in `tests/page-submit.test.ts`
    - Uses the made-up document, a made-up `fetch`, a made-up storage object and a made-up `location` and `history` that each fail the test when the typed text appears in a call.
    - Test "Req 1.8: a submit event calls `preventDefault`, shows the Answer for the two boxes' values at that moment, and leaves `location` and `history` untouched": 1.8, 12.6.
    - Test "Req 1.3, 1.4: the Reach_Box starts at 10 in the made-up page and a changed value is used for the next Answer": 1.3, 1.4.
    - Test "Req 9.10: an invalid postcode and an invalid reach show their messages from the handler, with no native validation in the way": 9.10.
    - Test "Req 12.1, 12.2: nothing is written to storage and no request carries the typed postcode or reach": 12.1, 12.2.
    - Test "Req 12.9: a submit made before the load has finished waits for that one load, answers, records one load and shows no error": 12.9.
    - Test "Req 12.9: the requests for `accounts.csv`, `trade-names.csv` and `low-cost-rule.txt` are sent on load whether the boxes hold a valid value, an invalid one or nothing, and are identical each time": 12.9.
    - Test "Req 1.1: the Answer is written below the two boxes": 1.1.
    - _Requirements: 1.1, 1.3, 1.4, 1.8, 9.10, 12.1, 12.2, 12.6, 12.9, 14.8_
  - [x] 9.2 Implement `wireSubmit` and the start-up call in `src/page/dom.ts`
    - Start-up: `removeDiskNotice`, then one `loadAllFiles`, then `buildPageState`, then `wireSubmit`. The handler calls `preventDefault`, reads the boxes, calls `answerFor`, `buildViewModel` and `render`. No cookies, no storage, no address-bar write.
    - Demo path: step 2 and part of step 6. After tasks 9, 10 and 11, the page is opened in a browser outside the tasks and noted in the build log. Not run until the Hand_Check.
    - _Requirements: 1.1, 1.4, 1.8, 9.10, 12.1, 12.2, 12.6, 12.9_
  - [x] 9.3 Write `tests/page-submit-private.property.test.ts`
    - **Property 12: The typed postcode and reach never reach a storage call, a request or the address bar.** At least 100 cases. The typed texts carry a marker that no fixed address or argument holds. Validates 12.1, 12.2, 12.6.
    - _Requirements: 12.1, 12.2, 12.6_
  - [x] 9.4 Write `tests/page-requests.property.test.ts`
    - **Property 13: The set of requested files never grows beyond the fixed list and never varies with the boxes.** At least 100 cases. Generated submit sequences with valid, invalid and empty boxes. Validates 12.3, 12.4, 12.5, 12.7, 12.9.
    - _Requirements: 12.3, 12.4, 12.5, 12.7, 12.9_

- [x] 10. The page (`index.html`)
  - [x] 10.1 Write example tests in `tests/page-index.test.ts`
    - Reads the repository's own `index.html` as text, and no other file. Written before task 10.2.
    - Test "Req 1.1, 1.2, 1.6: one text input and one number input, each with a `label for`, the reach labelled 'kilometres'": 1.1, 1.2, 1.6.
    - Test "Req 1.3: the Reach_Box holds the value 10": 1.3.
    - Test "Req 1.8: a form with a submit button labelled in plain words, and the label says 'low-cost accounts' if it names accounts": 1.8, 11.11.
    - Test "Req 9.10: neither input has `required`, `pattern`, `min`, `max` or `step`": 9.10.
    - Test "Req 1.5, 6.2, 6.3: no `<a>`, no `href`, no `<img>`, no `<iframe>`, no `<link>`, no `<style>` or `<script>` from outside the Page's own origin, no form `action` that leaves it": 1.5, 6.2, 6.3.
    - Test "Req 13.14, 13.15, 13.16: the script source is `./dist/page/dom.js` and no address in the file begins with a slash or names a scheme or a host": 13.14, 13.15, 13.16, 13.17.
    - Test "Req 13.11: the element `disk-notice` holds the plain sentence that the page needs the Dev_Server": 13.11.
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 6.2, 6.3, 9.10, 11.11, 13.11, 13.14, 13.15, 13.16, 13.17, 14.8_
  - [x] 10.2 Write `index.html` at the root of the repository
    - As the design gives it. Holds none of the Rule_Text's words and no bank name. Uses only relative addresses.
    - Demo path: step 2 and part of step 6. After this task and tasks 9 and 11, the page is built with `npm run build`, served with `npm run dev` and opened in a browser, outside the tasks, and noted in the build log. Not run until the Hand_Check.
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 6.2, 6.3, 9.10, 11.7, 13.11, 13.14, 13.15, 14.1, 15.5_
  - [x] 10.3 Write `tests/page-naming.property.test.ts`
    - **Property 17: No System-written sentence, label or heading says "account" without "low-cost" before it.** At least 100 cases. Strings gathered from the exported constants, the labels of generated Answers, the two `postcode-answer` statements (none nearby, and postcode not in the gazetteer) as the Answer gives them, the `firstFailure` messages for generated failure subsets, and the button label read from `index.html`. Validates 11.11, 11.12.
    - _Requirements: 11.11, 11.12_

- [x] 11. The Dev_Server (`scripts/dev-server.mjs`)
  - [x] 11.1 Write example tests in `tests/dev-server.test.ts`
    - Starts `createServer` on a free loopback port with a made-up root under a temporary path: a made-up `keys.csv`, `accounts.csv`, `trade-names.csv`, `low-cost-rule.txt`, `index.html`, a file under `dist/` and a file under `data/cache/`. It never reads the repository's `data/`, the real Rule_File or the real Keys_File, and makes no call to any other site.
    - Test "Req 13.3: the page, a `dist/` file, a `data/cache/` file and the three named `data/accounts/` files are served": 13.3.
    - Test "Req 13.5, 13.18: the made-up `keys.csv` and another file of `data/accounts/` are answered as not found, and the made-up `low-cost-rule.txt` is served": 13.5, 13.18.
    - Test "Req 13.5: `..`, `%2e%2e`, a backslash, an encoded slash and a different letter case in the path to `keys.csv` are each answered as not found, and no file is read for them (a counting `fs` stand-in)": 13.5.
    - Test "Req 13.6: the server listens on `127.0.0.1` only": 13.6.
    - Test "Req 13.4: the script imports only `node:` modules": 13.4.
    - _Requirements: 13.3, 13.4, 13.5, 13.6, 13.12, 13.18, 14.8_
  - [x] 11.2 Implement `SERVED`, `resolveServedPath`, `createServer` and `main` in `scripts/dev-server.mjs`
    - Node's `http` only. The whitelist is fixed. `main` uses port 5173 unless `PORT` is set, stops with a plain message when the port is taken, and runs only when the file is the entry point. Never started by a test against the repository's `data/`.
    - Demo path: serves step 2 and part of step 6. Not run until the Hand_Check.
    - _Requirements: 13.3, 13.4, 13.5, 13.6, 13.7_
  - [x] 11.3 Write `tests/dev-server.property.test.ts`
    - **Property 14: The Dev_Server never serves a file outside its whitelist, for any way of writing a forbidden path.** At least 100 cases. Generated traversal depth, percent-encoding, backslash runs and case variants aimed at `keys.csv`, a near-miss of `low-cost-rule.txt` and other names under `data/accounts/`; the three exact whitelisted paths resolve. Calls `resolveServedPath` directly.
    - _Requirements: 13.3, 13.5_
  - [x] 11.4 Write `tests/page-addresses.property.test.ts`
    - **Property 15: Every address the page or its build asks for is relative.** At least 100 cases. Each address (the script source of `index.html` and `resolveFileUrl` of each `FILE_ORDER` path) is resolved against `http://127.0.0.1:5173/night-teller/index.html`, stays under `/night-teller/`, and with that prefix removed is an entry of `SERVED`.
    - _Requirements: 13.14, 13.15, 13.16_

- [x] 12. Test the build
  - [x] 12.1 Write `tests/page-build.test.ts`
    - Runs `tsc -p tsconfig.page.json` as a child process with `--outDir` set to a temporary folder. It never writes the repository's `dist/`. Test timeout 90000 ms.
    - Test "Req 13.1, 13.13: the build succeeds and `dom.js` exists under the temporary `page/` folder": 13.1, 13.13.
    - Test "Req 13.15, 13.16: the emitted modules' import specifiers are relative, with no leading slash, scheme or host": 13.15, 13.16.
    - Test "Req 13.1: the emitted files hold no import of a `node:` module": 13.1.
    - _Requirements: 13.1, 13.13, 13.15, 13.16, 14.8_

- [x] 13. Keep the rule's words out of the code
  - [x] 13.1 Write `tests/rule-words.test.ts`
    - The one test allowed to read `data/accounts/low-cost-rule.txt`: by that path alone, with no listing and no pattern of `data/accounts/`, and no other file there (Requirement 14.6).
    - Test "Req 15.8: no non-empty line of the Rule_File appears in any file of `src/`, `tests/` or `scripts/`, or in `index.html`": 15.5, 15.8. The failure message names the file and never prints the line. The test writes the Rule_Text into no output and no file. Lists the files of the three folders only, never `data/`.
    - _Requirements: 14.6, 15.5, 15.8, 14.8_

- [x] 14. Extend the name test to the new files
  - [x] 14.1 Write `tests/source-hygiene-plain-screen.test.ts`, a new file
    - Does not edit `tests/source-hygiene.test.ts` or any account-join test. Uses the same minimum cell length and reasoning as that test, stated in the file.
    - Test "Req 11.7, 11.8: no string of the name columns of `accounts.csv` or `trade-names.csv` appears in `src/page/*.ts`, `scripts/dev-server.mjs` or `index.html`": 11.7, 11.8. When it fails, the failure message names the file and the row number and never prints the cell's text.
    - Test "Req 12.4: no file of `src/page/` names the keys file, `data/timetables/` or `data/derived/`": 12.4, 12.5. Build the pattern from parts so that this test file does not name the keys file itself.
    - Test "Req 11.6: for made-up inputs, every run of digits in what the Page renders is found in a made-up input (a cell, a note's date, the postcode, the reach, the Rule_Text, an office's address) or is a distance that the test computes from them; the test holds no figure of the research": 11.6. The test is stated on the rendered output, not on the source. If it still cannot be written, report it; never drop it.
    - Reads the two tables and the named files only; never the keys file, never a recursive search over `data/`.
    - _Requirements: 11.6, 11.7, 11.8, 12.4, 12.5, 14.8_

- [x] 15. Checkpoint - Ensure all tests pass
  - [x] 15.1 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test and its smallest counterexample; do not weaken, skip or edit a test to make it pass. Ask Daniel if a test fails.
    - _Requirements: 13.12, 14.5, 14.6_
  - [x] 15.2 Check the untouched files with `git status`
    - Run `git status` only (no `git diff`, `git log` or `git show`). Report whether anything under `src/accounts/`, `src/register/`, `src/offices/`, `src/gazetteer/`, `src/join/`, `src/distance/`, `src/answer/`, `src/accept/`, `tests/acceptance/`, `scripts/accept.mjs`, `data/accounts/`, `docs/research/` or `tsconfig.json` shows a change from this spec's work. Change nothing. `git status` shows only what is not committed; criterion 10 is checked outside the tasks by the list that the build log records (criterion 19).
    - _Requirements: 13.7, 13.10, 13.19_

- [x] 16. Run `npm run accept`, record the result, and stop for the Walk and the Hand_Check
  - Run `npm run accept`. If it prints `keys file missing`, report that and change nothing. Do not create, copy or fake a keys file. Do not open it. If it runs, report only what it prints.
  - Give the one-line record for `docs/kiro/log.md`: what changed and which tests cover it. The agent does not write that file.
  - Then stop. The page is "not run" in every text. The agent does not start the Dev_Server and does not call the page working.
  - **The Walk comes first (Requirement 14.9).** Kiro walks the page in a real browser through the playwright MCP server against the Dev_Server started outside the tasks with `npm run build` and `npm run dev`, and saves its report and screenshot under `docs/kiro/evidence/`.
  - **The Hand_Check follows (Requirement 14.2, 14.9).** In a browser, through the Dev_Server, on the real saved files, for the postcodes 89169 and 89115, each with the reach 10. It records for each: the Listed_Accounts or the statement, the three source dates, the Disclaimer once if listed, the Rule_Heading and the Rule_Text once if listed and absent for a statement, and no link to a bank. It names the demo-path steps it covers: step 2, and part of step 6.
  - Until the Hand_Check is recorded, the record says "not run" for the page. The browser check after task 11 is not the Hand_Check.
  - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.7, 14.9, 14.10_

- [x] 17. Correct the label of the Postcode_Box
  - Finding from the browser check after task 11: the label of the Postcode_Box did not meet Requirement 1.6. The spec changed first, decided in this spec's chat; this task brings the test and `index.html` into line with it.
  - Demo path: touches step 2 only through the label of the Postcode_Box.
  - [x] 17.1 Add the label test to `tests/page-index.test.ts`
    - Add the test "Req 1.6: the label of the Postcode_Box reads 'Postcode (five digits)'", reading the repository's own `index.html` as text, like the other tests of that file.
    - Run it once and see it fail on the present `index.html`. Report the failing output. Do not weaken, skip or rewrite the test to make it pass.
    - _Requirements: 1.6, 14.8_
  - [x] 17.2 Change the label in `index.html`
    - Change the label of the Postcode_Box to the words "Postcode (five digits)". Change nothing else in the file.
    - Run the test of task 17.1 and see it pass.
    - _Requirements: 1.6_
  - [x] 17.3 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test and its smallest counterexample; do not weaken, skip or edit a test to make it pass.
    - No task runs `git commit` or `git push`.
    - _Requirements: 1.6, 14.5_

- [x] 18. Keep fetch in dom.ts alone
  - Finding at the end of the run: the two account-join tests (`tests/join.test.ts` and `tests/source-hygiene.test.ts`) say that no file of `src/` calls `fetch` directly or imports a network module, and that still holds, since `dom.ts` hands the browser's `fetch` to `startPage` and calls only `fetchFn`. What nothing tests is the design's line 15, that `dom.ts` is the only code that touches `fetch`: another file of `src/` could reach `globalThis.fetch` and pass both tests. The spec changed first, decided in this spec's chat; this task brings the test and `dom.ts` into line with it.
  - Demo path: touches no step; it changes how one argument is written.
  - [x] 18.1 Add the fetch test to `tests/source-hygiene-plain-screen.test.ts`
    - Add the test "Req 12.10: only src/page/dom.ts names fetch; there it is handed to startPage and never called or read as a property; no file of src/ names XMLHttpRequest, WebSocket, EventSource or sendBeacon".
    - Comments are left out of the scan, and the type `typeof fetch` is allowed.
    - Run it once and see it fail on the present line 234 of `src/page/dom.ts`. Report the failing output. Do not weaken, skip or rewrite the test to make it pass.
    - `tests/join.test.ts` and `tests/source-hygiene.test.ts` are not edited.
    - _Requirements: 12.10, 14.8_
  - [x] 18.2 Change line 234 of `src/page/dom.ts`
    - Line 234 becomes `void startPage(document, pageForm, fetch, location);`. Since `loadAllFiles` calls `fetchFn` as a plain function, no `bind` is needed. Nothing else in `dom.ts` changes.
    - Run the test of task 18.1 and see it pass.
    - _Requirements: 12.10_
  - [x] 18.3 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test and its smallest counterexample; do not weaken, skip or edit a test to make it pass.
    - No task runs `git commit` or `git push`.
    - _Requirements: 12.10, 14.5_

## Notes

- Every test sub-task is required. None is optional.
- Tests are written before the code they test (2.1 before 2.2). A property-test task follows the task it checks.
- No task runs `git commit` or `git push`. No task runs a fetch script or starts the Dev_Server against real data.
- Requirement 14.10 sets no time limit and no test checks a time.
- Requirement 13.17 is met by the test of task 10.1 and 12.1 existing and running; whether addresses are relative is governed by 13.14 and 13.15.
- `src/page/dom.ts` is written in tasks 6.2, 7.2, 8.2 and 9.2, in four different waves, so no two tasks of one wave write it.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1", "3.1", "4.1", "5.1"] },
    { "id": 3, "tasks": ["2.2", "3.2"] },
    { "id": 4, "tasks": ["2.3", "3.3", "4.2"] },
    { "id": 5, "tasks": ["4.3", "5.2"] },
    { "id": 6, "tasks": ["5.3", "5.4", "5.5", "5.6", "5.7", "5.8", "6.1"] },
    { "id": 7, "tasks": ["6.2"] },
    { "id": 8, "tasks": ["6.3", "6.4", "6.5", "6.6", "7.1"] },
    { "id": 9, "tasks": ["7.2"] },
    { "id": 10, "tasks": ["8.1"] },
    { "id": 11, "tasks": ["8.2"] },
    { "id": 12, "tasks": ["8.3", "9.1"] },
    { "id": 13, "tasks": ["9.2"] },
    { "id": 14, "tasks": ["9.3", "9.4", "10.1", "11.1"] },
    { "id": 15, "tasks": ["10.2", "11.2"] },
    { "id": 16, "tasks": ["10.3", "11.3", "11.4", "12.1", "13.1", "14.1"] },
    { "id": 17, "tasks": ["15.1"] },
    { "id": 18, "tasks": ["15.2"] },
    { "id": 19, "tasks": ["16"] },
    { "id": 20, "tasks": ["17.1"] },
    { "id": 21, "tasks": ["17.2"] },
    { "id": 22, "tasks": ["17.3"] },
    { "id": 23, "tasks": ["18.1"] },
    { "id": 24, "tasks": ["18.2"] },
    { "id": 25, "tasks": ["18.3"] }
  ]
}
```

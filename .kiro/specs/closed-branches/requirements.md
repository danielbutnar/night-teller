# Requirements Document

## Introduction

This spec adds closed branches to the plain page of the spec `plain-screen`. For a Postcode and a Reach, the page shows the branches that the FDIC register records as closed, for the banks of the Accounts_Table, within the Reach, each struck out with its closing date. A closed branch is never offered as the branch of an account. The page also shows how many closed branches lie within the Reach, and how many in each year from 2019 to the latest year of the saved history, so that a screen can show them by year.

The accounts are the rows of `data/accounts/accounts.csv`. The certified accounts list is not used. The dated notes at the top of `docs/research/acceptance.md` and `docs/research/tech.md` govern. Requirement sentence 6 of `docs/research/acceptance.md` is read here for the rows of the Accounts_Table: "WHEN the federal register records a branch of a listed institution as closed within reach THE system SHALL show it struck out with its closing date and SHALL NOT offer it." "A listed institution" is read as an Institution tied by the Join to a row of the Accounts_Table.

**Decisions of the project's plan, written here as requirements and not asked again:**

1. A closing counts only when the CERT of its own event is the CERT of an Institution that the Join ties to a row of the Accounts_Table. The `FRM_` fields of an event do not make it count (Requirement 2).
2. Within the Reach means the distance of the app's own module `src/distance/great-circle.ts` from the centre of the Postcode to the event's `OFF_LATITUDE` and `OFF_LONGITUDE`. An event with no position is placed at the centre of its own `OFF_PZIP5`, and the screen says beside it that its position is not recorded; an event with no position whose own `OFF_PZIP5` is not in the Gazetteer_Copy is not placed and not shown, and its records are counted in the result of the computation (Requirements 3 and 6).
3. A closing is shown struck out with its date even where the saved Offices_Copy holds an open office at the same address. Which open offices are offered stays as the existing Join and Answer_Computation have it (Requirement 7). The design step checks first whether any of the four closings of the locked list shares its address with an open office that the page offers, and says what it found (Requirement 7, criterion 9).
4. Closings count against the Reach in kilometres only, never against minutes or the way of travel (Requirement 3).
5. Every year from 2019 to the latest year of the saved history has its count, a year with no closing included, with 0. Earlier years are counted together as "before 2019", and the screen shows "before 2019" first, then the years in ascending order. The latest year is taken over the closings (code 721) only. A closing's date and year are the date part of `EFFDATE` as written, with no time-zone conversion (Requirement 4).
6. Two records of the same branch, by `UNINUM`, with the same closing date count once (Requirement 1).
7. A missing or unusable closings file does not block the page: the accounts are shown without closings, with one line that the closings are not loaded (Requirement 9).
8. Closed branches show for any Answer with a known Centre, "none nearby" included, and not for rejected input, an unknown postcode or a load error (Requirement 8).

**Out of scope, left to later specs:** the designed screen (design, map, printable sheet), the bus trip, the refresh of the saved copies on a schedule, and any city but Las Vegas. The designed screen is another spec, built at the same time on another branch. It reuses the modules of this spec. So this spec keeps its own computation, view model and rendering in modules of their own, and changes the plain screen in as few places as it can (Requirement 10).

**Locked acceptance tests.** `tests/acceptance/closed-branches/closed-branches.test.ts` is frozen and this spec builds to it. For the Postcode 89169 with the Reach "10", it asks, through `loadAllFiles`, `buildPageState`, `answerFor` and `render` of `src/page/dom.ts` as they stand, that each of four closed branches is shown in an `<s>`, `<del>` or `<strike>` element (or an element whose `style` holds `line-through`), with its closing date as YYYY-MM-DD in that element or in the nearest list item, table row, term, definition or paragraph around it, and that the branch's address stands nowhere in the answer outside struck-out elements. The test answers each path that the loader asks for from the repository's saved files. This spec therefore adds the Closings_Copy to the files that the loader asks for (Requirement 9).

**Test set, measure and pass line.** The test set has two parts. The first is the made-up files of the tests (a made-up Accounts_Table, Trade_Names_Table, Register, Offices_Copy, Gazetteer_Copy and Closings_Copy, held in memory or under a temporary path, never under `data/`), run by Vitest on the modules of this spec. The second is the locked acceptance test on the repository's saved files. The measure is the result of the named tests, one or more for each acceptance criterion that a test can check. The pass line is that `npm test` passes with every one of those tests. The counts of closed branches and their split by year, for each Postcode of the Walk, are reported by the Walk and are not gated. The Walk covers the Postcodes of Requirement 15, criterion 2, and not 89115. The Walk and the Hand_Check of Requirement 15 are not a gate of `npm test`.

**Status: not run.** Until the Walk and the Hand_Check of Requirement 15 are both recorded, every text that this spec writes about closed branches outside the tests says "not run".

## Glossary

- **System**: the closed-branches modules of this spec, with the changes to the plain page that Requirement 10 allows. The design step gives the product its name.
- **Page**, **Accounts_Table**, **Trade_Names_Table**, **Rule_File**, **Dev_Server**, **Build**, **Build_Folder**, **Keys_File**, **Disclaimer**, **Banned_Words**, **Empty_Cell_Text**, **Low_Cost_Name**, **Postcode_Box**, **Reach_Box**, **Shown_Cell**: as defined in `plain-screen`.
- **Join**, **Tied_Row**, **Register**, **Institution**, **CERT**: as defined in `account-join`.
- **Offices_Copy**, **Gazetteer_Copy**, **Postcode**, **Reach**, **Centre**, **Bank_Distance**, **Listed_Account**, **Answer**, **Source_Dates**, **Answer_Computation**: as defined in `postcode-answer` and `plain-screen`.
- **Closings_Copy**: the saved file `data/cache/fdic-closings.json`, the Nevada branch events of the FDIC register's history, as `scripts/fetch-closings.mjs` saved it.
- **Closings_Note**: the saved file `data/cache/fdic-closings.note.json`, with the fields `requestedAt` and `recordsReceived`.
- **History_Event**: one record of the Closings_Copy.
- **Closing_Event**: a History_Event whose `CHANGECODE` is the number 721, "Branch Closing". Two Closing_Events with the same `UNINUM` and the same Closing_Date are two records of one closing and count once (Requirement 1).
- **Closing_Date**: the first ten characters of the `EFFDATE` of a History_Event, written YYYY-MM-DD, with no time-zone conversion.
- **Closing_Year**: the first four characters of the Closing_Date, as a whole number.
- **Table_Closing**: a Closing_Event whose `CERT` is the CERT of an Institution that the Join ties to at least one row of the Accounts_Table.
- **Closing_Position**: the pair (`OFF_LATITUDE`, `OFF_LONGITUDE`) of a Closing_Event when both are finite numbers; otherwise the Centre of the event's `OFF_PZIP5` in the Gazetteer_Copy. A Closing_Event in the state Position_Not_Recorded whose `OFF_PZIP5` is not in the Gazetteer_Copy has no Closing_Position and is Unplaced.
- **Position_Not_Recorded**: the state of a Closing_Event whose `OFF_LATITUDE` or `OFF_LONGITUDE` is not a finite number.
- **Closed_Branch**: a Table_Closing that is not Unplaced and whose distance from the Centre of the Postcode to its Closing_Position is at most the Reach, with the same allowance for floating-point rounding (`REACH_ROUNDING_ALLOWANCE`) that the Answer_Computation uses.
- **Closed_Branch_List**: the Closed_Branches for one Postcode and one Reach, in the order of Requirement 5, criterion 2.
- **Earliest_Counted_Year**: the number 2019.
- **Latest_Year**: the greatest Closing_Year read from the `EFFDATE` of every Closing_Event of the Closings_Copy; undefined when the Closings_Copy holds no Closing_Event.
- **Year_Count**: for one whole number from the Earliest_Counted_Year to the Latest_Year, the number of Closed_Branches whose Closing_Year is that number, 0 when there is none.
- **Before_Count**: the number of Closed_Branches whose Closing_Year is less than the Earliest_Counted_Year.
- **Closed_Total**: the number of Closed_Branches in the Closed_Branch_List.
- **Closed_Summary**: the Closed_Total, the Before_Count, and the Year_Counts in ascending year order.
- **Closed_Label**: the words `closed in the FDIC register on`, followed by the Closing_Date.
- **Position_Note**: the words `position not recorded; placed at the centre of postcode` followed by the event's `OFF_PZIP5`.
- **None_Closed_Statement**: the sentence that the System writes when the Closed_Branch_List is empty (Requirement 8).
- **Closings_Date_Label**: the words `FDIC branch history, read on`, followed by the `requestedAt` of the Closings_Note.
- **Located_Answer**: an Answer for a valid Postcode that is in the Gazetteer_Copy and a valid Reach, that is, an Answer that lists accounts or says that no low-cost account is nearby; it is not the message of an invalid Postcode or Reach, the statement that the Postcode is not in the gazetteer, or the message of an unreadable saved file.
- **Unplaced_Count**: the number of Closing_Events that are Unplaced, returned in the result of the computation and never shown.
- **Closings_Not_Loaded_Statement**: the words `FDIC branch history not loaded; no closings are shown. File:` followed by the path of the first of the two closings files, in the order of the loader, that could not be read or used.
- **System_Text**: every sentence, label and heading that the System itself writes, including the Closed_Label, the Position_Note, the None_Closed_Statement, the Closings_Date_Label, the Closings_Not_Loaded_Statement and the messages of Requirement 9, and excluding the cells of the Accounts_Table, the Rule_Text and the fields of a History_Event.
- **Walk**: Kiro's walk of the Page in a real browser through the playwright MCP server, on the Page that the Dev_Server serves, made after the tasks, with its report saved under `docs/kiro/evidence/`, and its screenshot saved there only as Requirement 15 allows.
- **Hand_Check**: the check made in a browser, outside Kiro, on the real saved files, through the Dev_Server (Requirement 15).
- **Not_Run_Marker**: the word "not run" in the README's text about closed branches, which a last task turns to "run" with a date (Requirement 15).

## Requirements

### Requirement 1: Read the closings copy and its note

**User Story:** As a caseworker, I want the page to read the saved FDIC history, so that the closed branches shown are the register's own records.

**Source:** the brief of this spec. `data/cache/fdic-closings.note.json`. `scripts/fetch-closings.mjs` (the fields of a History_Event). `.kiro/steering/data-sources.md`, "The bank branch register" (the app reads the cache and never a live service).

#### Acceptance Criteria

1. WHEN the text of the Closings_Copy is given to the reader of this spec, THE System SHALL return each Closing_Event once, with two records of one `UNINUM` and one Closing_Date returned as one Closing_Event (the record with the smaller `TRANSNUM`), each with its `CERT`, `INSTNAME`, `TRANSNUM`, `UNINUM`, Closing_Date, `OFF_PADDR`, `OFF_PCITY`, `OFF_PZIP5`, `OFF_LATITUDE` and `OFF_LONGITUDE`, as the file holds them.
2. WHEN the text of the Closings_Copy is given to the reader, THE System SHALL return the Latest_Year of Requirement 4, criterion 1, read from every Closing_Event, and not from a record of another code.
3. WHEN the text of the Closings_Note is given to the reader, THE System SHALL return its `requestedAt`.
4. IF the text of the Closings_Copy is not valid JSON, or is not an array of objects, THEN THE System SHALL fail with a message that names `data/cache/fdic-closings.json`.
5. IF a Closing_Event has no whole-number `CERT`, or an `EFFDATE` whose first ten characters are not a calendar date written YYYY-MM-DD, THEN THE System SHALL fail with a message that names `data/cache/fdic-closings.json` and the position of the record in the array, and SHALL NOT leave the record out in silence.
6. IF the text of the Closings_Note is not valid JSON, or lacks a text `requestedAt`, THEN THE System SHALL fail with a message that names `data/cache/fdic-closings.note.json`.
7. THE reader SHALL be a pure function of the text it is given: no file access, no network, no key.
8. THE reader SHALL take the Closing_Date from `EFFDATE` by its first ten characters, and SHALL NOT parse it as a date-time or convert its time zone.
9. FOR ALL made-up lists of Closing_Events, writing them as records of the saved file's shape with the test's own writer and then reading them SHALL give the same Closing_Events (round trip).
10. THE test suite SHALL test criteria 1 to 8 on made-up files, including an empty array, one record, a record whose `EFFDATE` carries a time of day near midnight, a record with a null `OFF_LATITUDE`, a record with a null `FRM_CERT`, records of other codes including one in a later year than every closing, two records of one `UNINUM` and one date, and two records of one `UNINUM` on different dates, and SHALL derive each expected value from the made-up input by a separate calculation and not from the reader's own output.

### Requirement 2: Count a closing only for a bank of the table

**User Story:** As the maintainer, I want only closings of the banks of the table, so that the page claims nothing about banks the table has no account for.

**Source:** decision 1 of the Introduction. `docs/research/acceptance.md`, requirement 6 ("a listed institution"). `.kiro/steering/product.md`, "What the user does on screen", item 3. `.kiro/steering/working-agreement.md` (no fact about one bank in code).

#### Acceptance Criteria

1. THE System SHALL treat a History_Event as a Closing_Event if and only if its `CHANGECODE` is the number 721.
2. THE System SHALL treat a Closing_Event as a Table_Closing if and only if its `CERT` is the CERT of an Institution that the Join ties to at least one row of the Accounts_Table.
3. THE System SHALL take the ties from the Join as the plain page already holds them, and SHALL NOT tie a row, an institution or a name by any rule of its own.
4. THE System SHALL NOT use `FRM_CERT`, `FRM_INSTNAME` or any other `FRM_` field of a History_Event to decide whether a closing counts, where it lies or what it shows.
5. WHILE a row of the Accounts_Table is Untied, THE System SHALL NOT count any closing for that row.
6. THE System SHALL hold in its source files no name of any bank and no CERT, and no fact about any one bank.
7. THE test suite SHALL test criteria 1 to 5 on made-up files that include a code-721 event of a tied institution, a code-721 event of an institution that no row ties to, a code-721 event whose `FRM_CERT` is a tied institution and whose `CERT` is not, an event of another code of a tied institution, and a table whose only row is Untied, and SHALL derive each expected set from the made-up inputs by a separate calculation.
8. THE name test of `account-join`, Requirement 7, SHALL cover the source files of this spec.

### Requirement 3: Place a closing and decide whether it is within reach

**User Story:** As a caseworker, I want a closing counted as near only when it is within the reach I chose, so that the list matches the reach box.

**Source:** decisions 2 and 4 of the Introduction. `postcode-answer` (the Reach is kilometres from the Centre; the distance is `src/distance/great-circle.ts`).

#### Acceptance Criteria

1. THE System SHALL compute the distance of a Table_Closing from the Centre of the Postcode to its Closing_Position with `distanceKm` of `src/distance/great-circle.ts`, and SHALL multiply it by no factor.
2. WHEN the Answer is a Located_Answer, THE System SHALL include a Table_Closing in the Closed_Branch_List if and only if its distance is at most the Reach with the allowance of the Closed_Branch definition.
3. WHILE a Table_Closing has a finite `OFF_LATITUDE` and a finite `OFF_LONGITUDE`, THE System SHALL use that pair as its Closing_Position.
4. WHILE a Table_Closing is in the state Position_Not_Recorded, THE System SHALL use the Centre of its `OFF_PZIP5` in the Gazetteer_Copy as its Closing_Position.
5. WHILE a Table_Closing is Unplaced, THE System SHALL leave it out of the Closed_Branch_List and of the Closed_Summary, SHALL NOT show it, and SHALL return the number of such Closing_Events as the Unplaced_Count in the result of the computation, without showing that count.
6. THE System SHALL decide whether a Table_Closing is within reach by the Reach in kilometres only, and SHALL NOT use minutes, a way of travel, a timetable or the value of any control of the Page other than the Reach_Box.
7. THE computation of the Closed_Branch_List SHALL take no input other than the Postcode, the Reach and the saved files.
8. THE test suite SHALL test criteria 1 to 7 on made-up files with a closing exactly at the Reach, a closing just beyond it, a closing with a null latitude and a closing with a null longitude whose `OFF_PZIP5` is in the made-up Gazetteer_Copy, and SHALL derive the expected distances by a separate calculation.

### Requirement 4: Count the closed branches, in all and by year

**User Story:** As a caseworker, I want to see how many closed branches lie within reach and how many in each year, so that a screen can show them by year.

**Source:** decision 5 of the Introduction. `.kiro/steering/demo-path.md`, step 1 ("The count and its split by year come from the app").

#### Acceptance Criteria

1. THE System SHALL compute the Latest_Year as the greatest Closing_Year read from the `EFFDATE` of every Closing_Event of the Closings_Copy, and SHALL NOT read it from a History_Event of another code.
2. WHEN a Closed_Branch_List is computed, THE System SHALL compute the Closed_Summary from the same Closed_Branches that the list holds.
3. THE Closed_Summary SHALL hold one Year_Count for each whole number from the Earliest_Counted_Year to the Latest_Year, in ascending order, and a Year_Count of 0 for a year in which no Closed_Branch closed.
4. THE Closed_Summary SHALL hold the Before_Count for the Closed_Branches whose Closing_Year is less than the Earliest_Counted_Year.
5. THE Closed_Summary SHALL hold no Year_Count for a year before the Earliest_Counted_Year or after the Latest_Year.
6. IF the Closings_Copy holds no History_Event, THEN THE System SHALL return a Closed_Total of 0, a Before_Count of 0 and no Year_Count.
7. THE System SHALL take the Closing_Year of each Closed_Branch from its Closing_Date as written, and SHALL NOT convert it by any time zone.
8. THE System SHALL show no count that it did not compute in the same run.
9. FOR ALL Closed_Summaries, the Before_Count plus the sum of the Year_Counts SHALL equal the Closed_Total (invariant).
10. FOR ALL Closed_Summaries, the Closed_Total SHALL equal the number of entries that the Page shows struck out for the same Postcode and Reach (invariant).
11. THE test suite SHALL test criteria 1 to 7 on made-up files with closings in 2018, 2019, the Latest_Year and a year between with none, and with an `EFFDATE` of 2019-01-01T00:00:00 and of 2018-12-31T23:59:59, and a made-up Closings_Copy that holds no History_Event.

### Requirement 5: Show each closed branch struck out, with its date

**User Story:** As a caseworker, I want each closed branch shown struck out with the date the register gives, so that I do not send anyone to a branch that is gone.

**Source:** `docs/research/acceptance.md`, requirement 6. The locked acceptance test. `.kiro/steering/demo-path.md`, steps 1 and 4. `.kiro/steering/product.md`, "What the user does on screen", item 3.

#### Acceptance Criteria

1. WHEN the Page shows a Located_Answer, THE Page SHALL show every Closed_Branch of the Closed_Branch_List, whatever its Closing_Year.
2. THE System SHALL order the Closed_Branch_List by distance from the Centre, nearest first, and, for equal distances, by the earlier Closing_Date, and, for equal distances and dates, by the smaller `TRANSNUM`.
3. THE Page SHALL show each Closed_Branch as one list item, and SHALL set its `OFF_PADDR`, `OFF_PCITY` and `OFF_PZIP5` in a `<s>` element.
4. THE Page SHALL show in each such list item the `INSTNAME` of the Closing_Event, as the register gives it, to name the bank as the page does elsewhere, and the Closed_Label with the Closing_Date written YYYY-MM-DD, and SHALL set the Closing_Date in the `<s>` element of the same list item, so that the date stands in the struck-out element and in its nearest list item.
5. THE Page SHALL insert each field of a History_Event as text and never as markup, and SHALL NOT turn any part of it into a link.
6. THE Page SHALL show the address of a Closed_Branch nowhere outside its struck-out element, and SHALL write that address in no other element of the Answer on account of that closing.
7. THE Page SHALL show the Closed_Summary with the Closed_Branch_List: the Closed_Total, then the Before_Count under the words "before 2019", then each Year_Count under its year in ascending order.
8. THE Page SHALL show each closed branch in the same way for every Closing_Year, with no limit on how many it shows.
9. THE test suite SHALL test criteria 1 to 7 on a made-up document (`tests/page-fake-dom.ts`) with a made-up Answer, and SHALL find, for each made-up Closed_Branch, its address inside an `<s>` element, its date inside that element and its list item, and its address nowhere outside struck-out elements.
10. THE test suite SHALL test criterion 5 with made-up fields that hold angle brackets, an ampersand, a text that looks like a script element and a web address, and SHALL find no anchor element and no `href` attribute.
11. THE locked acceptance test SHALL pass: for the Postcode 89169 with the Reach "10", each of its four branches stands in a struck-out element, with its date, and stands nowhere in the Answer outside struck-out elements.

### Requirement 6: Say beside a closing that its position is not recorded

**User Story:** As a caseworker, I want to know when a closing's place is only the middle of its postcode, so that I do not take it for a measured distance.

**Source:** decision 2 of the Introduction. `.kiro/steering/product.md`, "Never claimed" (any branch fact the FDIC register lacks).

#### Acceptance Criteria

1. WHILE a Closed_Branch is in the state Position_Not_Recorded, THE Page SHALL show the Position_Note in the list item of that Closed_Branch, outside its struck-out element.
2. WHILE a Closed_Branch has a recorded position, THE Page SHALL NOT show the Position_Note in its list item.
3. THE Page SHALL show for a Closed_Branch no distance, no walking time and no travel time.
4. THE test suite SHALL test criteria 1 to 3 with a made-up closing without position and a made-up closing with one in the same Answer.

### Requirement 7: Never offer a closed branch, and leave the Answer as it is

**User Story:** As the maintainer, I want the list of accounts to stay exactly what the Answer gives, so that a closed branch is never offered as the branch of an account.

**Source:** `docs/research/acceptance.md`, requirement 6 and the property "A closed branch is never offered". Decision 3 of the Introduction. `plain-screen`, Requirement 2 (the Page adds no rule of its own to the Listed_Accounts).

#### Acceptance Criteria

1. THE System SHALL NOT pass any Closing_Event, or anything made from one, to the Answer_Computation as an office, a branch, an institution or a row.
2. FOR ALL made-up files, the Listed_Accounts that the Page shows SHALL be the same, in the same order, with and without the Closings_Copy (invariant).
3. THE System SHALL show no Closed_Branch as the Nearest_Office of a Listed_Account, and SHALL give no Closed_Branch a Bank_Distance.
4. WHERE the Offices_Copy holds an open full-service office at the address of a Closed_Branch, THE Page SHALL still show that Closed_Branch struck out with its date, and the offices that the Answer offers SHALL stay as the Answer_Computation gives them.
5. THE System SHALL NOT change `src/answer/`, `src/join/`, `src/offices/`, `src/accounts/`, `src/register/`, `src/gazetteer/`, `src/distance/` or `src/accept/`, except where the maintainer allows it.
6. FOR ALL made-up files, no entry of the Closed_Branch_List SHALL be an entry of the list of Listed_Accounts (a closed branch is never offered).
7. THE test suite SHALL test criteria 1 to 4 and 6 on made-up files that include an open office at the address of a made-up closing, and SHALL include a property test for criteria 2 and 6.
8. THE check of criterion 5 SHALL be made by a list, by name only, of the files recorded in the build log.
9. BEFORE the design is written, THE design step SHALL check whether any of the four closings of the locked acceptance test shares its address with an open office that the page offers for the same Postcode and Reach, and SHALL say in the design what it found, including when it found none; criterion 4 holds whatever it finds.

### Requirement 8: Say plainly when no closed branch is in reach, and give the source date

**User Story:** As a caseworker, I want a plain sentence when the list is empty, and the date of the history, so that I know how old it is.

**Source:** `.kiro/steering/tech.md`, "What the app must keep by itself" (the date each source was read, on every answer). `.kiro/steering/product.md`, "Never claimed" ("every account" or "all banks").

#### Acceptance Criteria

1. WHEN the Page shows a Located_Answer, whether it lists accounts or says that none is nearby, and the Closings_Copy and the Closings_Note are used, THE Page SHALL show the Closed_Branch_List, the Closed_Summary and the Closings_Date_Label.
2. WHEN the Closed_Branch_List is empty, THE Page SHALL show the None_Closed_Statement, which says that the saved FDIC history records no closed branch of the banks of the table within the Reach of the Postcode, with the Reach and the Postcode as typed, and SHALL show the Closed_Summary with a Closed_Total of 0.
3. THE None_Closed_Statement SHALL NOT say that no bank has a closed branch within the Reach, and SHALL NOT say that the history is complete.
4. THE Page SHALL take the date of the Closings_Date_Label from the `requestedAt` of the Closings_Note, and SHALL NOT type, compute or reformat it.
5. WHEN the Page shows a statement that the Postcode is not in the gazetteer, or the message of an invalid Postcode or Reach, or the message of an unreadable saved file among the first nine, THE Page SHALL NOT show the Closed_Branch_List, the Closed_Summary or the Closings_Date_Label.
6. THE Page SHALL show the Disclaimer once, as `plain-screen` Requirements 7 and 9 give it, and SHALL NOT show it a second time because of the closed branches.
7. THE test suite SHALL test criteria 1 to 6 for an Answer that lists accounts, for an Answer that says none is nearby, for an empty Closed_Branch_List, and for each Answer of criterion 5, with a made-up Closings_Note whose date is a distinct made-up text.

### Requirement 9: Ask for the closings files, and show the accounts without closings when they cannot be used

**User Story:** As a caseworker, I want the accounts shown even when the closings files are missing or unusable, with one line that says so, so that a missing file is never mistaken for "no closed branch".

**Source:** the locked acceptance test (the loader asks for the files the build names in `FILE_ORDER`). `plain-screen`, Requirements 10 and 12. Decided in the project's plan: a missing or unusable closings file does not block the page.

#### Acceptance Criteria

1. THE System SHALL add `data/cache/fdic-closings.json` and `data/cache/fdic-closings.note.json` to the saved files that the Page asks for, as the tenth and the eleventh in the order of the loader, after the nine of `plain-screen`, so that the first nine keep their order.
2. IF the first nine saved files are read and the Page cannot use the Closings_Copy or the Closings_Note, because the file is missing, the server refuses the request, the content is unreadable, or the reader fails with a message of Requirement 1, THEN THE Page SHALL show the Answer as the Answer_Computation gives it, with the same Listed_Accounts in the same order as when both files are read, and SHALL show the Closings_Not_Loaded_Statement once with a Located_Answer.
3. IF a saved file among the first nine cannot be read, THEN `plain-screen` Requirement 10 SHALL hold unchanged, and THE Page SHALL NOT show the Closings_Not_Loaded_Statement; IF both closings files cannot be used, THEN THE Closings_Not_Loaded_Statement SHALL name the first of them in the order of the loader.
4. THE Page SHALL NOT show the Closings_Not_Loaded_Statement with a statement that the Postcode is not in the gazetteer, with the message of an invalid Postcode or Reach, or with the message of an unreadable saved file among the first nine.
5. IF the Closings_Copy or the Closings_Note cannot be used, THEN THE Page SHALL NOT show the None_Closed_Statement, the Closed_Summary, the Closings_Date_Label or any Closed_Branch, and SHALL NOT show a statement that no closed branch is within reach.
6. THE Page SHALL send for each of the two files a request that is the same for every Postcode and every Reach, from its own origin, by an address relative to the Page.
7. THE Page SHALL make no request for the two files other than when it loads, and SHALL send neither the text of the Postcode_Box nor the value of the Reach_Box in any request.
8. THE test suite SHALL test criteria 2 to 7 with a made-up file loader that fails for each of the two files in turn, with a made-up loader that answers with content that is not valid JSON, with a made-up loader whose answer is a refusal, with a made-up loader for which a closings file and one of the first nine both fail, and with a made-up Closings_Copy that the reader refuses for a bad `CERT`, and SHALL record the requests of the made-up loader.
9. THE tests of `plain-screen` that count or order the saved files SHALL be changed in this spec only so that they name the eleven files, not nine, in the order of criterion 1; no other expectation of them SHALL change; and a dated note of 4 December 2026 in `.kiro/specs/plain-screen/requirements.md` SHALL name this spec (`closed-branches`) as the reason for the change from nine to eleven.

### Requirement 10: Keep this spec's display in modules of its own

**User Story:** As the maintainer, I want the closed-branches code apart from the plain page, so that the designed screen can use it for its own closed branches.

**Source:** the brief of this spec. `plain-screen`, Requirement 13, criteria 7, 9 and 10.

#### Acceptance Criteria

1. THE System SHALL hold the reading, the computation, the view model and the rendering of the closed branches in files of their own under `src/closings/`.
2. THE files under `src/closings/` SHALL NOT import any file of `src/page/`, and SHALL NOT name `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon`.
3. THE view model and the computation of `src/closings/` SHALL NOT use the DOM, so that a screen of another design can render them in its own way.
4. THE rendering of `src/closings/` SHALL take a document and an element and a view model, and SHALL set every string as text.
5. THE System SHALL change the plain page only in these places: the list of saved files of `src/page/loading.ts`, the state that `src/page/dom.ts` builds from the saved files, the call in `answerFor` and the call in `render` of `src/page/dom.ts` that reach the modules of `src/closings/`, and `src/page/view-model.ts` only to carry the result of the closings view model; and SHALL change `index.html` in no place unless a container is needed.
6. THE System SHALL keep the spelling, the labels and the order of every existing element of the Page as they are.
7. THE System SHALL update `.kiro/steering/structure.md` to list the new folder and its modules and `tests/` files, in the same change that adds them.
8. THE System SHALL add no package to `package.json`, and SHALL add no script to it.
9. THE check of criterion 5 SHALL be made by a list, by name only, of the files of `src/page/` and of `index.html` that this spec's branch changed since the commit it began from, recorded in the build log.
10. THE test suite SHALL test criteria 2 and 3 by reading the source text of the files under `src/closings/` for the names that they must not hold, and SHALL test criterion 4 with a made-up document.

### Requirement 11: Keep every sentence inside the claims the product allows

**User Story:** As the maintainer, I want the closed branches shown without a claim the register does not make, so that the page stays honest.

**Source:** `.kiro/steering/product.md`, "Never claimed". `.kiro/steering/demo-path.md`, "Words" (use "closed" only as what the FDIC register records). `plain-screen`, Requirement 11.

#### Acceptance Criteria

1. THE System SHALL use the word "closed" only in the Closed_Label, as what the register records, and with its date.
2. THE System_Text SHALL NOT use any of the Banned_Words.
3. THE System_Text SHALL NOT use the word "account" or "accounts" without "low-cost" before it.
4. THE System_Text SHALL NOT state or suggest that a closed branch is the reason a person has no account, that a bank will accept a person, that any bank has no branch within reach, or that the history holds every closing.
5. THE System SHALL show no fact about a closed branch other than its address, its Closing_Date, the `INSTNAME` of its event, the Position_Note where it applies and the counts of Requirement 4.
6. THE System SHALL NOT show the `FRM_` fields, the `CHANGECODE`, the `TRANSNUM`, the `UNINUM` or the `ORG_ROLE_CDE` of any History_Event.
7. THE System SHALL NOT show the Left_Out_Count, the Unplaced_Count or any count of records that it did not compute in the same run.
8. THE test suite SHALL test criteria 1 to 7 on the System_Text of every kind of Answer, including the empty Closed_Branch_List, the Closings_Not_Loaded_Statement and each message of Requirement 9, and SHALL NOT scan the fields of a History_Event for the Banned_Words.

### Requirement 12: Hold the properties that the design must keep

**User Story:** As the maintainer, I want the rules that must never break stated as properties, so that the design can hold them to generated inputs.

**Source:** `.kiro/steering/spec-conventions.md` and `docs/research/acceptance.md`, "Properties a property-based test could hold the build to", read for the table's rows. Of the ten properties there, "A closed branch is never offered" (criterion 1), "Widening the reach never removes an account from the answer" (criterion 2) and "The answer for a postcode does not depend on the order of the list's entries or of the register's rows" (criterion 3) concern the closed branches. "Matching is unchanged by case, punctuation and a legal tail" concerns them through the Join, which already holds it. "Every listed account is a row of the accounts table" and "Two entries of one institution never both appear in one answer" concern the Listed_Accounts only and do not apply to the Closed_Branch_List: one institution may have several closed branches in one answer. The four properties of the trip do not concern this spec.

#### Acceptance Criteria

1. FOR ALL made-up files, Postcodes and Reaches, no Closed_Branch SHALL be offered as the branch of a Listed_Account (property of Requirement 7, criterion 6).
2. FOR ALL made-up files and for any two Reaches R1 not greater than R2, every Closed_Branch of the Closed_Branch_List for R1 SHALL be in the list for R2, and the Closed_Total for R1 SHALL be at most the Closed_Total for R2 (monotone).
3. FOR ALL made-up files, the Closed_Branch_List and the Closed_Summary SHALL be the same, in the same order, for any order of the rows of the Accounts_Table, of the Trade_Names_Table, of the Register, of the Offices_Copy and of the records of the Closings_Copy (invariant).
4. FOR ALL made-up files, every entry of the Closed_Branch_List SHALL be a Closing_Event of the Closings_Copy whose `CERT` is tied by the Join to a row of the Accounts_Table, and SHALL be within the Reach by the distance of Requirement 3 (invariant).
5. FOR ALL made-up files, the Closed_Total SHALL equal the Before_Count plus the sum of the Year_Counts (invariant).
6. FOR ALL made-up files, adding to the Closings_Copy a record of any code other than 721, or a code-721 record whose `CERT` no row ties to, SHALL leave the Closed_Branch_List unchanged (invariant).
7. THE test suite SHALL give the properties of criteria 1 to 3 a case count of 1,000 and the others 100 at least, SHALL mark each as `Feature: closed-branches, Property <n>: <title>` with the requirements it validates, and SHALL use generators that make an empty Accounts_Table, one row, two rows of one institution, a closing exactly at the edge of the Reach, a closing without a position, two closings of one institution, closings in the same year, two records of one `UNINUM` and one date, a closing without position whose postcode is not in the gazetteer, a closing at the address of an open office, names differing only in case, punctuation or a legal tail, and a row with no page address.
8. IF a property test fails, THEN THE test suite SHALL keep the shrunk counterexample as an example test named after the fault, and SHALL NOT loosen the property, the generator or the case count.

### Requirement 13: Read only the saved copy, keep nothing the user types

**User Story:** As the maintainer, I want the closed branches to come from the saved copy alone, so that no live service is called and nothing private is kept.

**Source:** `.kiro/steering/data-sources.md`, "Rules for all sources". `plain-screen`, Requirements 12 and 13. `.kiro/steering/working-agreement.md` ("Scope").

#### Acceptance Criteria

1. THE System SHALL read the Closings_Copy and the Closings_Note from the files saved under `data/cache/`, and SHALL call no live outside service, and SHALL NOT fetch the register's history itself.
2. THE System SHALL NOT store the text of the Postcode_Box or the value of the Reach_Box, and SHALL NOT send it in any request, and SHALL NOT write it to the address bar.
3. THE Dev_Server SHALL serve the two new files without change to its list of served files, because `data/cache/` is already served; WHERE that is not so, THE design step SHALL ask the maintainer before changing the Dev_Server.
4. THE System SHALL NOT request the Keys_File, a file of `data/timetables/` or a file of `data/derived/`.
5. THE test suite SHALL test criteria 1, 2 and 4 with a made-up file loader and a made-up storage object that fail the test when the typed text appears in a call, and with the list of requests that the made-up loader records.
6. THE tests of this spec SHALL read no file under `data/accounts/`, SHALL write nothing under `data/`, and SHALL call no outside service.

### Requirement 14: Say in the README what the app does when this spec ends

**User Story:** As a reader of the repository, I want the README to say what the app does now, so that it claims neither more nor less than is built.

**Source:** the brief of this spec. `.kiro/steering/working-agreement.md`, "Honesty".

#### Acceptance Criteria

1. THE System SHALL change the parts "What it does today", "Not built yet" and "Sources and credits" of `README.md`, and no other part, in the same change that adds the modules.
2. THE part "What it does today" SHALL say that the page shows the closed branches that the FDIC register's saved history records for the banks of the table within the Reach, each struck out with its date, never offered, with their count and their count by year, and SHALL say "not run" of that behaviour until the Not_Run_Marker is turned to "run".
3. THE part "Not built yet" SHALL no longer list closed branches as not built, and SHALL keep the other items it holds.
   - Note, 2026-12-04: the spec `bus-reach` built the trip to the branch, so "Not built yet" no longer lists it. The other items stay.
4. THE part "Sources and credits" SHALL name the FDIC register's history of branch events as the source of the closed branches, with the date the Closings_Note gives, and SHALL repeat no claim that the register does not make.
5. THE README SHALL use none of the Banned_Words in any sentence that it writes, and SHALL keep its disclaimer sentence.
6. THE test suite SHALL test criteria 3 and 5 on the text of the repository's own `README.md`.

### Requirement 15: Walk, Hand_Check, and "not run" until both are recorded

**User Story:** As the maintainer, I want the closed branches called working only after they have been seen working in a browser, so that no claim runs ahead of the check.

**Source:** the brief of this spec. `.kiro/steering/working-agreement.md`, "Done means" and "Honesty" (a part that has not run in this repository is "not run"). `.kiro/steering/demo-path.md`, step 1 and "When a task touches a step". `plain-screen`, Requirement 14.

#### Acceptance Criteria

1. THE System SHALL describe the closed branches, in every text that it writes outside the tests, as "not run" until the Walk and the Hand_Check are both recorded.
2. THE Walk SHALL be made first, in a real browser through the playwright MCP server, on the Page that the Dev_Server serves, for the Postcode 89169 with the Reach 10, and for the Postcode of the locked acceptance test, which is also 89169, and not for 89115.
3. THE Walk's report SHALL name no bank, and THE Walk SHALL save its screenshot under `docs/kiro/evidence/` only if the screenshot shows no bank's name; otherwise THE Walk SHALL save no screenshot, and the report SHALL say why.
4. THE Walk's report SHALL record, for each Postcode walked, the Closed_Total and the Year_Counts and the Before_Count that the Page showed, the Closings_Date_Label, whether each closed branch stood struck out with its date, and whether any closed branch stood outside a struck-out element.
5. THE Hand_Check SHALL be made after the Walk, in a browser, outside Kiro and its tests, on the real saved files, through the Dev_Server, for the same Postcodes, and SHALL record that the Page shows each closed branch as the saved copy holds it, struck out, with its date, and never offered.
6. THE Walk and the Hand_Check SHALL name step 1 of `.kiro/steering/demo-path.md`, and step 4 so far as the closed label is concerned.
7. THE test suite SHALL run no browser and no headless browser, and the System SHALL add no browser-test package.
8. THE last tasks of this spec SHALL be, in this order: a task that runs `npm run accept` and records its result and, where it reports `keys file missing`, records that and changes nothing; a task that stops for the Walk and the Hand_Check and keeps the Not_Run_Marker at "not run" until both are recorded; and, once both are recorded, a task that turns the Not_Run_Marker to "run" with the date of the Hand_Check in every text that holds it.
9. THE name of each test of this spec SHALL carry the number of the Requirement and of the criterion that the test checks.
10. THE System SHALL set no time limit for the first Answer in this spec, and no test of this spec SHALL check a time.

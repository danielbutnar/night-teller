# Requirements Document

## Introduction

This spec covers the answer for a postcode. Given a postcode and a reach in kilometres, the System lists at most five accounts of Daniel's accounts table, each at a different bank that has an open full-service office within the reach of the postcode's centre, nearest first. Where no account qualifies, the System says plainly that none is nearby.

The accounts are the rows of `data/accounts/accounts.csv`. The certified accounts list is not used. The dated notes at the top of `docs/research/acceptance.md` and `docs/research/tech.md` govern. Their requirement sentences 1, 2 and 3 are read here for the rows of the accounts table: 1 is Requirements 1 to 6, 2 is Requirement 7, 3 is Requirement 8.

The screen, the closed branches, what each bank's page says and the bus trip belong to later specs. The join of rows to institutions belongs to the spec `account-join`, and this spec uses it as it stands.

**The answer reads only saved copies.** The answer and its tests read only these files: the Register and its note (`data/cache/fdic-institutions.json` and `data/cache/fdic-institutions.note.json`), the Offices_Copy and its note, the Gazetteer_Copy and its note, all under `data/cache/`, and the Accounts_Table and the Trade_Names_Table through the existing code of the join in `src/`. Only the two fetch scripts of this spec ask the network, and only Daniel runs them.

**Field names of the offices are stated in Requirements 11.3 and 13.1, as `location_properties.yaml` names them; the Census file's column names are not stated here.** The Census file's column names are taken from the header line of the saved file after Daniel's first download. Daniel has allowed these pages to be opened at the design step, these addresses only: `https://api.fdic.gov/banks/docs/` with the field definitions that it links on `api.fdic.gov`, and the Census pages that Requirement 12 names. The agent asks Daniel before opening each one. Requirement 12 names no column and no code.

**Test set, measure and pass line of the postcode report.** The test set is the thirty Nevada test postcodes of `docs/research/postcodes-nevada.json`, with a reach of 10 kilometres. The measure is two counts computed by the System: the postcodes with at least one account in reach, and the pairs of postcode and account. There is no pass line. The report is printed and never gates the run (Requirements 14 and 15).

**Formats approved by Daniel.** Requirement 15 needs two line formats in `docs/kiro/log.md`, which only Daniel writes. The Glossary defines them as Recorded_Run and Change_Line, and Daniel has approved them as defined.

## Glossary

- **System**: the code of this spec, in `src/`, that computes the Answer, together with the two fetch scripts and the Postcode_Report. The design step gives the product its name.
- **Accounts_Table**: the file `data/accounts/accounts.csv`, as defined in `account-join`.
- **Trade_Names_Table**: the file `data/accounts/trade-names.csv`, as defined in `account-join`.
- **Join**: the existing function `joinAccounts` of `src/join/join.ts`, which ties each row of the Accounts_Table to an Institution or leaves the row Untied.
- **Tie**, **Untied**, **Institution**, **CERT**, **Register**: as defined in `account-join`.
- **Tied_Row**: a row of the Accounts_Table that the Join has tied to one Institution.
- **Office**: one record of the Offices_Copy.
- **Offices_Copy**: the saved copy of the offices of banks in Nevada, `data/cache/fdic-offices.json`, with its note `data/cache/fdic-offices.note.json` beside it.
- **Open_Full_Service_Office**: an Office that the register's locations service returned and whose SERVTYPE is 11 (Full Service - Brick and Mortar) or 12 (Full Service - Retail). ASSUMPTION: the System treats every Office that the locations service returns as open; no field that `location_properties.yaml` or `swagger.yaml` documents marks an office as open or closed.
- **Gazetteer_Copy**: the saved copy of the Census's national file of postcode areas, as the one text file of the Census's zip gives it, `data/cache/census-gazetteer.txt`, with its note `data/cache/census-gazetteer.note.json` beside it.
- **Postcode**: a five-digit postcode area as the Gazetteer_Copy lists it.
- **Centre**: the position the Gazetteer_Copy gives for a Postcode.
- **Reach**: the distance in kilometres that the user chooses. A Reach is a finite number greater than zero.
- **Distance**: the straight-line distance on the earth's surface between a Postcode's Centre and an Office's position, in kilometres, with no factor applied.
- **Office_Number**: the office's own number in the register: the field UNINUM, as `location_properties.yaml` names it, read as a whole number.
- **Nearest_Office**: for one Institution and one Postcode, the Open_Full_Service_Office of that Institution with the smallest Distance among the Open_Full_Service_Offices of that Institution. WHERE two or more such Offices are at the same Distance, the Nearest_Office is the one with the smaller Office_Number.
- **Bank_Distance**: for one Institution and one Postcode, the Distance of the Nearest_Office of that Institution.
- **Candidate_Account**: the Tied_Row with the lowest value in the column `row` among the Tied_Rows tied to one Institution.
- **Answer**: the result for one Postcode and one Reach: either a list of at most five Listed_Accounts, or the statement that none is nearby, or the statement that the Postcode is not in the Gazetteer_Copy. The Answer includes, for each copy read, the Left_Out_Count.
- **Left_Out_Count**: for each copy read, the number of records of that copy that the System left out, as included in the Answer.
- **Listed_Account**: a Candidate_Account whose Institution has a Bank_Distance within the Reach, as it stands in an Answer, with its row number, its Institution's CERT, its Bank_Distance, its Nearest_Office and its Source_Dates.
- **Source_Dates**: the date each source was read: the `date_read` of the row, the `requestedAt` of the Register's note, the date and time that the Offices_Copy's note records, and the date and time that the Gazetteer_Copy's note records.
- **Postcode_Report**: the second part of `npm run accept`, in `tests/acceptance/postcode-answer/`, that reports and never fails the run.
- **Test_Postcodes**: the postcodes that `docs/research/postcodes-nevada.json` lists.
- **Report_Counts**: two counts computed by the Postcode_Report: the number of Test_Postcodes with at least one Listed_Account, and the number of pairs of a Test_Postcode and a Listed_Account.
- **Log_File**: `docs/kiro/log.md`, which only Daniel changes.
- **Recorded_Run**: a line of the Log_File that holds the text `postcode-answer run:` followed by `postcodes=<n> pairs=<m>`, where `<n>` and `<m>` are whole numbers. The last such line in the file is the last recorded run. The line may stand inside a row of the build log's table. The Postcode_Report reads only the numbers after `postcodes=` and `pairs=`, whatever else the line holds.
- **Change_Line**: a line of the Log_File, below the last Recorded_Run, that holds the text `postcode-answer source change:` followed by text that names the dated change in a source. The line may stand inside a row of the build log's table.
- **Fetch_Offices**: the script `scripts/fetch-offices.mjs`, run by `npm run fetch:offices`.
- **Fetch_Gazetteer**: the script `scripts/fetch-gazetteer.mjs`, run by `npm run fetch:gazetteer`.
- **Fetch_Register**: the existing script `scripts/fetch-register.mjs`, whose rules the two new scripts follow.

## Requirements

### Requirement 1: List at most five accounts, each at a different bank

**User Story:** As a caseworker, I want a short list of accounts that I can reach, so that I do not read a long table.

**Source:** `docs/research/acceptance.md`, requirement 1 (at most five accounts, each at a different institution with an open office within reach, nearest first), read for the rows of the Accounts_Table (dated note: decision D9). The list is capped at five and the unit is the Institution: design decision.

#### Acceptance Criteria

1. WHEN an Answer is computed for a Postcode that the Gazetteer_Copy lists, THE System SHALL list no more than five Listed_Accounts.
2. THE System SHALL list no two Listed_Accounts that are tied to the same Institution.
3. WHEN an Answer lists more than one Listed_Account, THE System SHALL list them in ascending order of Bank_Distance.
4. WHERE more than five Institutions have a Candidate_Account and a Bank_Distance within the Reach, THE System SHALL list the five with the smallest ranks under Requirement 6.
5. THE System SHALL compute an Answer for a Reach of any finite number greater than zero.
6. IF the Reach is not a finite number, or is zero, or is below zero, THEN THE System SHALL reject the request and SHALL say exactly 'the Reach must be a number greater than zero'.
7. FOR ALL Postcodes and Reaches, THE System SHALL give an Answer in which the number of Listed_Accounts is at most five and the Institutions of the Listed_Accounts are pairwise different (invariant property).
8. FOR ALL Postcodes and Reaches r1 and r2 with r1 not larger than r2, every Listed_Account of the Answer for r1 SHALL be a Listed_Account of the Answer for r2 (monotonicity property). This holds with the cap of five, because an account that the wider Reach adds is farther than every account within the narrower Reach.

### Requirement 2: Answer only for a postcode of the gazetteer

**User Story:** As a caseworker, I want to know when a postcode is one the app does not know, so that I do not read a missing answer as "nothing nearby".

**Source:** Daniel's decision of this spec: the answer covers a postcode found in the saved copy of the Census gazetteer. The saved copy's date follows `docs/research/tech.md`, "What the app must keep by itself" (the date each source was read).

#### Acceptance Criteria

1. WHEN a Postcode is found in the Gazetteer_Copy, THE System SHALL take the Postcode's Centre from the Gazetteer_Copy.
2. IF a Postcode is not found in the Gazetteer_Copy, THEN THE System SHALL answer with a statement that the Postcode is not in the Census gazetteer that this app holds, and SHALL list no account.
3. THE System SHALL NOT take the Centre of a Postcode from any source other than the Gazetteer_Copy.
4. THE System SHALL NOT estimate the Centre of a Postcode that the Gazetteer_Copy does not list, from a neighbouring Postcode or from any other value.
5. IF the text of a request is not a five-digit Postcode, THEN THE System SHALL reject the request and SHALL say that a five-digit postcode is needed.
6. WHEN a Postcode is found in the Gazetteer_Copy, THE System SHALL compare the Postcode by its five digits, as text, so that a leading zero is kept.
7. THE test suite SHALL test criteria 1 to 6 and 8 on a made-up Gazetteer_Copy, and these tests SHALL run in `npm test` without a network call.
8. WHEN a request is received, THE System SHALL accept the raw text of the request as a Postcode only WHEN that raw text consists of exactly five characters, each one of the digits 0 to 9, and nothing else, with no trimming of whitespace, no removal of non-digit characters and no other normalization of the raw text.

### Requirement 3: Measure distance as a straight line

**User Story:** As a caseworker, I want the distance to be the straight line from the postcode's centre, so that the figure means one thing everywhere.

**Source:** Daniel's decision of this spec: the straight line on the earth's surface, no factor. The factor 1.3 of `docs/research/tech.md` is for walks and belongs to the bus spec.

#### Acceptance Criteria

1. THE System SHALL compute the Distance as the great-circle distance in kilometres between the Centre and the position of the Office.
2. THE System SHALL apply no factor to the Distance.
3. FOR ALL pairs of positions, THE System SHALL give the same Distance whichever of the two is taken as the Centre (symmetry property).
4. FOR ALL positions, THE System SHALL give a Distance of zero between a position and itself.
5. THE System SHALL treat an Office as within the Reach when the Distance is less than or equal to the Reach, comparing the unrounded Distance.
6. THE test suite SHALL test criterion 1 against distances that the test computes from known coordinates by a second, separately written formula, and SHALL NOT take an expected value from the System's own output.
7. THE System SHALL compute no Distance from the address of an Office.

### Requirement 4: Count only open full-service offices

**User Story:** As a caseworker, I want only offices that are open and give full service, so that a person is not sent to a closed door or a cash machine.

**Source:** `docs/research/acceptance.md`, requirement 1 (an open office within reach). The full-service condition: Daniel's decision of this spec. The closed branches struck out with their dates belong to a later spec.

#### Acceptance Criteria

1. THE System SHALL count an Office toward a Bank_Distance only WHEN the Office is an Open_Full_Service_Office, that is, WHEN the register's locations service returned the Office, which the System treats as open (an assumption, not a field read), and the Office's SERVTYPE is 11 or 12.
2. WHEN an Office is not an Open_Full_Service_Office, THE System SHALL NOT count the Office toward any Bank_Distance, and SHALL NOT list any account because of the Office.
3. THE System SHALL take the service type of an Office from the field SERVTYPE, which `location_properties.yaml` documents, and SHALL count the codes 11 and 12 only.
4. THE System SHALL attach an Office to an Institution by the CERT that the Offices_Copy holds for the Office, and by no name.
5. IF an Office carries no position, THEN THE System SHALL leave the Office out of every Bank_Distance and SHALL count the Office in the Left_Out_Count of the Answer.
6. IF an Office carries no CERT, or a CERT that is not a whole number, THEN THE System SHALL leave the Office out of every Bank_Distance and SHALL count the Office in the Left_Out_Count of the Answer.
7. IF an Office carries no Office_Number, or an Office_Number that is not a whole number, THEN THE System SHALL leave the Office out of every Bank_Distance and SHALL count the Office in the Left_Out_Count of the Answer.
8. FOR ALL Offices that are not Open_Full_Service_Offices, THE System SHALL give the same Answer with the Office in the Offices_Copy as without it (invariant property).
9. THE test suite SHALL test criteria 1 to 7, 10 and 11 on a made-up Offices_Copy, and these tests SHALL run in `npm test` without a network call.
10. IF an Office lacks more than one of the position, the CERT, the Office_Number and the SERVTYPE value, THEN THE System SHALL count the Office once in the Left_Out_Count of the Answer, whatever the number of those fields that the Office lacks.
11. IF an Office carries no SERVTYPE value, THEN THE System SHALL leave the Office out of every Bank_Distance and SHALL count the Office in the Left_Out_Count of the Answer; an Office whose SERVTYPE holds a code other than 11 or 12 SHALL be kept and SHALL NOT count toward any Bank_Distance (criterion 2).

### Requirement 5: List only accounts of the table that the join tied

**User Story:** As Daniel, I want every listed account to be a row of my table that the join tied, so that the app lists no guess.

**Source:** `docs/research/acceptance.md`, property "Every listed account is an entry of the certified list", read for the accounts table, and requirement 8 (an entry that cannot be tied is reported as untied, with no guess). The choice of the lowest `row` for one Institution: Daniel's decision of this spec.

#### Acceptance Criteria

1. THE System SHALL obtain the Ties of the Accounts_Table from the Join.
2. THE System SHALL list no row that the Join left Untied.
3. THE System SHALL list no row that the Join rejected.
4. WHEN two or more Tied_Rows are tied to one Institution, THE System SHALL take as the Candidate_Account the Tied_Row with the lowest value in the column `row`, compared as whole numbers.
5. THE System SHALL choose the Candidate_Account by the value in the column `row` and by no other property of the rows, so that the order of the lines in the file does not change the choice.
6. FOR ALL Answers, every Listed_Account SHALL be a row of the Accounts_Table, and no Listed_Account SHALL be a row that the Join left Untied or rejected (invariant property).
7. FOR ALL Answers, THE System SHALL include in the Answer for each Listed_Account the values of the row's own cells `bank_name_on_page`, `account_name`, `page_address` and `date_read`, copied as the Accounts_Table holds them.
8. THE test suite SHALL test criteria 1 to 5 on a made-up Accounts_Table, a made-up Register and a made-up Offices_Copy, and these tests SHALL run in `npm test` without Daniel's keys.

### Requirement 6: Break ties between equally near accounts without using the file's order

**User Story:** As Daniel, I want one fixed answer when two banks are equally near, so that a rerun never reorders the list.

**Source:** `docs/research/acceptance.md`, property "The answer for a postcode does not depend on the order of the list's entries or of the register's rows", read for the accounts table. The tie-break rule is a design decision, approved by Daniel: Bank_Distance, then CERT. The row number never decides, because two Candidate_Accounts never share a CERT, since Requirement 5 keeps one for each Institution.

#### Acceptance Criteria

1. THE System SHALL rank the Candidate_Accounts within the Reach by Bank_Distance, smallest first.
2. WHEN two Candidate_Accounts have the same Bank_Distance, THE System SHALL rank the one with the smaller CERT first.
3. THE System SHALL compare Bank_Distances as the unrounded numbers that it computes.
4. FOR ALL orders of the rows of the Accounts_Table, of the records of the Register and of the Offices of the Offices_Copy, THE System SHALL give the same Answer for a Postcode and a Reach (confluence property).
5. FOR ALL Postcodes and Reaches, a repeated computation SHALL give the same Answer as the first (idempotence property).
6. THE System SHALL choose the Nearest_Office of an Institution by the smallest Distance and then, for two Offices at the same Distance, by the smaller Office_Number, so that the order of the Offices in the Offices_Copy does not change the Nearest_Office.
7. THE test suite SHALL test criteria 2 and 6 on made-up inputs in which two Candidate_Accounts are equally near and two Offices of one Institution are at the same Distance, and SHALL write no made-up input into any file.

### Requirement 7: Say plainly when no account is nearby

**User Story:** As a caseworker, I want a plain "none nearby", so that an empty list is not mistaken for a fault.

**Source:** `docs/research/acceptance.md`, requirement 2 (no account within reach: say so and list none). The sentence about Nevada: Daniel's decision of this spec, because the saved offices are Nevada's only.

#### Acceptance Criteria

1. IF a Postcode is found in the Gazetteer_Copy and no Candidate_Account has a Bank_Distance within the Reach, THEN THE System SHALL answer with the statement that no account of the table is within the Reach of the Postcode, and SHALL list no account.
2. WHEN the System gives the statement of criterion 1, THE System SHALL state also that this app holds the branches in Nevada only.
3. THE System SHALL give the statement of criterion 1 in the same Answer as the Source_Dates of Requirement 8.
4. THE System SHALL use in the statement of criterion 1 neither the word "every", nor the words "all banks", nor any claim that no bank outside the table has an office in reach.
5. FOR ALL Postcodes and Reaches, THE System SHALL give either a list of at least one Listed_Account, or the statement of criterion 1, or the statement of Requirement 2, criterion 2, and SHALL give no other result for a valid request (exhaustiveness property).
6. WHEN the Accounts_Table holds no Tied_Row, THE System SHALL give the statement of criterion 1 for every Postcode of the Gazetteer_Copy.

### Requirement 8: Show the date of each source on every answer

**User Story:** As a caseworker, I want the dates the sources were read, so that I know how old the answer is.

**Source:** `docs/research/acceptance.md`, requirement 3 (show the date the sources were read), read for the accounts table. `docs/research/tech.md`, "What the app must keep by itself" (the date each source was read, on every answer).

#### Acceptance Criteria

1. WHEN the System gives an Answer, THE System SHALL include in the Answer the date and time that the Register's note records as `requestedAt`.
2. WHEN the System gives an Answer, THE System SHALL include in the Answer the date and time that the Offices_Copy's note records.
3. WHEN the System gives an Answer, THE System SHALL include in the Answer the date and time that the Gazetteer_Copy's note records.
4. WHEN the System lists a Listed_Account, THE System SHALL include the row's `date_read` beside that account.
5. THE System SHALL take each date from the file that records it, and SHALL NOT type or compute any date.
6. WHEN the System gives the statement of Requirement 2, criterion 2, THE System SHALL include the date of the Gazetteer_Copy in that statement.
7. THE System SHALL include the Source_Dates also in an Answer that lists no account.

### Requirement 9: Keep the answer inside the claims the product allows

**User Story:** As Daniel, I want the answer to claim nothing it cannot back, so that the app stays honest.

**Source:** `.kiro/steering/product.md`, "Never claimed" (no "every account" or "all banks", no "free" without the page's words, no fact the register lacks). The cap of five and the fixed wording: design decision.

#### Acceptance Criteria

1. THE System SHALL NOT use the words "free", "no fee", "no minimum", "certified", "guaranteed", "every account" or "all banks" in any sentence that the System itself writes for an Answer.
2. THE System SHALL include in the Answer the Distance of a Listed_Account as the Bank_Distance that it computed, in kilometres, and SHALL NOT describe the Distance as a walking or travel distance, or as door to door.
3. THE System SHALL include in the Answer for a Listed_Account no branch fact other than the address (ADDRESS, CITY and ZIP) and position of its Nearest_Office as the Offices_Copy holds them, and the Bank_Distance.
4. THE System SHALL NOT hold in its source files the name of any bank, and SHALL NOT hold any fact about any one bank.
5. THE name test of `account-join`, Requirement 7, SHALL cover the source files of this spec.
6. THE System SHALL carry the cells that it copies from the Accounts_Table, such as `bank_name_on_page` and `account_name`, as the bank's own words and not as text that the System produces, and SHALL NOT change, filter or refuse any such cell because of criterion 1.
7. THE test suite SHALL test criterion 1 on the sentences that the System itself writes for every kind of Answer (a list, none nearby, a Postcode not in the gazetteer), and SHALL test criterion 6 with a made-up account name that contains a word of criterion 1, which the Answer carries unchanged.

### Requirement 10: Read only the saved copies

**User Story:** As Daniel, I want the answer to read saved files only, so that it works the same on any day and ask no network.

**Source:** `docs/research/tech.md`, "Hosting, cost, secrets" (the app answers from its last complete copy, with that copy's date). The list of files: Daniel's decision of this spec.

#### Acceptance Criteria

1. THE System SHALL make no network call when it computes an Answer.
2. THE System SHALL read, to compute an Answer, only the Register and its note, the Offices_Copy and its note, the Gazetteer_Copy and its note, the Accounts_Table, and the Trade_Names_Table.
3. THE System SHALL NOT read the Keys_File of `account-join`.
4. IF the Offices_Copy is missing or is not readable, including content that is not valid JSON, THEN THE System SHALL fail and SHALL say that `data/cache/fdic-offices.json` is missing or is unreadable.
5. IF the note of the Offices_Copy is missing or is not readable, THEN THE System SHALL fail and SHALL say that `data/cache/fdic-offices.note.json` is missing or is unreadable.
6. IF the Gazetteer_Copy is missing or is not readable, THEN THE System SHALL fail and SHALL say that `data/cache/census-gazetteer.txt` is missing or is unreadable.
7. IF the note of the Gazetteer_Copy is missing or is not readable, THEN THE System SHALL fail and SHALL say that `data/cache/census-gazetteer.note.json` is missing or is unreadable.
8. IF a copy that the System reads has a record that lacks a field that the System needs for the record's use, THEN THE System SHALL leave that record out of the computation and SHALL count the left-out record in the Left_Out_Count of the Answer, for the copy that holds the record.
9. THE System SHALL write no file when it computes an Answer.
10. THE test suite SHALL test criteria 4 to 8 and 12 on made-up missing, unreadable and incomplete files, and these tests SHALL run in `npm test` without a network call.
11. THE test suite SHALL test criterion 1 by running the computation with the network call function replaced by one that fails the test when called.
12. WHEN the System leaves a record out under criterion 8, THE System SHALL use that record in no part of the computation and SHALL count the record once in the Left_Out_Count of the copy that holds it, whatever the number of needed fields that the record lacks, for every copy that the System reads (Requirement 4, criteria 5 to 7 and 10, state the same for an Office).

### Requirement 11: Download the offices of Nevada

**User Story:** As Daniel, I want one script that saves the offices of Nevada, so that the answer has branches to measure.

**Source:** Daniel's decision of this spec (the branches come from the register by a script following the rules of `scripts/fetch-register.mjs`). `.kiro/steering/data-sources.md`, "Rules for all sources" (every download is cached under `data/cache/`; at most two requests in flight to one site; a refusal is final; no key).

#### Acceptance Criteria

1. THE Fetch_Offices SHALL be run by the command `npm run fetch:offices`.
2. THE Fetch_Offices SHALL ask the register's service for the offices of banks in Nevada only.
3. THE Fetch_Offices SHALL ask for these fields only, as `location_properties.yaml` names them: CERT, UNINUM, LATITUDE, LONGITUDE, ADDRESS, CITY, ZIP, SERVTYPE, and STNAME, which the state filter and the check of the state use.
4. THE Fetch_Offices SHALL take every field name and every code from the register's documentation, and SHALL NOT take a name or a code from memory.
5. THE Fetch_Offices SHALL use no key.
6. THE Fetch_Offices SHALL have no more than one request in flight at a time.
7. WHEN the register's answer has more records than one page, THE Fetch_Offices SHALL ask page after page until it has received all of them.
8. IF the register refuses a request or answers with an error, THEN THE Fetch_Offices SHALL stop, SHALL say that it stopped and why, and SHALL ask nothing else.
9. WHEN the Fetch_Offices has received all the records, THE Fetch_Offices SHALL save them to `data/cache/fdic-offices.json` and SHALL write beside them the note `data/cache/fdic-offices.note.json`, which holds the address asked, the date and time of the request, and the number of records received.
10. IF a field that the Fetch_Offices asks for is empty or null in every record of the whole download, THEN THE Fetch_Offices SHALL fail and SHALL name the field.
11. THE Fetch_Offices SHALL NOT save a file when the download has stopped or failed before all records were received.
12. THE Fetch_Offices SHALL NOT be run by the agent, by a hook, by `npm test`, or by `npm run accept`.
13. THE test suite SHALL test criteria 3 and 7 to 11 on a made-up answer of the register, with a made-up fetch function, and these tests SHALL run in `npm test` without a network call.
14. THE Fetch_Offices SHALL take the path of the file that it saves and the path of its note as parameters that a test passes in, with the paths of criterion 9 as the paths when none is passed, and every test of the Fetch_Offices SHALL save to a temporary path that the test passes in and SHALL NOT save under `data/cache/`.
15. THE first download SHALL be run by Daniel, and the saved copy and its note SHALL be committed by Daniel.
16. THE Fetch_Offices SHALL NOT be written until Daniel has allowed the agent, at the design step and for these addresses only, to open the register's documentation at `https://api.fdic.gov/banks/docs/` and the field definitions it links on `api.fdic.gov`, and no other address SHALL be opened for it, and the agent SHALL ask Daniel before opening each one.

### Requirement 12: Download the Census gazetteer

**User Story:** As Daniel, I want one script that saves the Census's file of postcode areas, so that the app finds a postcode's centre without a network call.

**Source:** Daniel's decision of this spec (the second fetch script, by the same rules). `.kiro/steering/data-sources.md`, "The postcode gazetteer" (federal public data, plain file download, no key) and "Rules for all sources".

#### Acceptance Criteria

1. THE Fetch_Gazetteer SHALL be run by the command `npm run fetch:gazetteer`.
2. THE Fetch_Gazetteer SHALL download the Census's zip of the national file of postcode areas, SHALL take out the one text file of the zip unchanged, with no column added, removed or reordered, and SHALL save that text file.
3. THE Fetch_Gazetteer SHALL take the address of the file from the Census's own pages, and SHALL NOT take an address from memory.
4. THE Fetch_Gazetteer SHALL use no key.
5. THE Fetch_Gazetteer SHALL have no more than one request in flight at a time.
6. IF the Census refuses a request or answers with an error, THEN THE Fetch_Gazetteer SHALL stop, SHALL say that it stopped and why, and SHALL ask nothing else.
7. WHEN the Fetch_Gazetteer has received the whole file, THE Fetch_Gazetteer SHALL save it to `data/cache/census-gazetteer.txt` and SHALL write beside it the note `data/cache/census-gazetteer.note.json`, which holds the address asked, the zip's address, the name of the file inside the zip, the date and time of the request, and the number of rows received.
8. IF a column that the System reads is empty in every row of the file, THEN THE reader of the Gazetteer_Copy SHALL fail and SHALL name the column.
9. THE Fetch_Gazetteer SHALL NOT save a file when the download has stopped or failed before the whole file was received.
10. THE Fetch_Gazetteer SHALL NOT be run by the agent, by a hook, by `npm test`, or by `npm run accept`.
11. THE test suite SHALL test criteria 2, 5 to 9, 15 and 16 on made-up zips that the tests build in memory, with a made-up fetch function, and these tests SHALL run in `npm test` without a network call and SHALL write no file under `data/cache/`.
12. THE Fetch_Gazetteer SHALL take the path of the file that it saves and the path of its note as parameters that a test passes in, with the paths of criterion 7 as the paths when none is passed, and every test of the Fetch_Gazetteer SHALL save to a temporary path that the test passes in and SHALL NOT save under `data/cache/`.
13. THE first download SHALL be run by Daniel, and the saved copy and its note SHALL be committed by Daniel.
14. THE address of the ZIP Code Tabulation Areas file SHALL be taken from its link on `https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html`, and the Fetch_Gazetteer SHALL NOT be written until Daniel has allowed the agent to open that page again and the agent has asked him before opening it; no other address than that page, the pages it links on `census.gov` and the file it names under `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/` SHALL be opened for it.
15. THE Fetch_Gazetteer SHALL read the zip with Node's own `zlib` module and no package, and no package SHALL be added or installed for it.
16. IF the zip holds more than one file, or a file with a compression method other than deflate or stored, or an encrypted file, or a ZIP64 record, THEN THE Fetch_Gazetteer SHALL fail, SHALL say which of these it found, and SHALL save no file.

### Requirement 13: Read the offices and the gazetteer

**User Story:** As Daniel, I want the saved copies read by their real field names and checked, so that a wrong field name is found at once.

**Source:** design decision, by the same rule as `account-join` Requirement 2 and the reader of `scripts/fetch-register.mjs` (a reader fails when a field it asks for is empty in every row).

#### Acceptance Criteria

1. THE reader of the Offices_Copy SHALL read the CERT, the Office_Number (UNINUM), the position (LATITUDE and LONGITUDE), the address (ADDRESS, CITY and ZIP together) and the SERVTYPE of each Office, by the field names that the Offices_Copy holds, as `location_properties.yaml` names them.
2. IF a field that the reader of the Offices_Copy asks for is empty or null in every record, THEN THE reader SHALL fail and SHALL name the field.
3. THE reader of the Gazetteer_Copy SHALL read the Postcode and the Centre of each row by the column names that the Gazetteer_Copy holds.
4. IF the Gazetteer_Copy holds a row with a Postcode that is not five digits, THEN THE reader of the Gazetteer_Copy SHALL leave the row out and SHALL count it in its result, which the Answer includes in the Left_Out_Count.
5. IF the Gazetteer_Copy lists one Postcode on two or more rows, THEN THE reader of the Gazetteer_Copy SHALL fail and SHALL name the Postcode.
6. FOR ALL made-up answers of the register, THE reader of the Offices_Copy SHALL read back the same Offices from the file that the Fetch_Offices saves from that answer, with a made-up fetch function and with no writer added for the test (round-trip property).
7. THE test suite SHALL test criteria 2, 4, 5 and 9 on made-up files, and these tests SHALL run in `npm test`.
8. WHEN the Gazetteer_Copy holds 40,000 rows and the Offices_Copy holds 5,000 Offices, both already read, THE System SHALL compute an Answer in less than one second, and the test suite SHALL test this on made-up copies of that size.
9. IF the Offices_Copy holds an Office_Number that stands on two or more records, THEN THE reader of the Offices_Copy SHALL fail and SHALL name the Office_Number.
10. THE reader of the Gazetteer_Copy SHALL NOT be written before Daniel has run the first download of the Fetch_Gazetteer and the column names have been taken from the header line of the saved file, and no column name SHALL be taken from memory.

### Requirement 14: Report the postcode counts in the acceptance run

**User Story:** As Daniel, I want the counts of the test postcodes printed at each acceptance run, so that I see what the join and the offices give.

**Source:** `docs/research/acceptance.md`, "The test that exists" (the thirty Nevada postcodes; the postcode measure is reported, never gated, as `.kiro/steering/spec-conventions.md` says). The counts, the reach and the report-only rule: Daniel's decision of this spec. The research's own figures are repeated in no output and in no test.

#### Acceptance Criteria

1. WHEN `npm run accept` runs, THE Postcode_Report SHALL run, as a part that stands in `tests/acceptance/postcode-answer/`.
2. THE Postcode_Report SHALL compute an Answer for each of the Test_Postcodes, with a Reach of 10 kilometres.
3. THE Postcode_Report SHALL print the first Report_Count: the number of Test_Postcodes with at least one Listed_Account.
4. THE Postcode_Report SHALL print the second Report_Count: the number of pairs of a Test_Postcode and a Listed_Account.
5. THE Postcode_Report SHALL print the Source_Dates of the run, except the `date_read` of the rows.
6. THE Postcode_Report SHALL print the number of Test_Postcodes that the Gazetteer_Copy does not list.
7. THE Postcode_Report SHALL print no number that the System did not compute in the same run.
8. THE Postcode_Report SHALL print no figure of the research, and no test of this spec SHALL hold a figure of the research.
9. THE Postcode_Report SHALL read the Test_Postcodes from `docs/research/postcodes-nevada.json` and SHALL NOT write that file.
10. THE Postcode_Report SHALL name no bank and SHALL print no row of the Accounts_Table beyond its number.
11. THE Postcode_Report SHALL NOT read the Keys_File.
12. FOR ALL Test_Postcodes, THE Postcode_Report SHALL give the same counts when the Test_Postcodes are taken in any order (confluence property).
13. THE test suite SHALL test criteria 2 to 7 on made-up copies, a made-up Accounts_Table and a made-up list of Test_Postcodes, and these tests SHALL run in `npm test` without Daniel's data.
14. THE test of criterion 13 SHALL assert each count against a count that the test derives from the made-up inputs by a separate calculation, and SHALL NOT take an expected count from the Postcode_Report's own output.

### Requirement 15: Detect a fall against the last recorded run

**User Story:** As Daniel, I want a fall in either count flagged as a defect unless the log names the change in a source, so that a lost account is never explained away later.

**Source:** Daniel's decision of this spec: a fall in either number from the last run recorded in `docs/kiro/log.md` needs a line there that names the dated change in a source; without such a line it is a defect.

#### Acceptance Criteria

1. WHEN the Postcode_Report has computed the Report_Counts, THE Postcode_Report SHALL read the Log_File and SHALL find the last Recorded_Run.
2. WHEN a last Recorded_Run exists, THE Postcode_Report SHALL print its two numbers beside the two Report_Counts of the current run.
3. IF a Report_Count is lower than the number of the last Recorded_Run for the same count, and the Log_File holds no Change_Line, THEN THE Postcode_Report SHALL print for that count a line that states the fall as a defect.
4. IF a Report_Count is lower than the number of the last Recorded_Run for the same count, and the Log_File holds a Change_Line, THEN THE Postcode_Report SHALL print the fall and the text of the Change_Line, and SHALL NOT state the fall as a defect.
5. IF a Report_Count is equal to or higher than the number of the last Recorded_Run for the same count, THEN THE Postcode_Report SHALL state no defect for that count.
6. IF the Log_File holds no Recorded_Run, THEN THE Postcode_Report SHALL print that this run has no baseline and SHALL state no defect.
7. THE Postcode_Report SHALL exit with code zero whatever its counts are, including when it states a defect.
8. THE Postcode_Report SHALL NOT write the Log_File.
9. THE Postcode_Report SHALL print for the current run the line that Daniel can copy to the Log_File as a Recorded_Run, with its two numbers.
10. IF the Log_File is missing or is not readable, THEN THE Postcode_Report SHALL print that the baseline could not be read, SHALL state no defect, and SHALL exit with code zero.
11. IF the Offices_Copy, the Gazetteer_Copy or one of their notes is missing, THEN THE Postcode_Report SHALL print which file is missing, SHALL print no Report_Count, and SHALL exit with code zero.
12. THE Postcode_Report SHALL read from a Recorded_Run only the numbers after `postcodes=` and `pairs=`, whatever else the line holds, including when the line stands inside a row of the Log_File's table.
13. THE test suite SHALL test criteria 1 to 12 and 15 on made-up log files, with a made-up Log_File path that the test passes in, including a made-up Recorded_Run that stands inside a table row and a made-up Change_Line that names only one of the two counts while both counts fall, and these tests SHALL run in `npm test`.
14. THE test suite SHALL NOT read the real Log_File.
15. IF a Report_Count is lower than the number of the last Recorded_Run for the same count, and the Log_File holds one or more Change_Lines, THEN THE Postcode_Report SHALL treat a single Change_Line as excusing the fall of both counts, whichever count the text of that Change_Line names, and SHALL state no defect for either count.

### Requirement 16: Add the second part without changing the locked files

**User Story:** As Daniel, I want the report added without any change to the locked runner and tests, so that the first spec's check stays as accepted.

**Source:** Daniel's decision of this spec (the second part stands in a folder of its own and the locked files are not changed). `.kiro/steering/working-agreement.md` (a frozen acceptance folder stays frozen; only Daniel changes it). `docs/kiro/log.md`, 2026-11-28 (the lock on `scripts/accept.mjs`, `tests/acceptance/account-join/` and `accept-result.json`). Daniel's decision of the wiring: the report is a script of its own, and the npm script `accept` runs it after the existing runner, joined by `&&`. `package.json` is not named as locked, so changing its `accept` script is within this spec.

#### Acceptance Criteria

1. THE System SHALL add the Postcode_Report without changing `scripts/accept.mjs`, `src/accept/key-checker.ts`, `accept-result.json` or any file of `tests/acceptance/account-join/`.
2. THE Postcode_Report SHALL stand in the folder `tests/acceptance/postcode-answer/`, and its runner script SHALL stand in that folder.
3. THE Postcode_Report SHALL NOT write `accept-result.json`.
4. WHEN Daniel accepts the tests of `tests/acceptance/postcode-answer/`, THE folder SHALL be frozen as the working agreement says.
5. THE System SHALL NOT change the exit code of `npm run accept` because of the Postcode_Report.
6. THE Postcode_Report SHALL be a script of its own in `tests/acceptance/postcode-answer/`.
7. THE npm script `accept` in `package.json` SHALL run the Postcode_Report after the existing runner, joined by `&&`.
8. THE System SHALL leave `scripts/accept.mjs` unchanged.
9. IF a check of `account-join` fails, THEN `npm run accept` SHALL fail.
10. THE test suite SHALL test criteria 3, 5, 11 and 12 on the report's runner with made-up inputs, including an input that makes the report fail unexpectedly and an input that makes the report state a defect, and criterion 7 on the text of the repository's own `package.json`, and these tests SHALL run in `npm test`.
11. THE Postcode_Report SHALL exit with code zero in every case, including when the Postcode_Report states a defect and including when its own script fails (Requirement 15, criterion 7, states the same for any counts).
12. IF an unexpected error occurs inside the Postcode_Report, including a rejected asynchronous operation, THEN THE Postcode_Report SHALL catch the error, SHALL print the error's message, and SHALL exit with code zero.
13. WHEN the existing runner of the npm script `accept` has finished, THE exit code of `npm run accept` SHALL be the exit code of the existing runner, because the Postcode_Report exits with code zero (criterion 7 joins them by `&&`; criterion 9 still makes `npm run accept` fail when a check of `account-join` fails).

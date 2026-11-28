# Requirements Document

## Introduction

This spec covers the join: tying each row of the accounts table (`data/accounts/accounts.csv`) to one institution in the federal bank register. The register's saved copy is `data/cache/fdic-institutions.json`, with `data/cache/fdic-institutions.note.json` beside it. The note records the address asked, the time read (`requestedAt`) and the count received (`institutionsReceived`).

The accounts are the rows of Daniel's table. The certified accounts list is not used. The credit-union file, the answer for a postcode, closed branches and the bus trip belong to later specs.

The join and the acceptance run are stated in separate groups of requirements.

**Test set, measure and pass line of this spec.** The test set is the rows of the accounts table that have a key. A row is right when the join ties it to the institution its key names. The pass line is fixed: every row of the accounts table that carries a key is tied as its key says.

**Real field names, read from the saved copy.** The register file is one JSON array of flat objects. Each object has exactly these fields: `NAME` (the legal name), `CERT` (the register's own number for the bank), `WEBADDR` (the web address, which may be empty or null), `CITY` and `STALP`. The accounts table has these columns, in order: `row`, `bank_name_on_page`, `legal_name_on_page`, `account_name`, `page_address`, `monthly_fee`, `fee_waived_how`, `opening_deposit`, `overdraft_rule`, `page_says_meets_standards`, `who_may_open_on_page`, `date_read`. The trade-names table has the first line `page_name,register_legal_name,where_read`.

Normalisation defines a legal tail as a closing run of words that names a legal form, such as "National Association". The design proposes the list of legal tails in one place, and Daniel approves it at the design review. The list holds only generic legal forms (National Association, N.A., Inc., Corporation, Company, FSB, SSB and their spellings), never words that tell institutions apart, such as Bank or Trust.

## Glossary

- **Join**: the code that ties each row of the Accounts_Table to an institution of the Register, or leaves the row untied.
- **Accounts_Table**: the comma-separated UTF-8 file `data/accounts/accounts.csv`. Its first line names the columns, and every other line is a row with its number in the first cell.
- **Register**: the saved copy of active institutions in `data/cache/fdic-institutions.json`.
- **Institution**: one object of the Register.
- **CERT**: the Register's own number for an Institution.
- **Trade_Names_Table**: the file `data/accounts/trade-names.csv`, which only Daniel changes. Its first line is `page_name,register_legal_name,where_read`. A file holding only that line is an empty table.
- **Tie**: the Institution that the Join assigns to a row.
- **Untied**: the state of a row that the Join could not tie. An untied row names no Tie and, where two or more Institutions remain Candidates, names every one of them.
- **Candidates**: the Institutions the Join still considers for a row. They are the whole Register until a step fits at least one Institution. After that they are the Institutions that fit at the last step that fitted any. A step that is skipped leaves the Candidates as they were.
- **Normalised_Name**: a legal name after the case, the punctuation and the legal tail are removed.
- **Page_Domain**: the host of a row's `page_address`, with a leading `www.` removed and case ignored. Scheme, port and path are ignored.
- **Register_Domain**: the host of an Institution's `WEBADDR`, reduced in the same way as the Page_Domain.
- **Keys_File**: `data/accounts/keys.csv`. It has one line for each row of the Accounts_Table: the row's number, a comma, and the CERT or the word `none`. Only the Acceptance_Runner opens it.
- **Key**: the CERT on a line of the Keys_File.
- **Keyed_Row**: a row whose line in the Keys_File carries a Key.
- **Unchecked_Row**: a row whose line in the Keys_File says `none`.
- **Key_Checker**: a function that takes a table's rows and a keys file's lines as values and opens no file. It decides whether the run's conditions hold and compares each Keyed_Row's Tie with its Key.
- **Acceptance_Runner**: `scripts/accept.mjs`, outside every spec's folder. It alone opens the Keys_File. `npm run accept` runs every folder under `tests/acceptance/`.
- **Acceptance_Tests**: the tests in `tests/acceptance/account-join/`. The Acceptance_Runner gives them the table's rows and the lines of the Keys_File.
- **Result_File**: `accept-result.json` in the project root, written anew on every run.
- **Normaliser**: the part of the Join that produces a Normalised_Name.
- **name test**: the test of `npm test` that checks the Source_Files for bank names.
- **Source_Files**: the files of the project's code (under `src/` and `scripts/`).

## Requirements

### Requirement 1: Read the accounts table

**User Story:** As Daniel, I want the table read exactly as I wrote it, so that a row is never guessed.

**Source:** design decision.

#### Acceptance Criteria

1. WHEN the Accounts_Table is read, THE Join SHALL parse it as comma-separated UTF-8, with a cell that contains a comma held in double quotes, and SHALL take the first line as the column names.
2. WHEN a line of the Accounts_Table has a number of cells different from the number of column names, THEN THE Join SHALL reject that row.
3. WHEN a row is rejected for a wrong number of cells, THE Join SHALL continue processing the remaining lines of the table.
4. WHEN rows are rejected for a wrong number of cells, THE Join SHALL name every rejected row in its result, each with its number and the count of cells found, and SHALL NOT stop at the first or drop a rejected row without naming it.
5. THE Join SHALL read the row's number from the first cell of each row.
6. THE Join SHALL compare legal names through the column `legal_name_on_page`.
7. THE Join SHALL take the web domain of a row from the column `page_address`.
8. THE Join SHALL use the column `bank_name_on_page` only through the Trade_Names_Table.
9. FOR ALL tables, THE Join SHALL reject every row whose number of cells differs from the number of column names (error-condition property).
10. FOR ALL orders of the rows of a table, THE Join SHALL parse the same rows, so that parsing does not depend on row order (confluence property).
11. THE Join SHALL NOT tie a rejected row to any Institution.
12. WHEN a rejected row carries a Key, THE acceptance run SHALL fail, as stated in Requirement 10, criterion 7.
13. IF the first cell of a row of the Accounts_Table is not a whole number, THEN THE Join SHALL reject the row, SHALL name it in the result by its line number in the file (the line of column names is line 1) as a row without a number, and SHALL NOT tie it, and THE acceptance run SHALL fail, as stated in Requirement 9, criterion 13, because the row cannot be paired with the Keys_File.

### Requirement 2: Read the register

**User Story:** As Daniel, I want the join to read the register's saved copy by its real field names, so that no call goes to the network.

**Source:** criterion 4: `docs/research/tech.md`, section "What the app must keep by itself" (the date each source was read). Criteria 1 to 3 and 5 to 7: design decision.

#### Acceptance Criteria

1. WHEN the Join runs, THE Join SHALL read the Register from `data/cache/fdic-institutions.json` and the fields `NAME`, `CERT` and `WEBADDR` of each Institution.
2. THE Join SHALL make no network call.
3. THE Join SHALL NOT use the fields `STALP` and `CITY` of an Institution to tie a row.
4. WHEN a result of the Join is reported, THE Join SHALL give the Register's read date from `requestedAt` in the note file.
5. IF the Register's saved copy is missing or is not readable, including content that is not valid JSON, THEN THE Join SHALL fail the run and SHALL say that `data/cache/fdic-institutions.json` is missing or is unreadable.
6. IF the note file `data/cache/fdic-institutions.note.json` is missing or is not readable, including content that is not valid JSON, THEN THE Join SHALL fail the run and SHALL say that `data/cache/fdic-institutions.note.json` is missing or is unreadable.
7. THE test suite SHALL test criteria 5 and 6 on made-up missing files and made-up unreadable files, and these tests SHALL run in `npm test` without a network call.

### Requirement 3: Normalise names

**User Story:** As Daniel, I want names compared without regard to case, punctuation and a legal tail, so that a page's spelling does not hide a bank.

**Source:** criterion 1: `docs/research/acceptance.md`, section "Properties a property-based test could hold the build to" (matching is unchanged by case, punctuation and a legal tail). Criteria 2 to 5: design decision.

#### Acceptance Criteria

1. THE Normaliser SHALL produce a Normalised_Name that is the same for two names that differ only in case, in punctuation, or in a legal tail.
2. FOR ALL pairs of Institutions whose legal names differ in more than case, punctuation and a legal tail, THE Normaliser SHALL give the two Institutions different Normalised_Names.
3. WHEN the Normaliser is applied to a Normalised_Name, THE Normaliser SHALL return the same Normalised_Name (idempotence property).
4. THE generators of the properties of criteria 1 to 3 SHALL draw their names from the Register's saved copy.
5. THE Normaliser SHALL remove as a legal tail only a closing run of words that appears on the list of legal tails approved by Daniel at the design review.
6. THE Normaliser SHALL leave closing words that are not on the approved list of legal tails untouched, as part of the name.
7. THE list of legal tails approved by Daniel at the design review SHALL hold only generic legal forms and no word that tells institutions apart.
8. WHEN the closing words of a name are not on the approved list of legal tails and no step ties the row, THE Join SHALL report the row Untied. Note: Daniel may add that legal form to the list at a design review, or add a line to the Trade_Names_Table; the Join has no obligation to do either.

### Requirement 4: Match by web domain

**User Story:** As Daniel, I want the web domain tried first, so that the page's own address ties the bank.

**Source:** `docs/research/tech.md`, section "What makes it hard", item "The join" (the matcher uses the link's web domain first, then names). The exact domain rules: design decision.

#### Acceptance Criteria

1. WHEN a row's Page_Domain equals the Register_Domain of exactly one Institution, THE Join SHALL tie the row to that Institution.
2. WHERE an Institution's `WEBADDR` is empty, THE Join SHALL NOT tie any row to it by domain.
3. THE Join SHALL ignore the scheme, the port and the path of an address, remove a leading `www.` and ignore case, when it compares domains.
4. THE Join SHALL NOT match a domain by subdomain; equality of the reduced hosts is the only match.
5. IF a row's Page_Domain equals the Register_Domain of two or more Institutions, THEN THE Join SHALL NOT tie the row at the domain step, and SHALL take those Institutions, and only those, as the Candidates of the next step (Requirement 5, criteria 1 to 4, 8 and 9).
6. IF a row's `page_address` is empty, THEN THE Join SHALL match the row by its names only, and SHALL say in its result that the row has no page address.

### Requirement 5: Match by name and trade name

**User Story:** As Daniel, I want the name tried when the domain ties nothing, so that a bank whose address the register lacks is still tied.

**Source:** `docs/research/tech.md`, section "What makes it hard", items "The join" and "Trade names" (domain first, then names, and a table of trade names); `docs/research/acceptance.md`, requirement 8 (an entry that cannot be tied is reported as untied, with no guess). The step order and the tie rules: design decision. Criteria 1 to 5, 8 and 9 were changed by Daniel's decision: a step that fits two or more Institutions no longer ends the row; the next step looks only among those.

#### Acceptance Criteria

1. WHEN the legal-name step runs for a row, THE Join SHALL compare the Normalised_Name of the column `legal_name_on_page` with the Normalised_Name of the `NAME` of each Candidate.
2. WHEN the trade-name step runs for a row and the row's `bank_name_on_page` equals a `page_name` of the Trade_Names_Table, THE Join SHALL compare the Normalised_Name of that line's `register_legal_name` with the Normalised_Name of the `NAME` of each Candidate.
3. WHEN a step fits exactly one Candidate, THE Join SHALL tie the row to that Institution and SHALL NOT run a later step for that row.
4. IF a step fits two or more Candidates, THEN THE Join SHALL NOT tie the row at that step, and SHALL take the Institutions that fit, and only those, as the Candidates of the next step.
5. IF no step fits any Institution, THEN THE Join SHALL leave the row Untied, SHALL name no Institution, and SHALL NOT guess.
6. WHERE the column `legal_name_on_page` of a row is empty, THE Join SHALL skip the legal-name step for that row and SHALL leave the Candidates as they were.
7. THE Join SHALL apply the steps in this order: web domain, legal name, trade name.
8. IF two or more Institutions are still Candidates after the last step, THEN THE Join SHALL leave the row Untied and SHALL name every one of them, in ascending order of CERT.
9. IF a step runs on Candidates that an earlier step narrowed to two or more Institutions, and fits none of them, THEN THE Join SHALL leave the row Untied, SHALL name every Institution that fit at the step before, and SHALL NOT run a later step for that row.
10. THE Join SHALL count Candidates as Institutions, not as distinct CERTs, so that two Institutions that share a CERT can both remain Candidates.

### Requirement 6: Properties of the join

**User Story:** As Daniel, I want the rules that must never break stated as properties, so that a change cannot loosen the join unseen.

**Source:** criteria 1 and 2: `docs/research/acceptance.md`, section "Properties a property-based test could hold the build to" (order independence; case, punctuation and legal tail). Criteria 3 to 6: design decision.

#### Acceptance Criteria

1. FOR ALL orders of the Accounts_Table's rows and of the Register's objects, THE Join SHALL give each row the same Tie or the same Untied result (confluence property).
2. FOR ALL rows whose names differ only in case, punctuation or a legal tail, THE Join SHALL give the same result.
3. FOR ALL rows, THE Join SHALL give a Tie that is an Institution of the Register or give Untied, and SHALL give no Tie that was not matched by a step.
4. FOR ALL rows, a repeated run of the Join SHALL give the same result as the first run (idempotence property).
5. THE Join SHALL tie or leave Untied every row of the whole Accounts_Table against the whole Register without failing.
6. THE test suite SHALL run criterion 5 on the real saved copy of the Register, read from `data/cache/`, with a made-up table that the test builds at run time from the saved copy of the Register, and SHALL write the made-up table into no file.
7. THE test suite SHALL give most rows of the made-up table the name and the web address of an Institution, drawn from the saved copy of the Register by a fixed seed.
8. THE test suite SHALL give some rows of the made-up table a name changed beyond what the Normaliser removes.
9. THE test suite SHALL give some rows of the made-up table a name and a web address that fit no Institution.
10. THE test suite SHALL build made-up Trade_Names_Table lines at run time for the trade-name path and SHALL write those lines into no file.
11. WHEN the made-up table is run, THE Join SHALL run every path at full size: tie by domain, tie by legal name, tie by trade name, and Untied.
12. THE made-up table SHALL have at least as many rows as the real Accounts_Table and at most as many rows as the Register has Institutions.
13. THE test SHALL check the run and not the ties: the run completes, and every row of the made-up table gets exactly one outcome.
14. THE test SHALL read nothing from the network.
15. THE test of criteria 6 to 14 SHALL run in `npm test`.

### Requirement 7: Keep bank names out of the source

**User Story:** As Daniel, I want no fact about any one bank in the code, so that the join is the same for any table.

**Source:** design decision.

#### Acceptance Criteria

1. THE Source_Files SHALL hold no name of a bank.
2. THE Source_Files SHALL hold no fact about any one bank.
3. WHEN `npm test` runs, THE name test SHALL read the Source_Files and SHALL fail on any name that appears in the Accounts_Table or in the Trade_Names_Table.
4. THE name test SHALL be one of the tests of `npm test`.

### Requirement 8: Tie a row without a key

**User Story:** As Daniel, I want the tie never to depend on the keys, so that the check is a real check.

**Source:** design decision.

#### Acceptance Criteria

1. THE Join SHALL NOT read the Keys_File.
2. THE Join SHALL NOT take a Key as an input.
3. FOR ALL rows, THE Join SHALL give the same Tie with a keys file, without one, and with one that holds wrong keys.
4. THE test of criterion 3 SHALL use a made-up keys file and a made-up table, and SHALL run in `npm test` without Daniel's keys.
5. THE test of criterion 3 SHALL assert only that the Tie values of its three scenarios (with a keys file, without one, and with one holding wrong keys) are equal to each other.
6. THE test of criterion 3 SHALL NOT compare the Tie values with an expected Tie.

### Requirement 9: Check the keys file

**User Story:** As Daniel, I want a keys file that is wrong or incomplete to stop the run, so that a pass means every row was compared.

**Source:** design decision.

#### Acceptance Criteria

1. IF the Keys_File is missing, THEN THE Acceptance_Runner SHALL fail the run and SHALL report `keys file missing`.
2. IF the Keys_File is empty, THEN THE Key_Checker SHALL fail the run.
3. IF a row of the Accounts_Table has no line in the Keys_File, THEN THE Key_Checker SHALL fail the run and SHALL report the row's number.
4. IF a line of the Keys_File names a row that the Accounts_Table does not have, THEN THE Key_Checker SHALL fail the run and SHALL report the line's number in the Keys_File.
5. IF the row number of a line is not a whole number, THEN THE Key_Checker SHALL fail the run.
6. IF a line of the Keys_File has a key that is neither a whole number nor `none`, or has a wrong number of cells, THEN THE Key_Checker SHALL fail the run, SHALL name the line by its number in the Keys_File and as malformed, and SHALL print none of its cells.
7. IF a row number stands twice in the Keys_File, THEN THE Key_Checker SHALL fail the run and SHALL report the numbers of both lines in the Keys_File.
8. IF no row was compared with a Key, THEN THE Key_Checker SHALL fail the run.
9. THE Key_Checker SHALL compare row numbers as whole numbers.
10. THE Key_Checker SHALL open no file; it SHALL take the rows and the lines as values.
11. THE test suite SHALL test each failure of criteria 2 to 8 and of criteria 13 and 14 on a made-up table and a made-up keys file, and these tests SHALL run in `npm test` without Daniel's keys.
12. THE Acceptance_Runner SHALL take the path of the Keys_File from the environment variable `ACCEPT_KEYS` when it is set, and SHALL use `data/accounts/keys.csv` when it is not.
13. IF the Join has rejected a row of the Accounts_Table because its first cell is not a whole number, THEN THE Key_Checker SHALL fail the run and SHALL report the row by its line number in the file and as a row without a number.
14. THE Key_Checker SHALL print no cell of a line of the Keys_File in any report, so that a key that stands in the place of a row number, as in a file whose columns are swapped, is never printed.

### Requirement 10: Compare each keyed row with its key

**User Story:** As Daniel, I want each row with a key compared to the institution its key names, so that the pass line is measured.

**Source:** design decision.

#### Acceptance Criteria

1. WHEN the Join has tied a Keyed_Row to the Institution its Key names, THE Key_Checker SHALL count the row as right.
2. IF the Join has tied a Keyed_Row to an Institution other than the one its Key names, THEN THE Key_Checker SHALL count the row as failed and SHALL name the row by its number and by the Tie the Join made.
3. IF the Join has left a Keyed_Row Untied, THEN THE Key_Checker SHALL count the row as failed and SHALL name the row by its number and as Untied.
4. WHEN a line of the Keys_File says `none`, THE Key_Checker SHALL count the row as unchecked and SHALL NOT count it as a failure.
5. THE Key_Checker SHALL count a row as unchecked in no other case.
6. THE Acceptance_Runner SHALL print or write no Key, SHALL NOT name a failing row with the Institution that its Key names, and SHALL name an Untied row without the Institutions that fit.
7. IF a row rejected under Requirement 1, criterion 2 carries a Key, THEN THE Key_Checker SHALL count the row as failed, SHALL name the row by its number and as rejected with the count of cells found, and SHALL NOT treat the row as missing from the Accounts_Table. A rejected row keeps its row number for Requirement 9, criteria 3 and 4, and counts in the first count of Requirement 11, criterion 4.
8. THE test suite SHALL test criteria 1 to 7 on a made-up table, a made-up register and a made-up keys file, and these tests SHALL run in `npm test` without Daniel's keys.

### Requirement 11: The pass line and the result file

**User Story:** As Daniel, I want one result file with fixed counts and a pass line I can not loosen, so that the run's outcome is plain.

**Source:** design decision.

#### Acceptance Criteria

1. THE pass line SHALL be: every row of the accounts table that carries a key is tied as its key says.
2. WHEN the Acceptance_Runner finishes, THE Acceptance_Runner SHALL write one Result_File, `accept-result.json`, anew, for all folders under `tests/acceptance/`.
3. THE Result_File SHALL hold pass or fail.
4. THE Result_File SHALL hold four counts: the rows of the Accounts_Table, the non-empty lines of the Keys_File by a separate plain count, the rows compared with a Key, and the rows marked `none`.
5. THE Result_File SHALL list the rows marked `none` as unchecked.
6. THE Result_File SHALL list each failing row by its number and as the Key_Checker names it under Requirement 10: by the Tie the Join made (criterion 2), as Untied, without the Institutions that fit (criterion 3), or as rejected with the count of cells found (criterion 7). THE Result_File SHALL hold no Key, and SHALL NOT name a failing row with the Institution that its Key names.
7. IF the first count is not equal to the second, or the third and fourth counts do not add up to the first, THEN THE Key_Checker SHALL fail the run.
8. IF the Key_Checker or the Acceptance_Runner fails the run, or the Key_Checker counts any row as failed, THEN THE Acceptance_Runner SHALL exit with a non-zero code.
9. WHEN all conditions pass, THE Acceptance_Runner SHALL exit with code zero.
10. THE Acceptance_Tests SHALL open neither the Accounts_Table nor the Keys_File and SHALL hold no row of either.

### Requirement 12: Trade names table

**User Story:** As Daniel, I want the trade-names table kept as mine, so that no tool invents a bank's names.

**Source:** `docs/research/tech.md`, sections "What makes it hard" (item "Trade names") and "What the app must keep by itself" (a table of trade names). The file format and the failure rules: design decision.

#### Acceptance Criteria

1. THE Join SHALL read the Trade_Names_Table as comma-separated UTF-8 with the first line `page_name,register_legal_name,where_read`.
2. WHERE the Trade_Names_Table holds only its first line, THE Join SHALL treat it as empty.
3. THE Join SHALL NOT write the Trade_Names_Table.
4. THE Join SHALL NOT write the Accounts_Table.
5. IF a line of the Trade_Names_Table has a wrong number of cells, or the first line is other than `page_name,register_legal_name,where_read`, THEN THE Join SHALL fail the run and SHALL name the line.
6. THE test suite SHALL test each failure of criterion 5 on made-up trade-names tables, and these tests SHALL run in `npm test`.

### Requirement 13: Expected state until the keys arrive

**User Story:** As Daniel, I want the missing keys file reported and not worked around, so that the first run is honest.

**Source:** design decision.

#### Acceptance Criteria

1. WHILE the Keys_File is absent, THE `npm run accept` command SHALL fail with `keys file missing`.
2. WHILE the Keys_File is absent, THE build SHALL change nothing because of that failure.
3. THE `npm run accept` command SHALL NOT claim a pass until the Acceptance_Runner has compared at least one row with a Key.

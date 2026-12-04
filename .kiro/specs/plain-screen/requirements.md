# Requirements Document

## Introduction

This spec covers one plain web page. The page has a box for a postcode, a box for the reach in kilometres, and below them the Answer of the spec `postcode-answer` as a list. For each Listed_Account the page shows the bank, the account, the branch address, the Bank_Distance, what the bank's own website says as the Accounts_Table gives it, the address of the account's page as text, and the date that page was read. The page adds no rule of its own about which accounts are listed: that is the rule of `postcode-answer`, and the page uses `computeAnswer` of `src/answer/answer.ts` as it stands. The page calls every account that it lists a low-cost account, and says once, with the list, what "low-cost" means here, in the words of Daniel's Rule_File (decided in this spec's chat).

The accounts are the rows of `data/accounts/accounts.csv`. The certified accounts list is not used. The dated notes at the top of `docs/research/acceptance.md` and `docs/research/tech.md` govern. Their requirement sentences 1, 2, 3 and 5 are read here for the rows of the accounts table: 1 and 2 stand in the Answer of `postcode-answer` and the page only shows them; 3 is Requirement 8; 5 is Requirement 4 of this spec.

**Out of scope, left to later specs:** publishing the page (GitHub Pages), the bus trip, closed branches struck out, the designed screen (design, map, printable sheet), and the refresh of the saved copies. The spec `account-terms` has added the column `page_says_meets_standards` to the page. The page has no design, no map and no interface framework.

**The page covers the demo path only in part.** `.kiro/steering/demo-path.md` step 2 (type 89169, the accounts in reach, nearest first) and part of step 6 (what the bank's own page says, the address of the page as text, the date read, and what "low-cost" means here, in the words of Daniel's Rule_File, decided in this spec's chat) are covered. The page shows no count of accounts reachable by bus, because the trip is outside this spec.

**What the page reads.** The page reads only saved files from its own origin: the Register and its note, the Offices_Copy and its note, the Gazetteer_Copy and its note under `data/cache/`, and the Accounts_Table, the Trade_Names_Table and the Rule_File under `data/accounts/`. It uses the existing code of `src/` (the readers, the Join and `computeAnswer`). Note, 4 December 2026: the spec `bus-reach` (Requirement 7, criterion 14) adds one request to this list, to `data/derived/trips.json`, and to no other path under `data/derived/`; Requirement 12, criteria 3, 5, 7, 8 and 9, and the tests of those criteria, are changed to allow exactly that one request.

**How the code reaches the browser (decided in this spec's chat).** The code of `src/` is compiled with the TypeScript compiler already in `package.json` (`tsc`, version 7.0.2) to plain JavaScript modules in a folder that git ignores. A small script that uses only Node's built-in `http` module serves the page, `data/cache/` and the three permitted files of `data/accounts/` on localhost, for use before the publishing spec. No package is added. A bundler, or any package not listed in `.kiro/steering/tech.md`, is not allowed without asking Daniel; if the design finds that one is needed, the design step stops and asks. Opening `index.html` from disk is not supported.

**Status: run.** The page was seen working in a browser on real data on 3 December 2026, for the postcodes 89169 and 89115 with the reach 10, and the check is recorded in docs/kiro/log.md (the Hand_Check of Requirement 14). Until then, every text about the page said "not run".

**Test set, measure and pass line.** The test set is the made-up files of the tests (a made-up Accounts_Table, Register, Offices_Copy and Gazetteer_Copy, written under a temporary path or held in memory, never under `data/`) and the page's modules, run by Vitest. The measure is the result of the named tests, one or more for each acceptance criterion that a test can check. The pass line is that `npm test` passes with every one of those tests. The Walk and the Hand_Check of Requirement 14 are reported, and they are not a gate of `npm test`.

**Note, 4 December 2026:** the spec `closed-branches` adds two saved files to the list that the Page asks for (`data/cache/fdic-closings.json` and `data/cache/fdic-closings.note.json`, as the tenth and the eleventh). The tests of this spec that count or order the saved files therefore name eleven files, not nine, and the first nine keep their order.

## Glossary

- **System**: the page, its modules in `src/`, the build script and the local server of this spec. The design step gives the product its name.
- **Page**: the one web page of the System: `index.html` with the modules that it loads.
- **Accounts_Table**, **Trade_Names_Table**, **Join**, **Tied_Row**, **Register**, **Institution**, **CERT**: as defined in `account-join`.
- **Offices_Copy**, **Gazetteer_Copy**, **Postcode**, **Reach**, **Bank_Distance**, **Nearest_Office**, **Listed_Account**, **Answer**, **Source_Dates**, **Left_Out_Count**: as defined in `postcode-answer`.
- **Answer_Computation**: the function `computeAnswer` of `src/answer/answer.ts`, with the readers and the Join that feed it.
- **Shown_Cell**: one of the cells `bank_name_on_page`, `account_name`, `monthly_fee`, `fee_waived_how`, `opening_deposit`, `overdraft_rule`, `page_says_meets_standards`, `who_may_open_on_page`, `page_address` and `date_read` of the Accounts_Table row of a Listed_Account, taken by the row number of the Listed_Account.
- **Empty_Cell**: a Shown_Cell that holds no character, or holds only whitespace.
- **Empty_Cell_Text**: the text `not stated on the bank's page`.
- **Postcode_Box**: the text input of the Page in which the user types a Postcode.
- **Reach_Box**: the number input of the Page in which the user chooses the Reach in kilometres.
- **Disclaimer**: the sentence `This app is not endorsed by, sponsored by or affiliated with any bank it names.`
- **Who_Heading**: the words `Who may open it, as the bank's page says`.
- **Banned_Words**: the words and phrases "free", "no fee", "no minimum", "certified", "guaranteed", "every account", "all banks", "door to door". The Shown_Cells and the Rule_Text are not scanned for them, because they are the words of the bank and of Daniel.
- **Rule_File**: `data/accounts/low-cost-rule.txt`, Daniel's rule for what counts as low-cost. Its words are not restated in this spec or in any file of `src/` or `tests/`.
- **Rule_Text**: the text of the Rule_File, without the line break that ends the file, if there is one.
- **Rule_Heading**: the words `What "low-cost" means here`.
- **Low_Cost_Name**: the words "low-cost account" for one Listed_Account, and "low-cost accounts" for more than one.
- **Dev_Server**: the script of this spec that serves the Page on localhost with Node's built-in `http` module, started by `npm run dev`.
- **Build**: the command `npm run build`, which compiles `src/` with `tsc` to plain JavaScript modules in the Build_Folder.
- **Build_Folder**: the folder `dist/`, which holds the compiled modules and is kept out of git.
- **Keys_File**: `data/accounts/keys.csv`, as defined in `account-join`.
- **Hand_Check**: the check made in a browser, outside Kiro, on real data (Requirement 14).
- **Walk**: Kiro's walk of the Page in a real browser through the playwright MCP server, made after the tasks, with its report and screenshot saved under `docs/kiro/evidence/` (Requirement 14).

## Requirements

### Requirement 1: One page with a postcode box and a reach box

**User Story:** As a caseworker, I want one plain page with a box for a postcode and a box for the reach, so that I can ask for the accounts near a postcode.

**Source:** the brief of this spec (one plain page: a box for a postcode and, below it, the Answer). The reach of 10 kilometres is the reach that `npm run accept` uses (`postcode-answer`, Requirement 14). The plain number input in kilometres: decided in this spec's chat. The words of the Postcode_Box's label: decided in this spec's chat, after the browser check after task 11.

#### Acceptance Criteria

1. THE Page SHALL hold one Postcode_Box and one Reach_Box, and SHALL show the Answer below them.
2. THE Reach_Box SHALL be a number input whose unit is kilometres, and the Page SHALL label it with the word "kilometres".
3. WHEN the Page is first shown, THE Reach_Box SHALL hold the value 10.
4. WHEN the user changes the value of the Reach_Box, THE Page SHALL use the new value as the Reach for the next Answer.
5. THE Page SHALL use no interface framework, no map and no image, and SHALL load only its own modules from its own origin.
6. THE Page SHALL give the Postcode_Box and the Reach_Box each a text label that a screen reader can read. THE Page SHALL label the Postcode_Box with the words "Postcode (five digits)".
7. THE test suite SHALL test criteria 1 to 4, 6 and 8 on the Page's modules with a made-up document, and these tests SHALL run in `npm test` without a browser and without a network call.
8. WHEN the user submits, by the Enter key in either box or by a button beside them labelled in plain words, THE Page SHALL show the Answer for the text and the value of the two boxes at that moment, without loading another page and without changing its address.

### Requirement 2: Show the Answer of the postcode-answer spec, and no other list

**User Story:** As a caseworker, I want the page to list the accounts that the answer lists, so that the page and the answer never disagree.

**Source:** the brief of this spec (the Answer of `postcode-answer` as a list; which accounts are listed is that spec's rule; this spec adds no rule of its own). `docs/research/acceptance.md`, requirements 1 and 2, read for the accounts table.

#### Acceptance Criteria

1. WHEN the Page shows an Answer, THE System SHALL obtain it from the Answer_Computation for the Postcode typed and the Reach chosen, from the saved files named in the Introduction.
2. WHEN the Answer lists Listed_Accounts, THE Page SHALL show one entry for each Listed_Account, in the order of the Answer.
3. THE Page SHALL show no account that the Answer does not list.
4. THE Page SHALL leave out no Listed_Account of the Answer, and SHALL NOT reorder the Listed_Accounts of the Answer.
5. THE Page SHALL apply no filter, ranking, count limit or other rule of its own to the Listed_Accounts.
6. FOR ALL made-up Accounts_Tables, Registers, Offices_Copies, Gazetteer_Copies, Postcodes and Reaches, the entries that the Page shows SHALL be, in the same order, those of the Listed_Accounts of the Answer_Computation for the same inputs (model property).
7. THE test suite SHALL test criteria 1 to 5 on made-up files, and SHALL derive the expected entries from the made-up inputs by a separate calculation, and SHALL NOT take an expected value from the Page's own output.

### Requirement 3: Show, for each listed account, the facts of the Answer and of the table

**User Story:** As a caseworker, I want each account's bank, account, branch, distance and terms in one place, so that I can read a person the facts from one entry.

**Source:** the brief of this spec (the fields shown for each listed account). `.kiro/steering/data-sources.md`, "The accounts table" (every cell is text in the page's own words and figures; nothing is worked out from a cell). `.kiro/steering/product.md`, "What the user does on screen", item 2.

#### Acceptance Criteria

1. WHEN the Page shows a Listed_Account, THE Page SHALL show the Shown_Cell `bank_name_on_page` as the bank, and the Shown_Cell `account_name` as the account's name.
2. WHEN the Page shows a Listed_Account, THE Page SHALL show the address, the city and the ZIP of the Nearest_Office, as the Answer carries them, as the branch's address.
3. WHEN the Page shows a Listed_Account, THE Page SHALL show the Bank_Distance in kilometres rounded to one decimal place, in the order of the Answer, which uses the unrounded distance, and SHALL show no other distance.
4. WHEN the Page shows a Listed_Account, THE Page SHALL show the Shown_Cells `monthly_fee`, `fee_waived_how`, `opening_deposit`, `overdraft_rule`, `page_says_meets_standards` and `who_may_open_on_page`, each under a label that names its column in plain words; the label of `page_says_meets_standards` is the Standards_Heading of `account-terms`, and the label of `who_may_open_on_page` is the Who_Heading.
5. WHEN the Page shows a Listed_Account, THE Page SHALL show the Shown_Cell `page_address` as the address of the account's page, and the Shown_Cell `date_read` as the date that page was read, in the same entry as the Shown_Cell `page_says_meets_standards`.
6. THE Page SHALL label the source of the facts of criteria 4 and 5 as "the bank's own website".
7. THE Page SHALL show each Shown_Cell, other than an Empty_Cell, as the Accounts_Table holds it, character for character, with no trimming, no case change, no rounding, no reformatting and no translation.
8. THE Page SHALL compute no figure from a Shown_Cell, and SHALL NOT add, sum, compare, convert or classify the values of the cells `monthly_fee`, `opening_deposit`, `overdraft_rule` and `page_says_meets_standards`.
9. THE Page SHALL show the Bank_Distance as the number that the Answer_Computation computed, in kilometres rounded to one decimal place, and SHALL NOT describe it as a walking distance, a travel distance or a distance door to door; THE Page SHALL say once, with the list, that each distance is a straight line from the centre of the postcode in the Census gazetteer to the branch.
10. THE Page SHALL NOT show the cell `legal_name_on_page` of any row.
11. THE Page SHALL show for a Listed_Account no branch fact other than the address (ADDRESS, CITY and ZIP) and the Bank_Distance of its Nearest_Office.
12. THE test suite SHALL test criteria 1 to 11 on a made-up Accounts_Table in which every Shown_Cell holds a distinct made-up text, and in which the cell `legal_name_on_page` holds a made-up text that the test then looks for in the Page's output and must not find.
13. THE test suite SHALL test criterion 7 with made-up cells that hold leading and trailing spaces, doubled spaces, upper and lower case, a dollar sign and figures such as "$5 or $0", and SHALL find each cell in the output unchanged.
14. THE Page SHALL NOT show the Left_Out_Count of the Answer, and SHALL NOT show any row of the Accounts_Table that the Join left Untied or rejected.
15. THE test suite SHALL test criterion 14 with a made-up Answer whose Left_Out_Count is not zero and a made-up Accounts_Table that holds an Untied row and a rejected row whose cells hold distinct made-up texts, and SHALL find neither the counts nor those texts in the Page's output.

### Requirement 4: Show an empty cell as "not stated on the bank's page"

**User Story:** As a caseworker, I want a blank cell to read as "not stated", so that a blank is not mistaken for "nothing to pay".

**Source:** `.kiro/steering/data-sources.md`, "The accounts table" (a fact the page does not state is left empty and shown as `not stated on the bank's page`). `docs/research/acceptance.md`, requirement 5, read for the accounts table (a page that could not be read: say that its terms were not read).

#### Acceptance Criteria

1. IF a Shown_Cell of a Listed_Account is an Empty_Cell, THEN THE Page SHALL show the Empty_Cell_Text in the place of that cell, under the label of that cell, except for a row to which Requirement 3 of `account-terms` applies.
2. THE Page SHALL show the Empty_Cell_Text for no Shown_Cell that is not an Empty_Cell.
3. THE Page SHALL NOT show a blank, a dash, a zero or the word "none" in the place of an Empty_Cell.
4. THE Page SHALL NOT infer from an Empty_Cell that a fee, a deposit or a rule does not exist.
5. THE test suite SHALL test criteria 1 to 3 with a made-up Accounts_Table in which each Shown_Cell in turn, including `page_says_meets_standards`, is empty and in which one is whitespace only, and in which one cell holds a text that contains the Empty_Cell_Text as part of a longer text.
6. WHEN a Shown_Cell of a Listed_Account holds only whitespace, THE Page SHALL treat that cell as an Empty_Cell and SHALL show the Empty_Cell_Text in its place, under the label of that cell.

### Requirement 5: Show who may open the account only in the bank's words

**User Story:** As Daniel, I want the cell about who may open an account shown only as the bank's page says it, so that the page never decides who is eligible.

**Source:** `.kiro/steering/data-sources.md`, "Who may open, as the bank's page says" (the cell is shown under those words; nothing is left out or reordered because of it; no text says or suggests that a bank will accept the person). `.kiro/steering/product.md`, "Never claimed".

#### Acceptance Criteria

1. WHEN the Page shows the Shown_Cell `who_may_open_on_page`, THE Page SHALL show it under the Who_Heading.
2. THE Page SHALL NOT leave out a Listed_Account, and SHALL NOT change the order of the Listed_Accounts, because of the content of the cell `who_may_open_on_page`.
3. THE Page SHALL NOT write any sentence that says or suggests that a bank will accept the person who asks, or that the person is eligible, or that the person qualifies.
4. THE Page SHALL carry the cell `who_may_open_on_page` as the bank's own words, and SHALL NOT summarise, shorten, translate or reword it.
5. THE test suite SHALL test criteria 1, 2 and 4 with made-up accounts whose cells `who_may_open_on_page` differ, including one that holds a word of the Banned_Words and one that is empty, and SHALL test criterion 3 on the sentences that the System itself writes for every kind of Answer, including the Standards_Heading and the Terms_Not_Read_Text of `account-terms`.

### Requirement 6: Show the page's address as text and link to no bank

**User Story:** As Daniel, I want the bank's page shown as text and never as a link, so that the app sends nobody to a bank and claims nothing about it.

**Source:** `.kiro/steering/product.md`, "What it must show to be believed" and "Never claimed" (the address of the account's page shown as text, never as a link). `.kiro/steering/tech.md`, "What the app must keep by itself".

#### Acceptance Criteria

1. THE Page SHALL show the Shown_Cell `page_address` as plain text, in an element that is not a link and does not hold a link.
2. THE Page SHALL hold no anchor element other than the Agency_Link of `bus-reach` (href `https://www.rtcsnv.com/`, shown only with a Trip), no element with an `href` attribute other than that one anchor, no form with an `action` that leaves the Page's own origin, and no script or style or image or frame loaded from outside the Page's own origin (changed 4 December 2026 by the spec `bus-reach`, Requirement 9). Besides the Agency_Link, the Page may hold the two Google Maps addresses that the Maps_Links_Module of `designed-screen` builds when a Maps_Button is pressed, each opened in a new tab from a button, and no other address; the `@font-face` files named in `index.html` load from the Page's own origin under `data/fonts/` (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criteria 9 and 10). `plain-screen` Requirement 1 is not changed.
3. THE Page SHALL hold no logo and no image of any bank.
4. THE Page SHALL show the Shown_Cell `page_address` as text even when the cell holds a text that has the form of a web address, and SHALL NOT turn any part of any Shown_Cell into a link.
5. THE Page SHALL insert each Shown_Cell into the Page as text and never as markup, so that a cell that holds markup, such as an angle bracket or an ampersand, appears on the Page as the characters it holds.
6. THE Page SHALL label the Shown_Cell `page_address` as the address of the low-cost account's page.
7. THE test suite SHALL test criteria 1 to 5 on the output of the Page for a made-up Accounts_Table whose cells, including the Shown_Cell `page_says_meets_standards`, hold a web address, a text with angle brackets and an ampersand, and a text that looks like a script element, and SHALL search the output for anchor elements, `href` attributes and addresses outside the Page's own origin, and SHALL find no anchor other than the Agency_Link of `bus-reach` and no `href` other than the Agency_Link's (changed 4 December 2026 by the spec `bus-reach`, Requirement 9). The scan allows the two Google Maps addresses only in the module that builds them, finds none in the rendered output before a press, and allows `@font-face` addresses that are relative and under `data/fonts/` (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criteria 9 to 11).
8. THE test of criterion 7 SHALL run in `npm test` in every run and under no precondition, and THE made-up Accounts_Table of criterion 7, with its three kinds of cell (a web address, angle brackets with an ampersand, and a text that looks like a script element), SHALL be a built-in part of that test's setup.

### Requirement 7: Say once that no bank is behind the page

**User Story:** As Daniel, I want the disclaimer under the list, so that nobody reads the page as a bank's.

**Source:** `.kiro/steering/tech.md`, "What the app must keep by itself" (wherever banks are named, the app says once the sentence of the Disclaimer). `.kiro/steering/demo-path.md`, "Words".

#### Acceptance Criteria

1. WHEN the Page shows one or more Listed_Accounts, THE Page SHALL show the Disclaimer exactly once, below the list.
2. THE Page SHALL show the Disclaimer as text, with no link.
3. THE Page SHALL NOT show the Disclaimer more than once on the Page at any time.
4. THE test suite SHALL test criteria 1 to 3 for an Answer of one Listed_Account and for an Answer of five Listed_Accounts, and SHALL count the occurrences of the Disclaimer in the output.

### Requirement 8: Show the date of each source

**User Story:** As a caseworker, I want the dates of the sources on the page, so that I know how old the answer is.

**Source:** `docs/research/acceptance.md`, requirement 3, read for the accounts table. `docs/research/tech.md`, "What the app must keep by itself". `postcode-answer`, Requirement 8 (the Source_Dates are in every Answer).

#### Acceptance Criteria

1. WHEN the Page shows an Answer of any kind, THE Page SHALL show the date the Register was read, as the Answer's Source_Dates carry it.
2. WHEN the Page shows an Answer of any kind, THE Page SHALL show the date of the Offices_Copy and the date of the Gazetteer_Copy, as the Answer's Source_Dates carry them.
3. WHEN the Page shows a Listed_Account, THE Page SHALL show the Shown_Cell `date_read` beside that account.
4. THE Page SHALL take each date from the Answer or from the Accounts_Table, and SHALL NOT type, compute or reformat any date.
5. THE Page SHALL label each date with the name of the source that it belongs to.
6. THE test suite SHALL test criteria 1 to 5 for an Answer that lists accounts, for an Answer that says none is nearby, and for an Answer that says the Postcode is not in the gazetteer, with made-up notes whose dates are distinct made-up texts.

### Requirement 9: Say plainly when nothing is in reach, and when the postcode or the reach is wrong

**User Story:** As a caseworker, I want a plain sentence when there is nothing to list, so that an empty page is not mistaken for a fault.

**Source:** `postcode-answer`, Requirements 1, 2 and 7 (the statements and the two messages). `docs/research/acceptance.md`, requirement 2. `.kiro/steering/product.md`, "The real case it settles" (where nothing is in reach, the app says "none nearby" plainly).

#### Acceptance Criteria

1. IF the Answer says that no account is nearby, THEN THE Page SHALL show the statement that the Answer carries, as the Answer carries it, and SHALL list no account.
2. IF the Answer says that the Postcode is not in the Census gazetteer that the app holds, THEN THE Page SHALL show the statement that the Answer carries, as the Answer carries it, and SHALL list no account.
3. IF the text that the Page passes under criterion 6 is not exactly five digits, THEN THE Page SHALL show INVALID_POSTCODE_MESSAGE of `src/answer/answer.ts`, as that file gives it, without writing the message again, and SHALL list no account.
4. IF the value of the Reach_Box is not a finite number greater than zero, including when the box is empty, THEN THE Page SHALL show INVALID_REACH_MESSAGE of `src/answer/answer.ts`, as that file gives it, without writing the message again, and SHALL list no account.
5. IF both the text of the Postcode_Box and the value of the Reach_Box are wrong, THEN THE Page SHALL show the message of the postcode first, as the Answer_Computation checks the postcode first.
6. THE Page SHALL remove the spaces, tabs and line breaks at the two ends of the text of the Postcode_Box, and only there, and SHALL pass the rest to the Answer_Computation as typed, with no other character removed or changed, so that Requirement 2.8 of `postcode-answer` holds for the text that the Page passes.
7. THE Page SHALL write no sentence of its own that says that no account exists, and SHALL NOT use the words "every" or "all banks" in a sentence that the System itself writes.
8. THE Page SHALL show the Disclaimer under a list only, and SHALL NOT show it with a statement of criteria 1 to 4.
9. THE test suite SHALL test criteria 1 to 6, 8 and 10 on made-up files, with a made-up Postcode that no made-up Office reaches, a made-up Postcode that the made-up Gazetteer_Copy lacks, and made-up raw texts that hold spaces and a line break at the two ends of five digits, which the Page answers as for the five digits alone, four digits, six digits, letters and nothing, and two texts that the Page refuses: a space between two of the digits, and five digits of another script, and made-up Reach values of zero, a negative number, "abc" and nothing.
10. THE Page SHALL show the messages of criteria 3 and 4 itself, and the browser's own form validation SHALL NOT stop the request in their place.

### Requirement 10: Say which saved file cannot be read, and list nothing

**User Story:** As Daniel, I want the page to name a file it cannot read, so that a missing copy is not mistaken for "nothing nearby".

**Source:** decided in this spec's chat (if a saved file cannot be read, the page says which file and lists nothing). `postcode-answer`, Requirement 10 (the messages for the unreadable copies).

#### Acceptance Criteria

1. IF the Page cannot read a saved file that the Answer_Computation needs, because the file is missing, the server refuses the request, or the content is unreadable, THEN THE Page SHALL show the path of that file and say that it is missing or unreadable, and SHALL list no account.
2. IF the Page cannot read a saved file, THEN THE Page SHALL NOT show a statement that no account is nearby.
3. IF the Page cannot read more than one saved file, THEN THE Page SHALL name the first of them in the order in which the Page asks for them, and SHALL list no account.
4. WHEN the Answer_Computation fails with the message of `postcode-answer` Requirement 10 for a copy or a note, THE Page SHALL show that message as the Answer_Computation gives it.
5. IF the Accounts_Table or the Trade_Names_Table cannot be read, THEN THE Page SHALL name the file and list no account.
6. THE test suite SHALL test criteria 1 to 5 with a made-up file loader that fails for each saved file in turn, with a made-up loader that answers with content that is not valid JSON, and with a made-up loader whose answer is a refusal.
7. IF the Page cannot read the Rule_File, because the file is missing, the server refuses the request, or the content is unreadable, or IF the Rule_File holds no text, THEN THE Page SHALL show the path of the Rule_File and say that it is missing, unreadable or holds no text, and SHALL list no account; THE Page SHALL ask for the Rule_File right after the Trade_Names_Table, as the third of nine saved files (accounts.csv, trade-names.csv, low-cost-rule.txt, then the register, its note, the offices, their note, the gazetteer, its note), so that criterion 3 names the Rule_File only when neither of the two files before it fails (decided in this spec's chat).
8. THE test suite SHALL test criterion 7 with a made-up loader for which the Rule_File is missing, a made-up loader for which the Rule_File holds no character, a made-up loader for which the Rule_File holds only whitespace, and a made-up loader for which the Rule_File and an earlier file both fail, and SHALL find in each case the path of the failing file, no listed account and no statement that no account is nearby.

### Requirement 11: Keep every sentence of the page inside the claims the product allows

**User Story:** As Daniel, I want the page to claim nothing it cannot back, so that the page stays honest.

**Source:** `.kiro/steering/product.md`, "Never claimed". `postcode-answer`, Requirement 9, which this Requirement extends to the page. `.kiro/steering/working-agreement.md`, "Honesty".

#### Acceptance Criteria

1. THE Page SHALL NOT use any of the Banned_Words in any sentence, label or heading that the System itself writes, including the Standards_Heading and the Terms_Not_Read_Text of `account-terms`.
2. THE Page SHALL carry the Shown_Cells as the bank's own words, and SHALL NOT change, filter or refuse any Shown_Cell because it holds a word of the Banned_Words.
3. THE Page SHALL NOT claim that anyone asked for the app, that any office answered, or that distance is the reason people have no account.
4. THE Page SHALL NOT claim that the list holds every account or every bank, and SHALL NOT claim that a bank outside the table has no office in reach.
5. THE Page SHALL NOT give advice to open a particular account.
6. THE Page SHALL show no number that the System did not compute in the same run or take from a file that it reads, and SHALL show no figure of the research.
7. THE System SHALL NOT hold in its source files the name of any bank, and SHALL NOT hold any fact about any one bank.
8. THE name test of `account-join`, Requirement 7, SHALL cover the source files of this spec.
9. THE test suite SHALL test criteria 1 and 3 to 5 on the sentences, labels and headings that the System itself writes for every kind of Answer and for every message of Requirements 9 and 10, and SHALL test criterion 2 with a made-up account name and a made-up fee cell that hold words of the Banned_Words and that appear unchanged, and SHALL include the Standards_Heading and the Terms_Not_Read_Text in the sentences, labels and headings that it checks, and SHALL test criterion 2 with a made-up Standards_Cell that holds words of the Banned_Words.
10. THE Rule_Text SHALL be Daniel's own words, shown unchanged as a Shown_Cell is the bank's, and THE test of criteria 1 and 9 SHALL NOT scan the Rule_Text for the Banned_Words (decided in this spec's chat).
11. WHEN a sentence, label or heading that the System itself writes names the accounts that the Page lists, THE Page SHALL use the Low_Cost_Name, and SHALL NOT use the word "account" or "accounts" without "low-cost" before it; this covers the labels of the Shown_Cells `account_name` and `page_address`; the statements that `postcode-answer` writes stay as that spec gives them, except that its none-nearby statement says "no low-cost account of the table" since this change (allowed by Daniel under 13.10), and its statement for a postcode not in the gazetteer names no account, and the Shown_Cells and the Rule_Text are not sentences that the System writes (decided in this spec's chat). The one exception is the Standards_Phrase `national account standards` of the Standards_Heading, which names a standard and not the accounts that the Page lists.
12. THE test suite SHALL test criterion 11 on every sentence, label and heading that the System itself writes for every kind of Answer and for every message of Requirements 9 and 10, and SHALL fail on each occurrence of the word "account" with no "low-cost" before it, and SHALL test criterion 10 with a made-up Rule_Text that holds a word of the Banned_Words and that appears unchanged. THE test SHALL show that the Standards_Heading passes, and that a System_Text that holds the Standards_Phrase and, elsewhere in the same text, the word 'account' with no 'low-cost' before it still fails.

### Requirement 12: Keep nothing of what the user types, and call only its own origin

**User Story:** As Daniel, I want the page to keep nothing that a user types and to call nothing but its own files, so that no private fact leaves the user's machine.

**Source:** `.kiro/steering/data-sources.md`, "Rules for all sources" (nothing about private people is stored; the app does not keep what a user typed). `.kiro/steering/working-agreement.md`, "Scope" (the Keys_File is the answer sheet of the join; only the acceptance runner's code may read it). Criterion 10: decided in this spec's chat, after the agent's own finding at the end of the run. Criteria 11 and 12: found on the published page on 3 December (2026). When the Page's script is not running at the time of the submit (one module answered 503 once on the first load after the deploy, a slow network, or a browser with scripts off), pressing Enter sent the form as a plain GET and wrote `?postcode=89169&reach=10` into the address bar, against criteria 2 and 6. The bug spec is `form-submit-leak`.

#### Acceptance Criteria

1. THE Page SHALL NOT store the text of the Postcode_Box or the value of the Reach_Box in cookies, in local storage, in session storage, in a database of the browser, or in any file.
2. THE Page SHALL NOT send the text of the Postcode_Box or the value of the Reach_Box to any address, including its own origin, in a request path, a query, a header or a body.
3. THE Page SHALL make no network request except requests for its own modules and for the saved files named in the Introduction, each from its own origin, and one request, to `data/derived/trips.json`, for the Trips_File of `bus-reach` (changed 4 December 2026 by the spec `bus-reach`, Requirement 7, criterion 14).
4. THE Page SHALL NOT request the Keys_File, and SHALL NOT request any file of `data/accounts/` other than `accounts.csv`, `trade-names.csv` and `low-cost-rule.txt`.
5. THE Page SHALL NOT request any file of `data/timetables/`, and SHALL NOT request any file of `data/derived/` other than `data/derived/trips.json`, which it requests once (changed 4 December 2026 by the spec `bus-reach`, Requirement 7, criterion 14).
6. THE Page SHALL NOT write to the address bar the text of the Postcode_Box or the value of the Reach_Box.
7. THE Page SHALL send, for each saved file and for the Trips_File, a request that is the same for every Postcode and every Reach (changed 4 December 2026 by the spec `bus-reach`, Requirement 7, criterion 14).
8. THE test suite SHALL test criteria 1 to 7 by running the Page's modules with a made-up file loader and a made-up storage object and a made-up location object that each fail the test when the typed text appears in a call, and with the list of requests that the made-up loader records, which is the nine saved files and the one path of the Trips_File, and no other path under `data/derived/` (changed 4 December 2026 by the spec `bus-reach`, Requirement 7, criterion 14).
9. WHEN the Page loads, THE Page SHALL send the request for `accounts.csv`, the request for `trade-names.csv` and the request for `low-cost-rule.txt`, whether or not the Postcode_Box holds a valid Postcode, an invalid text or nothing, and whether or not the Reach_Box holds a valid value, an invalid value or nothing, and each of these requests SHALL be identical on every occasion on which the Page sends it. The Page's requests on load are the nine saved files and the one Trips_File, ten in all, and a submit adds none (changed 4 December 2026 by the spec `bus-reach`, Requirement 7, criterion 14).
10. THE test suite SHALL show that `src/page/dom.ts` is the only file of `src/` that names `fetch`, that `dom.ts` hands the browser's `fetch` to `startPage` and neither calls it nor reads it as a property of another object, and that no file of `src/` names `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon`, so that the tests of criteria 3, 4, 5 and 7, which run the loader with a made-up fetch, see every request that the Page makes.
11. THE Postcode_Box and the Reach_Box SHALL carry no `name` attribute, so that a submit made without the Page's script sends no field that the user typed, and writes none into the address bar.
12. THE test suite SHALL test criterion 11 on the repository's own `index.html`, and SHALL find no `name` attribute on either input.

### Requirement 13: Build and serve the page with Node and tsc only

**User Story:** As Daniel, I want the page built by the compiler already in the project and served by Node's own module, so that no new package enters the project.

**Source:** decided in this spec's chat. `.kiro/steering/tech.md`, "Stack and versions" (no new dependency without asking) and "Commands" (`npm run build`, `npm run dev`). `.kiro/steering/structure.md` (the structure file lists every folder and script). Criterion 19: decided in this spec's chat, after the review at the close of the spec; a test holding the hashes of those files would fail each time a later spec changes them with Daniel's leave, and this project's hooks let no task run git log, so criterion 10 is checked by the recorded list.

#### Acceptance Criteria

1. WHEN `npm run build` runs, THE Build SHALL compile the code of `src/` that the Page needs, with the `tsc` of `package.json`, to plain JavaScript modules in the Build_Folder.
2. THE Build_Folder SHALL be named in `.gitignore`, so that git ignores it.
3. WHEN `npm run dev` runs, THE Dev_Server SHALL serve the Page, the Build_Folder, the files of `data/cache/` and, of `data/accounts/`, only the files `accounts.csv`, `trade-names.csv` and `low-cost-rule.txt`, on localhost.
4. THE Dev_Server SHALL use only Node's built-in `http` module, with no package.
5. IF a request asks for the Keys_File, or for any other file of `data/accounts/`, or for any file outside the Page, the Build_Folder, `data/cache/` and those three files, including by a path with `..`, an encoded path, a backslash or a different letter case, THEN THE Dev_Server SHALL answer that the file is not found and SHALL NOT read the file.
6. THE Dev_Server SHALL listen on the loopback address only.
7. THE System SHALL add no package to `package.json`, and SHALL ask Daniel before using a bundler or any package not listed in `.kiro/steering/tech.md`.
8. THE System SHALL add the scripts `build` and `dev` to `package.json` under those names, and SHALL leave the existing scripts unchanged.
9. THE System SHALL update `.kiro/steering/structure.md` to list the Page, the Build_Folder, the Dev_Server and the new modules, in the same change that adds them.
10. THE System SHALL leave unchanged the files of `src/` that `postcode-answer` and `account-join` own, except where Daniel allows the change; WHERE a file of `src/` cannot run in the browser as it stands, THE design step SHALL ask Daniel before changing it.
11. THE Page SHALL NOT be opened from disk as a file, and the Page SHALL show a plain sentence that it needs the Dev_Server WHEN it is opened with the address scheme `file:`.
12. THE test suite SHALL test criteria 3 to 6 on the Dev_Server started on a free loopback port with a made-up root folder that holds a made-up `keys.csv`, and SHALL test criteria 2, 7 and 8 on the text of the repository's own `.gitignore` and `package.json`, and these tests SHALL run in `npm test` without a network call to any other site and SHALL NOT read the real Keys_File.
13. THE test suite SHALL test criterion 1 by running the Build into a temporary folder that the test passes in, and SHALL NOT write to the Build_Folder of the repository.
14. THE Page SHALL need nothing from a server but its files, so that any static server can serve it.
15. THE Page SHALL ask for every module and every saved file by an address relative to the Page, so that the Page also works under a path such as /night-teller/.
16. THE test suite SHALL test criteria 14 and 15 by checking that no address that the Page or its modules ask for begins with a slash or names a scheme or a host.
17. THE requirement of criterion 16 SHALL be only that the test suite contains and performs the described check; whether no address begins with a slash or names a scheme or a host is governed by criteria 14 and 15, and not by criterion 16.

18. THE test suite SHALL test, on the Dev_Server of criterion 12 with a made-up root folder that holds a made-up `low-cost-rule.txt` and a made-up `keys.csv`, that the Dev_Server serves the made-up `low-cost-rule.txt` and still answers that the made-up `keys.csv` is not found, and SHALL NOT read the real Rule_File or the real Keys_File.
19. THE check of criterion 10 SHALL be made outside the tasks, by a list, by name only, of the files of src/accounts, src/register, src/offices, src/gazetteer, src/join, src/distance, src/answer and src/accept that this spec's branch changed since the commit it began from, and the list SHALL be recorded in the build log.

### Requirement 14: Say "not run" until the page has been checked in a browser on real data

**User Story:** As Daniel, I want the page called working only after it has been seen working, so that no claim runs ahead of the check.

**Source:** `.kiro/steering/working-agreement.md`, "Done means" and "Honesty" (a part that has not run in this repository is "not run"; call it working only after seeing it work here on real data). `.kiro/steering/demo-path.md`, "When a task touches a step". "By hand" became "in a browser, outside Kiro" on 3 December, so that the spec says no more than what was done (decided in this spec's chat).

#### Acceptance Criteria

1. THE System SHALL describe the Page, in every text that it writes outside the tests, as "not run" until the Hand_Check has been made and recorded.
2. THE Hand_Check SHALL be made in a browser, outside Kiro and its tests, on the real saved files, through the Dev_Server, for the Postcode 89169 and the Postcode 89115, each with the Reach 10.
3. THE Hand_Check SHALL record, for each of the two Postcodes, what the Page showed: the Listed_Accounts or the statement, the dates, the Disclaimer and the absence of any link to a bank.
4. THE Hand_Check SHALL name the step of `.kiro/steering/demo-path.md` that it covers: step 2, and part of step 6.
5. THE test suite SHALL run no browser and no headless browser, and THE System SHALL add no browser-test package; the Walk is outside the System and its tests.
6. THE test suite SHALL run the Page's modules in Vitest against made-up files, and no test SHALL read a saved file under `data/accounts/` other than through the readers of `src/`, SHALL write under `data/`, or SHALL take an expected value from the Page's own output, with one exception: the test of Requirement 15, criterion 8, SHALL read `data/accounts/low-cost-rule.txt` by that path alone, with no listing and no pattern of `data/accounts/`, and SHALL read no other file there (decided in this spec's chat).
7. THE last task of this spec SHALL stop for the Walk and for the Hand_Check, and SHALL record "not run" for the Page until the Hand_Check is recorded.
8. THE name of each test of this spec SHALL carry the number of the Requirement and of the criterion that the test checks.
9. THE Walk SHALL be made first, on the Page that the Dev_Server serves, and THE Hand_Check SHALL be made after it.
10. THE System SHALL set no time limit for the first Answer in this spec, and no test of this spec SHALL check a time; `.kiro/steering/demo-path.md` sets the limit once the first screen exists.

### Requirement 15: Say once what "low-cost" means here, in Daniel's own words

**User Story:** As a caseworker, I want the page to say once what "low-cost" means here, so that I know on what rule the accounts are listed.

**Source:** decided in this spec's chat (Daniel's decision: the page calls every account it lists a low-cost account and says once what "low-cost" means here, from his rule). `.kiro/steering/demo-path.md`, step 6 and "Words". `.kiro/steering/tech.md`, "Data sources" (the rule is Daniel's; do not restate it).

#### Acceptance Criteria

1. WHEN the Page lists one or more Listed_Accounts, THE Page SHALL show the Rule_Text exactly once, with the list, under the Rule_Heading.
2. THE Page SHALL show the Rule_Text as the Rule_File holds it, character for character, without the line break at its end, and SHALL NOT retype, shorten, reword, reformat or translate it.
3. THE Page SHALL NOT show the Rule_Heading or the Rule_Text with a statement or with a message, that is, with an Answer that says that no account is nearby, with an Answer that says that the Postcode is not in the gazetteer, with the message of an invalid Postcode or an invalid Reach, or with the message of a saved file that cannot be read.
4. THE Page SHALL insert the Rule_Text into the Page as text and never as markup, and SHALL NOT turn any part of it into a link.
5. THE System SHALL NOT hold the words of the Rule_Text in any file of `src/`, `tests/` or `scripts/` or in `index.html`; the System reads them from the Rule_File on every load (decided in this spec's chat).
6. THE test suite SHALL test criteria 1 to 4 with a made-up Rule_Text, found in the Page's output exactly once with a list and not at all with a statement or with a message, and with a made-up Rule_Text that holds markup and a web address, which appears as text and holds no link.
7. THE test suite SHALL test criterion 2 with a made-up Rule_File text that ends in a line break and holds spaces, doubled spaces, a line break inside, and upper and lower case, and SHALL find the text without the final line break unchanged in the output.
8. THE test suite SHALL test criterion 5 by comparing each line of the Rule_File with every file of `src/`, `tests/` and `scripts/` and with `index.html`, and WHEN a file holds a line of the rule, THE test SHALL fail with a message that names that file and does not print the line; THE test SHALL write the Rule_Text into no output, and THE read of the Rule_File SHALL be the one that Requirement 14, criterion 6 allows (decided in this spec's chat).

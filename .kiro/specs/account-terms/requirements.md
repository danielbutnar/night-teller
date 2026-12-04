# Requirements Document

## Introduction

This spec adds one cell to the plain page and holds the page to its own voice. The cell is `page_says_meets_standards` of `data/accounts/accounts.csv`. Under each Listed_Account the Page shows it as the statement of the bank's own page, beside the address of the account's page and the date that page was read (both already shown as text, never as a link, by `plain-screen`). A second part adds tests on the built page that hold every sentence the System writes to the claims `.kiro/steering/product.md` allows.

The accounts are the rows of the Accounts_Table. The certified accounts list is not used. The dated notes at the top of `docs/research/acceptance.md` and `docs/research/tech.md` govern. Their requirement sentences 4 and 5 are read here for the rows of the table: sentence 4 (what an account's certification guarantees, in the certifier's own words, never "free") is read as Requirements 1, 2 and 5 of this spec; sentence 5 (a page that could not be read: say its terms were not read) is read as Requirement 3.

**What this spec changes in `plain-screen`.** `plain-screen` Requirement 3.10 keeps `page_says_meets_standards` off the page "until this spec", and its test of 3.12 looks for that cell and must not find it. Both change. The cell `legal_name_on_page` stays off the page. Requirement 9 of this spec lists the exact new wording of every `plain-screen` criterion that must change. The change goes first, then the tests, then the code. The first task of this spec applies these changes to plain-screen's files; the tests and the code come after it.

**What this spec extends and does not repeat.** Where `plain-screen` already holds a rule and a test (Requirement 3.7 and 3.8 on cells as the bank's words, Requirement 4 on empty cells, Requirement 5 on who may open, Requirement 6 on links, Requirement 11 on the Banned_Words and the naming rule), this spec extends that rule and its test to the new cell and the new text. It writes no second list of banned words and no second naming rule.

**Out of scope, left to later specs:** the designed screen (design, map, printable sheet), the bus trip, closed branches struck out, the refresh of the saved copies, publishing the page. The Page's existing facts and layout are unchanged except as Requirement 9 states.

**Status: partly run.** The Standards_Heading and the Standards_Cell were seen in a real browser on real data, for the Postcode 89169 with the Reach 10, in the Walk and the Hand_Check of 3 December 2026 (`docs/kiro/log.md`). The Terms_Not_Read_Text is still not run: no Unread_Row occurred on real data, so it was not seen in a browser on real data.

**Test set, measure and pass line.** The test set is made-up files (a made-up Accounts_Table, Register, Offices_Copy, Gazetteer_Copy, Trade_Names_Table and Rule_File, held in memory or written under a temporary path, never under `data/`), a made-up document, and the Page's modules and the Build's output in the temporary folder of the build test of `plain-screen` (Requirement 13.13), run by Vitest. The measure is the result of the named tests, one or more for each acceptance criterion that a test can check. The pass line is that `npm test` passes with every one of those tests. The Walk and the Hand_Check are reported and are not a gate of `npm test`. No test runs a browser (`plain-screen` Requirement 14.5 stands).

**Decided in this spec's chat.** The Standards_Heading words; the reading of an empty cell and of "no"; the Terms_Not_Read rule and its words; the exemption of the cells and the Rule_Text from the word test; the one exception to the naming rule; the static check of the built page; the Walk and the Hand_Check.

## Glossary

- **System**, **Page**, **Build**, **Build_Folder**, **Dev_Server**, **Walk**, **Hand_Check**, **Answer_Computation**, **Rule_File**, **Rule_Text**, **Rule_Heading**, **Low_Cost_Name**, **Disclaimer**, **Who_Heading**, **Empty_Cell**, **Empty_Cell_Text**, **Banned_Words**, **Shown_Cell**: as defined in `plain-screen`, with the Shown_Cell of this spec as Requirement 9 changes it.
- **Accounts_Table**, **Listed_Account**, **Answer**: as defined in `account-join` and `postcode-answer`.
- **Standards_Cell**: the cell `page_says_meets_standards` of the Accounts_Table row of a Listed_Account, taken by the row number of the Listed_Account.
- **Standards_Heading**: the words `Does the bank's page say this low-cost account meets the national account standards?`
- **Standards_Phrase**: the words `national account standards`, a name for a standard and not for the accounts that the Page lists.
- **Terms_Not_Read_Text**: the words `terms not read; see the bank's page`, as step 6 of `.kiro/steering/demo-path.md` gives them.
- **Terms_Cells**: the Shown_Cells `monthly_fee`, `fee_waived_how`, `opening_deposit`, `overdraft_rule`, `who_may_open_on_page` and the Standards_Cell.
- **Unread_Row**: a row of the Accounts_Table of a Listed_Account whose cell `page_address` or whose cell `date_read` is an Empty_Cell.
- **System_Text**: every sentence, label and heading that the System itself writes into the Page, that is, all text of the Page other than the Shown_Cells and the Rule_Text.
- **Built_Page**: `index.html` and the compiled modules that the Build writes into the temporary folder of the build test of `plain-screen` (Requirement 13.13), with the output of those modules for a made-up document.

## Requirements

### Requirement 1: Show the standards cell under each account

**User Story:** As a caseworker, I want to see what the bank's own page says about the national account standards for each account, so that I can read it to a person from the same entry as the fee.

**Source:** the brief of this spec. `docs/research/acceptance.md`, requirement 4, read for the rows of the Accounts_Table. `.kiro/steering/data-sources.md`, "The accounts table" (every cell is text in the page's own words; nothing is worked out from a cell).

#### Acceptance Criteria

1. WHEN the Page shows a Listed_Account that is not an Unread_Row, THE Page SHALL show the Standards_Cell under the Standards_Heading, in the same entry as the Shown_Cells `page_address` and `date_read`.
2. THE Page SHALL show the Standards_Heading exactly once for each Listed_Account that is not an Unread_Row, and SHALL write it exactly as the Glossary gives it.
3. THE Page SHALL show a Standards_Cell that is not an Empty_Cell as the Accounts_Table holds it, character for character, with no trimming, no case change and no translation.
4. THE Page SHALL NOT interpret the Standards_Cell: THE Page SHALL NOT turn "yes" or "no" into a symbol, a colour, a badge, a count, a sort key or a filter, and SHALL NOT leave out or reorder any Listed_Account because of the Standards_Cell.
5. THE Page SHALL NOT show the cell `legal_name_on_page` of any row.
6. THE test suite SHALL test criteria 1 to 5 on a made-up Accounts_Table in which each Standards_Cell holds a distinct made-up text, including "yes", "no", a text with leading and trailing spaces, doubled spaces and upper and lower case, and in which `legal_name_on_page` holds a made-up text that the test looks for in the Page's output and must not find.
7. THE test suite SHALL derive the expected entries from the made-up inputs by a calculation apart from the Page's, and SHALL NOT take an expected value from the Page's own output.

### Requirement 2: Show an empty standards cell as not stated, and read "no" as the table means it

**User Story:** As a caseworker, I want a blank cell to read as "not stated" and a "no" to read as "the page does not say so", so that neither is mistaken for a claim of the app.

**Source:** decided in this spec's chat. `plain-screen` Requirement 4. `.kiro/steering/data-sources.md`, "The accounts table".

#### Acceptance Criteria

1. IF the Standards_Cell of a Listed_Account that is not an Unread_Row is an Empty_Cell, including a cell that holds only whitespace, THEN THE Page SHALL show the Empty_Cell_Text under the Standards_Heading.
2. THE Page SHALL show the Empty_Cell_Text for no Standards_Cell that is not an Empty_Cell.
3. WHEN the Standards_Cell holds "no", THE Page SHALL show "no" under the Standards_Heading, as the table gives it, and SHALL write no sentence that says the account does not meet the standards.
4. THE Page SHALL NOT write any sentence that says or suggests that an account meets, or fails to meet, the national account standards; THE statement under the Standards_Heading SHALL be the bank's page's, as the table records it.
5. THE test suite SHALL test criteria 1 to 4 with a made-up Accounts_Table in which one Standards_Cell is empty, one holds only whitespace, one holds "no", one holds "yes", and one holds a text that contains the Empty_Cell_Text as part of a longer text.

### Requirement 3: Say "terms not read" for a row whose page the table does not record as read

**User Story:** As a caseworker, I want a row with no recorded page or no recorded date to say its terms were not read, so that an empty fee is never taken for no fee.

**Source:** decided in this spec's chat. `docs/research/acceptance.md`, requirement 5, read for the rows of the Accounts_Table: the table records that a page was read by `page_address` and `date_read`. `.kiro/steering/demo-path.md`, step 6.

#### Acceptance Criteria

1. WHEN the Page shows a Listed_Account that is an Unread_Row, THE Page SHALL show the Terms_Not_Read_Text exactly once for that row, in the place of the Terms_Cells and of their labels, including the Who_Heading and the Standards_Heading.
2. WHEN the Page shows an Unread_Row, THE Page SHALL show every other Shown_Cell of that row as `plain-screen` shows it, and SHALL show an Empty_Cell of `page_address` or `date_read` as the Empty_Cell_Text.
3. THE Page SHALL show the Terms_Not_Read_Text for no row that is not an Unread_Row.
4. THE Page SHALL write the Terms_Not_Read_Text exactly as the Glossary gives it, with no link.
5. THE Page SHALL NOT infer from an Unread_Row that a fee, a deposit or a rule does not exist, and SHALL NOT leave out or reorder an Unread_Row.
6. THE test suite SHALL test criteria 1 to 5 with made-up rows that each stand beside a normal row: one whose `page_address` is empty, one whose `date_read` is empty, one whose two cells are empty, and one whose cell holds only whitespace, in each case with distinct made-up texts in the Terms_Cells that the test looks for in the output and must not find for the Unread_Row, and must find for the normal row.
7. THE test suite SHALL NOT depend on any real row, because no real row of `data/accounts/accounts.csv` is an Unread_Row today, and SHALL read no file under `data/accounts/` other than as `plain-screen` Requirement 14.6 allows.

### Requirement 4: Keep every table cell as the bank's own words, whatever it says

**User Story:** As Daniel, I want a cell of the table shown as the bank's words under its heading, whatever it says, so that the page never edits or censors the bank's page.

**Source:** the brief of this spec. `plain-screen` Requirements 3.7 and 11.2, which this Requirement extends to the Standards_Cell.

#### Acceptance Criteria

1. THE Page SHALL show each Shown_Cell and the Standards_Cell under its own heading, as the Accounts_Table holds it, except the Terms_Cells of an Unread_Row, which Requirement 3 replaces with the Terms_Not_Read_Text, even when the cell holds a word of the Banned_Words, a web address, markup, or a sentence that says or suggests that a bank will accept a person.
2. THE Page SHALL NOT change, filter, refuse or flag a cell because of what it says.
3. THE Page SHALL insert the Standards_Cell into the Page as text and never as markup, so that a cell that holds an angle bracket or an ampersand appears as the characters it holds.
4. THE test suite SHALL test criteria 1 to 3 with a made-up Accounts_Table in which a cell of each Terms_Cell, in turn, holds each of: "free", "no fee", "no minimum", "certified", a made-up web address, a text with angle brackets and an ampersand, and the made-up sentence "you will be accepted", and SHALL find each unchanged in the output under its heading.

### Requirement 5: Hold the page's own words inside the claims the product allows

**User Story:** As Daniel, I want every word the page writes itself held to the "Never claimed" list, so that the new heading and the new text cannot slip a claim in.

**Source:** the brief of this spec. `.kiro/steering/product.md`, "Never claimed". `plain-screen` Requirement 11, which this Requirement extends and does not repeat.

#### Acceptance Criteria

1. THE System SHALL NOT use any of the Banned_Words of `plain-screen`, which include "free", "no fee", "no minimum" and "certified", in any System_Text, including the Standards_Heading and the Terms_Not_Read_Text.
2. THE word test of criterion 1 SHALL NOT scan the Shown_Cells, the Standards_Cell or the Rule_Text, as `plain-screen` Requirement 11.10 has it.
3. THE System SHALL NOT use the word "account" or "accounts" in any System_Text without "low-cost " before it, with one exception: the Standards_Phrase, which names a standard and not the accounts that the Page lists (decided in this spec's chat).
4. THE exception of criterion 3 SHALL cover the Standards_Phrase only, and no other use of "account" without "low-cost " before it.
5. THE test suite SHALL extend the existing word test and the existing naming test of `plain-screen` Requirements 11.9 and 11.12 to the Standards_Heading and the Terms_Not_Read_Text, for every kind of Answer and every message, and SHALL NOT write a second list of banned words or a second naming rule.
6. THE test suite SHALL show for criterion 3 that the Standards_Heading passes the naming test, AND that a made-up System_Text that holds the Standards_Phrase and, elsewhere in the same text, the word "account" with no "low-cost " before it still fails, AND that a made-up System_Text that holds only "national account" or "account standards" without the whole Standards_Phrase still fails.
7. THE test suite SHALL show that the same test fails on a made-up System_Text that holds each of the four words "free", "no fee", "no minimum", "certified".

### Requirement 6: Say nowhere that a bank will accept the person

**User Story:** As Daniel, I want no sentence of the page to suggest that a bank will accept the person, so that the page never decides who may open an account.

**Source:** the brief of this spec. `.kiro/steering/product.md`, "Never claimed". `plain-screen` Requirement 5.3 and 5.5, which this Requirement extends.

#### Acceptance Criteria

1. THE System SHALL NOT write any System_Text that says or suggests that a bank will accept the person who asks, that the person is eligible, that the person qualifies, or that the person should open a particular account.
2. THE Standards_Heading and the Terms_Not_Read_Text SHALL NOT say or suggest that the account is safe, approved, recommended or guaranteed.
3. THE test suite SHALL test criteria 1 and 2 on every System_Text for every kind of Answer and for every message, including the Standards_Heading and the Terms_Not_Read_Text, with the two lists of `plain-screen` and with no list of its own: FORBIDDEN_CLAIMS in `tests/page-view-model-banned.property.test.ts` (line 16) and the list `claims` in `tests/page-view-model.test.ts` (line 285); THE test suite SHALL add to FORBIDDEN_CLAIMS only the one word that criterion 2 names and neither list holds, "safe" ("guaranteed" is a Banned_Word already), and SHALL show that the check fails on a made-up System_Text that holds "safe".

### Requirement 7: Show no bank logo and no link that leads to a bank's site

**User Story:** As Daniel, I want the built page to hold no logo and no link to a bank, so that the page sends nobody to a bank and shows no bank's mark.

**Source:** the brief of this spec. `.kiro/steering/product.md`, "Never claimed" (no logos). `plain-screen` Requirement 6, which this Requirement extends to the Standards_Cell and to the built files.

#### Acceptance Criteria

1. THE Built_Page SHALL hold no anchor element other than the Agency_Link of `bus-reach` (the one anchor element allowed), no element with an `href` attribute other than that anchor's (the one `href` allowed), no image element, no element with a `src` or `action` attribute that names a scheme or a host, and no style that loads an address (changed 4 December 2026 by the spec `bus-reach`, Requirement 9). Changed 4 December 2026 by the spec `designed-screen` (Requirement 22, criteria 9 to 11): "no style that loads an address" allows the `@font-face` addresses under `data/fonts/`, relative and of the page's own origin; the two Google Maps addresses are allowed only in the Maps_Links_Module and the Built_Page's rendered output holds none; the one anchor and the one `href` stay the Agency_Link's; the Built_Page still holds no image element and no logo. The picture is inline SVG built by the app, and an inline `svg` element is not an image element, so the scan of the built modules allows an inline `svg` element and `url()` that holds only a fragment starting with `#`, and still refuses every other `url()`, every `.svg` file name and every image element.
2. THE Built_Page SHALL hold no logo: no image, no icon file, no `link` element for an icon, and no reference to an image file.
3. THE Page SHALL show the Standards_Cell as text, never as a link, even when the cell holds the form of a web address.
4. THE Page SHALL show the Disclaimer once, as `plain-screen` Requirement 7 has it, and nothing of this spec adds a second occurrence.
5. THE test suite SHALL test criteria 1 to 3 on the Built_Page for a made-up Accounts_Table whose Standards_Cell and other cells hold a web address, a text with angle brackets and an ampersand, and a text that looks like a script element, and SHALL search the Built_Page for anchors, `href` attributes, image elements, and any address that names a scheme or a host, and SHALL find no anchor and no `href` other than the Agency_Link of `bus-reach`, the one anchor element and the one `href` allowed (changed 4 December 2026 by the spec `bus-reach`, Requirement 9). The amendments of criterion 1 by `designed-screen` (4 December 2026, Requirement 22, criterion 11) apply to this scan: `@font-face` addresses under `data/fonts/` allowed; Google Maps addresses only in the Maps_Links_Module; an inline `svg` element and `url()` holding only a `#` fragment allowed in the built modules, every other `url()` and every `.svg` file name still refused.
6. THE test of criterion 5 SHALL run in `npm test` in every run and under no precondition.

### Requirement 8: Check the built page by reading it, with no browser

**User Story:** As Daniel, I want the checks of this spec to run on the files that the Build produces, so that the page that is served is the page that was checked.

**Source:** decided in this spec's chat. `plain-screen` Requirements 13.13 and 14.5.

#### Acceptance Criteria

1. THE test suite SHALL extend the build test of `plain-screen` (Requirement 13.13), which runs the Build into a temporary folder that the test passes in, so that the test reads `index.html` and the compiled modules of that folder as text and renders the Page with a made-up document, and SHALL run no second Build and SHALL NOT write to the Build_Folder of the repository.
2. THE test suite SHALL check on that Built_Page that the Standards_Heading and the Terms_Not_Read_Text are present in the output for a made-up Answer that lists a normal row and an Unread_Row, and that the checks of Requirements 5, 6 and 7 hold on it.
3. THE test suite SHALL run no browser and no headless browser, SHALL add no package, and SHALL make no network call.
4. THE name of each test of this spec SHALL carry the number of the Requirement and of the criterion that the test checks (`plain-screen` Requirement 14.8).
5. THE test suite SHALL write under `data/` nowhere, and SHALL NOT open the Keys_File.

### Requirement 9: Changes to plain-screen, made first

**User Story:** As Daniel, I want the changes to `plain-screen` listed in one place and made before the tests and the code, so that no code runs against a spec that still says the opposite.

**Source:** decided in this spec's chat. `.kiro/steering/spec-conventions.md`, "When the plan changes" (change the requirement first, then the design and tasks, then the code). The first task of this spec applies these changes to plain-screen's files; the tests and the code come after it.

#### Acceptance Criteria

1. THE change to the Glossary of `plain-screen` SHALL be: the definition of Shown_Cell reads "one of the cells `bank_name_on_page`, `account_name`, `monthly_fee`, `fee_waived_how`, `opening_deposit`, `overdraft_rule`, `page_says_meets_standards`, `who_may_open_on_page`, `page_address` and `date_read` of the Accounts_Table row of a Listed_Account, taken by the row number of the Listed_Account."
2. THE change to `plain-screen` Requirement 3.4 SHALL be: "WHEN the Page shows a Listed_Account, THE Page SHALL show the Shown_Cells `monthly_fee`, `fee_waived_how`, `opening_deposit`, `overdraft_rule`, `page_says_meets_standards` and `who_may_open_on_page`, each under a label that names its column in plain words; the label of `page_says_meets_standards` is the Standards_Heading of `account-terms`, and the label of `who_may_open_on_page` is the Who_Heading."
3. THE change to `plain-screen` Requirement 3.5 SHALL be: "WHEN the Page shows a Listed_Account, THE Page SHALL show the Shown_Cell `page_address` as the address of the account's page, and the Shown_Cell `date_read` as the date that page was read, in the same entry as the Shown_Cell `page_says_meets_standards`."
4. THE change to `plain-screen` Requirement 3.8 SHALL add `page_says_meets_standards` to the cells from which the Page computes nothing: "... the values of the cells `monthly_fee`, `opening_deposit`, `overdraft_rule` and `page_says_meets_standards`."
5. THE change to `plain-screen` Requirement 3.10 SHALL be: "THE Page SHALL NOT show the cell `legal_name_on_page` of any row."
6. THE change to `plain-screen` Requirement 3.12 SHALL be: "THE test suite SHALL test criteria 1 to 11 on a made-up Accounts_Table in which every Shown_Cell holds a distinct made-up text, and in which the cell `legal_name_on_page` holds a made-up text that the test then looks for in the Page's output and must not find."
7. THE change to `plain-screen` Requirement 4.1 SHALL read: "IF a Shown_Cell of a Listed_Account is an Empty_Cell, THEN THE Page SHALL show the Empty_Cell_Text in the place of that cell, under the label of that cell, except for a row to which Requirement 3 of `account-terms` applies."
8. THE change to `plain-screen` Requirement 4.5 SHALL be: "THE test suite SHALL test criteria 1 to 3 with a made-up Accounts_Table in which each Shown_Cell in turn, including `page_says_meets_standards`, is empty and in which one is whitespace only, and in which one cell holds a text that contains the Empty_Cell_Text as part of a longer text."
9. THE change to `plain-screen` Requirement 5.5 SHALL read: "... and SHALL test criterion 3 on the sentences that the System itself writes for every kind of Answer, including the Standards_Heading and the Terms_Not_Read_Text of `account-terms`."
10. THE change to `plain-screen` Requirement 6.7 SHALL add the Shown_Cell `page_says_meets_standards` to the cells that hold a web address, angle brackets with an ampersand, and a text that looks like a script element.
11. THE change to `plain-screen` Requirement 11.1 SHALL read: "THE Page SHALL NOT use any of the Banned_Words in any sentence, label or heading that the System itself writes, including the Standards_Heading and the Terms_Not_Read_Text of `account-terms`."
12. THE change to `plain-screen` Requirement 11.9 SHALL read, after its existing text: "... and SHALL include the Standards_Heading and the Terms_Not_Read_Text in the sentences, labels and headings that it checks, and SHALL test criterion 2 with a made-up Standards_Cell that holds words of the Banned_Words."
13. THE change to `plain-screen` Requirement 11.11 SHALL add, after its first sentence: "The one exception is the Standards_Phrase `national account standards` of the Standards_Heading, which names a standard and not the accounts that the Page lists."
14. THE change to `plain-screen` Requirement 11.12 SHALL add: "THE test SHALL show that the Standards_Heading passes, and that a System_Text that holds the Standards_Phrase and, elsewhere in the same text, the word 'account' with no 'low-cost' before it still fails."
15. THE change to the Introduction of `plain-screen` SHALL replace the sentence that leaves the column `page_says_meets_standards` to "the account-terms spec" with the statement that `account-terms` has added it, and SHALL leave its other out-of-scope items unchanged.
16. THE change to the design of `plain-screen` (`.kiro/specs/plain-screen/design.md`) SHALL be made in the same first task, as a dated note in each of three lines (date: 3 December 2026), in the way that the design of `postcode-answer` notes the change of its none-nearby statement, in the line itself, with the date and the name of the spec that changed it: line 148 (the comment on the view's type, which says the view never carries `page_says_meets_standards`) SHALL say that the view carries it since `account-terms` and never carries `legal_name_on_page`; line 420 (Property 3) SHALL no longer name the `pageSaysMeetsStandards` cell among the values that the view model must not hold, and line 544 (the test of Property 3) SHALL no longer generate a marker for that cell as a value to look for and not find.
17. Every criterion of `plain-screen` that criteria 1 to 15 do not name stays as it is, and so do its tests, except the tests that criteria 6, 8 and 18 name, and the tests that reach the terms cells of a ListedAccountView, which change only the path by which they reach those cells, never what they assert, and the two tests that take the two lists of claim words from `tests/page-words.ts` in place of holding them, word for word, the tests that take the Banned_Words list or the naming rule from `tests/page-words.ts` in place of holding them, word for word, the render-markup test, which takes its hostile-text generator from `tests/page-generators.ts` in place of holding it, word for word, and a check in `tests/page-naming.property.test.ts` that its label walk reaches all ten labels of a normal row.
18. THE tests of `plain-screen` that look for the cell `page_says_meets_standards` and must not find it SHALL be changed before the code, to look for it and find it, and SHALL fail until the code shows it; no test of `plain-screen` SHALL be weakened, skipped or deleted to pass (`.kiro/steering/working-agreement.md`, "Tests").
19. THE first task of this spec, which applies the changes of criteria 1 to 16 to the requirements and the design of `plain-screen` with the agent's file tool, SHALL be done before every other task; and for each later task, THE tests that the code of that task must pass, among them the changed tests of criteria 6, 8 and 18 that the task touches, SHALL be written and seen to fail before the code of that task is written; no test SHALL be weakened, skipped or deleted to pass.

### Requirement 10: Say "not run" until the Walk and the Hand_Check are recorded

**User Story:** As Daniel, I want the new cell called working only after it has been seen working, so that no claim runs ahead of the check.

**Source:** `.kiro/steering/working-agreement.md`, "Done means" and "Honesty". `plain-screen` Requirement 14, which this Requirement extends to the new cell.

#### Acceptance Criteria

1. THE System SHALL describe the Standards_Cell, the Standards_Heading and the Terms_Not_Read_Text of the Page, in every text it writes outside the tests, as "not run" until the Walk and the Hand_Check of this spec are both recorded.
2. THE Walk SHALL be made first, in a real browser through the playwright MCP server, on the Page that the Dev_Server serves, for the Postcode 89169 with the Reach 10, and SHALL save its report and a screenshot under `docs/kiro/evidence/`.
3. THE Hand_Check SHALL be made after the Walk, in a browser, outside Kiro and its tests, on the real saved files through the Dev_Server, for the Postcode 89169 with the Reach 10.
4. THE Walk and THE Hand_Check SHALL each be recorded in `docs/kiro/log.md` (the build log), because the Walk writes its report under `docs/kiro/evidence/` and changes no other file; the record SHALL name no bank, SHALL enumerate the values that the Standards_Cell shows on the Page, each with the count of Listed_Accounts that show it: "yes", "no", the Empty_Cell_Text ("not stated on the bank's page"), and "other text" for any other text, which the record counts and SHALL NOT copy into `docs/kiro/log.md`; an Unread_Row counts once as "terms not read" (the Terms_Not_Read_Text); and SHALL state what the Page showed: the Standards_Heading under each Listed_Account, the Standards_Cell as shown, the address of the account's page and the date read beside it, the absence of any link to a bank, and the absence of any bank logo.
5. THE Walk and THE Hand_Check SHALL name the step of `.kiro/steering/demo-path.md` that they cover: part of step 6.
6. THE Walk and THE Hand_Check SHALL NOT be a gate of `npm test`, and the test suite SHALL run no browser.
7. THE last task of this spec SHALL run `npm run accept`, record the result, and stop for the Walk and the Hand_Check; IF `npm run accept` says `keys file missing`, THEN THE System SHALL report it and change nothing.
8. THE System SHALL set no time limit for the Page in this spec, and no test of this spec SHALL check a time.

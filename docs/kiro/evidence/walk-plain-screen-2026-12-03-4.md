# Walk of the plain-screen page

- Address: http://127.0.0.1:5173/ (the only address opened; no link followed; no bank site opened)
- Step: typed 89169 in the postcode box and submitted it with the Enter key. The reach stayed at the value it showed at first, 10. Only this one answer was looked at.
- Date: 2026-12-03
- Calls of the playwright tools: 6 (navigate 1, snapshot 2, type 1, screenshot 1, close 1)
- Screenshot: docs/kiro/evidence/walk-plain-screen-2026-12-03-4.png (whole page)
- Spec read: .kiro/specs/plain-screen/requirements.md. Criteria that only a test, the build, the dev server or the source files can show (R1.7, R2.6-2.7, R3.12-3.13, 3.15, R4.5, R5.5, R6.7-6.8, R7.4, R8.6, R9.9, R10.6 and 10.8, R11.7-11.9 and 11.12, R12.8 and 12.10, R13.1-13.10 and 13.12-13.18, R14.5-14.10, R15.5-15.8) are not listed.
- The page does not show a Left_Out_Count, a page_says_meets_standards cell or a legal_name_on_page cell. I did not read the accounts table, so "character for character" cannot be checked from the page.

## Requirement 1
- 1.1 kept. One postcode box and one reach box, the list below them.
- 1.2 kept. A number box labelled "Reach (kilometres)".
- 1.3 kept. The reach box showed 10 on first load.
- 1.4 cannot be seen on this page. I did not change the reach.
- 1.5 kept for what is visible: no map, no image, no framework element. Which origin the modules load from cannot be seen.
- 1.6 kept. Labels "Postcode (five digits)" and "Reach (kilometres)".
- 1.8 kept. Enter in the postcode box showed the answer and the address stayed http://127.0.0.1:5173/. The button "Show low-cost accounts" was not tried.

## Requirement 2
- 2.1 to 2.5 cannot be seen on this page. The page shows 5 entries, ordered by distance 0.5, 0.6, 0.9, 2.2, 2.2. Whether they are the entries of the Answer cannot be seen.

## Requirement 3
- 3.1 kept. "the bank's name, from the bank's own website: Wells Fargo" and "the low-cost account's name: Clear Access Banking" (same pattern in all 5 entries).
- 3.2 kept. "Branch: 3433 S Maryland Pkwy, Las Vegas 89169".
- 3.3 kept. "Distance (km): 0.5" with one decimal in all 5 entries.
- 3.4 kept. Each entry has labelled lines "monthly fee", "how the fee is waived", "opening deposit", "overdraft rule", and "Who may open it, as the bank's page says".
- 3.5 kept. "the address of the low-cost account's page: https://www.wellsfargo.com/checking/clear-access-banking/" and "the date that page was read: 25 November 2026".
- 3.6 kept. Each label says "as the bank's own website says" (the who-may-open line carries the Who_Heading instead).
- 3.7 cannot be seen on this page. It needs a comparison with the table.
- 3.8 kept for what is visible. No sum, comparison or class of any fee, deposit or overdraft cell shows.
- 3.9 kept. "Each distance is a straight line from the centre of the postcode in the Census gazetteer to the branch." appears once, with the list. No walking, travel or door-to-door wording.
- 3.10 kept. No line for either cell.
- 3.11 kept. Only the address and the distance are shown for a branch.
- 3.14 kept. No count of left-out accounts and no untied or rejected row shows.

## Requirement 4
- 4.1 kept. "opening deposit, as the bank's own website says: not stated on the bank's page" (Wells Fargo, Citi, Bank of America) and "Who may open it, as the bank's page says: not stated on the bank's page" (Nevada State Bank).
- 4.2 kept for what is visible. Every other line holds a different text.
- 4.3 kept. No blank, dash, zero or "none" in place of a cell.
- 4.4 kept. No sentence on the page infers that a fee, deposit or rule does not exist.
- 4.6 cannot be seen on this page. A whitespace-only cell is not distinguishable here.

## Requirement 5
- 5.1 kept. Each entry has the line "Who may open it, as the bank's page says: ..." (5 of 5).
- 5.2 cannot be seen on this page.
- 5.3 kept. No sentence written by the page says or suggests that a bank will accept the person, or that the person is eligible or qualifies.
- 5.4 cannot be seen on this page. It needs a comparison with the table.

## Requirement 6
- 6.1 kept. The address shows as plain text. The accessibility snapshot lists no link and no element with a link role.
- 6.2 kept for anchors: none in the snapshot. Scripts, styles and frames loaded from outside the origin cannot be seen.
- 6.3 kept. No logo and no image of a bank.
- 6.4 kept. The five web addresses show as text, none as a link.
- 6.5 cannot be seen on this page. No cell held markup.
- 6.6 kept. "the address of the low-cost account's page".

## Requirement 7
- 7.1 kept. "This app is not endorsed by, sponsored by or affiliated with any bank it names." shown once, below the list.
- 7.2 kept. Shown as a paragraph with no link.
- 7.3 kept. Count on the page: 1.

## Requirement 8
- 8.1 kept. "FDIC register of institutions, read on 2026-11-28T09:46:17.646Z".
- 8.2 kept. "FDIC offices copy, read on 2026-12-02T15:17:44.321Z" and "Census gazetteer, read on 2026-12-02T15:17:54.483Z".
- 8.3 kept. "the date that page was read: 25 November 2026" in each entry.
- 8.4 cannot be seen on this page. The source of each date cannot be seen.
- 8.5 kept. Each source date is labelled with its source name.

## Requirement 9
- 9.1 to 9.6 and 9.10 cannot be seen on this page. Only a valid postcode and a valid reach were submitted.
- 9.7 kept for what is visible. No sentence the page writes says that no account exists. No "every" or "all banks".
- 9.8 cannot be seen on this page. The disclaimer showed with a list only; a statement case was not tried.

## Requirement 10
- 10.1 to 10.5 and 10.7 cannot be seen on this page. All saved files read, so no failure message showed.

## Requirement 11
- 11.1 kept. None of the Banned_Words in the labels, headings or sentences the page writes.
- 11.3 kept. No claim that anyone asked, that an office answered, or that distance is the reason for no account.
- 11.4 kept. No claim that the list is complete.
- 11.5 kept. No advice to open a particular account.
- 11.6 cannot be seen on this page. Where each number comes from cannot be seen.
- 11.11 kept. Labels say "low-cost account's name", "low-cost account's page"; the button says "Show low-cost accounts". No bare "account" in a label the page writes.

## Requirement 12
- 12.1 to 12.5, 12.7 and 12.9 cannot be seen on this page. Storage and network requests were not inspected.
- 12.6 kept. The address bar stayed http://127.0.0.1:5173/ with no postcode or reach in it.

## Requirement 13
- 13.11 and 13.15 cannot be seen on this page. The page was not opened as a file, and no path prefix was tried.

## Requirement 14
- 14.1 cannot be seen on this page. The page shows no "not run" text.

## Requirement 15
- 15.1 kept. The heading "What "low-cost" means here" is shown once and the rule text is shown once, with the list. Rule text: shown, 1 time. Its words are not copied here.
- 15.2 cannot be seen on this page. It needs a comparison with the rule file.
- 15.3 cannot be seen on this page. No statement or message case was tried.
- 15.4 kept. The rule shows as a paragraph of text with no link.

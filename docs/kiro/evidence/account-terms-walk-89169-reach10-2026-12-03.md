# Walk: account-terms, task 9 (3 December 2026)

Demo-path step covered: part of step 6.

## What was walked
- Real browser (playwright MCP server), page served by the already running Dev_Server at `http://127.0.0.1:5173/` (port from `scripts/dev-server.mjs`). I did not start the server, build, or run a fetch script.
- Postcode 89169, Reach 10 (the page's default and only unit, kilometres), button "Show low-cost accounts".
- Screenshot: `docs/kiro/evidence/account-terms-walk-89169-reach10-2026-12-03.png` (full page).
- Counts were taken by a script run in the page over the rendered list. No bank name is written here. I did not read `data/accounts/` or the keys file.

## Result
The page listed 5 Listed_Accounts (5 list items, one list).

Values shown by the Standards_Cell:

| Value | Listed_Accounts |
|---|---|
| yes | 3 |
| no | 2 |
| not stated on the bank's page | 0 |
| other text (counted, not copied) | 0 |
| terms not read (Unread_Row) | 0 |

Total 5.

Checks, on all 5 accounts:
- Standards_Heading shown exactly once under each Listed_Account: yes (5 of 5).
- Standards_Cell shown as in the table above, next to its heading, before the page address: yes (5 of 5).
- Address of the account's page shown as text, with the date read beside it: yes (5 of 5). All 5 addresses show as text starting `http`. All 5 dates read are the same: 25 November 2026.
- No link to a bank: yes. The page holds 0 anchors, 0 `href` attributes and 0 `onclick` attributes.
- No bank logo: yes. The page holds 0 `img`, `svg`, `picture`, `canvas`, `video`, icon `link` elements and 0 background-image styles.
- The disclaimer sentence ("not endorsed by, sponsored by or affiliated with any bank") appears once.

Not checked in this Walk: closed branches struck out, trips, and whether the cell values agree with what each bank's page says. I read no bank page.

## Status
- The Walk is not a gate of `npm test`.
- The Hand_Check (task 10) is still outstanding. Until it is recorded, the Standards_Cell, the Standards_Heading and the Terms_Not_Read_Text stay "not run". This report does not call the cell working.
- The Unread_Row path (Terms_Not_Read_Text) did not appear for this postcode and reach, so it was not seen on real data.

## Record for docs/kiro/log.md
Task 9 (Walk): 89169, reach 10, real browser on the Dev_Server: 5 accounts, Standards_Cell yes 3, no 2, not stated 0, other text 0, terms not read 0; heading, page address and date read shown on all 5, no link, no logo; evidence in `docs/kiro/evidence/account-terms-walk-89169-reach10-2026-12-03.{md,png}`; not an `npm test` gate, Hand_Check outstanding, cell stays "not run".

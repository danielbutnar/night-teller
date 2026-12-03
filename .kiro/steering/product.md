---
inclusion: always
---
# Product: Night Teller

Source: `docs/research/product.md` and `story.md`. Their dated notes govern. Reference only. Ask Daniel on any NOT DECIDED.

## Who it is for
US households with no bank account who say they cannot keep a minimum balance.
- 42.3 in 100 unbanked households give that reason. 23.3 in 100 give it as the main one (FDIC household survey, June 2023).
- They are often offline. The person at the keyboard is usually a relative or a caseworker.
- Nobody from either group has been asked. Two offices were e-mailed on 18 Nov 2026. No answer.
- The app may not claim that anyone wants it.

## The real case it settles
A place, not a person. The survey publishes no household.
The demonstration is Las Vegas, postcodes 89169 and 89115. Where nothing is in reach, the app says "none nearby" plainly.
Results come from the data and the app's own computation. None are written here. The research's Illinois cases came from the certified list and are dropped.

## What the user does on screen
1. Types a postcode or an address. Chooses on foot or by bus, and how many minutes.
2. Sees the accounts of Daniel's table with a living branch in reach: name, fee and opening deposit in the page's words, source (the bank's own website, with the address of the account's page shown as text, never as a link), date read, branch, trip, first departure.
3. Sees closed branches struck out, each with its FDIC date.
4. Prints the sheet.
The accounts are the rows of `data/accounts/accounts.csv`. The certified list is not used.

## What it must show to be believed
- Every account shown is a row of the table, with its source named as the bank's own website, the address of the account's page shown as text, never as a link, and the date read.
- Every figure on screen is computed by the app. None is typed in.
- The research's figures are provisional. Set them beside the app's own once.
- Figures measured with the certified list are the research's. Never show them as the app's.

## Hackathon category: Frankenstein
Sentence: several technologies are stitched into one application. The elements seem incompatible and seldom meet. The whole does what no part does alone.
- Stitched: Daniel's table, the FDIC register, a timetable, a router, a name matcher.
- Incompatible: a bank register and a bus timetable have no reason to meet.
- The whole: "this account, at this branch, by this bus, leaving at this time".
- The second clause rests on the bus trip. Without it the card fails. The video must show working steps: a mocked step counts as not done.

## Out of scope
- Opening an account, or any contact with a bank. Any bank page fetched by a program.
- The certified list, in any form.
- Any city but Las Vegas. Street maps (walks are the straight line times 1.3).
- Credit unions, until one is in the table. Then the NCUA file may come.
- A map screen: NOT DECIDED until the designed screen.
- A fee, minimum or what to bring, unless the bank's page says so. A bank whose page nobody has read: say so where that applies.
- Asking for an account, a payment or personal data. The app never does.

## Never claimed
- "No fee", "free" or "no minimum", unless the bank's page was read and says so.
- "Certified", "certified by" or "guaranteed" of an account, unless that page says so with its address beside it, shown as text, never as a link. No logos.
- Who may open an account, except in the page's own words under "Who may open it, as the bank's page says".
- That the bank will accept the person. Advice to open a particular account.
- That unbanked people asked for this, or that any office answered. Nothing from a reply before its sender agrees.
- "Every account" or "all banks". The join cannot tie a trade name the register lacks.
- "Better than AI", without the limits.
- Any bus figure the app did not compute. No "door to door".
- Any branch fact the FDIC register lacks.
- A count of listed accounts as a measure of accuracy.
- That the way Kiro was used goes beyond Kiro's own practice.
- That distance is the reason people have no account. A first-person quotation, as if from someone without an account or a car.

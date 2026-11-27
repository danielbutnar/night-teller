Research done before the build, outside Kiro, with Claude (Anthropic), 12 to 20 November 2026. Reference only: no code from it is in this repository.

Public copy. Left out, each place marked "[left out]": figures, counts and names that come from a certified accounts list whose terms do not allow publishing them; and everything read or computed from a transit timetable, left out because the agency's terms had not been read when this copy was made (the agency's name, its file's address and dates, and every route, stop, time and count of the one run on it).

The demonstration described in this page was the research's first proposal, in Rockford, Illinois. The entry's demonstration is in Las Vegas (the postcodes 89169 and 89115).

# Three minutes

> **Decided by Daniel, 18 November 2026 (question D9: "Yes, start now"; recorded at 15:01 Romanian time).** The entry does not use the certified accounts list. It takes each account from the bank's own website, read by Daniel himself, and keeps his own table: the institution, the account, the page's address, the fee and the opening deposit in the page's own figures, and the date read. Where this file speaks of reading the list, of the list's entries or of re-reading it on a schedule, read that table instead. The branch registers, the closed branches and the trip are unchanged. The first eight leads, from search results and not yet read by a person, are in `fallback/accounts-leads.md` (not in this repository); the reasons and the numbers are in `fallback/verdict.md` (not in this repository).

> **The list's terms (found 18 November 2026, recorded here at 13:33 Romanian time).** The certified accounts list at joinbankon.org may not be read by a program, copied, published, shown or built into a database without the prior written consent of its owner, the CFE Fund (`research/2026-11-18-bankon-terms.md`, which quotes the terms). No consent has been given. Until it is, or another allowed source is found, the entry must not read the list, hold a copy of it or show its entries. Where this file speaks of the list, it describes the design and not something that may be shipped.

**The event's rule, as a fact: what the video shows must be working, and a mocked step counts as not done.**

For card 4F, "The account you can reach", on real data, as the attack left it. The times are a proposal for the order of what is shown, not a measurement. Each line says whether what it shows has run in this lab.

| Seconds | On screen | Real data behind it | Has it run here? |
|---|---|---|---|
| 0 to 15 | One line: 42 in 100 households with no bank account say they cannot keep a minimum balance. Then a postcode box | The federal deposit insurer's household survey, June 2023 | The number is sourced; no screen exists |
| 15 to 35 | The postcode 61114 (Rockford, Illinois) is typed, and "by bus, thirty minutes" chosen | The Census gazetteer for the postcode's centre | The lookup ran; the choice of bus has not |
| 35 to 70 | [left out] certified accounts appear, nearest first: the bank, the account's name, the branch address | The certified list joined to the federal branch registers | **Yes.** These [left out] are the join's real answer for 61114 |
| 70 to 95 | Under each account: what its certification guarantees (no overdraft fee; a monthly fee of 5 dollars or less), and the bank's own terms where its page could be read | The certifier's standards; each bank's page | The standards were read. Terms were read from three of five banks' pages; two refused a script |
| 95 to 120 | [left out] branches are struck out, each with the date it closed | The federal register's record of branch closings since 2019 | **Yes.** These [left out] are the register's real closings within 10 km of 61114 |
| 120 to 155 | The bus trip to the nearest living branch is drawn: the stop, the route, the first departure | A transit agency's timetable and an earliest-arrival router | **The search has run once in the lab,** on a transit agency's timetable, and gives the stops, the route and the departure (`build-check/4F/trip_output.txt`). Drawing it has not been built |
| 155 to 170 | A second postcode, 60954 (Momence, Illinois): [left out], with the nearest one beyond | The same join | **Yes.** That is the join's real answer there |
| 170 to 180 | The sheet prints: the accounts, the branch, the trip, the date each source was read | The same | No |

## What the attack says a viewer would really see

- In a Las Vegas postcode: the [left out] largest banks, the same [left out] for [left out]. Choose the demonstration postcodes where the answer is not those [left out], and show one where it is, with the reason.
- Where the join names nothing ([left out]) the screen must still be worth a look. The Momence case is in the list above for that reason.
- Fee, minimum and "what to bring" have no source in the join. They come from each bank's page or they are not shown.

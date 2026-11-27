Research done before the build, outside Kiro, with Claude (Anthropic), 12 to 20 November 2026. Reference only: no code from it is in this repository.

Public copy. Left out, each place marked "[left out]": figures, counts and names that come from a certified accounts list whose terms do not allow publishing them; and everything read or computed from a transit timetable, left out because the agency's terms had not been read when this copy was made (the agency's name, its file's address and dates, and every route, stop, time and count of the one run on it).

# Acceptance: the measured edge as tests a Kiro spec can adopt

> **Decided by Daniel, 18 November 2026 (question D9: "Yes, start now"; recorded at 15:01 Romanian time).** The entry does not use the certified accounts list. It takes each account from the bank's own website, read by Daniel himself, and keeps his own table: the institution, the account, the page's address, the fee and the opening deposit in the page's own figures, and the date read. Where this file speaks of reading the list, of the list's entries or of re-reading it on a schedule, read that table instead. The branch registers, the closed branches and the trip are unchanged. The first eight leads, from search results and not yet read by a person, are in `fallback/accounts-leads.md` (not in this repository); the reasons and the numbers are in `fallback/verdict.md` (not in this repository).

> **The list's terms (found 18 November 2026, recorded here at 13:33 Romanian time).** The certified accounts list at joinbankon.org may not be read by a program, copied, published, shown or built into a database without the prior written consent of its owner, the CFE Fund (`research/2026-11-18-bankon-terms.md`, which quotes the terms). No consent has been given. Until it is, or another allowed source is found, the entry must not read the list, hold a copy of it or show its entries. Where this file speaks of the list, it describes the design and not something that may be shipped.

For card 4F, "The account you can reach". The numbers are this lab's and come from its scripts; the build must reach them again with its own code.

## The test that exists

- **Test set.** 30 postcode areas of Illinois drawn evenly by seed 20261125 (`work/e4/postcodes.json`; in this repository as `docs/research/postcodes-illinois.json`), and 30 of Nevada drawn in proportion to people by seed 20261137 (`work/deep_4/draw.json`; the draw is in this repository as `docs/research/postcodes-nevada.json`). Nevada was drawn after the join was finished.
- **Measure.** Right accounts a postcode, of at most five, each at a different institution. An account is right when it is an entry of the state's certified list, that entry is tied to an institution by a key made by a separate judge, and that institution has an open office within 10 km of the postcode's centre.
- **Baselines.** A language model with no tool; the same model with web search, at most two searches a postcode.

| State | The join | Model alone | Model with web search | Join minus model | Join minus model with search |
|---|---|---|---|---|---|
| Illinois | [left out] | [left out] | [left out] | [left out] | [left out] |
| Nevada | [left out] | [left out] | [left out] | [left out] | [left out] |

- [left out]
- **The misses:** `work/e4/misses.json` (not in this repository), `work/deep_4/misses.json` (not in this repository). The one that matters: a bank with 43 Nevada branches that the register holds under its parent's name.
- **One command for each:** `node scripts/e4_fetch.mjs && node scripts/e4_build.mjs && node scripts/e4_score.mjs`; `node scripts/deep_4_draw.mjs && node scripts/deep_4_fetch.mjs && node scripts/deep_4_build.mjs && node scripts/deep_4_score.mjs`.

## What the attack changed in how to read it

- "Right" means "on the certified list". A free account that is not certified counts as wrong. [left out]
- Nothing about the bus trip is in this test. The trip has its own run and its own checks, listed under the properties below.

## Requirements, in the form a Kiro spec uses

1. WHEN a postcode is entered THE system SHALL list at most five certified accounts, each at a different institution that has an open office within the chosen reach, nearest first.
2. WHEN no certified account has an open office within reach THE system SHALL say so and SHALL NOT list any account.
3. WHEN an account is listed THE system SHALL show the date the certified list and the register were read.
4. WHEN an account is listed THE system SHALL show what its certification guarantees in the certifier's own words, and SHALL NOT call the account free.
5. IF a bank's own page could not be read THEN THE system SHALL say that its terms were not read.
6. WHEN the federal register records a branch of a listed institution as closed within reach THE system SHALL show it struck out with its closing date and SHALL NOT offer it.
7. WHEN "by bus" is chosen THE system SHALL offer only branches that the timetable reaches within the chosen minutes, and SHALL show the stops, the route and the first departure.
8. WHERE a list entry cannot be tied to an institution THE system SHALL report it as untied and SHALL NOT guess.

## Properties a property-based test could hold the build to

- A closed branch is never offered.
- Adding a bus to the timetable never makes any arrival later.
- Every journey the router returns replays against the timetable: each ride is a trip of that day with those stops and times in that order, and each leg starts after the one before. [left out]
- A second calculator, written apart from the first, gives the same earliest arrival at every stop. [left out]
- A walk is never slower than the answer: if walking all the way is no slower than the bus, the answer is the walk.
- Widening the reach never removes an account from the answer.
- The answer for a postcode does not depend on the order of the list's entries or of the register's rows.
- Every listed account is an entry of the certified list for that state.
- Two entries of one institution never both appear in one answer.
- Matching is unchanged by case, punctuation and a legal tail such as "National Association".

Research done before the build, outside Kiro, with Claude (Anthropic), 12 to 20 November 2026. Reference only: no code from it is in this repository.

Public copy. Left out, each place marked "[left out]": figures, counts and names that come from a certified accounts list whose terms do not allow publishing them; and everything read or computed from a transit timetable, left out because the agency's terms had not been read when this copy was made (the agency's name, its file's address and dates, and every route, stop, time and count of the one run on it).

# Product (in the shape of a Kiro steering file)

> **Decided by Daniel, 18 November 2026 (question D9: "Yes, start now"; recorded at 15:01 Romanian time).** The entry does not use the certified accounts list. It takes each account from the bank's own website, read by Daniel himself, and keeps his own table: the institution, the account, the page's address, the fee and the opening deposit in the page's own figures, and the date read. Where this file speaks of reading the list, of the list's entries or of re-reading it on a schedule, read that table instead. The branch registers, the closed branches and the trip are unchanged. The first eight leads, from search results and not yet read by a person, are in `fallback/accounts-leads.md` (not in this repository); the reasons and the numbers are in `fallback/verdict.md` (not in this repository).

> **The list's terms (found 18 November 2026, recorded here at 13:33 Romanian time).** The certified accounts list at joinbankon.org may not be read by a program, copied, published, shown or built into a database without the prior written consent of its owner, the CFE Fund (`research/2026-11-18-bankon-terms.md`, which quotes the terms). No consent has been given. Until it is, or another allowed source is found, the entry must not read the list, hold a copy of it or show its entries. Where this file speaks of the list, it describes the design and not something that may be shipped.

For card 4F, "The account you can reach". Facts from the research, to be copied into the build's own steering; nothing here is built.

## Who it is for

Households in the United States with no bank account who say they cannot keep a minimum balance: 42.3 in 100 unbanked households give that reason, and 23.3 in 100 give it as their main one (the federal deposit insurer's household survey, June 2023). These households are often not online, so the person at the keyboard is usually a relative or a caseworker.

Nobody from either group has been asked. Two offices that run and certify these accounts were asked by e-mail on 18 November what people do today, and have not answered. The product may not claim that anyone wants it.

## The real case

A place, not a person: the source is a survey and publishes no household. Two cases that ran in the tests:

- **Rockford, Illinois, postcode 61114.** [left out] [left out] [left out]
- **Momence, Illinois, postcode 60954.** [left out] [left out], and the product has to say so plainly.

## What the viewer operates

1. Types a postcode or an address.
2. Chooses on foot or by bus, and how many minutes.
3. Sees the certified accounts whose institution has a living branch in reach: the account's name, what its certification guarantees, the branch, the trip and the first departure.
4. Sees the branches the federal register records as closed, struck out, each with its date.
5. Prints the sheet.

## What it must never say

- "No fee" or "free". The certification allows a monthly fee of 5 dollars or less (10 if it can be waived) and an opening deposit of 25 dollars or less; it forbids overdraft fees. Say what the certification says, and show each bank's own terms where its page could be read.
- That the bank will accept the person. A list of accounts does not open one.
- Anything about a branch that the federal register does not hold.

## The category, and its sentence clause by clause

**Frankenstein.** The lab's category judge passed the card with its bus trip. The attacker's reading is that without the trip it would fail the second clause. Since then the trip's router has run once on one city's real timetable (`build-check/4F/trip_output.txt`); the map that would show it has not been built.

| Clause | How the card meets it |
|---|---|
| Several technologies are stitched together into one application | A published list of certified accounts, two federal branch registers, public transit timetables, a router and a name matcher |
| The elements are seemingly incompatible: they seldom or never meet | A bank regulator's register and a bus timetable have no reason to meet. **This clause rests on the trip.** The list and the registers alone are one bank's accounts and the same bank's branches |
| The whole does something that none of its parts does alone | None of the parts says "this account, at this branch, by this bus, leaving at this time" |

## The event's rule, as a fact

What the video shows must be working, and a mocked step counts as not done.

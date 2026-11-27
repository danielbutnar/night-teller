Research done before the build, outside Kiro, with Claude (Anthropic), 12 to 20 November 2026. Reference only: no code from it is in this repository.

Public copy. Left out, each place marked "[left out]": figures, counts and names that come from a certified accounts list whose terms do not allow publishing them; and everything read or computed from a transit timetable, left out because the agency's terms had not been read when this copy was made (the agency's name, its file's address and dates, and every route, stop, time and count of the one run on it).

# Tech (in the shape of a Kiro steering file)

> **Decided by Daniel, 18 November 2026 (question D9: "Yes, start now"; recorded at 15:01 Romanian time).** The entry does not use the certified accounts list. It takes each account from the bank's own website, read by Daniel himself, and keeps his own table: the institution, the account, the page's address, the fee and the opening deposit in the page's own figures, and the date read. Where this file speaks of reading the list, of the list's entries or of re-reading it on a schedule, read that table instead. The branch registers, the closed branches and the trip are unchanged. The first eight leads, from search results and not yet read by a person, are in `fallback/accounts-leads.md` (not in this repository); the reasons and the numbers are in `fallback/verdict.md` (not in this repository).

> **The list's terms (found 18 November 2026, recorded here at 13:33 Romanian time).** The certified accounts list at joinbankon.org may not be read by a program, copied, published, shown or built into a database without the prior written consent of its owner, the CFE Fund (`research/2026-11-18-bankon-terms.md`, which quotes the terms). No consent has been given. Until it is, or another allowed source is found, the entry must not read the list, hold a copy of it or show its entries. Where this file speaks of the list, it describes the design and not something that may be shipped.

For card 4F, "The account you can reach". What ran in this lab is marked; everything else is a proposal.

## The outside technologies

| Part | What it is for | Has this lab run it? |
|---|---|---|
| The published list of certified low-cost accounts | Which named accounts are certified, by state | Yes: read for Illinois and Nevada |
| The federal deposit insurer's branch register | Which bank branches exist today and where; which closed and when | Yes: offices and closings read for both states |
| The credit-union regulator's quarterly branch file | Credit unions, which the bank register leaves out | Yes: June 2026 file read |
| The Census gazetteer of postcode areas | A starting point for a postcode | Yes |
| A matcher between the list's account names and the registers' institutions | The join: the two share no key | Yes: [left out] |
| Public transit timetables in the common open format, and an earliest-arrival router | "By bus within thirty minutes" as a fact | **Yes, once, on one agency's timetable** ([left out: the transit agency], which Daniel downloaded after reading the agency's terms): `build-check/4F/trip_output.txt`. Walks are straight lines times 1.3; no street map was used |
| Each bank's own page for the account | Fee, minimum, what to bring | Tried once on five: three readable, two refused a script |
| A map with the trip, and a printable sheet | What the viewer sees | No |

## What makes it hard

- **The join.** The list runs an institution's name and an account's name together; the registers hold legal names. The matcher uses the link's web domain first, then names.
- **Trade names.** The registers carry none. In Nevada one bank with 43 branches trades under a name the register does not hold, so the join cannot tie it. The build needs its own small table of trade names.
- **The trip.** Distance on a map says nothing to someone without a car. A real search over timetables is needed. One was written and run in the lab on 18 November (`build-check/4F/trip/`): [left out]. It is reference only: none of the lab's code goes into the entry.
- **Terms.** The certification is a cap, not the account's terms. Terms have to be read from each bank's page, and some pages refuse a script.

## The versions, each marked with whether its hardest step has run here

| Version | What the viewer sees | Hardest step | Run here? |
|---|---|---|---|
| Simplest | One city: certified accounts with a living branch, nearest first | The two joins | Yes (stage 3, two states) |
| Step 2 | Closed branches struck out with their dates | Tying a closing to a certified institution near a postcode | Yes (`build-check/4F/`) |
| Step 3 | "By bus within thirty minutes", with the trip | The router on a city's timetable | Yes, once: one city, one service day, straight-line walks |
| Most ambitious | Every city with open timetables, credit unions with their membership rules, places to pay in cash, terms re-read on a schedule | The router for any postcode | Yes, once, for one city: [left out]; the terms reader ran once on five entries |

## Each data source

| Source | Address | Terms | May a public repository hold it? | Read with no key? | Free and reachable until 29 January 2027? |
|---|---|---|---|---|---|
| The certified accounts list | https://joinbankon.org/accounts/ | **Read on 18 November 2026, and they forbid this use** (`research/2026-11-18-bankon-terms.md`): no automated reading, no copying or publishing beyond one copy for personal use, and no database built from it, without the owner's prior written consent. No consent has been given | **No.** Not the list, not a line of it and not a file made from it, until the owner consents in writing or another allowed source is found. **By decision D9 the entry does not use the list at all** | **It must not be read by a script.** The lab read it once by a plain request on 17 November 2026, before anyone had read the terms. That broke the lab's own rule and is not to be repeated; the lab's fetch helpers now refuse the site | Not confirmed. The page is one file whose own counts disagree with its lists ([left out]) |
| The bank branch register | https://api.fdic.gov/banks/locations, /institutions, /history | A federal agency's public data; its terms page was not read | Likely, as federal public data; not confirmed | Yes, on 17 and 18 November 2026; a request may carry `limit=10000` | Not confirmed |
| The credit-union branch file | https://ncua.gov/analysis/credit-union-corporate-call-report-data/quarterly-data | A federal agency's public data; no terms were asked on download | Likely; not confirmed | Yes: a zip of text tables, quarterly | Not confirmed; a new file comes each quarter |
| The postcode gazetteer | https://www2.census.gov/geo/docs/maps-data/data/gazetteer/ | Federal public data | Yes, by the usual reading; not confirmed | Yes. The Census count service is different: it asked for a key | Not confirmed |
| Transit timetables | Each agency's own page. Used so far: [left out: the transit agency], [left out] | **A developer licence. The lab could not read it** (the agency's pages answered a script with HTTP 403); Daniel read the terms and downloaded the file himself on 18 November | **Not known: ask Daniel what the terms he read say.** Until then the file stays out of any repository | Not tried by script for the file itself: the agency's two pages refused a script (HTTP 403). A person's browser works | The file's own dates run [left out] |
| Each bank's own account page: **the entry's source for which accounts, by decision D9** | Found bank by bank; the first eight leads are in `fallback/accounts-leads.md` (not in this repository) | Each bank's site has terms of its own, which the lab has not read. A person reading a public page and noting a fact with a link is ordinary use; no program reads these pages | No copy of any page. The repository holds Daniel's own table of facts, each with its link and the date read | **By a person only.** The lab's earlier probe by script (three of five pages answered, two refused) is not to be repeated | A bank may change its page at any time; the table carries the date read |

## What the app must keep by itself

- A table of trade names for banks the register holds under another name.
- The date each source was read, shown on every answer and every printed sheet.
- For each account whose page could not be read: a plain "terms not read; see the bank's page".

## What it costs to run

Nothing was priced. As designed it is a static site with a scheduled job that re-reads public files, with no paid service. The certified accounts list is not such a file: re-reading it on a schedule needs its owner's written consent. Whether the running app may use a paid service is Daniel's open question D2.

## The event's rule, as a fact

What the video shows must be working, and a mocked step counts as not done.

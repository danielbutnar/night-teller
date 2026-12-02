# Night Teller

A lookup tool built for households without a bank account or a car, matching low-cost bank accounts with branches reachable on foot or by public transit.

## Input

Provide a US ZIP code.

The included demo uses two Las Vegas ZIP codes: `89169` and `89115`.

## What It Shows

For the entered ZIP code, the tool outputs:

- **Reachable low-cost accounts:** Low-cost bank accounts offered at branches you can walk to or reach by bus.
- **Bank-stated details:** What each bank publishes on its own page for that account, with the page's address, shown as text, and the date the page was read.
- **Trip to the branch:** Which bus to take, or the walk to get there.
- **Closed branches:** Branches that have shut down appear ~~struck out~~.

## Data Sources

The tool joins four sources together:

- **Bank account table:** Account information compiled directly from each bank's own web pages.
- **Federal bank branch register:** Official listing of bank branches.
- **ZIP code gazetteer:** Geographic reference data for US ZIP codes.
- **City bus timetable:** Local bus schedule data for one city.

## Tests

The tests run with `npm test`, and the acceptance tests run with `npm run accept`.

## Sources and credits

- Postcode areas: U.S. Census Bureau, U.S. Gazetteer Files; for Nevada also the Census Bureau's 2010 relationship file of postcode areas to counties.
- Accounts: the facts were read by the author on each bank's own website, on the dates that `docs/kiro/data-terms.md`, section 6, gives. Banks are named in plain text only. This app is not endorsed by, sponsored by or affiliated with any bank it names.
- No bank's site is linked. Two banks' terms forbid linking to any part of their sites for a public purpose without written consent, so one rule holds for every bank: each fact names its source as the bank's own website, with the page's address as text and the date it was read.

Bus times are computed from the timetable data that the [Regional Transportation Commission of Southern Nevada (RTC)](https://www.rtcsnv.com/) provides for developers. This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.

The terms of every source, and the date each was read, are in `docs/kiro/data-terms.md`.

## Licences

The code is under the MIT licence. These files are not:

- `data/cache/fdic-institutions.json` and its note: the FDIC's register, as its API returned it. No page of the FDIC gives a licence for it (`docs/kiro/data-terms.md`, section 1).
- `docs/research/postcodes-nevada.json` and `docs/research/postcodes-illinois.json`: made from the Census Bureau's files. No licence is given, and the Census Bureau asks to be cited as the source (section 3).
- The captures of Kiro's window under `docs/kiro/evidence/` (pictures and recordings): no page giving Kiro's terms for such captures was read.

Each licence is the `license` field of the package's own `package.json` in `node_modules/`.

| Package | Version | Where listed | Licence |
|---|---|---|---|
| @types/node | 24.19.4 | package.json (devDependencies) | MIT |
| fast-check | 4.11.0 | package.json (devDependencies) | MIT |
| typescript | 7.0.2 | package.json (devDependencies) | Apache-2.0 |
| vitest | 5.1.2 | package.json (devDependencies) | MIT |
| @upstash/context7-mcp | not installed | .kiro/settings/mcp.json (context7, run by `npx -y`) | not read: not under `node_modules/` |

`@playwright/mcp` is in `.kiro/settings/mcp.json` but marked `"disabled": true`, so nothing starts it. It is not listed. Packages that these packages depend on are not listed.

Built outside Kiro: the research, done with Claude (Anthropic); its notes are in `docs/research/`. Kiro wrote all the code.

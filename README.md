# Night Teller

For a household with no bank account, Night Teller lists low-cost bank accounts at banks with an open branch near a postcode, and shows what each bank's own page says about each account.

The page: https://danielbutnar.github.io/night-teller/

## What it does today

Type a five-digit postcode and a reach in kilometres, then press "Show low-cost accounts". The page lists up to five low-cost accounts from the accounts table whose bank has an open full-service branch within that reach, nearest first. For each account it shows:

- the bank, the account's name, and the branch with its distance: a straight line from the centre of the postcode in the Census gazetteer to the branch;
- what the bank's own page says, in its own words: the monthly fee and how it is waived, the opening deposit, the overdraft rule, who may open it, and whether the page says the account meets the national account standards; where the page says nothing, "not stated on the bank's page";
- the address of the account's page, as text and never as a link, and the date it was read.

If nothing is in reach, the page says so plainly. It holds the branches of Nevada only. The demonstration postcodes are 89169 and 89115, in Las Vegas.

## Not built yet

- The trip to the branch, on foot or by bus, from the city's timetable.
- Closed branches, struck out with the date the register gives.
- The printed sheet.

## Data sources

- The accounts table, `data/accounts/accounts.csv`: each row holds what was read on that bank's own website, with the page's address and the date it was read.
- The FDIC's register of banks and their branches, from its public API, saved with its date under `data/cache/`.
- The U.S. Census Bureau's Gazetteer Files, for the centre of each postcode.

## How to run it

1. Clone the repository into a new folder.
2. `npm install`
3. `npm test` runs the tests; `npm run accept` runs the acceptance tests.
4. `npm run build`, then `npm run dev`, and open http://127.0.0.1:5173/. The page needs this local server; opening the file from disk does not work.

The app does not use a timetable yet. When the trip is built, it will need the bus timetable that the Regional Transportation Commission of Southern Nevada (RTC) publishes for developers. It is not in this repository: download it yourself from the RTC's [page for developers](https://www.rtcsnv.com/ways-to-travel/transit-services/for-developers/) and put it in `data/timetables/rtcsnv/`. It is never committed. This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.

## Sources and credits

- Postcode areas: U.S. Census Bureau, U.S. Gazetteer Files; for Nevada also the Census Bureau's 2010 relationship file of postcode areas to counties.
- Bank branches: the FDIC's BankFind register.
- Accounts: the facts were read by the author on each bank's own website, on the dates that `docs/kiro/data-terms.md`, section 6, gives. Banks are named in plain text only. This app is not endorsed by, sponsored by or affiliated with any bank it names.
- No bank's site is linked. Two banks' terms forbid linking to any part of their sites for a public purpose without written consent, so one rule holds for every bank: each fact names its source as the bank's own website, with the page's address as text and the date it was read.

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
| @playwright/mcp | not installed | .kiro/settings/mcp.json (playwright, run by `npx -y`) | not read: not under `node_modules/` |

Packages that these packages depend on are not listed.

## Images and sounds made with other tools

- The screenshots of the page among the walks in `docs/kiro/evidence/` were taken by the Playwright browser server, driven by Kiro.
- The other pictures and recordings in `docs/kiro/evidence/` are captures of Kiro's window, made with the Windows Snipping Tool (27 to 29 November 2026) and with a desktop screen-capture tool (2 December 2026).

Built with help from Claude.

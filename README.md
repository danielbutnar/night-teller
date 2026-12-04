# Night Teller

For a household with no bank account, Night Teller lists low-cost bank accounts at banks with an open branch near a postcode, and shows what each bank's own page says about each account.

The page: https://danielbutnar.github.io/night-teller/

## What it does today

Type a five-digit postcode and a reach in kilometres, then press "Show low-cost accounts". The page lists up to five low-cost accounts from the accounts table whose bank has an open full-service branch within that reach, nearest first. For each account it shows:

- the bank, the account's name, and the branch with its distance: a straight line from the centre of the postcode in the Census gazetteer to the branch;
- what the bank's own page says, in its own words: the monthly fee and how it is waived, the opening deposit, the overdraft rule, who may open it, and whether the page says the account meets the national account standards; where the page says nothing, "not stated on the bank's page";
- the address of the account's page, as text and never as a link, and the date it was read.

If nothing is in reach, the page says so plainly. It holds the branches of Nevada only. The demonstration postcodes are 89169 and 89115, in Las Vegas.

Below the accounts, the page shows the closed branches that the FDIC register's saved history records for the banks of the table within the reach. Each is struck out with its date and never offered as the branch of an account. The page gives their count and their count by year. Their listing has not yet been seen in a browser on the real saved files.

- **Choice of mode and minutes:** The page offers on foot or by bus, and 15, 30 or 45 minutes. It opens with by bus and 30 minutes. It offers only the branches whose computed trip fits the minutes, and shows the day and the time the trip leaves.
- **Trip to the branch:** The stops, the route, the headsign and the first departure of the trip, or the walk. The page reads them from `data/derived/trips.json` and computes none itself.

Status of the parts of the bus trip. Each marker stands alone.

- The trips computed by `npm run trips`: run on 2026-12-04, on the real timetable, as recorded in `docs/kiro/log.md`. Only that recorded run counts; a later run with no printed line on record is not a record.
- The trip on the page by bus and on foot: run on 2026-12-04. The page was seen showing trips from the real timetable in two browser walks and in a hand check, as recorded in `docs/kiro/log.md`.
- The agency's credit on the page (its name, its one link and its line): run on 2026-12-04. It was seen on the page with real trips in the same walks and hand check, as recorded in `docs/kiro/log.md`.
- The Trip_Report of `npm run accept`: run on 2026-12-04, on the real timetable, as recorded in `docs/kiro/log.md`.

The screen takes a postcode, shows the accounts of the table with a living branch in reach, and draws the picture from two saved files. Each part below carries a marker of its own, which says whether it has been seen working here on real data.

- **The city**: the night picture of the area, drawn by the app as plain SVG from the building file and the street file. Marker: not run.
- **The flat map**: the street map in night colours. Marker: not run.
- **The fallback**: the flat map takes the place of the city when the building file is missing or empty, or when the first drawing takes more than 3 seconds; the list, the trip and the sheet are the same. Marker: not run.
- **The Strip and the crosses**: the strip of years and the crosses of closed branches, which the screen reads from the saved closing records. Marker: not run.
- **The two Maps buttons**: "Directions" and "See the street" open a plain Google Maps address in a new tab. Marker: not run.
- **The sheet**: the printed sheet, through the browser's own print. Marker: not run.

## Not built yet

- The printed sheet.
- Any city but Las Vegas, and credit unions.
- The Walk of the screen (task 25) was not run before submission.
- Nothing in this list has been seen working here on real data.

## Data sources

- The accounts table, `data/accounts/accounts.csv`: each row holds what was read on that bank's own website, with the page's address and the date it was read.
- The FDIC's register of banks and their branches, from its public API, saved with its date under `data/cache/`.
- The U.S. Census Bureau's Gazetteer Files, for the centre of each postcode.

## How to run it

1. Clone the repository into a new folder.
2. `npm install`
3. `npm test` runs the tests; `npm run accept` runs the acceptance tests.
4. `npm run build`, then `npm run dev`, and open http://127.0.0.1:5173/. The page needs this local server; opening the file from disk does not work.
5. The street file and the building file are fetched once, outside Kiro, by the maintainer, after the address is read: `npm run fetch:streets` and `npm run fetch:buildings`. They write under `data/streets/` and `data/buildings/`. The font files are put under `data/fonts/` by the maintainer. Nothing is fetched while a visitor uses the app.
6. The bus trips are computed by `npm run trips` from a timetable that is never in this repository.

`npm run trips` computes the trips and writes them to `data/derived/trips.json`. It needs the Timetable_File in place where it runs: `data/timetables/rtcsnv/google_transit.zip`. The Timetable_File is never committed and never published, and no program of this repository downloads a timetable. Only the maintainer puts the file there. Where it is missing, the command stops and says so. The settings (the service day, the time and the reach) are in `data/trips-settings.json`.

The timetable is the one that the Regional Transportation Commission of Southern Nevada (RTC) publishes for developers. Download it yourself from the RTC's [page for developers](https://www.rtcsnv.com/ways-to-travel/transit-services/for-developers/). This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.

## Sources and credits

- Street file (streets and parks) and building file (outlines of buildings): [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Both files stay under the Open Database License.
- Postcode areas: U.S. Census Bureau, U.S. Gazetteer Files; for Nevada also the Census Bureau's 2010 relationship file of postcode areas to counties.
- Bank branches: the FDIC's BankFind register.
- Closed branches: the FDIC register's history of branch events for Nevada, saved under `data/cache/` (`fdic-closings.json`), read on the date that its note, `fdic-closings.note.json`, gives: 2026-12-04T09:57:29.097Z. The page shows what that saved copy holds and no more.
- Bus timetable: the Regional Transportation Commission of Southern Nevada (RTC), whose timetable for developers is read only by `npm run trips` and is never published. This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.
- Accounts: the facts were read by the author on each bank's own website, on the dates that `docs/kiro/data-terms.md`, section 6, gives. Banks are named in plain text only. This app is not endorsed by, sponsored by or affiliated with any bank it names.
- No bank's site is linked. Two banks' terms forbid linking to any part of their sites for a public purpose without written consent, so one rule holds for every bank: each fact names its source as the bank's own website, with the page's address as text and the date it was read.

The terms of every source, and the date each was read, are in `docs/kiro/data-terms.md`.

## Licences

The code is under the MIT licence. These files are not:

- `data/cache/fdic-institutions.json` and its note: the FDIC's register, as its API returned it. No page of the FDIC gives a licence for it (`docs/kiro/data-terms.md`, section 1).
- `docs/research/postcodes-nevada.json` and `docs/research/postcodes-illinois.json`: made from the Census Bureau's files. No licence is given, and the Census Bureau asks to be cited as the source (section 3).
- `data/streets/` and `data/buildings/`: OpenStreetMap data, under the Open Database License 1.0, not the MIT licence.
- `data/fonts/`: the Barlow files, under the SIL Open Font License 1.1, with the licence text and the copyright notice beside them.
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

Packages that these packages depend on are not listed. `@playwright/mcp` is in `.kiro/settings/mcp.json` and enabled; Kiro's IDE starts it for the browser walks, each call approved by hand.

## Images and sounds made with other tools

- The screenshots of the page among the walks in `docs/kiro/evidence/` were taken by the Playwright browser server, driven by Kiro.
- The other pictures and recordings in `docs/kiro/evidence/` are captures of Kiro's window, made with the Windows Snipping Tool (27 to 29 November 2026) and with a desktop screen-capture tool (2 December 2026).

Built outside Kiro: the research; its notes are in `docs/research/`. Kiro wrote all the code. Built with help from Claude.

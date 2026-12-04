# Tech: Night Teller

Source: `docs/research/tech.md`. Its dated notes govern. Reference only. Ask the maintainer on any NOT DECIDED.
## Stack and versions
- TypeScript on Node 24, exact patch versions pinned in `package.json` at install. Vitest for tests. fast-check for property tests. @types/node (Node's types for the type-check). No framework in the core: pure functions over saved files.
- The designed screen: one static screen in TypeScript with the browser's own elements and no interface framework. The picture is drawn by the app itself as plain SVG from local files: first a flat street map, which stays as the fallback, then a city at night drawn with a camera of the app's own. No 3D library, no scene engine, no map library, no tiles and no key. The sheet is printed through the browser's own print with a print stylesheet. The two buttons out are plain Google Maps addresses, which need no key. No package is added for it.
- No new dependency without asking. Source goes at the top level (for example `src/`). Update `structure.md`.

## Commands
- `npm install`, `npm run dev`, `npm run build`, `npm run check` (type-check).
- `npm test`, `npm run test:examples`, `npm run test:props`, `npm run accept`.
- `npm run trips` writes `data/derived/trips.json`.
- `npm run fetch:streets` and `npm run fetch:buildings` write the street and building files under `data/streets/` and `data/buildings/`. Only Daniel runs them, outside Kiro.
- `data/derived/` stays in `.gitignore` until the trip's spec. Then the maintainer lets that one file past.

## Data sources
| Source | Terms, in one line |
|---|---|
| `data/accounts/accounts.csv` | The maintainer's reading of each bank's page, with the page's address (shown as text, never as a link) and date. Never fetch or write it. |
| `data/accounts/trade-names.csv`, `low-cost-rule.txt` | The maintainer's trade-name map and inclusion rule. Never write them. Do not restate the rule. |
| FDIC `api.fdic.gov/banks/locations`, `/institutions`, `/history` | Federal public data. No key. Repository use likely allowed, not confirmed. |
| NCUA quarterly branch file | Not now. Only once a credit union is in the table. |
| Census ZIP gazetteer; `docs/research/postcodes-nevada.json` | Federal public data, no key (the Census count service needs one). The JSON is read-only reference: check each figure. |
| Las Vegas GTFS in `data/timetables/` | Licence only the maintainer accepts. Never commit, never public. Only Daniel downloads it. If absent, stop. Computed trips may be shown. |
| Street file: streets and parks around each demonstration postcode, one file in the repository (`data/streets/`) | Source: OpenStreetMap. Terms: Open Database License 1.0. Credit asked: "© OpenStreetMap contributors" on the map; the file stays under that licence and the README says so. Fetched once by a script that is run outside Kiro, after its address is read. Nothing is fetched while a visitor uses the app. |
| Building file: outlines of the buildings around each demonstration postcode, one file in the repository (`data/buildings/`) | Source: OpenStreetMap. Terms: Open Database License 1.0. Credit asked: "© OpenStreetMap contributors" on the picture; the file stays under that licence and the README says so. Fetched once by a script that is run outside Kiro, after its address is read, with a plain client name in the request header and no personal detail. Nothing is fetched while a visitor uses the app. |
| Font files: Barlow (400, 500, 600) and Barlow Semi Condensed (600), in the repository (`data/fonts/`) | Source: the fonts' own repository or Google Fonts, downloaded once. Terms: SIL Open Font License 1.1. Credit asked: the licence text and the copyright notice travel with the files; no credit on the page. Nothing is fetched while a visitor uses the app. |
| Bank websites; certified list (joinbankon.org) | Daniel alone reads bank pages. The list is forbidden: never read, copy or use. |

## Join and trip
- Join accounts to branches by institution. Match web domain first, then name. Trade names come from `trade-names.csv`.
- Walking distance is the straight line times 1.3, no street map. The street file is for the picture only: walks stay straight lines times 1.3. Bus trips come from an earliest-arrival search over the timetable.
- Write no fact about any one bank into code.

## What makes it hard
- The join: the register lacks trade names, and the two sources share no key.
- The trip: it needs a real timetable search, not map distance.
- Facts go stale: a bank may change its page at any time.

## Versions of the build
1. Simplest: accounts with a living branch, nearest first. 2. Closed branches struck out, with dates.
3. "By bus within thirty minutes", with the trip. 4. Most ambitious: more cities, credit unions, terms re-read on a schedule. Work aims at the most ambitious. Credit unions and other cities wait on the maintainer.

## What has run
- In the research, once: the registers, the join, the router on one agency's timetable.
- In the research, five bank pages by script: three read, two refused. Never repeat it.
- Map and printable sheet: not run. In this repository nothing has run. Say "not run" until seen working here on real data.

## What the app must keep by itself
- The trade-name table, and the address of each bank's page, shown as text and never as a link, beside its figures. Wherever banks are named, the app says once: "This app is not endorsed by, sponsored by or affiliated with any bank it names."
- The date each source was read, on every answer and printed sheet.
- For an account whose page was not read: "terms not read; see the bank's page".

## Hosting, cost, secrets
- GitHub Pages from this repository. A scheduled GitHub Actions workflow refreshes the federal files.
- Pages limits: 1 GB site, 10-minute deployments. Pages never publishes the timetable. Only computed trips go out.
- A schedule is switched off after 60 days without activity. So the app answers from its last complete copy, with that copy's date.
- Do not set the schedule on the full hour.
- It must run free of charge until 29 January 2027. No paid service. Ask first.
- No secret is ever written into the repository. Keys are read from the environment by name. Never print one.

## Process
- Notes go in `docs/kiro/`. Daniel makes every commit. A mocked step counts as not done.
- Tests in task lists are mandatory. New behavior goes into `requirements.md` before tasks.

# Structure

```
.kiro/steering/        Steering files (product, tech, structure)
data/accounts/         Hand-built account data
  accounts.csv         Bank account table, with source page address (shown as text, never as a link) and date read
  trade-names.csv      Trade name to legal name map
  low-cost-rule.txt    Rule for what counts as low-cost
data/cache/            Saved copies of federal files, which Daniel commits
  fdic-institutions.json, fdic-institutions.note.json
  fdic-offices.json, fdic-offices.note.json
  census-gazetteer.txt, census-gazetteer.note.json
data/streets/          Street and park files, one per demonstration postcode, with notes (OpenStreetMap; written by `scripts/fetch-streets.mjs`, run by Daniel)
data/buildings/        Building outline files, one per demonstration postcode, with notes (OpenStreetMap; written by `scripts/fetch-buildings.mjs`, run by Daniel)
data/fonts/            Barlow font files with their licence text and copyright notice (put in place by Daniel)
data/trips-settings.json  Settings of the trip computation
data/timetables/       The Las Vegas timetable, which only Daniel downloads; never committed, never published
data/derived/          Computed files; only `trips.json` is ever committed, outside the tasks
docs/research/         Reference pages made before the build, outside Kiro. Read, never edited.
  product.md, tech.md, decision.md, story.md, acceptance.md, core-step.md,
  three-minutes.md, kiro-surface.md, DATA-NOTE.md
  postcodes-illinois.json, postcodes-nevada.json
docs/kiro/             Notes on building with Kiro
  log.md, tuning.md, ledger.csv
  evidence/, experiments/, reviews/
src/                   Source (pure functions over saved files)
  accounts/            read-accounts-table.ts, trade-names-table.ts
  register/            read-register.ts
  join/                normalise-name.ts, domain.ts, join.ts
  accept/              key-checker.ts
  offices/             read-offices.ts
  gazetteer/           read-gazetteer.ts
  distance/            great-circle.ts
  answer/              answer.ts
  closings/            read-closings.ts, compute-closings.ts, view-model.ts, render.ts (the closed branches; no import of page/)
  page/                view-model.ts, request.ts, loading.ts, rule.ts, dom.ts (the page's code; built to `dist/` by `npm run build`)
                       screen-state.ts, screen-model.ts, screen-dom.ts, picture-host.ts, maps-links.ts, trips.ts (the designed screen)
                       closed.ts (the closed strip's model and the closed input of the screen)
  picture/             tokens.ts, measures.ts, geo.ts, rects.ts, picture-types.ts, files.ts, marks.ts, labels.ts, flat.ts, camera.ts,
                       grade.ts, streets.ts, buildings.ts, city.ts, fallback.ts (the picture: pure functions, no DOM)
  timetable/           zip.ts, calendar.ts, read-timetable.ts, search.ts, settings.ts, trips-build.ts, trips-file.ts
index.html             The page, at the root
tsconfig.page.json     Build settings of the page (`npm run build`)
dist/                  Output of `npm run build` (ignored by git)
scripts/               Scripts outside the core
  accept.mjs           Acceptance runner (`npm run accept`); the only code that opens the keys file
  fetch-register.mjs   Fetches the FDIC institutions file; run outside Kiro, after its address is read
  fetch-closings.mjs   Fetches the FDIC history file of Nevada branch events (`npm run fetch:closings`); run outside Kiro, after its address is read
  fetch-offices.mjs    Fetches the FDIC offices file (`npm run fetch:offices`); run outside Kiro, after its address is read
  fetch-gazetteer.mjs  Fetches the Census ZIP gazetteer (`npm run fetch:gazetteer`); run outside Kiro, after its address is read
  fetch-streets.mjs    Fetches the street and park file (`npm run fetch:streets`); only Daniel runs it
  fetch-buildings.mjs  Fetches the building outline file (`npm run fetch:buildings`); only Daniel runs it
  osm-fetch.mjs        Shared helpers of the two OpenStreetMap fetch scripts
  trips.mjs            Computes the trips (`npm run trips`); the only code that opens the timetable
  dev-server.mjs       Local server for the page (`npm run dev`)
  hooks/               Hook scripts and their `*.nodetest.mjs` tests
tests/                 Tests
  *.test.ts            Example tests (Vitest)
  *.property.test.ts   Property tests (fast-check, run by Vitest)
  acceptance/account-join/  Acceptance tests of the account-join spec, frozen once accepted
  acceptance/postcode-answer/  Acceptance test of the postcode-answer spec and run.mjs (the Postcode_Report), frozen once accepted
  acceptance/bus-reach/  Acceptance test of the bus-reach spec and run.mjs (the Trip_Report)
  answer-generators.ts Shared generators for the answer's property tests (not a test)
  page-fake-dom.ts     Made-up document for the page's tests (not a test)
  page-generators.ts   Shared generators for the page's property tests (not a test)
  page-words.ts        Shared word lists and naming rule for the page's tests (not a test)
  screen-closed-world.ts A made-up page with closings for the closed list's property tests (not a test)
  picture-generators.ts Shared generators for the picture's property tests (not a test)
  screen-*.test.ts, picture-*.test.ts, maps-links*.test.ts, fetch-osm*.test.ts, designed-screen-*.test.ts  Tests of the designed screen
  closings-*.test.ts, closings-*.property.test.ts  Tests of src/closings/ (spec: closed-branches); closings-generators.ts holds their shared generators (not a test)
  timetable-writer.ts  Writes made-up timetables for the trip tests (not a test)
  timetable-generators.ts Shared generators for the trip's property tests (not a test)
  reference-calculator.ts Slow second calculator for the trip's tests (not a test)
  replay.ts            Replays a trip for the trip's tests (not a test)
  fixtures/            Made-up files the tests read
  hooks/               Hook tests
accept-result.json     Written by the acceptance runner at the project root
README.md              User-facing description
```

## Rules
- The code's example tests and property tests stand under `tests/`, named `*.test.ts` and `*.property.test.ts`, and Vitest runs only `tests/**/*.test.ts`; `tests/acceptance/<spec>/` holds a spec's acceptance tests, frozen once accepted; the hook scripts' tests stand in `tests/hooks/` and as `scripts/hooks/*.nodetest.mjs`, and Node's own runner runs them; `npm test` runs both.
- Keep data in `data/`, research and process notes in `docs/`.
- Never edit `docs/research/`, by a tool or by a shell command, not even to correct errors. It is read-only reference. Read `docs/research/acceptance.md` for what counts as done.
- Before using any figure from the research notes, check it. Some are left out or superseded by later decisions (see the D9 note in `docs/research/tech.md`).

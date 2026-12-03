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
  page/                view-model.ts, request.ts, loading.ts, rule.ts, dom.ts (the page's code; built to `dist/` by `npm run build`)
index.html             The page, at the root
tsconfig.page.json     Build settings of the page (`npm run build`)
dist/                  Output of `npm run build` (ignored by git)
scripts/               Scripts outside the core
  accept.mjs           Acceptance runner (`npm run accept`); the only code that opens the keys file
  fetch-register.mjs   Fetches the FDIC institutions file; only Daniel runs it
  fetch-offices.mjs    Fetches the FDIC offices file (`npm run fetch:offices`); only Daniel runs it
  fetch-gazetteer.mjs  Fetches the Census ZIP gazetteer (`npm run fetch:gazetteer`); only Daniel runs it
  dev-server.mjs       Local server for the page (`npm run dev`)
  hooks/               Hook scripts and their `*.nodetest.mjs` tests
tests/                 Tests
  *.test.ts            Example tests (Vitest)
  *.property.test.ts   Property tests (fast-check, run by Vitest)
  acceptance/account-join/  Acceptance tests of the account-join spec, frozen once accepted
  acceptance/postcode-answer/  Acceptance test of the postcode-answer spec and run.mjs (the Postcode_Report), frozen once accepted
  answer-generators.ts Shared generators for the answer's property tests (not a test)
  page-fake-dom.ts     Made-up document for the page's tests (not a test)
  page-generators.ts   Shared generators for the page's property tests (not a test)
  page-words.ts        Shared word lists and naming rule for the page's tests (not a test)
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

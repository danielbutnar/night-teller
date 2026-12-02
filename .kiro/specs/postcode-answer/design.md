# Design Document

## Overview

This design covers the second piece of the app: given a Postcode and a Reach, list at most five accounts of `data/accounts/accounts.csv`, each at a different bank with an open full-service office within reach, nearest first — or say plainly that none is nearby, or that the Postcode is not in the Census gazetteer this app holds.

The System reuses the account-join code of `src/` exactly as it stands: `parseAccountsTable`, `parseTradeNamesTable`, `parseRegister`, `joinAccounts`, and the types `AccountRow`, `TradeNameLine`, `Institution`, `JoinResult`. None of those files change. This design adds:

1. **Two new readers of saved copies** — the FDIC branch-locations file (`fdic-offices.json`) and the Census gazetteer (`census-gazetteer.txt`) — pure functions of already-read text, following the shape of `read-register.ts`.
2. **A pure answer module** (`src/answer/`) that takes the Join's results, the offices, and a Postcode's Centre, and computes the Answer. No file access, no network, no keys.
3. **Two fetch scripts** (`scripts/fetch-offices.mjs`, `scripts/fetch-gazetteer.mjs`), each following the rules of `scripts/fetch-register.mjs`: output paths and the fetch function are parameters, pagination (where the source pages), a note file, no save on failure or refusal, and a check that a requested field is not empty in every record.
4. **The Postcode_Report**, a second, independent runner under `tests/acceptance/postcode-answer/`, chained after the existing runner in `package.json`'s `accept` script with `&&`. It never touches `scripts/accept.mjs`, `src/accept/key-checker.ts`, `accept-result.json`, or `tests/acceptance/account-join/`.

Everything new is reference data and glue; no bank's name or fact appears in source code (Requirement 9.4), and the existing name test of `account-join` (Requirement 9.5) is extended to also scan the new files under `src/` and `scripts/`.

### Facts to read before the code is written

**The field names and status codes of the FDIC locations service, and the exact shape of the Census gazetteer file, are not known and are not assumed anywhere below.** Every signature and parser below uses a clearly marked placeholder (`/* FIELD NAME TBD */`, `OPEN_FULL_SERVICE_CODE_TBD`, etc.) until Daniel allows the agent to read specific pages and these are replaced with the real names, at the start of the tasks phase, before any such code is written. This design does not open, and was not written from, any of the pages below.

Daniel is asked to allow each address separately, because `data-sources.md` requires the agent to ask before opening each one:

| # | Address | Facts to take from it, and only these |
|---|---|---|
| 1 | `https://api.fdic.gov/banks/docs/` | The field names for: an office's institution number (CERT-equivalent), the office's own number (`Office_Number`), the office's position (latitude/longitude field names), the office's address, the field that marks an office as open, the field that marks an office as full-service (and the exact code/value each uses), the field name for the state of the office (for the `STALP`-style filter to Nevada), and the service's paging parameter names and limit. |
| 2 | the field definitions `https://api.fdic.gov/banks/docs/` links on `api.fdic.gov` | The same list as row 1, wherever the docs page links out for the detail rather than stating it directly. |
| 3 | `https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html` | Whether the national ZCTA gazetteer file is offered as a flat text file or only inside a zip (Requirement 12.15 — this question is **open**, see Open points); the file's delimiter; whether it has a header row; the exact column names for a 5-digit postcode area code and for its latitude/longitude centroid (the research's `docs/research/postcodes-nevada.json` names these `INTPTLAT`/`INTPTLONG` for the **2010** vintage, but the current Census page may offer a different vintage with different column names — this must be confirmed, not assumed). |
| 4 | the pages `https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html` links on `census.gov` | Any page needed to resolve the above for the current gazetteer vintage. |
| 5 | the file named under `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/` | The exact download address `fetch-gazetteer.mjs` requests. |

The agent asks Daniel before opening each numbered address, one at a time, and records what was read and when in `docs/kiro/data-terms.md` (the existing convention for a source's terms and read date), once Daniel allows the tasks phase to proceed.

## Architecture

```mermaid
flowchart LR
    AT[accounts.csv] -->|read by Postcode_Report| PR[Postcode_Report\ntests/acceptance/postcode-answer/]
    TN[trade-names.csv] -->|read by Postcode_Report| PR
    RG[fdic-institutions.json\n+ .note.json] -->|read by Postcode_Report| PR
    OF[fdic-offices.json\n+ .note.json] -->|read by Postcode_Report| PR
    GZ[census-gazetteer.txt\n+ .note.json] -->|read by Postcode_Report| PR

    PR -->|rows, institutions, trade names| JOIN[joinAccounts\nsrc/join/join.ts\nunchanged]
    JOIN -->|Map row to JoinResult| PR
    PR -->|JoinResults, Offices, Postcode's Centre, Reach| ANS[computeAnswer\nsrc/answer/]
    ANS -->|Answer| PR

    FO[scripts/fetch-offices.mjs] -.->|writes, Daniel runs it| OF
    FG[scripts/fetch-gazetteer.mjs] -.->|writes, Daniel runs it| GZ
    FR[scripts/fetch-register.mjs\nunchanged] -.->|writes, Daniel runs it| RG

    PR -->|prints counts, defect check| LOG[docs/kiro/log.md\nread only]
```

The answer module never appears on an arrow to a file or to `keys.csv`. The two fetch scripts never run inside `npm test` or `npm run accept` (Requirements 11.12, 12.10); they are run by Daniel alone, exactly as `fetch-register.mjs` is.

### Why this shape

- **Reusing `joinAccounts` unchanged** keeps the account-join spec's acceptance folder and locked files untouched (Requirement 16.1, 16.8), and keeps "every listed account is a row the Join tied" true by the same construction as before (Requirement 5).
- **A pure `computeAnswer`** mirrors the Join's own design rationale: giving it no file access and no `keys`-shaped parameter makes "the answer never reads `keys.csv`" true by construction (Requirement 10.3), and the property tests check the behavioral half (same answer regardless of input order, Requirement 6.4).
- **Two readers parallel to `read-register.ts`**: same shape (parse text, throw naming the file on a missing/empty-across-all-records field), same "runner reads the file, module only parses text" split.
- **A second, independent acceptance runner** avoids touching the frozen `tests/acceptance/account-join/` and the locked `scripts/accept.mjs`, per the working agreement and Requirement 16.

## Components and Interfaces

Proposed file layout under `src/` (updating `structure.md` is a task, not done in this design):

```
src/
  accounts/            # unchanged (account-join)
  register/            # unchanged (account-join)
  join/                # unchanged (account-join)
  accept/              # unchanged (account-join)
  offices/
    read-offices.ts          # Requirements 4, 13: parse fdic-offices.json + .note.json
  gazetteer/
    read-gazetteer.ts        # Requirements 2, 13: parse census-gazetteer.txt + .note.json
  distance/
    great-circle.ts          # Requirement 3: haversine distance
  answer/
    answer.ts                 # Requirements 1, 5, 6, 7, 8, 9: computeAnswer, pure
scripts/
  fetch-offices.mjs           # Requirement 11
  fetch-gazetteer.mjs         # Requirement 12
tests/
  acceptance/
    postcode-answer/
      run.mjs                  # Requirement 14, 15, 16: the Postcode_Report's own runner script
```

### `read-offices.ts`

```ts
// Field names below are placeholders until Daniel allows the FDIC docs pages to be read
// (see "Facts to read before the code is written"). None is taken from memory.
export const OFFICES_FILE = 'data/cache/fdic-offices.json';
export const OFFICES_NOTE_FILE = 'data/cache/fdic-offices.note.json';

export interface Office {
  cert: number;                 // FIELD_NAME_TBD_CERT
  officeNumber: number;         // FIELD_NAME_TBD_OFFICE_NUMBER
  lat: number;                  // FIELD_NAME_TBD_LATITUDE
  lon: number;                  // FIELD_NAME_TBD_LONGITUDE
  address: string;              // FIELD_NAME_TBD_ADDRESS
  openFullService: boolean;     // derived from FIELD_NAME_TBD_SERVICE_TYPE / FIELD_NAME_TBD_STATUS
}

export interface OfficesReadResult {
  offices: Office[];
  leftOut: number;   // records missing position, CERT, or Office_Number; each counted once (Requirement 4.10)
}

export interface OfficesNote {
  requestedAt: string;
  recordsReceived: number;
}

export function parseOffices(json: string): OfficesReadResult;
// Throws, naming OFFICES_FILE, when json isn't valid JSON or isn't an array of
// objects carrying the fields above. A record missing the open/full-service field
// is not a parse failure; Requirement 4 governs which records count toward a
// Bank_Distance, so that filtering happens in src/answer/, not here (parallel to
// how read-register.ts drops CITY/STALP at its own boundary rather than leaving
// it for the Join to ignore).
// Throws, naming OFFICES_FILE, when a field this reader asks for is empty/null
// in every record of the whole file (Requirement 13.2), mirroring
// read-register.ts / fetch-register.mjs's assertNoEmptyField.

export function parseOfficesNote(json: string): OfficesNote;
// Throws, naming OFFICES_NOTE_FILE, on the same failures as parseRegisterNote.
```

A record lacking a position, a CERT, or an Office_Number is left out of `offices` and counted once in `leftOut`, whatever the number of those three fields it lacks (Requirement 4.10). A record lacking only the open/full-service marking is kept with `openFullService: false` if the field is present but doesn't match the open/full-service code, since Requirement 4 only asks that such an office never count toward a `Bank_Distance` — a record with no CITY/STALP fields analogue is not the same failure mode as a genuinely missing required field, so it is not left out by `parseOffices` itself; the Open_Full_Service_Office test in Requirement 4.9/4.10 only requires the three listed fields to drive `leftOut`.

### `read-gazetteer.ts`

```ts
// Column names and delimiter below are placeholders until Daniel allows the Census
// pages to be read (see "Facts to read before the code is written").
export const GAZETTEER_FILE = 'data/cache/census-gazetteer.txt';
export const GAZETTEER_NOTE_FILE = 'data/cache/census-gazetteer.note.json';

export interface GazetteerReadResult {
  centres: Map<string, { lat: number; lon: number }>;  // keyed by the 5-digit postcode, as text
  leftOut: number;        // rows whose postcode is not exactly 5 digits (Requirement 13.4)
}

export interface GazetteerNote {
  requestedAt: string;
  rowsReceived: number;
}

export function parseGazetteer(text: string): GazetteerReadResult;
// Throws, naming GAZETTEER_FILE, when a column this reader asks for
// (COLUMN_NAME_TBD_ZCTA, COLUMN_NAME_TBD_LAT, COLUMN_NAME_TBD_LON) is empty in
// every row (Requirement 13.2/12.8), or when the file has no header matching
// the expected column names.
// Throws, naming GAZETTEER_FILE, when the same 5-digit postcode appears on two
// or more kept rows (Requirement 13.5).
// A row whose postcode text is not exactly 5 digits is left out and counted in
// leftOut, not thrown on (Requirement 13.4); its value is still compared as text
// so a leading zero is kept (Requirement 2.6).

export function parseGazetteerNote(json: string): GazetteerNote;
```

The runner reads both files from disk and passes their text to these two pure parsers, exactly as `scripts/accept.mjs` does for the register.

### `great-circle.ts`

```ts
// Earth radius, as the design's own chosen constant (see Data Models for the value).
export const EARTH_RADIUS_KM = 6371;

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number;
// Haversine great-circle distance. Symmetric in a and b (Requirement 3.3); 0 when a equals b
// (Requirement 3.4). No factor applied (Requirement 3.2). Computed from position only,
// never from an address (Requirement 3.7).
```

### `answer.ts`

```ts
export interface Centre { lat: number; lon: number; }

export type RejectedRequest =
  | { kind: 'invalid-reach' }
  | { kind: 'invalid-postcode' };

export type Answer =
  | {
      kind: 'listed';
      listed: ListedAccount[];           // 1 to 5 entries, ascending Bank_Distance, distinct institutions
      sourceDates: SourceDates;
      leftOut: LeftOutCounts;
    }
  | {
      kind: 'none-nearby';
      statement: string;                 // proposed wording, see below
      sourceDates: SourceDates;
      leftOut: LeftOutCounts;
    }
  | {
      kind: 'postcode-not-in-gazetteer';
      statement: string;                 // proposed wording, see below
      gazetteerReadAt: string;
    };

export interface ListedAccount {
  row: number;
  cert: number;
  bankDistanceKm: number;
  nearestOffice: { officeNumber: number; address: string; lat: number; lon: number };
  bankNameOnPage: string;
  accountName: string;
  pageAddress: string;
  dateRead: string;
}

export interface SourceDates {
  registerReadAt: string;      // Register note's requestedAt
  officesReadAt: string;       // Offices_Copy note's requestedAt
  gazetteerReadAt: string;     // Gazetteer_Copy note's requestedAt
}

export interface LeftOutCounts {
  offices: number;       // Offices left out at parseOffices (Requirement 4.10)
  gazetteerRows: number; // Gazetteer rows left out at parseGazetteer (Requirement 13.4)
}

export function validateReach(reach: unknown): reach is number;
// true only for a finite number strictly greater than zero (Requirement 1.5, 1.6).

export function validatePostcodeText(text: string): boolean;
// true only when text is exactly five characters, each a digit 0-9, with no
// trimming or normalisation (Requirement 2.8).

export function computeAnswer(
  postcodeText: string,
  reach: number,
  gazetteer: GazetteerReadResult,
  joinResults: Map<number, JoinResult>,
  offices: Office[],
  rows: AccountRow[],
  sourceDates: SourceDates,
  leftOut: LeftOutCounts,
): Answer | RejectedRequest;
```

`computeAnswer` is pure: every input is an already-parsed value, never a file path. Internally:

1. Reject when `postcodeText` fails `validatePostcodeText` or `reach` fails `validateReach` (the postcode check runs first, since Requirement 2.5 and 1.6 are both IF-THEN criteria on the request and the design picks a fixed order so the two checks are deterministic together — see Open points).
2. Look up the Centre in `gazetteer.centres` by the exact five-character text. Missing → `postcode-not-in-gazetteer`, carrying `gazetteerReadAt` (Requirement 8.6).
3. Group `offices` by `cert`. For each Institution with at least one `openFullService` office, compute its `Nearest_Office`: the office with the smallest `distanceKm(centre, office)`, ties broken by the smaller `officeNumber` (Requirement 6.6).
4. Build the Candidate_Account for each Institution that has a Tied_Row: among the rows the Join tied to that Institution, the one with the lowest `row` number (Requirement 5.4, 5.5). An Institution with offices but no Tied_Row contributes no Listed_Account (Requirement 5 — the accounts table, not the register, decides what can be listed).
5. Keep only Candidate_Accounts whose Institution has a `Bank_Distance` (a Nearest_Office exists) within `reach` (Distance ≤ reach, unrounded — Requirement 3.5).
6. Sort by `(bankDistanceKm, cert)` ascending (Requirement 6.1, 6.2, 6.3) and take the first five (Requirement 1.1, 1.4).
7. Zero remaining after step 6, but the Postcode was found → `none-nearby` (Requirement 7.1).
8. Otherwise → `listed`.

### Fetch scripts

Both follow `scripts/fetch-register.mjs`'s shape exactly: a pure `buildUrl`/`fetchAll`/`saveCopy` set of exported functions, a fetch function injected as a parameter (never calling the global `fetch` except from `main`), one request in flight at a time, a `main()` guarded by the `import.meta.url` check, output paths as parameters defaulting to the real `data/cache/` paths, and a non-zero exit with a named reason on any refusal, error, or missing field.

```ts
// scripts/fetch-offices.mjs — Requirement 11
export const BASE_URL = 'https://api.fdic.gov/banks/locations';  // confirmed at the docs step
export const FIELDS = [/* CERT_FIELD_TBD, OFFICE_NUMBER_FIELD_TBD, LAT_FIELD_TBD, LON_FIELD_TBD, ADDRESS_FIELD_TBD, SERVICE_FIELD_TBD, STATE_FIELD_TBD */];
export function buildUrl(offset, limit): string;         // adds a Nevada state filter (Requirement 11.2)
export function parseAnswer(answer): { total: number; records: object[] };
export function assertNoEmptyField(records): void;       // Requirement 11.10
export async function fetchAll(fetchFn): Promise<{ records, total, urls }>;
export async function saveCopy(dir, result, now): Promise<Note>;  // Requirement 11.9, 11.11
// main(): resolves output paths from CLI/parameters (Requirement 11.14), else the real paths.
```

```ts
// scripts/fetch-gazetteer.mjs — Requirement 12
export const SOURCE_URL = 'ADDRESS_TBD_FROM_CENSUS_PAGE';  // confirmed at the docs step; Requirement 12.15 is open
export function parseAnswer(text): { rows: string[]; total: number };  // or a zip-aware variant; see Open points
export async function fetchAll(fetchFn): Promise<{ text, total, urls }>;
export async function saveCopy(dir, result, now): Promise<Note>;  // Requirement 12.7, 12.9
// main(): resolves output paths from parameters (Requirement 12.12), else the real paths.
```

Neither script is imported by, or runs inside, `npm test` or `npm run accept` (Requirements 11.12, 12.10); each has its own `*.test.ts` exercising it against a made-up fetch function and a temporary output path, parallel to `tests/fetch-register.test.ts`.

### The `.ts`-loading helper, reused unchanged

`tests/acceptance/postcode-answer/run.mjs` loads `scripts/ts-specifier-hook.mjs` first (an unconditional `import './ts-specifier-hook.mjs'` or, if ordering across two independent runners matters, a dynamic `await import(...)` before any `src/` import — the same pattern `scripts/accept.mjs` already uses), then loads every `src/` module it needs with `await import('../../../src/.../*.ts')`, never with a static import, exactly as `scripts/accept.mjs` does. `scripts/ts-specifier-hook.mjs` itself is not changed; registering the same resolve hook twice in one process (if `npm run accept` ever ran both runners in a single Node process) is harmless because `registerHooks` only adds a resolver, but in the chained `node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs` wiring (Requirement 16.7) the two scripts are separate Node processes, so this does not arise.

### `tests/acceptance/postcode-answer/run.mjs`

Responsibilities: read the Accounts_Table, the Trade_Names_Table, the Register and its note, the Offices_Copy and its note, the Gazetteer_Copy and its note, and `docs/research/postcodes-nevada.json`; call `joinAccounts` then, per Test_Postcode, `computeAnswer` with a Reach of 10; accumulate the two Report_Counts; read `docs/kiro/log.md` for the last Recorded_Run; print everything Requirement 14 and 15 ask for; always `process.exit(0)` (Requirement 15.7, 16.11), catching every error, including a rejected promise, inside one top-level `try`/`catch` that prints the error's message and still exits 0 (Requirement 16.12). It never opens `data/accounts/keys.csv` (Requirement 5.8/11.3/13 of this spec's own Requirement 9.11-style rule — concretely Requirement 9.11 and 11.11 — and the explicit Requirement 11, "SHALL NOT read the Keys_File"), and never writes `docs/kiro/log.md` or `accept-result.json`.

```json
// package.json, the only line this spec changes there:
"accept": "node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs"
```

This satisfies Requirement 16.7 and 16.13: `npm run accept`'s exit code is `scripts/accept.mjs`'s own, because `run.mjs` always exits 0 and `&&` only runs it after the first succeeds exit-code-wise within a shell — **but `&&` does not run the second command when the first exits non-zero**, so Requirement 16.9 ("if a check of account-join fails, `npm run accept` SHALL fail") holds structurally: a failing first command stops the chain with its own non-zero code, and `npm run accept`'s overall exit code is then that non-zero code, never the Postcode_Report's.

## Data Models

| Office field (real name TBD) | Used for |
|---|---|
| institution number | grouping offices by Institution (`cert`), matched to `Institution.cert` from the Register |
| office's own number | `Office_Number`, the Nearest_Office tie-break (Requirement 6.6) |
| position (lat/lon) | Distance |
| address | shown beside a Listed_Account's Nearest_Office (Requirement 9.3) |
| open/full-service marking | `Open_Full_Service_Office` filter (Requirement 4) |
| state | the Nevada-only request `fetch-offices.mjs` makes (Requirement 11.2); not carried into `Office` |

| Gazetteer column (real name TBD) | Used for |
|---|---|
| postcode area code | `Postcode`, compared as 5-digit text (Requirement 2.6) |
| latitude, longitude centroid | `Centre` |

**Earth radius**: this design fixes `EARTH_RADIUS_KM = 6371` (the IUGG mean radius, the common choice for a haversine distance at this precision). The great-circle test computes its expected distances with a second, independently written formula — the spherical law of cosines — using the *same* `EARTH_RADIUS_KM` constant; Requirement 3.6 asks for a separately written formula, not a separate radius, and using two different radii between the code and its test would make the test assert a different physical model rather than catch a bug in this one.

**Candidate_Account selection** reuses the account-join design's own pattern (lowest `row` per Institution among Tied_Rows) exactly as Requirement 5.4 states it; no new tie-break is invented.

**`SourceDates`** carries exactly the four dates Requirement 8 names: the Register's `requestedAt`, the Offices_Copy's note date, the Gazetteer_Copy's note date, and (per listed account) the row's own `date_read` — never a date the System computes or types (Requirement 8.5).

**Proposed wording** (marked proposed; Daniel may change it; it avoids the words Requirement 9.1 forbids):

- Invalid reach: `'the Reach must be a number greater than zero'` (fixed verbatim by Requirement 1.6).
- Invalid postcode: *proposed* — `"a five-digit postcode is needed"` (Requirement 2.5 only fixes the gist, not the exact sentence).
- None nearby: *proposed* — `"no account of the table has a branch within {reach} km of {postcode}, and this app holds the branches in Nevada only"` (Requirement 7.1, 7.2; avoids "every"/"all banks" per 7.4).
- Not in gazetteer: *proposed* — `"{postcode} is not in the Census gazetteer this app holds (read {gazetteerReadAt})"` (Requirement 2.2, 8.6).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties for the rules that must never break come first, per `spec-conventions.md`'s ordering (the account-join properties already cover the join itself and are not repeated here; Properties 1–3 below are the three of the six "for the answer" that are not already proven by the Join: a closed branch is out of scope for this spec — no closing-date field is read here — so that property does not yet apply; "every listed account is a row of the table" and "matching is unchanged by case/punctuation/legal tail" are inherited from the Join's own Properties 5 and 9 and are exercised again here only at the integration level, Property 9 below).

### Property 1: Widening the reach never removes an account (kept order / monotonic output)

*For any* accounts table, register, offices, gazetteer, Postcode and two Reaches r1 ≤ r2, every Listed_Account of the Answer for r1 SHALL also be a Listed_Account of the Answer for r2.

**Validates: Requirements 1.8**

### Property 2: The cap and the distinct-institution rule always hold (output inside bounds)

*For any* accounts table, register, offices, gazetteer, Postcode and Reach, the Answer's Listed_Accounts number at most five, and no two of them are tied to the same Institution.

**Validates: Requirements 1.1, 1.2, 1.7**

### Property 3: Listed order follows Bank_Distance, then CERT (kept order)

*For any* Answer with two or more Listed_Accounts, the list is sorted by ascending Bank_Distance, and when two entries have the same Bank_Distance, the one with the smaller CERT comes first.

**Validates: Requirements 1.3, 6.1, 6.2**

### Property 4: Confluence — order of rows, register, and offices never changes the Answer (conserved quantity)

*For any* accounts table, register, offices and gazetteer, and any permutation of the rows, the register's institutions, and the offices, computing the Answer for a fixed Postcode and Reach SHALL give the same result (same Listed_Accounts in the same order, or the same none-nearby/not-in-gazetteer statement).

**Validates: Requirements 6.4, 5.5, 6.6**

### Property 5: Idempotence — repeating the computation gives the same Answer (idempotent operation)

*For any* accounts table, register, offices, gazetteer, Postcode and Reach, computing the Answer twice from the same inputs SHALL give the same result both times.

**Validates: Requirements 6.5**

### Property 6: Distance is symmetric and zero at the same point (conserved quantity)

*For any* two positions a and b, `distanceKm(a, b)` equals `distanceKm(b, a)`, and `distanceKm(a, a)` equals zero.

**Validates: Requirements 3.3, 3.4**

### Property 7: Only open full-service offices ever count (output inside bounds / invariant)

*For any* set of offices in which some are not Open_Full_Service_Offices, removing those offices from the set SHALL NOT change any Institution's Bank_Distance or Nearest_Office, and adding an arbitrary non-open or non-full-service office to an Institution's offices SHALL NOT change the Answer.

**Validates: Requirements 4.1, 4.2, 4.8**

### Property 8: Left-out records are counted once, never used (output inside bounds)

*For any* Offices_Copy or Gazetteer_Copy record that lacks one or more of its required fields, the record contributes nothing to any Distance or Centre, and is counted exactly once in the relevant Left_Out_Count, regardless of how many required fields it lacks.

**Validates: Requirements 4.10, 13.4**

### Property 9: Every Listed_Account is a Tied_Row of the table, uniquely chosen (round trip / invariant, inherited from the Join)

*For any* accounts table, register, trade-names table, offices and gazetteer, every Listed_Account of an Answer corresponds to a row the Join tied (never Untied or rejected), and when an Institution has two or more Tied_Rows, the Listed_Account's row number is the lowest among them.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.6**

### Property 10: Exhaustiveness — exactly one of three outcomes (output inside bounds)

*For any* valid Postcode text and valid Reach, the Answer is exactly one of: a list of at least one Listed_Account, the none-nearby statement, or the not-in-gazetteer statement — never anything else, and never more than one at once.

**Validates: Requirements 7.5**

### Property 11: The Answer never depends on the keys file (conserved quantity, inherited from the Join's own Property 10)

*For any* accounts table, register, offices and gazetteer, the Answer SHALL be identical whether or not a keys file exists or what it contains, because `computeAnswer`'s inputs never include one.

**Validates: Requirements 10.3**

### Property 12: The Postcode_Report's counts do not depend on postcode order (conserved quantity)

*For any* list of Test_Postcodes, computing the Report_Counts over the list in any order SHALL give the same two counts.

**Validates: Requirements 14.12**

## Error Handling

| Condition | Handling | Requirement |
|---|---|---|
| Reach not finite, zero, or negative | `computeAnswer` returns `{ kind: 'invalid-reach' }`; caller reports `'the Reach must be a number greater than zero'` | 1.6 |
| Postcode text not exactly five digits | `computeAnswer` returns `{ kind: 'invalid-postcode' }` | 2.5, 2.8 |
| Postcode not in Gazetteer_Copy | `Answer.kind === 'postcode-not-in-gazetteer'`, no account listed | 2.2 |
| Offices_Copy / its note missing or unreadable | Runner (report or future screen) fails the run, names `data/cache/fdic-offices.json` / `.note.json` | 10.4, 10.5 |
| Gazetteer_Copy / its note missing or unreadable | Runner fails the run, names `data/cache/census-gazetteer.txt` / `.note.json` | 10.6, 10.7 |
| Office lacking position, CERT, or Office_Number | Left out of every Bank_Distance, counted once in `leftOut.offices` | 4.5–4.7, 4.10 |
| Gazetteer row with a non-5-digit postcode | Left out, counted once in `leftOut.gazetteerRows` | 13.4 |
| Gazetteer lists one postcode twice | Reader throws, names the postcode | 13.5 |
| No Candidate_Account within Reach, Postcode found | `Answer.kind === 'none-nearby'` | 7.1 |
| Fetch script refused or errored mid-download | Script stops, prints why, saves nothing, exits non-zero | 11.8, 11.11, 12.6, 12.9 |
| A field the fetch script asks for is empty in every record/row | Script fails, names the field | 11.10, 12.8 |
| Postcode_Report: Offices/Gazetteer copy or a note missing | Prints which file is missing, prints no Report_Count, exits 0 | 15.11 |
| Postcode_Report: Log_File missing/unreadable | Prints "baseline could not be read", no defect, exits 0 | 15.10 |
| Postcode_Report: any other unexpected error, including a rejected promise | Caught at the top level, message printed, exits 0 | 16.12 |
| A Report_Count falls versus the last Recorded_Run, no Change_Line | Printed as a defect (never fails the exit code) | 15.3 |
| A Report_Count falls, a Change_Line exists | Printed as excused, not a defect | 15.4, 15.15 |

## Testing Strategy

**Unit/example tests** (`tests/*.test.ts`):
- `read-offices.ts`: well-formed records, a record missing position/CERT/Office_Number (each alone and combined — `leftOut` still counts once), a field empty across every record (throws, names it), invalid JSON (throws, names the file).
- `read-gazetteer.ts`: well-formed rows, a non-5-digit postcode row (left out, counted), a duplicate postcode (throws, names it), a column empty across every row (throws, names it).
- `great-circle.ts`: a small table of known coordinate pairs and their real-world distances (e.g. two coordinates a known number of km apart), checked against the law-of-cosines test helper described below — not asserted against the function's own output.
- `answer.ts`: one example per `computeAnswer` branch — invalid reach, invalid postcode, postcode not in gazetteer, none-nearby (no Candidate_Account in reach), a straightforward listed answer, more than five qualifying Institutions (only five listed), two Institutions equidistant (CERT tie-break), an Office with no full-service mark (never counted), a row whose Institution has no office at all.
- `fetch-offices.mjs` / `fetch-gazetteer.mjs`: pagination/whole-file download with a made-up fetch function, a mid-download refusal (nothing saved), a field/column empty everywhere (fails, names it), output paths taken as parameters and never written under `data/cache/` by a test — parallel to `tests/fetch-register.test.ts`.
- `run.mjs` (the Postcode_Report): missing Offices/Gazetteer copy, missing/unreadable Log_File, a Recorded_Run embedded inside a markdown table row, a Change_Line naming only one of two falling counts (excuses both per Requirement 15.15), an internal rejection that the top-level catch still turns into exit code 0.
- `package.json` text check: the `accept` script string is exactly `node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs` (Requirement 16.7, 16.10).
- Name test (reusing the pattern of `tests/source-hygiene.test.ts`, extended to also scan the new files): no cell of `accounts.csv`/`trade-names.csv` appears in the new `src/`/`scripts/` files either (Requirement 9.5).

**Property tests** (`tests/*.property.test.ts`, fast-check, ≥100 iterations each, ≥1,000 for Properties 1–4 per the design's "rules that must never break first" ordering and `testing.md`'s rule for properties listed first):

Each test is tagged `Feature: postcode-answer, Property N: <title>` and the requirements it validates, per `testing.md`.

- Property 1 (monotonic reach) and Property 2 (cap/distinct) and Property 3 (order) and Property 4 (confluence): generated accounts tables, registers, offices and gazetteers, drawing institution names/web addresses the same way `account-join`'s properties do — but generated data here, since this spec's offices/gazetteer have no real saved copy until Daniel runs the fetch scripts; the integration test below covers the real data once it exists.
- Property 5 (idempotence), Property 6 (distance symmetry/zero), Property 7 (open-full-service filter), Property 8 (left-out counting), Property 10 (exhaustiveness), Property 11 (no keys dependency), Property 12 (postcode-order independence of the report's counts): generated inputs, ≥100 iterations.
- Property 9 (every Listed_Account is a uniquely-chosen Tied_Row): generated accounts tables and registers, reusing the Join directly (not re-implementing it), ≥100 iterations.

**Integration test** (run once, not as a property, parallel to `account-join`'s Requirement 6.5 integration test): once Daniel has committed the real `fdic-offices.json`/`.note.json` and `census-gazetteer.txt`/`.note.json`, a single test computes `computeAnswer` for a handful of real Nevada postcodes against the real saved copies and the real accounts table, and asserts only that it completes and returns one of the three Answer kinds for each — no count from this test is asserted against a number written anywhere, per `testing.md`'s rule against asserting on output copied from the code.

**The Postcode_Report itself** is not property-tested (it is a reporting script with file-reading side effects); it is covered by the example tests above plus the real, once-per-`npm run accept` run described in Requirement 14, which prints but never gates on its counts.

**What is explicitly not covered by PBT**: the fetch scripts' network-shaped behavior (pagination mechanics, refusal handling) are integration-style example tests against a made-up fetch function, not properties, mirroring `tests/fetch-register.test.ts`; the Postcode_Report's log-parsing and exit-code-zero guarantee are example tests over concrete log files, since "always exit 0" and "parse this one log format" are not usefully randomized.

## Open points

These are left open on purpose; the requirements are silent on each, and this design does not decide them silently:

1. **Whether the Census national ZCTA gazetteer file is offered as plain text or only inside a zip** (Requirement 12.15). If it is zip-only, `fetch-gazetteer.mjs` cannot be written until Daniel is told so and agrees to (or refuses) adding an unzip dependency — no package is added without his yes, per `tech.md`.
2. **The FDIC locations service's exact field names and codes** for CERT, Office_Number, position, address, and the open/full-service marking, and its paging parameter names and limit — placeholders only, pending Daniel's permission to read `https://api.fdic.gov/banks/docs/` and the pages it links.
3. **The Census gazetteer's exact column names, delimiter, and header presence** for the current vintage — placeholders only, pending Daniel's permission to read the Census pages named above. (The research's `postcodes-nevada.json` used `INTPTLAT`/`INTPTLONG` from the **2010** gazetteer; the current national file's vintage and column names are not assumed to match.)
4. **Whether a duplicate Office_Number within one Institution (two offices sharing the same Office_Number, not the same position) is an error, a left-out record, or an allowed tie-break collision.** Requirement 6.6 only says the Nearest_Office tie-break uses the smaller Office_Number; it does not say what happens when two offices of the same Institution share both the same smallest Distance and the same Office_Number. This design leaves that case undefined (either office may be picked; nothing downstream distinguishes them, since `nearestOffice` is just shown, not used as a key) until Daniel decides whether it should instead be treated as a data fault.
5. **The exact wording of the none-nearby, invalid-postcode, and not-in-gazetteer statements** beyond the one sentence Requirement 1.6 fixes verbatim. The wordings above are proposed and may be changed at the tasks/implementation step without a design change, provided they keep avoiding the words Requirement 9.1 forbids.
6. **The order of the two request-validation checks** (invalid Reach vs. invalid postcode text) when both are invalid at once. The requirements state each as an independent IF-THEN with no stated precedence; this design picks "postcode text checked first" only so the behavior is deterministic, not because a requirement demands that order.
7. **Whether `run.mjs` loads `ts-specifier-hook.mjs` via a bare import or via the dynamic-import pattern** `scripts/accept.mjs` uses — functionally equivalent since the two runners are separate Node processes under the `&&` chain; left as a task-time implementation choice.
8. **The precise output format of the Answer when a later screen/CLI renders it** (plain text, JSON, etc.) is out of scope for this spec, which only defines the `Answer` data shape; Requirement 16's own report prints only counts and dates, not a rendered Answer.

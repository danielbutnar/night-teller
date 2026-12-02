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

**The FDIC locations service's field names, paging, status codes and state filter have been read, and Daniel has decided the open points about them (decisions A to F below). The file address and the column names of the Census gazetteer file have not been read, and are not assumed anywhere below.** Every signature and parser below uses a clearly marked placeholder (`COLUMN_NAME_TBD_*`, `ADDRESS_TBD_FROM_CENSUS_PAGE`) for what is still unknown. The address is taken from the file's link on the Census page after Daniel allows opening that page again. The column names are taken from the header line of the saved file after Daniel's first download, never from memory (see "Order of work").

#### Offices: facts READ

Source of every name in this list: the page `https://api.fdic.gov/banks/docs/location_properties.yaml` (the file linked as "Location API Definitions (YAML format)" on `https://api.fdic.gov/banks/docs/`), read by the agent with Daniel's permission. Names are verbatim from that page; no other field is used.

| Name | Type | The page's description | Used for |
|---|---|---|---|
| `CERT` | string | "FDIC Certificate #": unique number assigned by the FDIC to identify institutions | The institution's register number |
| `LATITUDE` | number | "The latitude of the physical address." | The office's position |
| `LONGITUDE` | number | "The longitude of the physical address." | The office's position |
| `ADDRESS` | string | "Street Address": the street address in which an institution or branch office is physically located | Part of the address shown beside a Nearest_Office (decision E) |
| `CITY` | string | (named in the file) | Part of the address shown beside a Nearest_Office (decision E) |
| `ZIP` | string | first three, four or five digits of the postal code | Part of the address shown beside a Nearest_Office (decision E) |
| `STALP` | string | "The state abbreviation of the location of the institution's main office"; its source mapping for branches is `LOCN_ST_ABBV_NME` | not used (decision D) |
| `STNAME` | string | "State in which the branch is physically located" | The state filter field (decision D) |
| `SERVTYPE` | number | "Service Type Code" (codes below) | Full-service test: only 11 and 12 count (decision B) |
| `SERVTYPE_DESC` | string | the text of the `SERVTYPE` code | not used by this design |
| `UNINUM` | string | "FDIC's unique identifier number for holding companies, banks, branches and nondeposit subsidiaries"; for a branch it maps to `ORG_UNIQ_NUM` | The `Office_Number` (decision C) |
| `OFFNUM` | string | "An institution's branch office number used internally by FDIC"; maps to `INST_BR_OFC_NUM` | not used (decision C) |
| `FI_UNINUM` | string | maps a branch back to its parent institution | not used by this design |

`SERVTYPE` codes, with the titles as `location_properties.yaml` writes them: 11 - Full Service - Brick and Mortar; 12 - Full Service - Retail; 13 - Full Service - Home Banking; 14 - Full Service Mobile Office; 15 - Full Service Home/Phone Banking; 16 - Full Service Seasonal Office; 21 - Limited Service - Administrative; 22 - Limited Service - Military Facility; 23 - Limited Service - Drive Thru/Detached Facility; 24 - Limited Service - Loan Production; 25 - Limited Service - Consumer Credit; 26 - Limited Service - Contractual; 27 - Limited Service - Messenger; 28 - Limited Service - Retail; 29 - Limited Service - Mobile/Seasonal; 30 - Limited Service - Trust; 99 - Limited Service - Other Office/Branch. The page's own enum for `SERVTYPE` lists 11, 12, 13, 14, 15, 16, 21 to 30; 99 appears in the description but not in the enum. The page labels codes 11 to 16 "Full Service".

**Decision B: which codes count.** The System counts an office only when its `SERVTYPE` is 11 (Full Service - Brick and Mortar) or 12 (Full Service - Retail). Those two stand at a fixed address and are open all year. 13 (Full Service - Home Banking) and 15 (Full Service Home/Phone Banking) are home or phone banking, 14 (Full Service Mobile Office) is a mobile office, and 16 (Full Service Seasonal Office) is seasonal, so none of them is a place a person can count on reaching. The code constant is `COUNTED_SERVTYPES = [11, 12]`.

Other facts from `https://api.fdic.gov/banks/docs/` (page read): no key is required; output is JSON or CSV, chosen by the Accept header; the filter syntax is the Elastic Search query string syntax with AND/OR (the page's examples use `NAME`, `STALP`, `STNAME`, `BKCLASS` as field names of the institution examples).

#### Offices: facts READ from the OpenAPI file

Source of every fact in this list: the page `https://api.fdic.gov/banks/docs/swagger.yaml` (the OpenAPI file), section `/locations`, operationId `searchLocations`, "Returns locations/branches of financial institutions.", read by the agent with Daniel's permission.

- **(b) Paging.** Query parameter `limit`: integer, minimum 0, maximum 10000, default 10 ("The number of records to return. Default is 10 and maximum is 10,000."). Query parameter `offset`: integer, minimum 0, default 0 ("The offset of page to return."). The response has `meta`, with `total` (integer, "Total query result count"), and `data` (an array of location). Other parameters on the page: `filters` ("The filter for the location search. All values must be entered in UPPERCASE."), `fields` ("Comma delimited list of fields to return. All values must be entered in UPPERCASE."; its example is `NAME,UNINUM,SERVTYPE,RUNDATE,CITY,STNAME,ZIP,COUNTY`), `sort_by` (default `NAME`), `sort_order` (`ASC` or `DESC`, default `ASC`), and `api_key` (optional; `https://api.fdic.gov/banks/docs/` says no key is required, and the app uses none). The file-format, download and file-name parameters are not needed.
- **(c) Status codes.** For `/locations` the file lists `200` (Successful Operation) and `400` (bad input parameter) only. Nothing is documented for 429 or 5xx. *Design rule, not a fact read:* the script stops on any status other than 200 and says which.
- **(d) State filter (decision D).** The filter examples the file gives for locations are `STNAME:"West Virginia"`, `STNAME:("West Virginia","Delaware")`, `STNAME:Oregon AND SERVTYPE:11` (two fields combined with `AND`), `RUNDATE:[...]` and `OFFNUM:[0 TO 10]`. The state filter is `STNAME`, with the value written as those examples write a state's name, so for Nevada `STNAME:"Nevada"`. **Conflict inside the page:** the `filters` text says values must be UPPERCASE, while the examples are in mixed case. The page does not state the value for Nevada, only the pattern. The first download, which Daniel runs, checks the value: `assertStateValue` fails, naming the first row, when a row returned does not carry the Nevada state value.
- `OFFNUM` appears in a filter example ("the office number is between 0 and 10") and `UNINUM` in the `fields` example. Decision C takes `UNINUM` as the Office_Number: `location_properties.yaml` describes it as "FDIC's unique identifier number for holding companies, banks, branches and nondeposit subsidiaries", while it describes `OFFNUM` as "An institution's branch office number used internally by FDIC", a number of an institution's own branches. The design infers that it may repeat across institutions (not stated by the file), and so does not use it.

#### Offices: ASSUMPTION about open offices (decision A)

**ASSUMPTION, not a read fact: every office that the locations service returns is open.**

- Read: neither `https://api.fdic.gov/banks/docs/swagger.yaml` (section `/locations`) nor `https://api.fdic.gov/banks/docs/location_properties.yaml` has a field that marks an office as open or closed.
- Read: in `location_properties.yaml`, the field definitions map the office fields to a source whose `x-source-mapping` file name is `VINST_BR_CUR_SDC`, in the file's own text.
- The file does not itself say that this source holds only open offices. So the assumption is the System's, and Requirement 4.1 states it.
- Closings come from the `/history` service, in the closed-branches spec, which is a later spec. This spec reads no closing date.
- There is no open mark in the `Office` type, in `FIELDS` or anywhere else in this design.

#### Gazetteer: facts READ

Source of every fact in this list: the page `https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html`, as fetched by the agent with Daniel's permission. The page text the agent received did not show link addresses, so no file address was read.

- The 2026 edition of the page offers gazetteer files for ZIP Code tabulation areas (ZCTAs), among others, for the 50 states, the District of Columbia and Puerto Rico. The Island Areas are not included. Years offered: 2026, 2025, and so on down to 2010, 2000 and 1990.
- Its notes say: "All national files are in a compressed format." "Files are pipe-delimited text with one record per file, unless noted." "Population and housing unit counts are not included in these files."
- Its ZIP Code Tabulation Areas section says the file contains ZIP Code tabulation areas based on 2020 Census blocks.

So the national file is compressed (a zip) and the delimiter is a pipe, as the page states for the files; the column header line is unread. Decision F: the zip is read with Node's own `zlib` module and no package (Requirements 12.15, 12.16).

#### Gazetteer: facts NOT YET READ

- The file's address and its name. `ADDRESS_TBD_FROM_CENSUS_PAGE` stays as a marked placeholder. It is taken from the file's link on the Census gazetteer page after Daniel allows the agent to open that page again.
- Whether the file has a header row, and its column names (the page says nothing about columns): the column for a 5-digit postcode area code and the columns for its latitude/longitude centroid. `COLUMN_NAME_TBD_ZCTA`, `COLUMN_NAME_TBD_LAT` and `COLUMN_NAME_TBD_LON` stay. The research's `docs/research/postcodes-nevada.json` names these `INTPTLAT`/`INTPTLONG` for the **2010** gazetteer, a different edition from the 2026 file, so those names are not assumed.
- The page the Census page links for the latest files, and the file under `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/`.
- The column names are taken from the header line of the saved file after Daniel's first download, never from memory.

Daniel is asked to allow each remaining address separately, because `data-sources.md` requires the agent to ask before opening each one. This design writes nothing into `docs/kiro/data-terms.md`, which is Daniel's. The table below holds, beside each address, the date the agent read it and the names taken from it.

#### Pages read, with the date read

| Address (shown as text) | Date read | Names and facts taken from it |
|---|---|---|
| `https://api.fdic.gov/banks/docs/` | 2 December 2026 | No key required; output JSON or CSV, chosen by the Accept header; filter syntax is the Elastic Search query string syntax with AND/OR; the page's examples use the field names `NAME`, `STALP`, `STNAME`, `BKCLASS` |
| `https://api.fdic.gov/banks/docs/location_properties.yaml` | 2 December 2026 | `CERT`, `LATITUDE`, `LONGITUDE`, `ADDRESS`, `CITY`, `ZIP`, `STALP`, `STNAME`, `SERVTYPE` and its codes, `SERVTYPE_DESC`, `UNINUM`, `OFFNUM`, `FI_UNINUM` |
| `https://api.fdic.gov/banks/docs/swagger.yaml` | 2 December 2026 | Section `/locations`: `limit`, `offset`, `meta.total`, `data`, `filters`, `fields`, `sort_by`, `sort_order`, `api_key`; status codes 200 and 400; the filter examples with `STNAME`, `SERVTYPE`, `OFFNUM` |
| `https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html` | 2 December 2026 | The 2026 edition offers a ZIP Code tabulation area file; national files are compressed; files are pipe-delimited; no column names on the page |

The file under `https://www2.census.gov/geo/docs/maps-data/data/gazetteer/` has not been read.

### Order of work

The tasks are ordered so (Requirement 13.10):

1. The Fetch_Gazetteer first, with tests that build their zips in memory (no network, no file under `data/cache/`). Before it is written, Daniel allows the agent to open the Census gazetteer page again, and the address of the ZIP Code Tabulation Areas file is taken from its link there (Requirement 12.14).
2. Daniel's first download (`npm run fetch:gazetteer`), and his commit of the saved copy and its note.
3. The column names, taken from the header line of the saved file.
4. Then the reader of the gazetteer and everything that depends on it: the Answer's gazetteer lookup and the Postcode_Report.

The offices field names are already read, so the offices reader and the Fetch_Offices may be written before the offices download, and in any order against steps 1 to 3.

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
// Field names marked "read" come from https://api.fdic.gov/banks/docs/location_properties.yaml
// (see "Facts to read before the code is written"). Names marked TBD are still unknown.
export const OFFICES_FILE = 'data/cache/fdic-offices.json';
export const OFFICES_NOTE_FILE = 'data/cache/fdic-offices.note.json';

export const COUNTED_SERVTYPES = [11, 12];  // decision B

export interface Office {
  cert: number;                 // CERT (read; typed string in location_properties.yaml; read as a whole number, decision C)
  officeNumber: number;         // UNINUM (read; typed string; read as a whole number, decision C)
  lat: number;                  // LATITUDE (read)
  lon: number;                  // LONGITUDE (read)
  address: string;              // ADDRESS, CITY and ZIP together (read; decision E), e.g. as { street, city, zip }
  openFullService: boolean;     // true when SERVTYPE is in COUNTED_SERVTYPES. Every office returned by the service
                                // is treated as open (ASSUMPTION of decision A); no field is read for it.
}

export interface OfficesReadResult {
  offices: Office[];
  leftOut: number;   // records missing position, CERT, Office_Number or SERVTYPE, or with a CERT or Office_Number that is not a whole number; each counted once (Requirements 4.10, 4.11, 10.8, 10.12)
}

export interface OfficesNote {
  requestedAt: string;
  recordsReceived: number;
}

export function parseOffices(json: string): OfficesReadResult;
// Throws, naming OFFICES_FILE, when json isn't valid JSON or isn't an array of
// objects carrying the fields above. A record missing SERVTYPE
// is not a parse failure: it is left out and counted once in leftOut (Requirements
// 4.11, 10.8, 10.12). A record whose SERVTYPE holds a code other than 11 or 12 is kept
// with openFullService false; Requirement 4 keeps it out of every Bank_Distance in
// src/answer/.
// Throws, naming OFFICES_FILE, when a field this reader asks for is empty/null
// in every record of the whole file (Requirement 13.2), mirroring
// read-register.ts / fetch-register.mjs's assertNoEmptyField.
// Throws, naming OFFICES_FILE and the Office_Number, when one Office_Number
// stands on two or more records (Requirement 13.9).

export function parseOfficesNote(json: string): OfficesNote;
// Throws, naming OFFICES_NOTE_FILE, on the same failures as parseRegisterNote.
```

**Decision C, the whole-number comparison:** `CERT` and `UNINUM` are typed string in `location_properties.yaml`, but the tie-break of Requirement 6.6 compares numbers. The reader reads each as a whole number; a value that is not a whole number is treated as missing, so the record is left out and counted once (Requirements 4.6, 4.7, 10.8).

A record lacking a position, a CERT, an Office_Number or a SERVTYPE value is left out of `offices` and counted once in `leftOut`, whatever the number of those fields it lacks (Requirement 4.10). A record without a SERVTYPE value lacks a field that its use needs, so by Requirement 10.8 (and 10.12) it is left out and counted once in the Left_Out_Count, like a record without a position; a record whose SERVTYPE holds a code other than 11 or 12 is kept with `openFullService: false` and never counts (Requirement 4).

If the Offices_Copy holds one Office_Number on two or more records, `parseOffices` throws, names `OFFICES_FILE` and names the Office_Number, as the gazetteer reader does for a postcode listed twice (Requirement 13.9). The check runs over every record that carries an Office_Number, after the whole-number conversion above. `UNINUM` is described by the file as "FDIC's unique identifier number for holding companies, banks, branches and nondeposit subsidiaries", so a repeat is a fault.

### `read-gazetteer.ts`

```ts
// The delimiter is a pipe, as the Census page states for its files (the column header line is
// unread). Column names below are placeholders until Daniel's first download has been run and
// the names are taken from the header line of the saved file (see "Order of work").
// This reader is written after that download (Requirement 13.10).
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
      statement: string;                 // approved wording, see below
      sourceDates: SourceDates;
      leftOut: LeftOutCounts;
    }
  | {
      kind: 'postcode-not-in-gazetteer';
      statement: string;                 // approved wording, see below; includes the Gazetteer_Copy's date (Requirement 8.6)
      sourceDates: SourceDates;          // all Source_Dates, as in every Answer (Requirements 8.1 to 8.3, 8.7)
      leftOut: LeftOutCounts;
    };

export interface ListedAccount {
  row: number;
  cert: number;
  bankDistanceKm: number;
  nearestOffice: { officeNumber: number; address: string; city: string; zip: string; lat: number; lon: number };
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

1. Reject when `postcodeText` fails `validatePostcodeText` or `reach` fails `validateReach`. The postcode text is checked first, then the Reach (order approved by Daniel; Requirements 2.5 and 1.6 state no precedence, so the fixed order makes the two checks deterministic together).
2. Look up the Centre in `gazetteer.centres` by the exact five-character text. Missing → `postcode-not-in-gazetteer`, carrying the statement (which includes the Gazetteer_Copy's date, Requirement 8.6), all the `sourceDates` and the `leftOut` counts (Requirements 8.7 and the Left_Out_Count of the glossary).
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
export const FIELDS = ['CERT', 'UNINUM', 'LATITUDE', 'LONGITUDE', 'ADDRESS', 'CITY', 'ZIP', 'SERVTYPE', 'STNAME'];  // names read from location_properties.yaml; STNAME is the state filter field and is also requested so the reader check can see it
export const PAGE_LIMIT = 10000;                         // the maximum of `limit`, from swagger.yaml, section /locations
export function buildUrl(offset, limit): string;         // `fields` (UPPERCASE, comma delimited), `limit`, `offset`, and `filters` = STNAME:"Nevada" (Requirement 11.2; decision D); all from swagger.yaml, section /locations. The Nevada value's exact case is not on the page; Daniel's first download checks it through assertStateValue; `sort_by` is set to a fixed field so paging is stable. No `api_key`.
export function parseAnswer(answer): { total: number; records: object[] };  // total = meta.total, records = data
export function assertNoEmptyField(records): void;       // Requirement 11.10
export function assertStateValue(records): void;         // reader check: every row returned carries the Nevada state value; fails, naming the first row that does not
export async function fetchAll(fetchFn): Promise<{ records, total, urls }>;
// fetchAll: requests limit=10000 and offset 0, then 10000, 20000 ... one request at a time,
// until offset >= meta.total. It stops on any HTTP status other than 200 and says which
// (a design rule: swagger.yaml documents only 200 and 400 for /locations), saving nothing.
export async function saveCopy(dir, result, now): Promise<Note>;  // Requirement 11.9, 11.11
// main(): resolves output paths from CLI/parameters (Requirement 11.14), else the real paths.
```

```ts
// scripts/fetch-gazetteer.mjs — Requirement 12
export const SOURCE_URL = 'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2026_Gazetteer/2026_Gaz_zcta_national.zip';  // marked placeholder: the address of the ZIP Code Tabulation Areas zip, taken from its link on the Census page after Daniel allows opening that page again (Requirement 12.14)
export function unzipSingleFile(zipBytes): { name: string; bytes: Uint8Array };
// Decision F: reads the zip with Node's own zlib (inflateRaw for deflate; stored is copied), no package
// (Requirement 12.15). Fails plainly, saying which, and saves nothing, when the zip holds more than one
// file, uses a method other than deflate (8) or stored (0), has an encrypted file, or holds a ZIP64
// record (Requirement 12.16).
export function parseAnswer(text): { rows: string[]; total: number };  // the text file taken out of the zip, unchanged
export async function fetchAll(fetchFn): Promise<{ text, name, total, urls }>;  // downloads the zip, one request in flight
export async function saveCopy(dir, result, now): Promise<Note>;  // Requirement 12.7, 12.9; the note holds the address asked, the zip's address, the name of the file inside, the date and time, and the number of rows
// main(): resolves output paths from parameters (Requirement 12.12), else the real paths.
```

Neither script is imported by, or runs inside, `npm test` or `npm run accept` (Requirements 11.12, 12.10); each has its own `*.test.ts` exercising it against a made-up fetch function and a temporary output path, parallel to `tests/fetch-register.test.ts`.

### The `.ts`-loading helper, reused unchanged

`tests/acceptance/postcode-answer/run.mjs` loads `scripts/ts-specifier-hook.mjs` first (an unconditional `import './ts-specifier-hook.mjs'` or, if ordering across two independent runners matters, a dynamic `await import(...)` before any `src/` import — the same pattern `scripts/accept.mjs` already uses), then loads every `src/` module it needs with `await import('../../../src/.../*.ts')`, never with a static import, exactly as `scripts/accept.mjs` does. `scripts/ts-specifier-hook.mjs` itself is not changed; registering the same resolve hook twice in one process (if `npm run accept` ever ran both runners in a single Node process) is harmless because `registerHooks` only adds a resolver, but in the chained `node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs` wiring (Requirement 16.7) the two scripts are separate Node processes, so this does not arise.

### `tests/acceptance/postcode-answer/run.mjs`

Responsibilities: read the Accounts_Table, the Trade_Names_Table, the Register and its note, the Offices_Copy and its note, the Gazetteer_Copy and its note, and `docs/research/postcodes-nevada.json`; call `joinAccounts` then, per Test_Postcode, `computeAnswer` with a Reach of 10; accumulate the two Report_Counts; read `docs/kiro/log.md` for the last Recorded_Run; print everything Requirement 14 and 15 ask for; always `process.exit(0)` (Requirement 15.7, 16.11), catching every error, including a rejected promise, inside one top-level `try`/`catch` that prints the error's message and still exits 0 (Requirement 16.12). It never opens `data/accounts/keys.csv` (Requirements 10.3 and 14.11), and never writes `docs/kiro/log.md` or `accept-result.json`.

```json
// package.json, the only line this spec changes there:
"accept": "node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs"
```

This satisfies Requirement 16.7 and 16.13: `npm run accept`'s exit code is `scripts/accept.mjs`'s own, because `run.mjs` always exits 0 and `&&` only runs it after the first succeeds exit-code-wise within a shell — **but `&&` does not run the second command when the first exits non-zero**, so Requirement 16.9 ("if a check of account-join fails, `npm run accept` SHALL fail") holds structurally: a failing first command stops the chain with its own non-zero code, and `npm run accept`'s overall exit code is then that non-zero code, never the Postcode_Report's.

## Data Models

Source of the office names: `https://api.fdic.gov/banks/docs/location_properties.yaml`.

| Office field | Used for |
|---|---|
| `CERT` (read) | grouping offices by Institution (`cert`), matched to `Institution.cert` from the Register; read as a whole number |
| `UNINUM` (read) | `Office_Number`, the Nearest_Office tie-break (Requirement 6.6); read as a whole number |
| `LATITUDE`, `LONGITUDE` (read) | Distance |
| `ADDRESS`, `CITY`, `ZIP` (read) | together, the address shown beside a Listed_Account's Nearest_Office (Requirement 9.3) |
| `SERVTYPE` (read; 11 and 12 count) | `Open_Full_Service_Office` filter (Requirement 4); every office returned is treated as open (assumption, decision A) |
| `STNAME` (read; the locations filter examples of `swagger.yaml` use it) | the Nevada-only request `fetch-offices.mjs` makes (Requirement 11.2), and the reader check that every row returned has the Nevada state value; not carried into `Office` |

| Gazetteer column (real name TBD; the file is pipe-delimited, per the Census page) | Used for |
|---|---|
| postcode area code | `Postcode`, compared as 5-digit text (Requirement 2.6) |
| latitude, longitude centroid | `Centre` |

The Gazetteer_Copy is the 2026 edition of the ZCTA file (based on 2020 Census blocks, per the Census page) if that is the file Daniel downloads. The research's `docs/research/postcodes-nevada.json` came from the 2010 gazetteer, so centres, and therefore the Postcode_Report's counts, may differ from the research's.

**Earth radius**: this design fixes `EARTH_RADIUS_KM = 6371` (the IUGG mean radius, the common choice for a haversine distance at this precision). The great-circle test computes its expected distances with a second, independently written formula — the spherical law of cosines — using the *same* `EARTH_RADIUS_KM` constant; Requirement 3.6 asks for a separately written formula, not a separate radius, and using two different radii between the code and its test would make the test assert a different physical model rather than catch a bug in this one.

**Candidate_Account selection** reuses the account-join design's own pattern (lowest `row` per Institution among Tied_Rows) exactly as Requirement 5.4 states it; no new tie-break is invented.

**`SourceDates`** carries exactly the four dates Requirement 8 names: the Register's `requestedAt`, the Offices_Copy's note date, the Gazetteer_Copy's note date, and (per listed account) the row's own `date_read` — never a date the System computes or types (Requirement 8.5).

**Wording approved by Daniel** (it avoids the words Requirement 9.1 forbids):

- Invalid reach: `'the Reach must be a number greater than zero'` (fixed verbatim by Requirement 1.6).
- Invalid postcode: `"a five-digit postcode is needed"` (Requirement 2.5).
- None nearby: `"no account of the table is at a bank with an open full-service branch within {reach} km of {postcode}, and this app holds the branches in Nevada only"` (Requirements 7.1, 7.2). It holds none of "free", "no fee", "no minimum", "certified", "guaranteed", "every account", "all banks" (9.1, 7.4). It says no account of the table is within the Reach (7.1) and that the app holds the branches in Nevada only (7.2). No conflict with a requirement was found.
- Not in gazetteer: `"{postcode} is not in the Census gazetteer this app holds (read {gazetteerReadAt})"` (Requirements 2.2, 8.6).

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

*For any* Answer with two or more Listed_Accounts, the list is sorted by ascending Bank_Distance, and when two entries have the same Bank_Distance, the one with the smaller CERT comes first. This property checks only the order of what is listed; five far accounts in order would pass it. Property 13 closes that.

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

### Property 13: The list is the nearest within the Reach (output inside bounds / completeness)

*For any* accounts table, register, offices, gazetteer, Postcode and Reach, every Listed_Account has a Bank_Distance within the Reach, and every Candidate_Account within the Reach that is not listed ranks after every listed one (by Bank_Distance, then CERT). Property 3 checks only the order of what is listed, so a list of five far accounts in order would pass it while a nearer one is left out; this property closes that.

**Validates: Requirements 1.4, 3.5**

## Error Handling

| Condition | Handling | Requirement |
|---|---|---|
| Reach not finite, zero, or negative | `computeAnswer` returns `{ kind: 'invalid-reach' }`; caller reports `'the Reach must be a number greater than zero'` | 1.6 |
| Postcode text not exactly five digits | `computeAnswer` returns `{ kind: 'invalid-postcode' }` | 2.5, 2.8 |
| Postcode not in Gazetteer_Copy | `Answer.kind === 'postcode-not-in-gazetteer'`, no account listed | 2.2 |
| Offices_Copy / its note missing or unreadable | The reader throws and names `data/cache/fdic-offices.json` / `.note.json`. The Postcode_Report catches it, prints which file is missing, prints no Report_Count and exits 0 (see the Postcode_Report row below) | 10.4, 10.5, 15.11 |
| Gazetteer_Copy / its note missing or unreadable | The reader throws and names `data/cache/census-gazetteer.txt` / `.note.json`. The Postcode_Report catches it, prints which file is missing, prints no Report_Count and exits 0 | 10.6, 10.7, 15.11 |
| Office lacking position, CERT, Office_Number or SERVTYPE, or with a CERT or Office_Number that is not a whole number | Left out of every Bank_Distance, counted once in `leftOut.offices` | 4.5–4.7, 4.10, 4.11, 10.8, 10.12 |
| One Office_Number on two or more records of the Offices_Copy | Reader throws, names the Office_Number | 13.9 |
| Gazetteer row with a non-5-digit postcode | Left out, counted once in `leftOut.gazetteerRows` | 13.4 |
| Gazetteer lists one postcode twice | Reader throws, names the postcode | 13.5 |
| No Candidate_Account within Reach, Postcode found | `Answer.kind === 'none-nearby'` | 7.1 |
| Fetch script refused or errored mid-download | Script stops, prints why, saves nothing, exits non-zero | 11.8, 11.11, 12.6, 12.9 |
| A field the fetch script asks for is empty in every record/row | Script fails, names the field | 11.10, 12.8 |
| Postcode_Report: a reader throws because an Offices/Gazetteer copy or a note is missing | The report catches the throw, prints which file is missing, prints no Report_Count, exits 0 | 10.4–10.7, 15.11 |
| Postcode_Report: Log_File missing/unreadable | Prints "baseline could not be read", no defect, exits 0 | 15.10 |
| Postcode_Report: any other unexpected error, including a rejected promise | Caught at the top level, message printed, exits 0 | 16.12 |
| A Report_Count falls versus the last Recorded_Run, no Change_Line | Printed as a defect (never fails the exit code) | 15.3 |
| A Report_Count falls, a Change_Line exists | Printed as excused, not a defect | 15.4, 15.15 |

## Testing Strategy

**Unit/example tests** (`tests/*.test.ts`):
- `read-offices.ts`: well-formed records, a record missing position/CERT/Office_Number/SERVTYPE or with a CERT or UNINUM that is not a whole number (each alone and combined — `leftOut` still counts once), a record whose SERVTYPE holds a code other than 11 or 12, such as 13, 14, 16 or 21 (kept, never counts), a field empty across every record (throws, names it), one Office_Number on two records (throws, names the number; Requirement 13.9), invalid JSON (throws, names the file).
- `read-gazetteer.ts`: well-formed rows, a non-5-digit postcode row (left out, counted), a duplicate postcode (throws, names it), a column empty across every row (throws, names it).
- `great-circle.ts`: the expected distances come only from the second formula (the spherical law of cosines, written apart in the test helper), within a tolerance of one metre (0.001 km). No distance is typed into a test from memory, and none is taken from the function's own output. The coordinate pairs the test uses are at least one kilometre apart, where the law of cosines is accurate to far better than one metre in double precision.
- `answer.ts`: one example per `computeAnswer` branch — invalid reach, invalid postcode, postcode not in gazetteer, none-nearby (no Candidate_Account in reach), a straightforward listed answer, more than five qualifying Institutions (only five listed), two Institutions equidistant (CERT tie-break), an Office whose SERVTYPE is not 11 or 12 (never counted), a row whose Institution has no office at all.
- `fetch-offices.mjs` / `fetch-gazetteer.mjs`: pagination/whole-file download with a made-up fetch function, a mid-download refusal (nothing saved), a field/column empty everywhere (fails, names it), for the gazetteer script a zip built in memory (one text file taken out unchanged, for deflate and for stored; more than one file, another method, an encrypted file and a ZIP64 record each fail and save nothing), output paths taken as parameters and never written under `data/cache/` by a test — parallel to `tests/fetch-register.test.ts`.
- `run.mjs` (the Postcode_Report): missing Offices/Gazetteer copy, missing/unreadable Log_File, a Recorded_Run embedded inside a markdown table row, a Change_Line naming only one of two falling counts (excuses both per Requirement 15.15), an internal rejection that the top-level catch still turns into exit code 0.
- `package.json` text check (this test reads the repository's own `package.json`, not a made-up one): the `accept` script string is exactly `node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs` (Requirement 16.7, 16.10).
- Name test (reusing the pattern of `tests/source-hygiene.test.ts`, extended to also scan the new files): no cell of `accounts.csv`/`trade-names.csv` appears in the new `src/`/`scripts/` files either (Requirement 9.5).

**Property tests** (`tests/*.property.test.ts`, fast-check, ≥100 iterations each, ≥1,000 for Properties 1–4 per the design's "rules that must never break first" ordering and `testing.md`'s rule for properties listed first):

Each test is tagged `Feature: postcode-answer, Property N: <title>` and the requirements it validates, per `testing.md`.

- Property 1 (monotonic reach) and Property 2 (cap/distinct) and Property 3 (order) and Property 4 (confluence): generated accounts tables, registers, offices and gazetteers, drawing institution names/web addresses the same way `account-join`'s properties do — but generated data here, since this spec's offices/gazetteer have no real saved copy until Daniel runs the fetch scripts; the integration test below covers the real data once it exists.
- Property 5 (idempotence), Property 6 (distance symmetry/zero), Property 7 (open-full-service filter), Property 8 (left-out counting), Property 10 (exhaustiveness), Property 11 (no keys dependency), Property 12 (postcode-order independence of the report's counts), Property 13 (the list is the nearest within the Reach: every listed account is within the Reach and every unlisted in-reach Candidate_Account ranks after every listed one; a property test, since Property 3 alone cannot catch a nearer account left out): generated inputs, ≥100 iterations.
- Property 9 (every Listed_Account is a uniquely-chosen Tied_Row): generated accounts tables and registers, reusing the Join directly (not re-implementing it), ≥100 iterations.

**Two further example tests** (not properties):

- Speed (Requirement 13.8): the test builds in memory, not on disk, made-up copies of 40,000 gazetteer rows and 5,000 Offices, reads them, then measures the elapsed time of `computeAnswer` itself and asserts it is under one second.
- Wording (Requirement 9.7, which tests criteria 1 and 6): for each kind of Answer (a list, none nearby, a postcode not in the gazetteer), the sentences that the System itself writes hold none of "free", "no fee", "no minimum", "certified", "guaranteed", "every account", "all banks". A made-up account name that contains one of these words is carried unchanged in a listed Answer.

**Integration test** (run once, not as a property, parallel to `account-join`'s Requirement 6.5 integration test): once Daniel has committed the real `fdic-offices.json`/`.note.json` and `census-gazetteer.txt`/`.note.json`, a single test computes `computeAnswer` for a handful of real Nevada postcodes against the real saved copies and the real accounts table, and asserts only that it completes and returns one of the three Answer kinds for each — no count from this test is asserted against a number written anywhere, per `testing.md`'s rule against asserting on output copied from the code.

**The Postcode_Report itself** is not property-tested (it is a reporting script with file-reading side effects); it is covered by the example tests above plus the real, once-per-`npm run accept` run described in Requirement 14, which prints but never gates on its counts.

**What is explicitly not covered by PBT**: the fetch scripts' network-shaped behavior (pagination mechanics, refusal handling) are integration-style example tests against a made-up fetch function, not properties, mirroring `tests/fetch-register.test.ts`; the Postcode_Report's log-parsing and exit-code-zero guarantee are example tests over concrete log files, since "always exit 0" and "parse this one log format" are not usefully randomized.

## Open points

These are left open on purpose; the requirements are silent on each, and this design does not decide them silently:

Decisions A to F are applied above and are no longer open.

1. **Status codes other than 200 and 400 are not documented for `/locations`** (`https://api.fdic.gov/banks/docs/swagger.yaml`, section `/locations`). The script's stop on any status other than 200 is a design rule, not a fact read.
2. **The Census gazetteer's file address, file name, header presence and column names** for the 2026 edition: placeholders only (`ADDRESS_TBD_FROM_CENSUS_PAGE`, `COLUMN_NAME_TBD_*`). The address is taken from the file's link on the Census page after Daniel allows opening that page again; the column names are taken from the header line of the saved file after Daniel's first download (see "Order of work"). The delimiter is a pipe, as the Census page states for the files (the column header line is unread). The research's `postcodes-nevada.json` used `INTPTLAT`/`INTPTLONG` from the **2010** gazetteer, a different edition from the 2026 file; those names are not assumed to match.
3. **Gazetteer edition and the Postcode_Report's counts.** Centres come from the Gazetteer_Copy only (Requirement 2.3), so the Report_Counts may differ from the research's, which used the 2010 gazetteer.
4. **Whether `run.mjs` loads `ts-specifier-hook.mjs` via a bare import or via the dynamic-import pattern** `scripts/accept.mjs` uses — functionally equivalent since the two runners are separate Node processes under the `&&` chain; left as a task-time implementation choice.
5. **The precise output format of the Answer when a later screen/CLI renders it** (plain text, JSON, etc.) is out of scope for this spec, which only defines the `Answer` data shape; Requirement 16's own report prints only counts and dates, not a rendered Answer.

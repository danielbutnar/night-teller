# Design Document

## Overview

This design adds the closed branches to the plain page of `plain-screen`. For a Located_Answer (a valid Postcode in the Gazetteer_Copy and a valid Reach), the page shows every Closing_Event of the saved FDIC history whose `CERT` the Join ties to a row of the Accounts_Table and whose Closing_Position lies within the Reach. Each entry is struck out with its Closing_Date. The page also shows the Closed_Summary: the Closed_Total, the Before_Count under "before 2019", and one Year_Count for each year from 2019 to the Latest_Year.

The design has four parts:

1. **New modules under `src/closings/`.** These are the reader of the Closings_Copy and the Closings_Note, the computation of the Closed_Branch_List and the Closed_Summary, a DOM-free view model, and one rendering function. None of them imports `src/page/`, so the designed screen, built on another branch, can use them as they stand (Requirement 10).
2. **A few changes to the plain page**, only where Requirement 10.5 allows them: the loader's list in `src/page/loading.ts`, `PageState`, `buildPageState`, `answerFor` and `render` in `src/page/dom.ts`, and one optional field in `src/page/view-model.ts`.
3. **No change** to `src/answer/`, `src/join/`, `src/offices/`, `src/accounts/`, `src/register/`, `src/gazetteer/`, `src/distance/`, `src/accept/`, `index.html`, `scripts/dev-server.mjs`, `tsconfig.page.json`, `package.json` or the Pages workflow. The Answer_Computation never sees a Closing_Event, so a closed branch can never be offered as an account's branch (Requirement 7).
4. **README, Walk and Hand_Check.** The README changes in three parts and says "not run" until the Walk and the Hand_Check are both recorded (Requirements 14 and 15).

**Status: not run.** Nothing in this spec has run in this repository. Every text this spec writes about closed branches outside the tests says "not run" until the Walk and the Hand_Check are recorded.

### Check made before the design: do the four locked closings share an address with an open office? (Requirement 7.9)

**Finding: no.** None of the four closings of the locked acceptance test shares its address with any office in the saved Offices_Copy. That covers every office of the copy, of any service type, and so it covers every office the page could offer for 89169 at 10 km.

How it was checked:

- The four closings are: 3883 HOWARD HUGHES PARKWAY, SUITE 100 (2011-10-07); 1129 SIERRA VISTA DRIVE (2014-07-18); 1155 EAST TWAIN AVENUE (2018-10-26); 280 EAST FLAMINGO ROAD, SUITE A (2020-11-02). All are in 89169.
- `data/cache/fdic-offices.json` (403 records, read on 2026-12-02 by its note) was read in full, in slices, with the file-reading tool. A small read-only Node script was written for the check, but the command to run it was not answered ("the permission request failed before it was answered"), so the check was done by reading. The script was deleted afterwards.
- The two copies write addresses differently. The offices copy abbreviates street words and uses mixed case ("Pkwy", "Ave", "Rd"). The history uses full words in capitals ("PARKWAY", "AVENUE"). So the comparison was made by house number and street name, not by exact text.
- The nearest addresses in the copy are other house numbers on the same streets: 3753, 3800 and 3993 Howard Hughes Pkwy (the last has a service type that does not count as full service); 3386, 3726 and 3780 E Flamingo Rd (all in 89121); 6085 W Twain Ave and 10777 W Twain Ave. No office is on Sierra Vista Drive, and no office is at 1155 E Twain Ave or 280 E Flamingo Rd.

Consequence: Requirement 7.4 (a closing at the address of an open office is still struck out, and the Answer's offices stay as they are) does not touch the locked test's postcode. It is covered by made-up files in the tests. The locked test's check that each closed address "stands nowhere outside struck-out elements" cannot be bro
ken by a closing being offered as an office, because the Answer_Computation never receives a closing (Requirement 7.1) and because no open office shares any of the four addresses. The design keeps the locked test passing by leaving the Answer_Computation untouched and adding the closings as a separate rendered block; the test is not changed.

## Architecture

```mermaid
flowchart TD
    DOM[src/page/dom.ts] -->|11 file texts| LOAD[src/page/loading.ts\nFILE_ORDER: 9 + closings + note]
    DOM -->|Closings_Copy text| READ[src/closings/read-closings.ts\npure reader]
    DOM -->|Closings_Note text| READ
    DOM -->|JoinResult map, offices, rows, centre, reach, closings| COMPUTE[src/closings/compute-closings.ts\npure, no DOM]
    COMPUTE -->|ClosedResult: list + summary + unplacedCount| DOM
    DOM -->|ClosedView view model| VIEWMODEL[src/closings/view-model.ts\npure, no DOM]
    VIEWMODEL -->|ClosedView| RENDER[src/closings/render.ts\ndoc + element + view, text only]
    DOM -->|existing path, unchanged| ANSWER[src/answer/answer.ts\ncomputeAnswer]
    ANSWER -->|Answer, never a closing| DOM

    READ -. uses .-> DISTANCE[src/distance/great-circle.ts]
    COMPUTE -. uses .-> DISTANCE
```

The closings path runs beside the Answer path and never crosses into it. `compute-closings.ts` takes the already-parsed JoinResult map, the offices, the rows, the gazetteer and the Reach, computes the Closed_Branch_List independently, and returns it with the Closed_Summary. `dom.ts` renders the Answer first (unchanged) and then the closed block below it.

### Why this shape

- **Separate modules** (Requirement 10): the designed screen reuses `read-closings.ts`, `compute-closings.ts` and `view-model.ts` and renders the view in its own way. Only `render.ts` knows the plain page's elements, and even it takes a document and an element as parameters.
- **The computation returns the Unplaced_Count** rather than the reader: see "Where the Unplaced_Count lives" below.
- **No change to the Answer_Computation** keeps every property and acceptance test of `postcode-answer`, `account-join` and `plain-screen` true, and makes "a closed branch is never offered" partly true by construction.

## Components and Interfaces

Proposed layout (updating `.kiro/steering/structure.md` is a task in the same change, Requirement 10.7):

```
src/closings/
  read-closings.ts       # Requirement 1: Closings_Copy/Note text -> Closing_Events + Latest_Year + requestedAt, pure
  compute-closings.ts    # Requirements 2, 3, 4, 7, 12: JoinResults + offices + gazetteer + postcode + reach + closings -> ClosedResult, pure, no DOM
  view-model.ts          # Requirements 5, 6, 8, 11: ClosedResult + state -> ClosedView, pure, no DOM
  render.ts              # Requirements 5, 6, 8, 9, 10: doc + element + ClosedView -> DOM, text only
tests/
  closings-read.test.ts, closings-read.property.test.ts
  closings-compute.test.ts, closings-compute-*.property.test.ts
  closings-render.test.ts, closings-render.property.test.ts
  closings-view-model.test.ts
  closings-source-hygiene.test.ts
  closings-generators.ts (shared generators, not a test)
```

### `read-closings.ts`

```ts
export const CLOSINGS_FILE = 'data/cache/fdic-closings.json';
export const CLOSINGS_NOTE_FILE = 'data/cache/fdic-closings.note.json';
export const CLOSING_CODE = 721;

export interface ClosingEvent {
  cert: number;
  instName: string;
  transNum: number;
  uninum: number;
  closingDate: string;    // the first ten characters of EFFDATE, YYYY-MM-DD, as written
  closingYear: number;    // the first four characters of closingDate, as a whole number
  offAddr: string;
  offCity: string;
  offZip: string;
  offLat: number | undefined;   // finite number, else undefined (Position_Not_Recorded)
  offLon: number | undefined;
}

export interface ClosingsReadResult {
  events: ClosingEvent[];   // each Closing_Event once; two records of one UNINUM and one date -> the smaller TRANSNUM
  latestYear: number | undefined;  // greatest closingYear over every Closing_Event, undefined when none
}

// Pure. Takes the Closings_Copy text. Keeps only CHANGECODE === 721. De-duplicates on (uninum, closingDate),
// keeping the record with the smaller TRANSNUM. Reads closingDate as EFFDATE.slice(0,10), with no time-zone
// conversion. Fails (throws) on invalid JSON / not an array of objects (names CLOSINGS_FILE), or on a record
// with no whole-number CERT or an EFFDATE whose first ten characters are not a calendar date written
// YYYY-MM-DD (names CLOSINGS_FILE and the record's index), never dropping such a record in silence.
export function parseClosings(json: string): ClosingsReadResult;

// Pure. Returns the Closings_Note's requestedAt. Fails on invalid JSON or a missing/non-text requestedAt
// (names CLOSINGS_NOTE_FILE).
export function parseClosingsNote(json: string): { requestedAt: string };
```

The reader is a pure function of the text it is given (Requirement 1.7): no file access, no network, no key. It mirrors the shape of `read-offices.ts`. A calendar-date check rejects `2019-02-30` and the like (Requirement 1.5). `closingYear` is `Number(closingDate.slice(0, 4))`.

### `compute-closings.ts`

```ts
import type { AccountRow } from '../accounts/read-accounts-table.js';
import type { GazetteerReadResult } from '../gazetteer/read-gazetteer.js';
import type { JoinResult } from '../join/join.js';
import type { ClosingEvent } from './read-closings.js';

export const EARLIEST_COUNTED_YEAR = 2019;

export interface ClosedBranch {
  closing: ClosingEvent;
  distanceKm: number;
  positionNotRecorded: boolean;   // placed at the centre of its OFF_PZIP5
}

export interface ClosedSummary {
  closedTotal: number;
  beforeCount: number;            // closingYear < 2019
  yearCounts: Array<{ year: number; count: number }>;  // 2019..latestYear ascending, zeros kept
}

export interface ClosedResult {
  list: ClosedBranch[];           // ordered: distance, then earlier date, then smaller TRANSNUM
  summary: ClosedSummary;
  unplacedCount: number;          // Table_Closings with no position whose OFF_PZIP5 is not in the gazetteer
}

// Pure, no DOM. Takes only the postcode, the reach, the gazetteer, the join results, the rows and the
// already-read closings. Keeps a Closing_Event as a Table_Closing iff its cert is the cert of an
// Institution the Join ties to at least one row. Places it by (offLat, offLon) when both finite, else by
// the centre of offZip in the gazetteer; a not-recorded closing whose offZip is not in the gazetteer is
// Unplaced (left out, counted in unplacedCount, never shown). Distance is distanceKm from the centre to
// the Closing_Position, multiplied by no factor. Includes it iff distance <= reach * (1 + REACH_ROUNDING_ALLOWANCE).
// latestYear is passed in from the reader, so the summary's year range is the register's, not the list's.
export function computeClosed(
  postcodeText: string,
  reach: number,
  gazetteer: GazetteerReadResult,
  joinResults: Map<number, JoinResult>,
  rows: AccountRow[],
  closings: ClosingEvent[],
  latestYear: number | undefined,
): ClosedResult;
```

The set of tied CERTs is built from the JoinResult map exactly as `plain-screen` holds it: for each `{ outcome: 'tied', institution }` whose row number is a row of the table, add `institution.cert`. No `FRM_` field is read anywhere in this module (Requirement 2.4). A row the Join left Untied adds no CERT (Requirement 2.5). `REACH_ROUNDING_ALLOWANCE` is imported from `src/answer/answer.ts`, the one the Answer_Computation uses, so the edge of the Reach is the same for closings and accounts (Requirement 3.2).

The summary's `yearCounts` holds one entry for every whole year from 2019 to `latestYear` inclusive, with a count of 0 for a year in which nothing closed (Requirement 4.3). When `latestYear` is undefined (no Closing_Event in the copy) the summary is `{ closedTotal: 0, beforeCount: 0, yearCounts: [] }` (Requirement 4.6). When `latestYear < 2019`, `yearCounts` is empty and only `beforeCount` can be non-zero.

### `view-model.ts`

```ts
import type { ClosedResult, ClosedBranch } from './compute-closings.js';

// A closed branch, after the display rules of Requirements 5, 6 and 11 are applied. Carries only
// what Requirement 11.5 allows: the INSTNAME, the address parts, the Closing_Date, and whether the
// position is not recorded. No distance, no FRM_ field, no CHANGECODE, no TRANSNUM, no UNINUM.
export interface ClosedBranchView {
  instName: string;
  addressLine: string;    // offAddr, offCity, offZip joined, shown inside the <s> element
  closingDate: string;    // YYYY-MM-DD, shown inside the <s> element and so in the list item
  positionNotRecorded: boolean;
}

export interface ClosedSummaryView {
  closedTotalLine: string;      // e.g. "Closed low-cost-account branches within reach: 4"
  beforeLine: string;           // "before 2019: <beforeCount>"
  yearLines: Array<{ year: number; count: number }>;  // ascending
}

// What the page shows for the closed branches, one of:
export type ClosedView =
  | { kind: 'shown'; branches: ClosedBranchView[]; summary: ClosedSummaryView; dateLabel: string;
      noneClosedStatement: string | null }   // dateLabel = Closings_Date_Label; statement set iff the list is empty
  | { kind: 'not-loaded'; message: string }   // Closings_Not_Loaded_Statement, with a Located_Answer only
  | { kind: 'hidden' };                        // nothing shown (non-Located_Answer, or closings unusable with a non-Located_Answer)

// Pure, no DOM. Builds the ClosedView from the computation's result, the Closings requestedAt, the
// kind of Answer and whether the closings files were usable. Writes the None_Closed_Statement with the
// Reach and the Postcode as typed when the list is empty.
export function buildClosedView(args: {
  answerKind: 'located' | 'not-located';   // located = lists accounts or says none nearby
  closingsUsable: boolean;
  result: ClosedResult | null;
  requestedAt: string | null;
  notLoadedPath: string | null;            // first closings file, in loader order, that failed
  postcodeAsTyped: string;
  reachAsTyped: string;
}): ClosedView;
```

The None_Closed_Statement, the Closed_Label, the Position_Note, the Closings_Date_Label and the Closings_Not_Loaded_Statement are System_Text written here, in fixed words that use "low-cost account" and avoid every Banned_Word (Requirement 11). The view carries no distance and no travel time for a closing (Requirement 6.3); `ClosedBranchView` has no such field.

### `render.ts`

```ts
import type { ClosedView } from './view-model.js';

// Takes a document, the element to render into (a container the page gives it), and the view.
// Every string is set with textContent or a text node; innerHTML is never set; no <a> and no href is
// created (Requirements 5.5, 10.4). Each closed branch is one <li>; its addressLine and closingDate
// stand in an <s> element inside that <li>; the instName and the Closed_Label stand in the <li>; the
// Position_Note, where it applies, stands in the <li> outside the <s>. The summary and the date label
// follow the list. For 'not-loaded' it writes the one message. For 'hidden' it writes nothing.
export function renderClosed(doc: Document, root: HTMLElement, view: ClosedView): void;
```

`<s>` is chosen over `<del>`/`<strike>`; the locked test accepts any of the three. The Closing_Date is placed inside the `<s>` so it stands both in the struck-out element and in the nearest list item, as the locked test asks (Requirement 5.4). The address stands only inside the `<s>` (Requirement 5.6).

### Changes to the plain page

- **`src/page/loading.ts`** — `FILE_ORDER` gains two paths at the end, after the nine: `data/cache/fdic-closings.json` then `data/cache/fdic-closings.note.json`. The first nine keep their order and index (Requirement 9.1). `firstFailure` must NOT fail the whole load when only a closings file fails: the two closings paths are excluded from `firstFailure`'s "first nine" decision, and their outcomes are passed through for `buildPageState` to classify. The cleanest shape is to keep `firstFailure` over the first nine and have `buildPageState` read the two closings attempts separately.
- **`src/page/dom.ts`** — `PageState` gains, when the load of the first nine succeeds, a `closings` field: either `{ ok: true; result-input... }` built from the two closings texts, or `{ ok: false; notLoadedPath }` when either closings file is missing, refused, unreadable, or rejected by `parseClosings`/`parseClosingsNote`. `buildPageState` reads the two closings texts with `read-closings.ts`; a failure there sets `closings.ok = false` and never fails the page. `answerFor` calls `computeClosed` only for a Located_Answer, then `buildClosedView`, and carries the `ClosedView` on the returned view model. `render` calls `renderClosed` into a closings container after the Answer.
- **`src/page/view-model.ts`** — the `listed` and `statement` view-model kinds (the Located_Answer kinds) gain an optional `closings?: ClosedView` field that only carries the result of `buildClosedView`; no other field changes.
- **`index.html`** — changed only if a container element is needed for the closings block; otherwise `render` appends one. Spelling, labels and order of existing elements stay (Requirement 10.6).

The loader's request for the two files is the same on every load and carries neither the Postcode nor the Reach (Requirements 9.6, 9.7, 13.2): they ride in `loadAllFiles`, which already requests each `FILE_ORDER` path once, relative to the page, with no per-submit variation. The Dev_Server already serves `data/cache/` (its `SERVED` prefix), so it needs no change (Requirement 13.3).

## Data Models

No new persisted data. The new shapes are `ClosingEvent`, `ClosingsReadResult`, `ClosedBranch`, `ClosedSummary`, `ClosedResult`, `ClosedBranchView`, `ClosedSummaryView` and `ClosedView` above. Every field of a view traces to a field of a Closing_Event (address, city, zip, instName, date), a computed count, or a fixed System-authored string.

**Banned_Words** (as `plain-screen` and `product.md` give them): "free", "no fee", "no minimum", "certified", "guaranteed", "every account", "all banks", "door to door". **Empty_Cell_Text, Disclaimer, Low_Cost_Name** are reused from `plain-screen`.

### The loader and the closings-not-loaded path

`FILE_ORDER` in `src/page/loading.ts` holds eleven paths: the nine of `plain-screen` in their present order, then `data/cache/fdic-closings.json`, then `data/cache/fdic-closings.note.json`. The locked test and `loadAllFiles` ask for every path of `FILE_ORDER`, so adding the two paths there is what makes the locked test's loader answer them. A new exported constant `CORE_FILES = FILE_ORDER.slice(0, 9)` and `CLOSINGS_FILES = FILE_ORDER.slice(9)` split the list. `firstFailure` walks `CORE_FILES` only, so its message and its "first failing file" rule stay as `plain-screen` Requirement 10 has them. It returns `byPath` for the nine as before.

`buildPageState` then reads the two closings attempts on their own:

1. If the first nine fail, the state is `{ ok: false }` as today. No closings state exists, so no not-loaded statement is shown (Requirement 9.3).
2. If the first nine succeed, each closings attempt is checked in loader order. A missing entry, an `Error` or a text that `parseClosings` or `parseClosingsNote` rejects makes `closings` `{ ok: false, notLoadedPath }`, where `notLoadedPath` is the first of the two paths that failed. Otherwise `closings` is `{ ok: true, events, latestYear, requestedAt }`.
3. `answerFor` builds the Answer exactly as now. For a Located_Answer it adds the closed view: `computeClosed` and `buildClosedView` when `closings.ok`, else the not-loaded view. For every other kind of outcome it adds nothing.

The Answer's listed accounts are the same whether `closings.ok` is true or false (Requirement 9.2), because `computeAnswer` is called with the same arguments in both cases.

The existing plain-screen tests that count or order the saved files (`tests/page-loading.test.ts`, `tests/page-loading.property.test.ts`, `tests/page-load.test.ts`, `tests/page-requests.property.test.ts`, `tests/page-state.test.ts` and `tests/page-submit*.ts` helpers that build nine-file maps) change in one way only: they name eleven files, with the two closings paths last (Requirement 9.9). Made-up files in tests that build a state add made-up closings texts. A dated note of 4 December 2026 in `.kiro/specs/plain-screen/requirements.md` names this spec as the reason. That note is a change to another spec's file and is a task for the maintainer to confirm before it is made.

### Where the Unplaced_Count lives (requirements vs. the maintainer's request)

Requirement 3.5 and the glossary place the Unplaced_Count in the **result of the computation** (`compute-closings.ts`), because deciding that a closing is Unplaced needs the Gazetteer_Copy (a not-recorded position whose `OFF_PZIP5` is not in the gazetteer), and the reader, by Requirement 1.7, is a pure function of one file's text and never sees the gazetteer. The maintainer's request was that the **reader's note** count such records. These differ: the reader cannot tell an Unplaced closing from a placed one, because placement depends on the gazetteer the reader does not hold.

**The design follows the requirements:** the Unplaced_Count is returned by `computeClosed` in `ClosedResult.unplacedCount`, and is never shown (Requirement 11.7). Reason: only the computation holds the gazetteer, so only it can decide Unplaced; putting the count in the reader would need the reader to take the gazetteer, breaking Requirement 1.7. If the maintainer wants a count in the reader, the honest count the reader can give is "records in Position_Not_Recorded" (no finite lat/lon), which is not the same as Unplaced; that would be a change to Requirement 1 and should be made there first. This is flagged as an open question below.

### README, Walk and Hand_Check

**README** (Requirement 14). Only three parts change, in the change that adds the modules:

- "What it does today": add a paragraph that the page shows the closed branches that the FDIC register's saved history records for the banks of the table within the reach, each struck out with its date, never offered, with their count and their count by year, and that this behaviour is "not run".
- "Not built yet": remove the line "Closed branches, struck out with the date the register gives." and keep the other two lines.
- "Sources and credits": add that the closed branches come from the FDIC register's history of branch events, saved under `data/cache/` with the date its note gives (read on the `requestedAt` of `fdic-closings.note.json`), and repeat no claim the register does not make.

The words of these parts use no Banned_Word, the disclaimer sentence stays, and an example test reads the repository's `README.md` for both (Requirement 14.6). The Not_Run_Marker is the word "not run" in the new "What it does today" paragraph. The last task turns it to "run" with the date of the Hand_Check.

**Walk** (Requirement 15). Kiro drives a real browser through the playwright MCP server on the page `npm run dev` serves, for 89169 at reach 10 (the locked test's postcode), and not 89115. The report goes under `docs/kiro/evidence/` and records, for the postcode, the Closed_Total, the Before_Count, the Year_Counts, the Closings_Date_Label, whether each closed branch stood struck out with its date, and whether any stood outside a struck-out element. The report names no bank. A screenshot is saved only if it shows no bank's name (the entries show the register's `INSTNAME`, so the screenshot is likely to be left out, and the report then says why). The Walk names step 1 of `demo-path.md`, and step 4 so far as the closed label is concerned. The Walk is made after the tasks and is not run by `npm test`.

**Hand_Check.** The maintainer makes it, outside Kiro, in a browser, on the real saved files through the Dev_Server, for the same postcode, and records that each closed branch stands as the saved copy holds it, struck out, with its date, and never offered. The last tasks, in order: run `npm run accept` and record the result (an absent keys file is reported, nothing changed); stop for the Walk and the Hand_Check and keep the marker at "not run"; then turn the marker to "run" with the Hand_Check's date.

## Open questions

1. **Unplaced_Count: reader or computation?** The requirements put it in the computation's result; the maintainer asked for the reader's note to count such records. The design follows the requirements (above). If the reader should count, Requirement 1 must first say which count it is, because the reader cannot know which records are Unplaced.
2. **Open-office check.** The finding is "none" (see the Overview). The check was done by reading the Offices_Copy, not by a script, because the shell command that would have run the script was not answered. The comparison was by house number and street name across the two copies' different spellings. If the maintainer wants it repeated by a script, that is a short read-only script outside the repository's tests.
3. **Another spec's file.** Requirement 9.9 asks for a dated note in `.kiro/specs/plain-screen/requirements.md`. This design does not write it; it is a task, to be confirmed.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties for the rules that must never break come first, per `spec-conventions.md`. Of the ten properties of `docs/research/acceptance.md`, three concern the closed branches: "a closed branch is never offered" (first below), "widening the reach never removes" (read here for closings), and "the answer does not depend on row order". Matching unchanged by case, punctuation and a legal tail is held by the Join, which this spec calls unchanged. The properties "every listed account is a row of the table" and "two entries of one institution never both appear" concern the Listed_Accounts, not the Closed_Branch_List; one institution may have several closed branches.

### Property 1: A closed branch is never offered

*For any* made-up files, Postcode and Reach, no entry of the Closed_Branch_List is an entry of the list of Listed_Accounts, and the Listed_Accounts the page shows are the same, in the same order, with and without the Closings_Copy; and no Closed_Branch is the Nearest_Office of a Listed_Account or carries a Bank_Distance.

**Validates: Requirements 7.1, 7.2, 7.3, 7.6, 12.1**

### Property 2: Widening the Reach never removes a closed branch

*For any* made-up files and any two Reaches R1 not greater than R2, every Closed_Branch of the list for R1 is in the list for R2, and the Closed_Total for R1 is at most the Closed_Total for R2.

**Validates: Requirements 12.2**

### Property 3: The closed branches do not depend on the order of any input's rows

*For any* made-up files, the Closed_Branch_List and the Closed_Summary are the same, in the same order, for any order of the rows of the Accounts_Table, the Trade_Names_Table, the Register, the Offices_Copy and the records of the Closings_Copy.

**Validates: Requirements 3.7, 5.2, 12.3**

### Property 4: Every closed branch is a tied code-721 closing within reach

*For any* made-up files, every entry of the Closed_Branch_List is a Closing_Event of the Closings_Copy whose `CHANGECODE` is 721 and whose `CERT` the Join ties to a row of the Accounts_Table, and whose distance from the Centre to its Closing_Position is at most the Reach with the Closed_Branch allowance.

**Validates: Requirements 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 12.4**

### Property 5: Irrelevant records never change the closed branches

*For any* made-up files, adding to the Closings_Copy a record of any code other than 721, or a code-721 record whose `CERT` no row ties to, or a code-721 record identical by `UNINUM` and Closing_Date to one already present, leaves the Closed_Branch_List unchanged; and changing any `FRM_` field of any record changes neither the list nor the summary.

**Validates: Requirements 1.1, 2.4, 2.5, 12.6**

### Property 6: The summary conserves and splits the total by year

*For any* made-up files, the Before_Count plus the sum of the Year_Counts equals the Closed_Total; the Year_Counts hold one entry for every whole year from 2019 to the Latest_Year in ascending order, zeros kept, and none outside that range; the Latest_Year is the greatest Closing_Year over every Closing_Event of the copy; and each Closing_Year is the first four characters of the Closing_Date as written, with no time-zone conversion.

**Validates: Requirements 4.1, 4.3, 4.4, 4.5, 4.7, 4.9, 12.5**

### Property 7: The reader round-trips the closings

*For any* made-up list of Closing_Events written as records of the saved file's shape by the test's own writer, reading them back gives the same Closing_Events (each once, de-duplicated by `UNINUM` and Closing_Date to the smaller `TRANSNUM`), with the Closing_Date taken as the first ten characters of `EFFDATE` with no time-zone conversion even for a time near midnight.

**Validates: Requirements 1.1, 1.8, 1.9**

### Property 8: Every closed branch is shown struck out with its date, and nowhere else

*For any* made-up Located_Answer with a Closed_Branch_List, the rendered page contains, for each Closed_Branch, its address inside an `<s>` element, its Closing_Date inside that element and so in its list item, and its address nowhere outside a struck-out element; the Closed_Summary is shown with the Closed_Total, the Before_Count under "before 2019", then each Year_Count under its year ascending; and the Closed_Total equals the number of struck-out entries shown.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.6, 5.7, 5.8, 4.2, 4.10**

### Property 9: No field of a closing is ever rendered as markup or a link

*For any* field value of a Closing_Event, including one holding `<`, `>`, `&`, a text shaped like a script element, or a web address, rendering the view produces a DOM in which that value appears only as text content, in no element with an `href` and in no anchor element.

**Validates: Requirements 5.5, 10.4**

### Property 10: The Position_Note shows exactly when the position is not recorded, and no distance is shown

*For any* made-up Closed_Branch, the Position_Note stands in its list item outside the struck-out element when the branch is in Position_Not_Recorded, and nowhere when it has a recorded position; and no distance, walking time or travel time is shown for any Closed_Branch.

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 11: The page shows exactly one closed outcome, matched to the Answer and to whether the files loaded

*For any* Answer kind and any loadability of the two closings files, the page shows: the Closed_Branch_List, the Closed_Summary and the Closings_Date_Label for a Located_Answer with both files usable (the None_Closed_Statement and a Closed_Total of 0 when the list is empty); the Closings_Not_Loaded_Statement once, and no closed content, for a Located_Answer with a closings file unusable; and none of the closed content, the None_Closed_Statement or the not-loaded statement for a non-Located_Answer (not-in-gazetteer, invalid Postcode or Reach, or a first-nine load error). The Disclaimer is shown once, from `plain-screen`, never a second time for the closings.

**Validates: Requirements 8.1, 8.5, 8.6, 9.2, 9.4, 9.5**

### Property 12: The Closings_Date_Label carries the note's date unchanged

*For any* made-up Closings_Note whose `requestedAt` is a distinct made-up string, the Closings_Date_Label shows that string unchanged, with nothing typed, computed or reformatted.

**Validates: Requirements 8.4**

### Property 13: System_Text stays inside the allowed claims

*For any* ClosedView the System can produce from any Answer kind and any loadability — including an empty list, the Closings_Not_Loaded_Statement and each message of Requirement 9 — the System_Text uses the word "closed" only in the Closed_Label, uses no Banned_Word, writes "account"/"accounts" only with "low-cost" before it, and shows no fact about a closed branch other than its address, its Closing_Date, the `INSTNAME`, the Position_Note where it applies and the counts of Requirement 4; it shows no `FRM_` field, `CHANGECODE`, `TRANSNUM`, `UNINUM`, `ORG_ROLE_CDE`, Left_Out_Count or Unplaced_Count. The fields of a History_Event are not scanned for Banned_Words.

**Validates: Requirements 11.1, 11.2, 11.3, 11.5, 11.6, 11.7**

### Property 14: The requested files are the eleven fixed paths and never vary with the boxes

*For any* sequence of submits with different valid, invalid or empty Postcode_Box/Reach_Box values, the set of paths the page requests is exactly the eleven of `FILE_ORDER` (the nine of `plain-screen` plus the two closings paths), requested with byte-identical request details every time, once on load, and never `keys.csv`, a file of `data/timetables/` or of `data/derived/`, and never carrying the typed text.

**Validates: Requirements 9.6, 9.7, 13.1, 13.2, 13.4**

## Error Handling

| Condition | Handling | Requirement |
|---|---|---|
| Closings_Copy not valid JSON / not an array of objects | `parseClosings` throws naming `data/cache/fdic-closings.json`; `buildPageState` marks closings unusable, page shows the Closings_Not_Loaded_Statement with a Located_Answer | 1.4, 9.2 |
| A record with a bad `CERT` or `EFFDATE` | `parseClosings` throws naming the file and the record's index; closings unusable, never dropped in silence | 1.5 |
| Closings_Note not JSON / lacks `requestedAt` | `parseClosingsNote` throws naming the note file; closings unusable | 1.6 |
| A closings file missing, refused or unreadable | not a failure of the page: Answer shown unchanged, not-loaded statement once with a Located_Answer, naming the first closings file in loader order that failed | 9.2, 9.3 |
| A first-nine file fails | `plain-screen` Requirement 10 holds unchanged; no not-loaded statement, no closed content | 9.3, 9.5 |
| Non-Located_Answer (not-in-gazetteer, invalid input) | no closed content, no not-loaded statement, no None_Closed_Statement | 8.5, 9.4, 9.5 |
| A Closing_Event in Position_Not_Recorded whose `OFF_PZIP5` is not in the gazetteer | Unplaced: left out, counted in `unplacedCount`, never shown | 3.5 |

## Testing Strategy

**Dual approach.** Example tests fix specific cases and edge cases; property tests (fast-check) hold the universal rules over generated inputs. Every test name carries the Requirement and criterion it checks (Requirement 15.9). No test runs a browser or checks a time (Requirements 15.7, 15.10). Tests read nothing under `data/accounts/`, write nothing under `data/`, and call no outside service (Requirement 13.6); made-up files live in memory or under a temporary path.

**Property tests** (fast-check, in `tests/closings-*.property.test.ts`):
- Minimum 100 generated cases per property; **1,000** for Properties 1, 2 and 3 (the rules that must never break), per `spec-conventions.md` and the testing steering.
- Each carries the comment `Feature: closed-branches, Property <n>: <title>` and names the requirements it validates.
- Generators (`tests/closings-generators.ts`) make the awkward inputs Requirement 12.7 lists: an empty Accounts_Table, one row, two rows of one institution, a closing exactly at the edge of the Reach, a closing without a position, two closings of one institution, closings in one year, two records of one `UNINUM` and one date, a closing without position whose postcode is not in the gazetteer, a closing at the address of an open office, names differing only in case, punctuation or a legal tail, and a row with no page address.
- On failure, the shrunk counterexample is kept as an example test named after the fault; the property, the generator and the case count are never loosened (Requirement 12.8).

**Example tests** (in `tests/closings-*.test.ts`): the reader on the files of Requirement 1.10 (empty array, one record, a record whose `EFFDATE` carries a time near midnight, a null `OFF_LATITUDE`, a null `FRM_CERT`, records of other codes including one in a later year than every closing, two records of one `UNINUM` and one date, two records of one `UNINUM` on different dates); the fixed statements (None_Closed_Statement, Closings_Not_Loaded_Statement) and their wording against the forbidden phrasings of Requirement 11.4; the loader order (eleven paths, first nine unchanged, closings last); the failure modes of Requirement 9.8; an open office at a made-up closing's address (Requirement 7.4); the render on `tests/page-fake-dom.ts`. Each expected value is derived from the made-up input by a separate calculation, never copied from the code's own output.

**Source-text scans** (`tests/closings-source-hygiene.test.ts`): the files under `src/closings/` import no file of `src/page/` and name none of `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon` (Requirement 10.2); the view model and computation name no DOM type (Requirement 10.3); the existing name test of `account-join` covers `src/closings/` (Requirements 2.6, 2.8).

**The locked acceptance test** (`tests/acceptance/closed-branches/closed-branches.test.ts`, frozen) is the end-to-end gate on the repository's saved files for 89169 at 10 km. This spec adds the two closings paths to the loader so the test's `savedFileFetch` answers them from the saved files. The counts and the year split are reported by the Walk, never gated.

**No property-based testing of** the Walk, the Hand_Check, the Dev_Server serving (an example test with a made-up `data/cache` file suffices), the README text (example checks), or the loader order (one example): these do not vary meaningfully with generated input.

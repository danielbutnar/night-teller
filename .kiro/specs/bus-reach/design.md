# Design Document

## Overview

This design covers the bus trip: a reader of a transit timetable in the common open format (GTFS), a search for the earliest arrival from a postcode's centre to a branch on foot or by bus, a command (`npm run trips`) that runs that search for every postcode and branch the Answer reaches and writes the result to `data/derived/trips.json`, and a change to the plain page (`plain-screen`) that shows each trip with a choice of Mode (on foot or by bus) and of minutes.

This spec serves steps 2, 3, 5, 8 and 9 of the demonstration path. It does not serve steps 7 to 9 as a block: step 7 is the printed sheet, which belongs to the designed screen. The manual Walk through the Page that the tasks record covers Postcode 89115 as well as Postcode 89169, so that step 5's sentence (none within 30 minutes, and the quickest) is seen, and its report names steps 2, 3 and 5.

Six parts, kept apart the same way `postcode-answer` keeps the Join apart from the file-touching runner, and the same way `plain-screen` keeps its pure view-model apart from its DOM glue:

1. **The Timetable reader** (`src/timetable/read-timetable.ts`, `src/timetable/zip.ts`, `src/timetable/calendar.ts`) — pure functions from a zip file's bytes (or, once unzipped, GTFS text) to a `Timetable` value. No file access, no network.
2. **The search** (`src/timetable/search.ts`) — a pure function from a `Timetable`, a start position, a Destination, a Service_Day and a Start_Time to a `Journey`. No file access.
3. **The Trips_Command** (`scripts/trips.mjs`) — the only code that opens the Timetable_File. It reads the Settings_File, the Gazetteer_Copy, the Offices_Copy, the Register, the Accounts_Table and the Trade_Names_Table (the last through the existing join code), computes the Answer of `postcode-answer` for every Served_Postcode, runs the search for every Branch an Answer lists, and writes `data/derived/trips.json`.
4. **The Trips_File reader and page module** (`src/page/trips.ts`) — a pure function from already-read `trips.json` text to either a usable set of Trips or "unusable," plus the pure filtering/counting/rendering-input logic Requirement 7 asks for. `src/page/dom.ts` (already built by `plain-screen`) gains the `fetch` of this one more file and the two new controls' wiring; no other existing `src/page/` file changes except where this design says so.
5. **The Trip_Report** (`tests/acceptance/bus-reach/run.mjs`) — reads `data/derived/trips.json`, replays each Trip against the real Timetable_File when present, and prints; never fails the run; mirrors the shape of `tests/acceptance/postcode-answer/run.mjs`.
6. **The serving and the publishing of the Trips_File** (Requirement 14) — two changes to existing files that let the Trips_File reach the page: `scripts/dev-server.mjs` gains one `SERVED` entry for `/data/derived/trips.json`, and `.github/workflows/pages.yml` copies that one file into the Site_Folder when it is in the repository and fails its site check if any other file of `data/derived/` is there. The Timetable_File is never served or published.

**Status: not run.** Nothing of this spec has run in this repository yet (Requirement, Introduction). Every description below is a design to build against, not a report of what has been seen.

### Why a Reference_Calculator, apart from the search

Requirement 5 (`spec-conventions.md`'s four trip properties, taken from `docs/research/acceptance.md`) asks for "a second calculator of the earliest arrival at every stop, written apart from the search and sharing no code with it." A model-based property is only as strong as the model's independence: if the model reused the search's own boarding/walking logic, a shared bug would pass both. So `tests/reference-calculator.ts` (under `tests/`, per Requirement 5.6, never under `src/`) implements the same specification — Dijkstra-style relaxation over stop-time events, in time order, with walk edges — using a different algorithm shape (a single priority-queue sweep over all stops at once, rather than the search's own repeated "earliest departure at a stop" lookups) and no imported helper from `src/timetable/search.ts`. It may import `src/distance/great-circle.ts` (already shared by every spec, including `postcode-answer`) and the Timetable's own types, since those are data shapes and a trusted primitive, not search logic.

### Why the Trips_Command is the only file-touching, timetable-touching code

Mirroring `account-join`'s own rationale for keeping the Join apart from `scripts/accept.mjs`: giving `src/timetable/*.ts` and `src/page/*.ts` no dependency on `node:fs`, and giving the search no parameter shaped like a file path, makes "the published page never reads the timetable" and "no test of `npm test` reads the real file" true partly by construction (nothing under `src/` or `tests/*.test.ts` can open it) and partly behavioral (checked by the source-hygiene scan of Requirement 12 and the import-boundary check below). Only `scripts/trips.mjs` and `tests/acceptance/bus-reach/run.mjs` import the zip reader with a real file path; both say so and stop when the file is absent (Requirements 1.2, 11.5).

## Architecture

```mermaid
flowchart LR
    TT[data/timetables/rtcsnv/google_transit.zip\nnever committed] -->|read only by| TC[Trips_Command\nscripts/trips.mjs]
    SF[data/trips-settings.json] -->|read by| TC
    GZ[data/cache/census-gazetteer.txt] -->|read by| TC
    OF[data/cache/fdic-offices.json] -->|read by| TC
    RG[data/cache/fdic-institutions.json] -->|read by| TC
    AT[data/accounts/accounts.csv] -->|read by| TC
    TN[data/accounts/trade-names.csv] -->|read by| TC

    TC -->|bytes| ZIP[src/timetable/zip.ts\nnode:zlib only]
    ZIP -->|GTFS text| RT[src/timetable/read-timetable.ts\nsrc/timetable/calendar.ts]
    RT -->|Timetable| TC
    TC -->|Reach, join code| ANS[computeAnswer\nsrc/answer/answer.ts\nunchanged]
    ANS -->|Answer, per Served_Postcode| TC
    TC -->|Timetable, Centre, Destination, Service_Day, Start_Time| SEARCH[search\nsrc/timetable/search.ts]
    SEARCH -->|Journey| TC
    TC -->|writes| TF[data/derived/trips.json\npublic once its .gitignore line is changed outside the tasks]

    TF -->|one SERVED entry| DS[scripts/dev-server.mjs]
    TF -->|copied when present, site check allows no other derived file| PW[.github/workflows/pages.yml]
    DS -->|served from its own origin| PT
    PW -->|published from its own origin| PT
    TF -->|fetch, page's own origin| PT[src/page/trips.ts\npure]
    PT -->|filtered/counted view input| VM[src/page/view-model.ts\nextended]
    VM --> DOM[src/page/dom.ts\nextended]

    TR[tests/acceptance/bus-reach/run.mjs] -->|reads| TF
    TR -.->|replays against, when present| TT
    TR -->|prints| OUT[npm run accept output]

    REF[tests/reference-calculator.ts\nshares no code with search] -.->|compared against, in tests only| SEARCH
```

`src/timetable/*.ts` and `src/page/*.ts` never appear on an arrow to `TT` (the zip file) or to `node:fs`. `TR` reads `TT` directly, by its own fixed path, exactly as `TC` does, and both say so and stop when it is absent.

### File layout

```
src/
  timetable/
    zip.ts              # Requirement 1: central-directory read, node:zlib inflate (stored + deflated)
    read-timetable.ts    # Requirement 1: GTFS_Files -> Timetable; stop-time >24:00:00 rule
    calendar.ts           # Requirement 2: Calendar_Day_Active
    search.ts             # Requirements 3, 4: earliest-arrival search, Trip/Journey shaping
    settings.ts           # Requirement 2: parseTripsSettings, pure parser of the Settings_File text; throws naming the file and the fault
    trips-build.ts        # Requirement 6: pure; the Served_Postcodes and the Trips (Journey and Walking_Journey) for each listed Branch, from values already read
    trips-file.ts         # Requirements 6, 13: pure; writes the Trips_File text and nothing else. It does not read the text back: readTripsFile is in src/page/trips.ts, because the page's build imports nothing from src/timetable/. The Trips_File's types live in src/page/trips.ts; this module imports them as types only (import type)
  page/
    trips.ts              # Requirement 7, 8, 13: pure Trips_File reader, filter, counts, Day_And_Time
    view-model.ts          # extended (Requirement 7.8, 9.1, 13.5): trip fields, Agency_Credit, Day_And_Time
    dom.ts                 # extended (Requirement 7.1-7.3, 9): Mode/minutes controls, agency credit rendering
scripts/
  trips.mjs                # Requirements 2, 6: the Trips_Command
  dev-server.mjs           # changed, Requirement 14: one more entry in SERVED
.github/workflows/
  pages.yml                # changed, Requirement 14: copy step and Site_Folder check
package.json               # changed: script "trips"; "accept" gains the Trip_Report
tests/
  reference-calculator.ts  # Requirement 5.6: the model, shares no code with src/timetable/search.ts
  trips-publish.test.ts    # Requirement 14: example tests that read dev-server.mjs and pages.yml
  acceptance/bus-reach/run.mjs   # Requirement 11: the Trip_Report
```

No file under `src/accounts/`, `src/register/`, `src/offices/`, `src/gazetteer/`, `src/join/`, `src/distance/`, `src/answer/`, `src/accept/`, or `src/page/rule.ts`/`request.ts`/`loading.ts` is touched; `src/page/view-model.ts` and `src/page/dom.ts` gain fields and functions but keep every existing export.

## Components and Interfaces

### `src/timetable/zip.ts`

```ts
// Reads a zip's central directory and returns, for each entry, its name and inflated bytes.
// Supports only "stored" (method 0) and "deflate" (method 8) entries, with node:zlib's
// inflateRawSync for the latter; any other compression method throws naming the entry.
export function readZipEntries(zipBytes: Uint8Array): Map<string, Uint8Array>;
```

A thin wrapper used only by `read-timetable.ts`; `readZipEntries` never touches a file path, it takes bytes. The caller (`scripts/trips.mjs` for the real file, or a test's own zip-writer for a made-up one) does the `readFileSync`.

### `src/timetable/read-timetable.ts`

```ts
export interface Stop { id: string; name: string; lat: number; lon: number; }
export interface Route { id: string; label: string; }           // "label" = short/long name joined per Requirement 4's Route_Label
export interface StopTime { tripId: string; stopId: string; sequence: number; arrivalSeconds: number; departureSeconds: number; }
// arrivalSeconds/departureSeconds: seconds since midnight of the Service_Day; a GTFS time of
// 25:10:00 becomes 90600 (i.e. the day-after rule of Requirement 1.5 is folded into one flat
// second count, so the search never special-cases the day boundary).
export interface GtfsTrip { id: string; routeId: string; serviceId: string; headsign: string | null; }

export interface Timetable {
  stops: Map<string, Stop>;
  routes: Map<string, Route>;
  trips: Map<string, GtfsTrip>;
  stopTimesByTrip: Map<string, StopTime[]>;   // sorted by sequence
  calendar: CalendarRules;                     // Requirement 2.7; see calendar.ts
  feedVersion: string | null;                  // Requirement 13.2/13.3
}

// Throws, naming the missing/unreadable file, when a required GTFS_File is absent or malformed;
// names both calendar.txt and calendar_dates.txt when neither is present (Requirement 1.4).
export function readTimetable(entries: Map<string, Uint8Array>): Timetable;

// The inverse used only by tests' writer (Requirement 1.8's round trip): builds the zip bytes a
// made-up Timetable would produce, so tests/*.ts can write one with node:zlib and feed it back
// through readZipEntries + readTimetable.
```

`readTimetable` takes already-unzipped entries (`Map<string, Uint8Array>`, the exact shape `readZipEntries` returns) rather than a file path, so a test can build this map directly in memory without ever writing a temporary zip, and `scripts/trips.mjs` composes `readZipEntries(readFileSync(path))` then `readTimetable(...)`.

### `src/timetable/calendar.ts`

```ts
export interface CalendarRules {
  weekly: Map<string, { weekdays: boolean[]; startDate: string; endDate: string }>; // serviceId -> calendar.txt row
  added: Map<string, Set<string>>;     // serviceId -> set of YYYY-MM-DD added by calendar_dates.txt (exception_type 1)
  removed: Map<string, Set<string>>;   // serviceId -> set of YYYY-MM-DD removed (exception_type 2)
}

// Requirement 2.7's rule exactly: calendar.txt's weekday-within-dates, minus removed, plus added.
export function isServiceActive(rules: CalendarRules, serviceId: string, day: string): boolean;

// Requirement 2.4/2.5/2.6: true when at least one trip's service is active on `day`.
export function isCalendarDayActive(timetable: Timetable, day: string): boolean;
```

### `src/timetable/search.ts`

```ts
export interface Position { lat: number; lon: number; }

export type Leg =
  | { kind: 'walk'; fromName: string; toName: string; startSeconds: number; endSeconds: number }
  | {
      kind: 'ride';
      boardingStopName: string;
      alightingStopName: string;
      boardingPosition: Position; // lat and lon of the boarding stop's record (added 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 5)
      alightingPosition: Position; // likewise for the alighting stop
      departureSeconds: number;
      arrivalSeconds: number;
      routeLabel: string;
      headsign: string | null;
    };

export interface Journey {
  legs: Leg[];
  arrivalSeconds: number;
}

// The Earliest_Arrival search (Requirement 3). startSeconds is the Start_Time's seconds-since-
// midnight; `day` gates which trips board (Requirement 3.6, via calendar.ts). Always returns a
// Journey: at minimum the Walking_Journey (Requirement 3.7), since nothing in the walk rules can
// make a Walking_Journey invalid for any Destination.
export function findEarliestArrival(
  timetable: Timetable,
  start: Position,
  destination: Position,
  day: string,
  startSeconds: number,
): Journey;

// Every Straight_Distance is rounded to the nearest millimetre before any walk limit is compared with it and before
// any Walk_Time is computed from it, so a stop or Destination lying on a limit, up to the error of the arithmetic or of
// a test's geometry, counts as on it. The search and the Reference_Calculator each apply this rule in their own code.
// Pure arithmetic (Requirement 3.2): distance in metres (great-circle, times 1.3) to whole seconds,
// rounded up, at 1.25 metres/second; a walk time no more than a millionth of a second above a whole
// second counts as that second, so that rounding errors of the distance add no second.
export function walkSeconds(straightDistanceMetres: number): number;

export const START_WALK_LIMIT_METRES = 1000;   // Requirement 3.3
export const CHANGE_WALK_LIMIT_METRES = 300;    // Requirement 3.4
export const LAST_WALK_LIMIT_METRES = 1000;     // Requirement 3.9

// Requirement 4.7.
export function tripMinutesSeconds(journey: Journey, startSeconds: number): number;

// Requirement 4.2/4.3.
export function firstDepartureSeconds(journey: Journey): number | null;
```

**Search algorithm.** A label-correcting earliest-arrival search over stop-time *events* in departure order, the classic approach for a one-shot earliest-arrival query over a static timetable (no reason to invent a novel algorithm here; this is the same shape the RAPTOR/CSA family of transit routing algorithms use for a single-criterion earliest arrival — see e.g. [the RAPTOR paper's description of the earliest-arrival problem](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/raptor_alenex.pdf) for the standard formulation; this design does not import RAPTOR, it only borrows the "earliest arrival per stop, relaxed by boarding events in time order" idea, built from scratch in plain TypeScript):

1. `arrival[start] = startSeconds` (a virtual node for the start position, not a GTFS stop).
2. Walk edges from the start to every stop within `START_WALK_LIMIT_METRES` seed `arrival[stop]` candidates (Requirement 3.3). These seed *candidates only* — they do not block a later-discovered earlier boarding at the same stop (Requirement 3.8): the algorithm tracks, per stop, both "earliest time a rider is known to be present" (which a walk-from-start can set) and "earliest arrival of a Ride," and a Ride may board at a stop using either, since both count as "the rider is at that stop by then" per Requirement 3.6; what Requirement 3.5 forbids is a *walk-based change* (one more walk edge) leaving a stop that was only reached by the start-walk — not boarding a Ride there. Concretely: after any walk from the start, the only edges relaxed onward are Ride-boarding edges, never another walk edge (Requirement 3.5); after a Ride, both Ride-boarding edges (at the alighting stop, Requirement 3.6) and one walk edge within `CHANGE_WALK_LIMIT_METRES` (Requirement 3.4) are relaxed, and that walk edge's own arrival may itself board a further Ride but may not take a second walk (so a change-on-foot is at most one leg, directly after a Ride, matching Requirement 3.4's "only after a ride" and 3.10's "not after a walk").
3. Process stop-time events (boardings) in ascending departure time; for each trip, once any stop on it has a known arrival at or before that stop's departure, every later stop time of that same trip gets the trip's arrival time relaxed in (the standard "once you catch the bus, you're on it to every later stop" trick, which keeps the algorithm near-linear instead of edge-by-edge).
4. After processing, compute each stop's Last_Walk to the Destination (`LAST_WALK_LIMIT_METRES`) only from stops reached by a Ride (never from the start-walk node directly, matching Requirement 3.9/3.10); the Destination's Earliest_Arrival is the minimum of the Walking_Journey's arrival and every such Last_Walk's arrival.
5. Reconstruct the Journey's Legs by walking predecessor pointers recorded during relaxation.

This is intentionally close to the Reference_Calculator's own goal (Dijkstra/label-correcting over the same event set) — the two differ in sweep order and data structure (event-sorted single pass here; a priority queue over stops in `tests/reference-calculator.ts`), which is enough difference in approach that a shared bug in one is unlikely to also appear in the other, while both implement the same written rule.

### `src/timetable/settings.ts`, `src/timetable/trips-build.ts`, `src/timetable/trips-file.ts`

Three pure modules that `scripts/trips.mjs` composes; none opens a file.

- `settings.ts` reads and validates the Settings_File text (`parseTripsSettings(text): TripsSettings`), throwing with the file's name and the fault (Requirement 2.3).
- `trips-build.ts` holds the Served_Postcodes (`findServedPostcodes`) and the building of the Trips (Journey and Walking_Journey) for each listed Branch, from values already read (Requirements 6.2 to 6.4).
- `trips-file.ts` writes the Trips_File text (`writeTripsFileText(record, trips): string`) and nothing else. It has no reader. `readTripsFile` stays in `src/page/trips.ts`, because the page's build imports nothing from `src/timetable/`. The Trips_File's types (`TripsRecord`, `BranchTrips`, `TripView` and the rest) live in `src/page/trips.ts`, and `trips-file.ts` imports them as types only (`import type`), so no runtime import runs from `src/timetable/` to `src/page/` and none from `src/page/` to `src/timetable/`. The round trip of Requirement 6, criterion 8, and Requirement 13, criterion 4, is therefore a test that ties the writer in `trips-file.ts` to the reader in `src/page/trips.ts` (Property 10).

### `scripts/trips.mjs`

Mirrors `scripts/accept.mjs`'s shape (a `RunFailure` class, one `main`, every path a parameter, the `.ts` sources loaded through `ts-specifier-hook.mjs`):

```js
// Pure-ish orchestration; every step below throws RunFailure naming what's wrong, exactly as
// scripts/accept.mjs does, and stops before writing data/derived/trips.json (Requirements 1.2, 2.3, 2.4).
async function main() {
  const settings = parseTripsSettings(readFileSync(SETTINGS_PATH, 'utf8')); // settings.ts; Requirement 2.3: the fault shapes are checked there
  const zipBytes = readTimetableFileOrFail();        // Requirement 1.2
  const timetable = readTimetable(readZipEntries(zipBytes));
  if (!isCalendarDayActive(timetable, settings.serviceDay)) throw new RunFailure(/* 2.4 */);

  const { gazetteer, offices, rows, tradeNames, institutions } = readOtherInputs();
  const joinResults = joinAccounts(rows, institutions, tradeNames);
  const servedPostcodes = findServedPostcodes(gazetteer, timetable, settings.reachKm); // trips-build.ts; Requirement 6.2/6.4

  const trips = [];
  for (const postcode of servedPostcodes) {
    const answer = computeAnswer(postcode, settings.reachKm, gazetteer, joinResults, offices, rows, sourceDates, leftOut);
    if (answer.kind !== 'listed') continue;
    for (const listedAccount of answer.listed) {
      const centre = gazetteer.centres.get(postcode);
      const destination = { lat: listedAccount.nearestOffice.lat, lon: listedAccount.nearestOffice.lon };
      const journey = findEarliestArrival(timetable, centre, destination, settings.serviceDay, startSeconds);
      const walkingJourney = findEarliestArrival(/* a Timetable with no trips, forcing the Walking_Journey */);
      trips.push({ postcode, cert: listedAccount.cert, journey, walkingJourney });
    }
  }
  // The loop above is the Trip building of trips-build.ts, shown inline for the reading.
  // trips-file.ts turns the Trips and the Trips_Record into text; this script alone writes it to the path.
  writeFileSync(TRIPS_PATH, writeTripsFileText(buildRecord(settings, timetable.feedVersion), trips)); // Requirement 13.1-13.3
}
```

`findServedPostcodes` (Requirement 6.2/6.4, "Which postcodes" of the answers document) walks every postcode of the Gazetteer_Copy and keeps those whose Centre lies within the Settings_File's Reach of at least one `Stop`, using the same `distanceKm` as the rest of the app (no new distance code). The Walking_Journey is obtained by calling `findEarliestArrival` with a Timetable that has the same stops/calendar but an empty `stopTimesByTrip`/`trips` map, which by construction can never board a Ride, so it always returns the pure-walk Journey — this reuses the search rather than writing a second walk-only formula, keeping "the search decides the Walking_Journey's time" true by construction (the Walk_Time formula in `search.ts` is the only place it is computed).

### `src/page/trips.ts`

```ts
export interface RideView { boardingStopName: string; alightingStopName: string; boardingPosition: { lat: number; lon: number }; alightingPosition: { lat: number; lon: number }; departureIso: string; arrivalIso: string; routeLabel: string; headsign: string | null; }
// boardingPosition and alightingPosition: added 4 December 2026 by the spec `designed-screen` (Requirement 22, criterion 5). `readTripsFile` requires both on every ride, with finite numbers, and gives { ok: false } for a file with a ride that lacks either, so that an older Trips_File is an Unusable_Trips_File.
export type LegView = { kind: 'walk'; startIso: string; endIso: string } | ({ kind: 'ride' } & RideView);
export interface TripView { legs: LegView[]; tripMinutes: number; firstDeparture: string | null; }

export interface TripsRecord { serviceDay: string; startTime: string; reachKm: number; feedVersion: string | null }

export interface BranchTrips { cert: number; trip: TripView; walkingJourney: TripView }

export type TripsFileRead =
  | { ok: true; record: TripsRecord; byPostcode: Map<string, BranchTrips[]> }
  | { ok: false };   // Unusable_Trips_File (Requirement 8.4): absent, unreadable, no record, or record missing a field

// Requirement 8.4. Treats JSON-parse failure, a missing `record`, or a record missing
// serviceDay/startTime/reachKm the same way: ok:false.
export function readTripsFile(fileTextOrError: string | Error | undefined): TripsFileRead;

export type Mode = 'bus' | 'foot';
export const CHOSEN_MINUTES_OPTIONS = [15, 30, 45] as const; // changed 4 December 2026 by the spec `designed-screen` (Requirement 22, criterion 2)
export const DEFAULT_MODE: Mode = 'bus';
export const DEFAULT_MINUTES = 30;

export interface OfferedBranch { cert: number; trip: TripView; isWalkOffer: boolean } // Requirement 7.7

export interface OfferResult {
  offered: OfferedBranch[];
  accountsInReach: number;
  withinMinutes: number;
  noTripComputed: number;   // Requirement 7.10, 7.18
}

// Requirement 7.5-7.7, 7.10-7.12, 7.18. `certsInReach` is every cert the Reach_Box's Answer lists
// (so this module never recomputes "in reach" — that stays computeAnswer's job, Requirement 7.4).
export function offerBranches(
  branchTrips: BranchTrips[],
  certsInReach: number[],
  mode: Mode,
  chosenMinutes: number,
): OfferResult;

// Requirement 7.11: the smallest Trip_Minutes (rounded up to minutes) by `mode` among
// certsInReach's branches that have a Trip; undefined when none has a Trip.
export function smallestMinutes(branchTrips: BranchTrips[], certsInReach: number[], mode: Mode): number | undefined;
```

`offerBranches` is the one place Requirement 7's filter/count rules live, independent of rendering, exactly mirroring `view-model.ts`'s own separation of "decide what to show" from "write it into the DOM." `readTripsFile` takes the already-fetched text (or the `Error`/`undefined` `loadAllFiles` would produce for a missing file), so it needs no `fetch` and no `document`.

### `src/page/view-model.ts` (extended)

Adds, without removing or renaming any existing export:

```ts
export const WALK_OFFER_WORDS = 'No bus is faster.';
export const AGENCY_NAME = 'Regional Transportation Commission of Southern Nevada (RTC)';
export const AGENCY_LINK_HREF = 'https://www.rtcsnv.com/';
export const AGENCY_LINE =
  'This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.';

export interface TripOfferView {
  bankName: ShownCell;    // reused, same field as the existing ListedAccountView
  trip: TripView | null;  // null => Requirement 7.15/8: no Trip for this Branch, shown as absent
  isWalkOffer: boolean;
  dayAndTime: { serviceDay: string; startTime: string };  // Requirement 13.5, taken only from the Trips_Record
}

// Requirement 7.10/7.11/7.18: the plain sentence(s) above the offered list. The first reads
// "3 of the 5 low-cost accounts in reach are within 30 minutes by bus." ("on foot" for that Mode);
// the second, when some accounts in reach have no Trip, reads "1 has no trip computed here." or
// "2 have no trip computed here."
export function countSentence(mode: Mode, chosenMinutes: number, withinMinutes: number, accountsInReach: number, noTripComputed: number): string;
export function smallestMinutesSentence(mode: Mode, smallest: number): string;
export const NO_TRIPS_SENTENCE = (reachKm: number): string =>
  `No trip is computed for this postcode: trips are computed only where a stop of the timetable lies within ${reachKm} km of the postcode's centre, and only to the low-cost accounts within ${reachKm} km.`;
```

The existing `ViewModel`'s `listed` branch gains an optional `trips` field (present only when a Trips_File is usable and the Postcode has at least one Trip), carrying the `TripOfferView[]`, the Count_Sentence/Smallest_Minutes text, and the chosen Mode/minutes — `buildViewModel`'s existing signature and its four-way outcome (`listed`/`statement`/`rejected`/`load-error`) are unchanged; this is an additive field computed by a new small function (`buildTripsSection`), called by `dom.ts` alongside `buildViewModel`, not a rewrite of `buildViewModel` itself. This keeps `plain-screen`'s own properties (1–17) true without re-proving them: nothing about the existing fields' sourcing changes.

### `src/page/dom.ts` (extended)

- `FILE_ORDER` (in `loading.ts`) is **not** changed: the Trips_File is optional (Requirement 8 says "absent" is a normal, handled case, unlike the nine files of `plain-screen` which are each required), so it is fetched separately, after the nine, with its own try/catch, and its result (text, `Error`, or never-attempted) is passed straight to `readTripsFile`. A new `loadTripsFile(fetchFn)` function returns `string | Error`; `startPage` calls it alongside `loadAllFiles` and keeps both results in `PageState`.
- Two new `<select>` controls (Mode, Chosen_Minutes) in `index.html`, each with a `<label>`, read by `readBoxes`'s extended return shape; `wireSubmit`'s handler passes the chosen Mode/minutes to the new `buildTripsSection` alongside the existing `answerFor` call. Changed 4 December 2026 by the spec `designed-screen` (Requirement 22, criteria 2 to 4): the Mode and the minutes are chosen with visible buttons (the two Way_Buttons and the three Limit_Buttons 15, 30 and 45), not `<select>` controls; a row out of reach stays in the list in grey with its minutes struck through; the trip is shown as steps in the open account; the Headline replaces the Count_Sentence and the Smallest_Minutes sentence, and the No_Trip_Line stays under it.
- `render` gains one more branch inside the `'listed'` case: when the ViewModel's `trips` field is present, render the Count_Sentence/Smallest_Minutes sentence (replaced by the Headline, 4 December 2026, `designed-screen` Requirement 22, criterion 4), the offered list (each item's Trip legs, Route_Labels, Headsigns, First_Departure, Day_And_Time, and, for a walk-offer, `WALK_OFFER_WORDS`), and the Agency_Credit (`AGENCY_NAME` as a text node, one `<a href={AGENCY_LINK_HREF}>` — the Page's one anchor element — and `AGENCY_LINE`) once, with the list of trips and not once per Trip (Requirement 9.3 allows one anchor element on the Page), never for a `statement`/`rejected`/`load-error` kind and never when no Trip is shown for that Postcode.
- The `removeDiskNotice`/`resolveFileUrl`/`loadAllFiles` functions are unchanged; `resolveFileUrl('data/derived/trips.json')` is called the same way as every other `FILE_ORDER` path, relative, never built from `location.origin` (Requirement 13.14/13.15 of `plain-screen`, which this design keeps true for the one new file too).

### `package.json`

Two changes, no new dependency:

- A new script `"trips": "node scripts/trips.mjs"`, which is `npm run trips`.
- `"accept"` becomes `"node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs && node tests/acceptance/bus-reach/run.mjs"`: the Trip_Report runs after the present two commands. The Trip_Report reports and never fails the run (Requirement 11.6), so the added command exits 0 in every case it handles.

### `scripts/dev-server.mjs` (Requirement 14.1, 14.2)

`SERVED` gains one entry: the path `/data/derived/trips.json`, whose file is `data/derived/trips.json`. No other entry is added and no rule serving a folder is added, so any other path under `/data/derived/`, a path that climbs out of it, a path that differs only by encoded characters, and the folder path itself, resolve as not found with no file call. The existing lookup stays as it is.

`tests/dev-server.test.ts` and `tests/dev-server.property.test.ts` check the whitelist of `data/accounts/` and the refusal of the keys file; neither pins the length of `SERVED`, so the new entry breaks neither. The new checks of Requirement 14, criterion 7, stay in `tests/trips-publish.test.ts`. One line changes in `tests/dev-server.property.test.ts`: `'/data/derived'` is added to `TRAVERSE_FROM`, so that the keys property also covers a climb from the new folder.

### `.github/workflows/pages.yml` (Requirement 14.3 to 14.6)

Task 16.4 reads `pages.yml` first. The guarded copy goes in its step "Assemble the site folder", and the check goes in its step "Check the site folder".

- A step copies `data/derived/trips.json` to `_site/data/derived/trips.json`, guarded by a test that the file exists in the repository. Until the file is committed (outside the tasks), the guard is false, the step copies nothing from `data/derived/` and completes without failing.
- No command copies the whole of `data/derived/`.
- The existing check of the Site_Folder gains a rule: it lists every file under `_site/data/derived/` other than `trips.json`, and if it finds any it fails and names them.

The tests read both files as text and never run the workflow (Requirement 14.9); they live in `tests/trips-publish.test.ts`.

### Amendments to `plain-screen` and `account-terms`

Requirement 9, criterion 9, requires this spec's tasks to change `plain-screen`'s Requirement 6, criteria 2 and 7 (which currently forbid any anchor element), and that requirement's test, to allow exactly the Agency_Link and no other anchor, with a dated note in `plain-screen`'s requirements naming this spec.

A second amendment goes beside it (Requirement 9, criterion 10). `account-terms` Requirement 7, criteria 1 and 5, say that the built page holds no anchor element and no `href`, and the test named "account-terms Req 7.1, 7.2" in `tests/page-build.test.ts` checks that by scanning `index.html` and the built modules as text. Once `dom.js` builds the Agency_Link, that scan fails. The tasks amend those two criteria in task 1.1's work, in the same way: the Agency_Link is the one anchor element and the one `href` allowed, and no other, with a dated note in `account-terms`' requirements naming `bus-reach`. They change the test in task 1.2's work, so that it allows the Agency_Link in the text of `index.html` and of the built modules and no other anchor element and no other `href`.

`tests/page-render-rule.property.test.ts` checks that the rule's own element holds no link and no `href`. The tasks read it (Requirement 9, criterion 11) and change it only if it searches more than the rule's own element. Every other match of "href" under `tests/` is an address-bar or URL-object property, a hostile cell text of the generators, or a comment of the made-up document, and needs no change.

**Amended 4 December 2026 by the spec `designed-screen` (Requirement 22, criteria 9 to 11).** Requirement 9 now allows, besides the Agency_Link, the two Google Maps addresses that the Maps_Links_Module builds when a Maps_Button is pressed, each opened in a new tab from a button, in no anchor element and in no other place; the Agency_Credit stands with every trip shown, in the open account, the small print and the Sheet. `plain-screen` Requirement 6 and `account-terms` Requirement 7 carry the same allowance, and the `@font-face` files load from `data/fonts/` of the page's own origin. For the picture, which is inline SVG built by the app, the scan of the built modules in `tests/page-build.test.ts` allows an inline `svg` element and `url()` that holds only a fragment starting with `#`; it still refuses every other `url()`, every `.svg` file name, every image element and every other anchor.

**Amended 4 December 2026 by the spec `designed-screen` (Requirement 22, criterion 5).** Each ride in the Trips_File gains `boardingPosition` and `alightingPosition` (latitude and longitude from the Timetable's stop records). `search.ts`'s ride Leg carries them, `scripts/trips.mjs` copies them into the ride of the Trips_File, `writeTripsFileText` writes them and `readTripsFile` requires them on every ride and returns `{ ok: false }` for a file with a ride that lacks either. No Trip is computed differently.

These edits are tasks of this spec, made directly in `.kiro/specs/plain-screen/requirements.md`, `.kiro/specs/account-terms/requirements.md` and the named tests. They are not a change to a frozen acceptance folder (`tests/acceptance/postcode-answer/` and `tests/acceptance/account-join/` are untouched) and not a change to `docs/research/`. The same task work also changes `.github/workflows/checks.yml` so that it runs `npm run build` beside `npm test` in a clone with no `data/timetables/` (Requirement 12, criterion 6).

## Data Models

```mermaid
classDiagram
    class Timetable {
      stops: Map~string, Stop~
      routes: Map~string, Route~
      trips: Map~string, GtfsTrip~
      stopTimesByTrip: Map~string, StopTime[]~
      calendar: CalendarRules
      feedVersion: string | null
    }
    class Journey {
      legs: Leg[]
      arrivalSeconds: number
    }
    class TripsFile {
      record: TripsRecord
      byPostcode: Map~string, BranchTrips[]~
    }
    class TripsRecord {
      serviceDay: string
      startTime: string
      reachKm: number
      feedVersion: string | null
    }
    Timetable --> Journey : findEarliestArrival
    Journey --> TripsFile : written by scripts/trips.mjs
```

`data/trips-settings.json` is a flat `{ "serviceDay": "2026-11-24", "startTime": "10:00", "reachKm": 10 }`, read and validated by a small `src/timetable/settings.ts` pure parser (`parseTripsSettings(text): TripsSettings`, throwing naming the fault shapes of Requirement 2.3). `src/timetable/trips-build.ts` holds the Served_Postcodes and the Trip building, and `src/timetable/trips-file.ts` writes the Trips_File text — kept in its own tiny module, not inlined in `scripts/trips.mjs`, so it is independently testable the way `read-register.ts`'s note-file parser is.

`data/derived/trips.json`'s on-disk shape is exactly `TripsFileRead`'s `{ ok: true, ... }` payload serialized, i.e. `{ record: TripsRecord, trips: Array<{ postcode: string } & BranchTrips> }` (an array rather than a `Map`, since `Map` is not JSON-native; `src/page/trips.ts`'s `readTripsFile` rebuilds the `Map` on read). The types of this shape are declared in `src/page/trips.ts`; `src/timetable/trips-file.ts` writes the text from them (importing the types only) and `readTripsFile` in `src/page/trips.ts` reads it. This is the one new persisted shape in the whole spec; every other type above is in-memory only.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Per `spec-conventions.md`, the four trip properties come first, in `docs/research/acceptance.md`'s own form.

### Property 1: Adding a bus never makes any arrival later (monotonicity)

*For any* made-up Timetable, start position and stop, and *for any* bus added to that Timetable (one more trip, with any stops, times and calendar), the Earliest_Arrival that `findEarliestArrival` computes at that stop and at any Destination SHALL be no later than it was before the bus was added.

**Validates: Requirements 5.1**

### Property 2: Every journey the search returns replays against the timetable

*For any* made-up Timetable, start position and Destination, the Journey `findEarliestArrival` returns SHALL replay: each Leg of kind `ride` SHALL be a trip of the given Service_Day (per `isServiceActive`), with its boarding stop, alighting stop, departure time and arrival time matching that trip's own `stopTimesByTrip` in that order, and each Leg SHALL start no earlier than the end of the Leg before it.

**Validates: Requirements 5.2, 3.6, 3.9, 3.10**

### Property 3: A second calculator gives the same earliest arrival at every stop (model)

*For any* made-up Timetable, start position and Service_Day/Start_Time, the Earliest_Arrival at every stop that `findEarliestArrival` computes SHALL equal the Earliest_Arrival the Reference_Calculator of `tests/reference-calculator.ts` computes for that same stop, where the Reference_Calculator shares no code with `src/timetable/search.ts`, rounds each Walk_Time the same way, and is built from the Worked_Case-shaped and boundary generators of Requirement 3.16/3.17.

**Validates: Requirements 5.3, 3.1, 3.2, 3.3, 3.4, 3.5, 3.8, 3.11**

### Property 4: A walk is never slower than the answer (walk, bound and tie)

*For any* made-up Timetable, start position and Destination, the Arrival of the Journey `findEarliestArrival` returns SHALL be no later than the Arrival of the Walking_Journey to that Destination, and, whenever the Walking_Journey's Arrival is no later than every other Journey's Arrival the allowed rules admit, `findEarliestArrival` SHALL return the Walking_Journey.

**Validates: Requirements 5.4, 5.5, 3.7**

The page's properties follow.

### Property 5: Settings faults stop the command and leave the Trips_File unchanged

*For any* malformed Settings_File content — missing, not valid JSON, a Service_Day not of the form `YYYY-MM-DD`, a Start_Time not of the form `HH:MM`, or a Reach that is not a number greater than zero — running the Trips_Command SHALL stop, name the Settings_File, compute no Trip, and leave a made-up Trips_File exactly as it was.

**Validates: Requirements 2.3**

### Property 6: Only an active calendar day gets trips, and no other day is substituted

*For any* made-up Timetable whose calendar (via `calendar.txt`'s weekday-and-dates rule, `calendar_dates.txt`'s additions and removals, or either file alone) is active on some days and not others, and *for any* Settings_File naming one of those days, the Trips_Command SHALL compute a Trip for every requested postcode/branch pair when that day is a Calendar_Day_Active, and SHALL stop and compute none when it is not, never substituting a different day.

**Validates: Requirements 2.4, 2.5, 2.6, 2.7**

### Property 7: Every Trip's fields are sourced only from the Timetable, in the stated shape

*For any* Journey `findEarliestArrival` can return, the Trip built from it SHALL give, for each Leg, its kind and start/end times, and for each Ride its boarding and alighting stop (named as the Timetable names them), departure and arrival time, Route_Label and Headsign where the Timetable gives one; the Trip's First_Departure SHALL be its first Ride's departure when it holds at least one Ride, and SHALL be absent when it holds none; and every walk's start time SHALL equal the end of the Leg before it (or the Start_Time for the first Leg), with no gap before a walk and a wait only before a Ride's boarding.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6**

### Property 8: Trip_Minutes is the time from the Start_Time to the Arrival, in whole seconds

*For any* Journey and Start_Time, `tripMinutesSeconds` SHALL equal the Journey's arrival time minus the Start_Time, in whole seconds, waits included.

**Validates: Requirements 4.7**

### Property 9: The Trips_Command computes a Trip and a Walking_Journey for exactly the Served_Postcode/listed-Branch pairs, and no other

*For any* made-up Gazetteer_Copy, Timetable, Offices_Copy and Accounts_Table, the set of (Postcode, Branch) pairs the Trips_Command computes a Trip for SHALL equal exactly the set of pairs where the Postcode is a Served_Postcode (its Centre lies within the Settings_File's Reach of at least one Stop) and the Branch is a cert the Answer of `postcode-answer` lists for that Postcode at that Reach.

**Validates: Requirements 6.2, 6.3, 6.4**

### Property 10: Writing the Trips_File and reading it back gives an equivalent set of Trips and Trips_Record

*For any* made-up set of Trips and any Trips_Record (including one with a Feed_Version and one stating the Timetable gives none), the text that the writer of `src/timetable/trips-file.ts` produces, read back with `readTripsFile` of `src/page/trips.ts`, SHALL give an equivalent set of Trips and an equivalent Trips_Record, field for field.

**Validates: Requirements 6.8, 13.1, 13.2, 13.3, 13.4**

### Property 11: The Page offers exactly the branches whose chosen-Mode Trip fits the chosen minutes, correctly counted

*For any* made-up set of `BranchTrips` (each cert's bus Trip, walking journey, or absence of a Trip), any list of certs in reach, any Mode and any Chosen_Minutes, `offerBranches` SHALL offer exactly the certs in reach whose Trip (the bus Trip when Mode is `bus`, the Walking_Journey when Mode is `foot`) has a Trip_Minutes no larger than the Chosen_Minutes compared in seconds; SHALL mark a bus-Mode offer as a walk offer, with no First_Departure, exactly when that cert's bus Trip equals its Walking_Journey; SHALL never count a cert with no Trip as within the minutes or as out of reach; and `accountsInReach`, `withinMinutes` and `noTripComputed` SHALL equal the corresponding counts taken directly from `certsInReach` and the generated `BranchTrips`.

**Validates: Requirements 7.4, 7.5, 7.6, 7.7, 7.10, 7.11, 7.12, 7.18**

### Property 12: Every value the Page shows for a Trip traces to the Trips_File alone

*For any* made-up `TripsFileRead` and any Postcode/Branch it holds a Trip for, every stop name, Route_Label, Headsign, time and First_Departure that `dom.ts`'s render of that Trip contains SHALL equal a value already present in the generated `TripsFileRead`, and SHALL contain no value `offerBranches`, `render` or any page module computed by any other rule than the stated seconds-to-minutes rounding and the counts of Property 11.

**Validates: Requirements 7.8, 7.9, 7.14, 7.15**

### Property 13: Exactly the right outcome is shown for a Trips_File's condition (exhaustiveness)

*For any* Trips_File content — absent, unreadable, present but lacking a Trips_Record, a Trips_Record lacking its Service_Day, its Start_Time or its Reach, present and usable but holding no Trip at all for the requested Postcode, or present, usable and holding at least one Trip for the Postcode — `readTripsFile` and the page's rendering of its result SHALL show exactly: the Trip_Absent_Text with no Trip and no "no bus"/"no branch" wording (for the first five), the rest of the Answer unchanged in every case, the No_Trips_Sentence naming the Trips_Record's own Reach (for "holds no Trip for the Postcode"), or the offered list of Property 11 (for "holds at least one Trip").

**Validates: Requirements 7.13, 8.1, 8.2, 8.3, 8.4, 13.10**

### Property 14: The Agency_Credit appears exactly when, and only when, a Trip is shown

*For any* rendered page built from any made-up usable Trips_File and Postcode, the rendered output SHALL contain exactly one occurrence of `AGENCY_NAME` as plain text with no image, exactly one anchor element with `href` equal to `AGENCY_LINK_HREF` and no `target="_blank"`/frame, and exactly one occurrence of `AGENCY_LINE` word for word, whenever at least one Trip is shown, and SHALL contain none of the three and no anchor element at all whenever no Trip is shown for that Postcode.

**Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5, 9.6**

### Property 15: The shown day and time come only from the Trips_Record, and the Feed_Version is never shown

*For any* made-up Trips_Record and any Trip the page shows under it, the rendered Day_And_Time SHALL equal the Trips_Record's Service_Day and Start_Time exactly, computed by the page in no other way, and the rendered output SHALL contain the Trips_Record's Feed_Version string nowhere, for any Feed_Version including one equal to a stop name or route label already shown (so the absence check cannot pass by accident).

**Validates: Requirements 13.5, 13.6**

### Property 16: The Trip_Report's printed counts and replay result match a separately computed expectation

*For any* made-up Trips_File, made-up Timetable and the fixed Test_Postcodes, the Trip_Report SHALL print a count of postcode/account pairs within 30 minutes and a replay count that each equal a value computed independently in the test (not by calling the System's own counting code), SHALL print the count of Test_Postcodes with no Trip, SHALL say which of the Service_Day, Start_Time, Reach or Feed_Version differs and count nothing when the Trips_Record disagrees with the Settings_File or the Timetable in place (treating two "no Feed_Version" statements as equal), and SHALL neither throw nor change the run's exit status in any of these cases.

**Validates: Requirements 11.1, 11.2, 11.3, 11.4, 11.6**

### Property 17: Writing a Timetable as GTFS files and reading it back gives an equivalent Timetable (round trip)

*For any* made-up Timetable (stops, routes, trips with and without a Headsign, stop times including some later than 24:00:00, and calendars of `calendar.txt` only, `calendar_dates.txt` only, or both), writing it as GTFS_Files with the tests' own writer into a zip built with `node:zlib` (entries stored or deflated), and reading that zip with `readZipEntries` and `readTimetable`, SHALL give an equivalent Timetable.

**Validates: Requirements 1.8, 1.5, 1.7**

## Error Handling

| Condition | Handling | Requirement |
|---|---|---|
| Timetable_File not in `data/timetables/rtcsnv/` | `scripts/trips.mjs` and `tests/acceptance/bus-reach/run.mjs` each say so, name the path, compute/report nothing else, write nothing | 1.2, 11.5 |
| A required GTFS_File missing or unreadable (both calendar files absent counts as one case naming both) | `readTimetable` throws, naming the file(s); `trips.mjs` reports and writes nothing | 1.4 |
| A stop time ≥ 24:00:00 | read as seconds-since-midnight past 86400, no special day-boundary code elsewhere | 1.5 |
| Settings_File missing/bad JSON/bad day/bad time/bad reach | `parseTripsSettings` throws naming the file and the fault; `trips.mjs` stops, writes nothing | 2.3 |
| Service_Day not a Calendar_Day_Active | `trips.mjs` stops, says so, writes nothing, never substitutes another day | 2.4, 2.5 |
| A Trips_Command write would run but any prior step failed | `trips.mjs`'s `main` never reaches the write step; the existing `data/derived/trips.json` (if any) is untouched because it is never opened for writing until every read has succeeded | 6.6 |
| Trips_File absent, unreadable, or its Trips_Record missing/incomplete | `readTripsFile` returns `{ ok: false }`; the page shows Trip_Absent_Text, no Trip, keeps the rest of the Answer | 8.1–8.4, 13.10 |
| A Postcode has a usable Trips_File but no Trip entry at all | the page shows the Answer as `plain-screen` gives it, plus the No_Trips_Sentence naming the Trips_Record's Reach | 7.13 |
| A Branch an Answer lists has no Trip in an otherwise-usable Trips_File | not counted within minutes, not called out of reach; counted only in `noTripComputed` | 7.12, 7.18 |
| Timetable_File absent when `npm run accept` runs | Trip_Report prints `trip not run: no timetable file`, reports nothing else for the trip, never fails the run | 11.5, 11.6 |
| Trips_Record disagrees with the Settings_File or the Timetable's Feed_Version | Trip_Report says which differs, counts nothing, never fails the run | 11.4, 11.6 |

## Testing Strategy

**Unit/example tests** (`tests/*.test.ts`):

- `zip.ts`: a made-up zip with one stored and one deflated entry; an entry with an unsupported method (throws).
- `read-timetable.ts`: the Worked_Case's four stops/two buses as a made-up Timetable; missing `stop_times.txt`; unreadable `calendar.txt`; neither calendar file (names both); `calendar_dates.txt` only; a stop time of `25:10:00`.
- `calendar.ts`: a weekday inside/outside `calendar.txt`'s dates; a day removed by `calendar_dates.txt`; a day added by it; calendar-only and calendar_dates-only timetables.
- `search.ts`: the Worked_Case as the example test of Requirement 3.12/3.13 — exact Arrivals (11:44:00 walking, 10:16:28 to B, 10:40:00 to D) and the four Legs (walk to A, bus 1, walk B→N, bus 2); the specific refusals of 3.14 (walk to N refused at 1,200 m; change B→N refused after the start-walk, allowed after bus 1); the boundary cases of 3.15 (a non-whole-second walk rounds up; a Branch at exactly 1,000 m from an alighting stop is reached, at 1,001 m only by walking; a Last_Walk after a walk is refused).
- `settings.ts`: the real `data/trips-settings.json`'s three first values (2026-11-24, 10:00, 10).
- `scripts/trips.mjs`: the full pipeline against made-up files under a temporary path — a Postcode within/above the Reach of a stop; a Branch an Answer lists at the Reach and one it does not; an account tied only through a trade name, whose Trip is found; no file under `data/derived/` but the Trips_File is written.
- `src/page/trips.ts`: `readTripsFile` on each Unusable_Trips_File shape; `offerBranches`'s exact sentence wording (via `view-model.ts`'s `countSentence`/`smallestMinutesSentence`) for one and for two no-Trip accounts, with the exact words `3 of the 5 low-cost accounts in reach are within 30 minutes by bus.` (and `on foot`), `1 has no trip computed here.`, `2 have no trip computed here.` and `None is within 30 minutes by bus. The quickest takes 47 minutes.`; the exact No_Trips_Sentence, ending `and only to the low-cost accounts within 10 km.`, with a Reach that is not 10; and the exact `WALK_OFFER_WORDS`.
- `src/page/dom.ts`/`view-model.ts`: the Agency_Credit's exact words and the one-anchor rule, rendered for one Trip and for five; the Day_And_Time shown with a Trips_Record differing from `data/trips-settings.json`'s first values; the Default_Mode/Default_Minutes chosen on open; the same four Chosen_Minutes offered under each Mode.
- `index.html`/README (Requirement 10): the four headings, `npm run trips`, the Agency_Name, the Agency_Line, and a "not run" marker beside each of the four parts Requirement 10.6 names. That the markers stay "not run" until the Walk and the Hand_Check, and the output of `npm run trips` and `npm run accept` on real data, are recorded is checked by those records and not by a test of `npm test` (Requirement 10, criterion 8).
- `.github/workflows/checks.yml`: confirms `npm run build` runs alongside `npm test` in the clone with no `data/timetables/` (an example test reading the workflow file's own YAML, the same pattern `package-scripts.test.ts` already uses for `package.json`).
- Timetable-data hygiene (Requirement 12, criterion 9): a test that committed files hold no row of the real timetable. It searches `src/`, `tests/` and `docs/` for lines in the shape of a GTFS file's header or row, and is shown failing on a planted made-up row (the planted row is built in the test at run time, in memory or under a temporary path, so no committed file holds it), so that the test is seen to detect what it looks for.
- Source-hygiene (extends the existing `tests/source-hygiene*.test.ts` pattern): no file under `src/` or `tests/*.test.ts`/`*.property.test.ts` imports `node:fs`/opens a path under `data/timetables/`, except `scripts/trips.mjs` and `tests/acceptance/bus-reach/run.mjs`; no use of `fetch`/`http`/`https` anywhere in `src/timetable/` (Requirement 1.3/1.10).
- Trip_Report: `trip not run: no timetable file` when absent; a run where one Trip fails to replay; a Test_Postcode with no Trip; each mismatch shape of Requirement 11.4; a Trips_Record and Timetable that both give no Feed_Version (counts as matching).

**Property tests** (`tests/*.property.test.ts`, fast-check, ≥100 iterations; Properties 1–4, being the four that come first per `spec-conventions.md`, run at ≥1,000):

Each test is tagged `Feature: bus-reach, Property N: <title>` and the requirements it validates.

- Generators (`tests/timetable-generators.ts`, parallel to `tests/answer-generators.ts`) produce, on purpose per Requirement 3.16/3.17: an empty Timetable; a Timetable of one trip; Worked_Case-shaped layouts (stops on one line from the start, a stop reached on foot earlier than a bus reaches it, where only the bus's arrival allows the change on foot that follows, one too far to walk to first and within 300 m of an alighting stop, a destination too far to walk to within the Chosen_Minutes); a stop at exactly 1,000 m; a stop at exactly 300 m from an alighting stop; a Destination at exactly 1,000 m from an alighting stop; a rider at a stop at exactly the departure time; a trip with a stop time later than 24:00:00; calendar shapes (weekday in/out of range, added/removed day, calendar-only, calendar_dates-only).
- Properties 1–4: built directly on `findEarliestArrival` and `tests/reference-calculator.ts`, using the generators above; no document, no file.
- Property 17: generated Timetables written by the tests' own GTFS writer (under `tests/`, never under `src/`), zipped with `node:zlib` in memory with stored and deflated entries, and read back through `readZipEntries` and `readTimetable`; no real file is read (Requirement 12).
- Property 5: generated malformed-settings shapes (five kinds) fed to `parseTripsSettings`/`scripts/trips.mjs`'s settings step, checking the thrown message names the file and a made-up Trips_File is byte-for-byte unchanged.
- Property 6: generated calendars and a Settings_File naming each of several days, checked against `isCalendarDayActive` and a made-up `scripts/trips.mjs` run.
- Properties 7–8: generated Journeys (via the search, on generated Timetables) checked field-by-field against the stated rules.
- Property 9: generated Gazetteer/Offices/Accounts/Timetable combinations, checked against `findServedPostcodes` and `computeAnswer` together.
- Property 10: generated Trips/Trips_Record sets round-tripped through the Trips_File writer/`readTripsFile`.
- Properties 11–13: generated `BranchTrips`/`TripsFileRead` values (including the Unusable_Trips_File shapes of Requirement 8.4/13.10) checked against `offerBranches`/`readTripsFile`/the rendering functions, reusing `plain-screen`'s made-up-document approach (no `jsdom`; see that spec's design) for the rendering half of Properties 12–14.
- Property 14: generated usable/no-Trip Postcode cases, rendered into the made-up document, searched for the Agency_Credit and for any anchor.
- Property 15: generated Trips_Records (including a Feed_Version crafted to collide textually with a generated stop/route name) rendered and searched.
- Property 16: generated Trips_Files and Timetables, including deliberate replay failures and each of the four mismatch kinds, checked against an independently written expected-count calculation in the test (never calling the System's own counting functions to produce the expectation).

**Requirement 14 (example tests, no property)**: `tests/trips-publish.test.ts` reads `scripts/dev-server.mjs` (importing its `SERVED` list) and `.github/workflows/pages.yml` (as text). It finds the one `SERVED` entry for `/data/derived/trips.json`; resolves the Trips_File path (served) and, as not served, another file under `/data/derived/`, a path that climbs out of it, an encoded-character variant and the folder path; and finds in `pages.yml` the copy step guarded by the file's existence, no command that copies all of `data/derived/`, and the Site_Folder check that fails on any other file under `data/derived/`. The one change to an existing test is the line `'/data/derived'` added to `TRAVERSE_FROM` in `tests/dev-server.property.test.ts`; `tests/dev-server.test.ts` and that file pin no length of `SERVED`. Both files hold fixed text and the behavior does not vary with generated input, so PBT does not apply. The test does not run the workflow and reads no file of `data/derived/`.

**What is not property-tested**: the real zip's central-directory bytes (Requirement 1's round-trip property uses a made-up writer, never the real file, per Requirement 12); the manual Walk through the Page on real data, which covers Postcode 89115 as well as Postcode 89169 and whose report names steps 2, 3 and 5 of the demonstration path, and which stays "not run" until seen, per `demo-path.md` and the working agreement. The README's "not run" markers and the records of the Walk and the Hand_Check are checked by those records, not by an `npm test` test (Requirement 10, criterion 8).

## Packages

No new dependency. `node:zlib`, `node:fs`, `node:path` are Node builtins already used elsewhere in this repository (`scripts/*.mjs`). `fast-check`, `vitest`, `typescript` are already present. `tests/reference-calculator.ts` is plain TypeScript.

## Open points carried into tasks

None: `docs/kiro/briefs/bus-reach-answers.md` resolves every open point the requirements raised, and this design follows each answer as written (the last-walk rule, the settings file's Reach and its use for Served_Postcodes, the Reach_Box/Mode split, the one Agency_Link anchor amendment to `plain-screen`, second-rounding, the trip-minutes-from-start-time rule, the walk-offer wording, the headsign, the Day_And_Time record and display, the Count_Sentence/Smallest_Minutes wording, the settings-file fault handling, the calendar rule, the zip reader, the walk property's acceptance.md form, the Trip_Report's shape and non-gating, the `checks.yml` change, and the two further changes to Requirement 4.5 and the Introduction/Requirement 6).

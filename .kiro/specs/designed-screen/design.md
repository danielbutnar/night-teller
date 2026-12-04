# Design Document: designed-screen

## Overview

This design covers the designed screen: the 3D night city of `docs/research/ui-3d.md`, laid over the answer's list and the open account, with the flat street map of `docs/research/ui.md` kept as its fallback. It takes the place of the plain screen and keeps everything the plain screen shows. The research pages are reference only: no code comes from them, and this design points to their named parts for every measure and token instead of restating them. Where `ui.md` and `ui-3d.md` differ, `ui-3d.md` governs.

The picture is plain SVG built by the app. There is no 3D library, scene engine, map library, tiles, key or new package. Two picture modules receive the same state (the rows, the open row, the time limit, the way of travel, the picked year and the view) and each reports a pressed badge through the same report, so the list, the open account and the controls never depend on the picture. The flat map is built first. The city comes second, from the street file and a building-outline file. The flat map is drawn in the city's place when the place has no building file, when that file is empty, or when the first drawing of the city takes longer than 3 seconds.

The camera, the grading of what is lit and the placing of flags, badges and labels are pure functions of the state, the files and the size of the scene. They are tested without a browser. The list, the open account and the picture are placed by the stylesheet alone. Colours and surfaces are tokens. Measures are named constants whose names point to the part of `ui-3d.md` that gives them.

**Steps of the demonstration path served:** 1 to 7. Steps 1 and 4 depend on the closed branches and are served only once the `closed-branches` spec is merged (see "The closed-branches input and the tasks that come last").

**Status: not run.** Nothing of this spec has run in this repository. Every description below is a design to build against.

**What this design depends on.**
- `bus-reach` is merged before this spec's tasks run. This design is written against `bus-reach`'s requirements and design (the Trips_File, `readTripsFile`, `offerBranches`, `walkSeconds`, the Agency_Credit, the Day_And_Time), not against its code, which is only partly in this folder.
- `closed-branches` is written at the same time on another branch. Its output is an input of the screen (position, bank name, closing date, year). Nothing here reads its files.
- The Trips_File of `bus-reach` gains, for each ride, the position of the stop where it is boarded and of the stop where it is left. This spec amends `bus-reach` for it (see "Amendments to the earlier specs"). The bus part of the picture is drawn from those positions.

## Decisions taken by this design

| # | Decision | Why |
|---|---|---|
| D1 | New pure code goes in `src/picture/` (no DOM, no `fetch`, no Node module). The page's glue and models stay in `src/page/`. `tsconfig.page.json` gains `src/picture` in `include`. | Keeps the picture testable without a browser, as `plain-screen` keeps its view model apart from its DOM glue. |
| D2 | Every colour is a token in `src/picture/tokens.ts`; every pixel measure is a named constant in `src/picture/measures.ts`. At start-up both are written as CSS custom properties on the document root, and the stylesheet uses only `var(--…)`. | One source for the stylesheet and for the pure functions, so a measure cannot differ between them. |
| D3 | The stylesheet, with its print rules and its `@font-face` rules, stays in `index.html` itself, as one `<style>` element. There is no stylesheet file. | The brief allows no new path other than the three data folders. |
| D4 | The two Google Maps addresses are built by one module, `src/page/maps-links.ts`, when a button is pressed. They are opened with `window.open(url, '_blank', 'noopener')` from a button, never from an anchor. | `plain-screen`, `account-terms` and `bus-reach` allow one anchor, the agency's. |
| D5 | Each demonstration postcode has two files of its own: `data/streets/streets-<postcode>.json` (streets and parks) and `data/buildings/buildings-<postcode>.json` (building outlines), each with a note file beside it. That is four files in all, for 89169 and 89115. | Each file is then fetched in a box that holds every branch of that postcode's answer and the stops of its trips. |
| D6 | Rows are keyed by the account's table row number (`rowKey`). A row is a `Listed_Account` of the Answer. | The Join gives at most one entry per institution, so the row number is unique in a list. |
| D7 | The screen keeps the Reach_Box and the submit button of `plain-screen`. The top bar holds the postcode field, the reach field beside it, and one submit button, each as plain as it can be, with the page's own ids (`postcode`, `reach`) and its form. The reach field is filled at first with the Trips_Record's reach. The screen has no other reach control. | The acceptance tests of `closed-branches`, locked on another branch, type the postcode and a reach of 10 into the page's two boxes. |

## Architecture

```mermaid
flowchart TD
    subgraph Files["Files read from the page's own origin"]
        F9[nine saved files of plain-screen]
        TF[data/derived/trips.json]
        SF[data/streets/streets-postcode.json + note]
        BF[data/buildings/buildings-postcode.json + note]
        FT[data/fonts/*]
    end

    F9 --> PS[PageState, answerFor\nplain-screen, unchanged]
    TF --> RT[readTripsFile\nbus-reach]
    PS --> SM[src/page/screen-model.ts\nrows, headline, strip, card, sheet]
    RT --> SM
    CL[closed input\nfrom closed-branches] --> SM
    SM --> CLIST[struck-out list of the closed branches within reach\nwritten by render of dom.ts]
    SM --> ST[src/page/screen-state.ts\nreducer]
    ST --> SM
    SM --> PI[PictureInput]

    SF --> FP[src/picture/files.ts\nparsers]
    BF --> FP
    FP --> PI

    PI --> CITY[src/picture/city.ts\ncomposeCity]
    PI --> FLAT[src/picture/flat.ts\ncomposeFlat]
    CITY --> PO[PictureOutput]
    FLAT --> PO

    PO --> HOST[src/page/picture-host.ts\nmount, latch, 3 s rule, badge report]
    HOST -->|BadgeReport rowKey| ST
    SM --> DOM[src/page/screen-dom.ts\ntop bar, list, sheet, strip, print sheet]
    DOM -->|actions| ST
    HOST --> SCENE[the scene: SVG + overlay elements]
    DOM --> PANELS[list panel, open account]
    TK[tokens.ts, measures.ts] --> CITY
    TK --> FLAT
    TK --> CSS[index.html style, via custom properties]
```

**Layers.** `src/picture/*` imports only other `src/picture/*` files and `src/distance/great-circle.ts`. `src/page/screen-model.ts`, `screen-state.ts`, `maps-links.ts` and `closed.ts` are pure and import no DOM type. Only `src/page/picture-host.ts`, `src/page/screen-dom.ts` and `src/page/dom.ts` touch `document`, `requestAnimationFrame`, `window.open` or `fetch`. `src/page/dom.ts` keeps `loadAllFiles(fetchFn)`, `buildPageState(files)`, `answerFor(state, postcodeText, reachRaw)` and `render(doc, root, vm)` under those names and with those inputs, because the locked acceptance tests of `closed-branches` read the answer through them. `render` builds its panels with the builders of `screen-dom.ts`. No file of `src/` touches a timetable or `data/derived/` other than through the already-fetched text that `readTripsFile` takes.

### File layout

```
src/
  picture/                          NEW, pure
    tokens.ts                       colour tokens (the only file with colour literals)
    measures.ts                     named measures; each name cites its part of ui-3d.md / ui.md
    geo.ts                          local metres from the start; walkMinutes; ring points
    rects.ts                        Rect, overlap with clearances, inside-band tests
    camera.ts                       Camera, project, unprojectGround, viewThisTrip, viewWider, fitCamera
    grade.ts                        Grade, gradePoint, gradeStreetPiece, gradeBuilding, BusLight
    files.ts                        parseStreetFile, parseBuildingFile, areaFor, notes
    streets.ts                      pieces, bands, widths, buildStreetLayers
    buildings.ts                    height, selection, order, fading, walls, far roofs, buildBuildingLayers
    marks.ts                        beams, flags, badges, closed crosses: placement
    labels.ts                       labels: placement
    picture-types.ts                PictureInput, PictureOutput, PictureModule, BadgeReport
    city.ts                         composeCity (the city module)
    flat.ts                         composeFlat (the flat-map module)
    fallback.ts                     decidePicture, FirstDrawLatch (pure state machine)
  page/                             existing folder; additions
    screen-state.ts                 ScreenState, ScreenAction, reduce
    screen-model.ts                 rows, headline, card, strip, small print, print sheet
    closed.ts                       ClosedInput types, strip model, closed list model (the closed-branches input)
    maps-links.ts                   directionsUrl, streetUrl
    picture-host.ts                 DOM: SVG + overlays, frame scheduling, latch, badge report
    screen-dom.ts                   DOM: top bar, list, open account, strip, print sheet
    dom.ts                          changed: start-up fetches the new files; render keeps its name and inputs and uses screen-dom's builders
    view-model.ts, trips.ts         changed only where "Amendments" says
index.html                          changed: new structure, one <style>, no other loaded address
data/streets/                       NEW folder: streets-89169.json, streets-89115.json and a note beside each (nothing else)
data/buildings/                     NEW folder: buildings-89169.json, buildings-89115.json and a note beside each (nothing else)
data/fonts/                         NEW folder: the four font files, the licence text, the copyright notice (nothing else)
scripts/
  fetch-streets.mjs                 NEW: npm run fetch:streets; run outside Kiro
  fetch-buildings.mjs               NEW: npm run fetch:buildings; run outside Kiro
  osm-fetch.mjs                     NEW: shared pure helpers (query, parse, quantise, save), no top-level effects
  dev-server.mjs, .github/workflows/pages.yml    changed: "Serving and publishing"
tests/
  picture-*.test.ts, picture-*.property.test.ts, screen-*.test.ts, fetch-osm*.test.ts, ...
  picture-generators.ts             shared generators (not a test)
  acceptance/designed-screen/       the walk's own records are under docs/kiro/evidence/, not here
```

`structure.md` is updated in the task that adds these files, as `plain-screen` did.

## Components and Interfaces

### Shared state: `ScreenState` and `PictureInput`

```typescript
export type Way = 'foot' | 'bus';               // "On foot" | "On foot or by bus" (bus-reach's Mode)
export type View = 'this-trip' | 'wider-area';
export type YearPick = 'all' | 'before-2019' | number; // a year since 2019

export interface ScreenState {
  postcode: string;               // as submitted, trimmed by the existing rule
  reachRaw: string;               // the reach field's text as submitted; first value: the Trips_Record's reach
  way: Way;                       // first value: 'bus'
  limitMinutes: 15 | 30 | 45;     // first value: 30
  openRowKey: number | null;      // the row open in the list; first value: the nearest row
  view: View;                     // first value: 'this-trip'
  yearPick: YearPick;             // first value: 'all'
}

export type ScreenAction =
  | { type: 'new-answer'; postcode: string; reachRaw: string; rowKeys: number[] }  // the submit button: open the nearest, view 'this-trip', year 'all'
  | { type: 'set-way'; way: Way }
  | { type: 'set-limit'; minutes: 15 | 30 | 45 }
  | { type: 'open-row'; rowKey: number }          // a press on a row of the list
  | { type: 'badge-pressed'; rowKey: number }     // a press on a badge in the picture
  | { type: 'set-view'; view: View }
  | { type: 'pick-year'; year: YearPick };

// Pure. See Property 14.
export function reduce(state: ScreenState, action: ScreenAction): ScreenState;
```

```typescript
// What both picture modules are given. Built by screen-model.ts from the state and the answer.
export interface PictureInput {
  start: { postcode: string; lat: number; lon: number };
  scene: { width: number; height: number };        // px, measured by the host
  layout: 'overlay' | 'stacked';
  band: { left: number; right: number };           // the free band, px, from layout + measures
  limitMinutes: number;
  way: Way;
  view: View;
  rows: PictureRow[];                               // list order (nearest first)
  openRowKey: number | null;
  open: OpenTripGeometry | null;                    // the open row's trip, or null
  closed: PictureClosed | null;                     // null when the closed input is absent
  yearPick: YearPick;
  streets: StreetArea | null;
  buildings: BuildingArea | null;
}

export interface PictureRow {
  rowKey: number;
  bankName: string;                // plain text, for names of badges and flags
  position: { lat: number; lon: number };   // the branch
  reach: 'in' | 'out' | 'no-trip';
  minutes: number | null;          // whole minutes, rounded up, as the list shows; null for 'no-trip'
  isBusTrip: boolean;
}

// Geometry of the open row's trip. A ride's ends are the boarding and alighting positions that the Trips_File now holds;
// a walk's ends are the start, a stop or the branch.
export interface OpenTripGeometry {
  legs: Array<
    | { kind: 'walk'; from: LatLon; to: LatLon }
    | { kind: 'ride'; from: LatLon; to: LatLon; boardingLabel: string; alightingLabel: string;
        departClock: string; arriveClock: string; arriveMinutesFromStart: number }
  >;
}

export interface PictureClosed {
  branches: Array<{ id: string; bankName: string; position: LatLon; closedDate: string; year: number }>;
  countOfPick: number;             // n of the count sentence: the count on the chosen button
}
```

`arriveMinutesFromStart` is the only trip time the picture takes, and it uses it only to light (Requirement-topic "grading amendment" below). The picture shows no minutes of its own.

```typescript
export interface PictureOutput {
  mode: 'city' | 'flat';
  svg: string;                     // the whole SVG as one string, set once per change
  name: string;                    // the SVG's accessible name
  credit: string;                  // the credit line for this mode
  overlays: Overlay[];             // flags, badges, labels: the page's own elements, placed at pixels
  crossesDrawn: number;            // m of the closed strip's count sentence
  lit: LitSummary;                 // counts per grade; used by tests, not shown
}

export type Overlay =
  | { kind: 'open-flag';  rowKey: number; text: string[]; x: number; y: number; grey: boolean; ariaLabel: string }
  | { kind: 'badge';      rowKey: number; text: string;   x: number; y: number; grey: boolean; ariaLabel: string }
  | { kind: 'start-flag'; text: string[]; x: number; y: number }
  | { kind: 'stop-label'; text: string[]; x: number; y: number }
  | { kind: 'ring-label'; text: string;   x: number; y: number }
  | { kind: 'closed-flag'; id: string;    text: string[]; x: number; y: number };

// Both modules implement this. Pure.
export interface PictureModule {
  readonly id: 'city' | 'flat';
  compose(input: PictureInput): PictureOutput;
}

// The one report. The host attaches it to every overlay of kind 'badge'; both modules produce the same overlay kind.
export type BadgeReport = (rowKey: number) => void;
```

Because both modules produce the same `Overlay` records and the host attaches the same `BadgeReport` to them, "each reporting a pressed badge" holds by construction. The report goes to `reduce(…, { type: 'badge-pressed', rowKey })`.

### Tokens and measures (`tokens.ts`, `measures.ts`)

- `TOKENS` is a record from a token name to its value, one name per row of the tables "Tokens that change" of `ui-3d.md` and "Tokens" of `ui.md`. Its comments name the table row. It is the only file of `src/` with a colour literal. A fade computes a colour by mixing two tokens, so the result is derived from tokens, not a new raw value.
- `MEASURES` names every pixel and metre measure of `ui-3d.md`: the layout, the camera tables, the fit margins, the street bands, the beam heights, the placing lists (`PLACES_THIS_TRIP`, `PLACES_WIDER`, `LABEL_PLACES`), and the stacked-layout scale. Each name's comment cites the part of the page that gives it ("The layout at 1440 by 810", "The camera", "Streets", "Buildings", "Beams, flags and badges", "Closed branches", "Labels").
- At start-up `installTokens(root: HTMLElement)` (in `picture-host.ts`) calls `root.style.setProperty('--token-name', value)` for every token and for every measure the stylesheet needs (panel widths, margins, radii, type sizes). It is called before the first render.
- The values are copied into the two files in the task that writes them, from the named parts, and are not restated in this design.

### Geometry (`geo.ts`)

```typescript
export interface LatLon { lat: number; lon: number }
export interface Metres { east: number; north: number }

// "Turn every position into metres east and north of the start" (tech-additions-3d.md, "How the city is drawn", step 1).
export function toMetres(p: LatLon, start: LatLon): Metres;

export const WALK_FACTOR = 1.3;          // the answer's rule: straight line times 1.3
export const WALK_METRES_PER_MINUTE: number; // 4.5 km an hour

// Minutes on foot to a point at straight-line distance d metres. Used to light the picture; never shown.
export function walkMinutes(straightMetres: number): number;
```

`walkMinutes(d)` is `d * WALK_FACTOR / WALK_METRES_PER_MINUTE`. Property 3 ties its result, rounded up to whole seconds, to `walkSeconds` of `src/timetable/search.ts` for any distance. The test may import from `src/timetable/`; the page build does not.

### Camera (`camera.ts`)

```typescript
export interface Camera {
  pos: V3; target: V3;          // metres: x east, y north, z up
  focalPx: number;
  centre: { x: number; y: number };   // pixel centre of the picture (middle of the band; fraction of scene height down)
  forward: V3; right: V3; up: V3;     // derived, orthonormal
}
export type V3 = { x: number; y: number; z: number };

export interface Projected { x: number; y: number; depth: number }   // depth = forward part in metres

// A point whose depth is under MEASURES.NEAR_CLIP is not drawn: returns null.
export function project(c: Camera, p: V3): Projected | null;

// Inverse on the ground plane (z = 0), for tests and for the "wider area" box.
export function unprojectGround(c: Camera, x: number, y: number): V3 | null;

export function viewThisTrip(input: PictureInput, mustSee: V3[]): Camera;   // before the fit
export function viewWider(input: PictureInput, mustSee: V3[]): Camera;
export function fitCamera(c: Camera, mustSee: V3[], band: Band, scene: Scene, maxSteps: number): Camera;
export function mustSeePoints(input: PictureInput): V3[];
```

`viewThisTrip`, `viewWider` and `mustSeePoints` follow "The camera" of `ui-3d.md` line by line, including the measures along the direction, the 1,700 m cap for the looked-at point only, the "no answer" cases (no open row: one part east to ten parts north, the start the only must-see point) and the table of the two views. The fit multiplies the whole vector from the looked-at point to the camera, height included, so the viewing angle never changes.

### Grading (`grade.ts`)

```typescript
export type Grade = 'well' | 'last5' | 'out';

// The bus's contribution, present only when all three conditions of "The one rule of the picture" hold:
// way = 'bus', the open row is a bus trip, and that row is in reach.
export interface BusLight { stop: Metres; arriveMinutesFromStart: number }

export function minutesTo(point: Metres, bus: BusLight | null): number;       // smaller of foot and bus-then-foot
export function gradeOf(minutes: number, limitMinutes: number): Grade;         // the two thresholds of "Minutes, and what is lit"
export function busLightOf(input: PictureInput): BusLight | null;
export function gradeStreetPiece(a: Metres, b: Metres, limit: number, bus: BusLight | null): Grade; // by the midpoint
export function gradeBuilding(outline: Metres[], limit: number, bus: BusLight | null): Grade;       // by the mean of the corners
```

### Streets, buildings (`streets.ts`, `buildings.ts`)

```typescript
export interface Piece { a: V3; b: V3; cls: 1 | 2 | 3; grade: Grade; band: 0 | 1 | 2 | 3 | 4; depth: number }

// Returns the SVG for the street layers: one path per (class, grade, band), in the order of "Streets".
export function buildStreetLayers(input: PictureInput, cam: Camera, bus: BusLight | null): LayerSet;

export interface DrawnBuilding { id: number; outline: Metres[]; kind: string; heightM: number; depth: number; grade: Grade; role: 'plain' | 'branch-in' | 'branch-out' | 'closed' }
export function heightOf(kind: string, height: number | null, areaM2: number): number;   // table and area rule of "Buildings", times the exaggeration
export function selectBuildings(input: PictureInput, cam: Camera, bus: BusLight | null): DrawnBuilding[];
export function fadeShare(depth: number, dFit: number, grade: Grade): number;             // 0..1
export function buildBuildingLayers(buildings: DrawnBuilding[], cam: Camera): LayerSet;   // far roofs, then sorted, walls facing the camera, then the roof
export function branchBuilding(position: Metres, buildings: Building[]): Building | null; // nearest centre within the radius of "Buildings"
```

### Marks and labels (`marks.ts`, `labels.ts`, `rects.ts`)

```typescript
export interface Rect { x: number; y: number; w: number; h: number }
export function overlaps(a: Rect, b: Rect, clearX: number, clearY: number): boolean;
export function insideBand(r: Rect, band: Band, inset: number): boolean;

export interface Mark {
  rowKey: number; kind: 'flag' | 'badge'; box: Rect; foot: { x: number; y: number }; beamTop: number;
  grey: boolean; forced: boolean;            // forced: no candidate place was free, the first place was taken
}
export function placeMarks(input: PictureInput, foots: Map<number, Foot>, stops: Rect[]): Mark[];

export interface LabelRequest { id: string; kind: 'start' | 'stop-1' | 'stop-2' | 'closed' | 'ring'; anchor: { x: number; y: number }; size: { w: number; h: number }; gap: number }
export interface PlacedLabel { id: string; box: Rect; line: boolean }
export function placeLabels(requests: LabelRequest[], obstacles: Rect[], band: Band, scene: Scene): { placed: PlacedLabel[]; omitted: string[] };

export interface CrossResult { id: string; foot: { x: number; y: number }; shifted: boolean }
export function placeCrosses(input: PictureInput, feet: ..., beamFeet: Pt[], badgeCentres: Pt[], stops: Pt[]): { drawn: CrossResult[]; omitted: string[] };
```

### Fallback (`fallback.ts`) and the host

```typescript
export type PictureMode = 'city' | 'flat' | 'none';

// 'none': no street file; the scene stays at the ground colour (listed under "Not designed").
export function cityPossible(streets: StreetArea | null, buildings: BuildingArea | null): boolean;

export type Latch =
  | { state: 'unmeasured' }
  | { state: 'city' }
  | { state: 'flat'; reason: 'no-buildings' | 'too-slow' };

export const FIRST_DRAW_LIMIT_MS = 3000;     // "longer than 3 seconds" (ui-3d.md, "Fallback")

// Called at the first drawing of a page load. Never returns to 'city' once 'flat'.
export function startLatch(streets: StreetArea | null, buildings: BuildingArea | null): Latch;
export function afterFirstFrame(latch: Latch, elapsedMs: number): Latch;
export function moduleFor(latch: Latch, streets: StreetArea | null): PictureMode;
```

`picture-host.ts` owns the one scene element, the SVG container and the overlay layer. It takes injected `clock: () => number`, `requestFrame: (cb) => void` and `doc`, so tests use a fake document, a fake clock and a fake frame queue.

### The screen model (`screen-model.ts`)

All pure; none takes the picture's mode, so the answer is the same on the city, on the flat map and with no picture (Property 7).

```typescript
export interface RowView {
  rowKey: number;
  minutesText: string | null;          // "[n]" whole minutes up; null for no-trip
  wayText: 'on foot' | 'by bus' | null;
  bankName: ShownCell; accountName: ShownCell;   // plain-screen's ShownCell
  reach: 'in' | 'out' | 'no-trip';
  open: boolean;
  minutesElement: string;              // the minutes are an element of their own in the row
  wayElement: string;                  // so is the way of travel
}

export function classifyRows(listed: ListedAccountView[], branchTrips: BranchTrips[] | null,
  way: Way, limitMinutes: number): RowClass[];                    // compares in seconds, as bus-reach's offerBranches does
export function headline(inReachCount: number, limitMinutes: number): string;   // three forms of ui.md
// The line of bus-reach ("no trip computed here" for [n] accounts), kept under the headline whenever it applies; null when n = 0.
export function noTripLine(noTripCount: number): string | null;
export function underHeadline(postcode: string, ruleText: string): string[];
export function cardModel(row: ListedAccountView, trip: TripView | null, record: TripsRecord | null, way: Way): CardModel;
export function smallPrint(sourceDates: SourceDatesView, record: TripsRecord | null): string[];
export function sheetModel(vm: ListedViewModel, trips: ..., record: ..., ruleText: string): SheetModel;  // print
export function pictureInputFor(...): PictureInput;
```

`classifyRows` takes the trip fields from `bus-reach`'s `BranchTrips`: `trip` for `bus`, `walkingJourney` for `foot`. A branch with no trip is `'no-trip'`: not counted, not called out of reach. A row `'out'` stays in the list in grey with its minutes struck through.

The agency's name, its one text link and its line stand with every trip shown: `cardModel` (the open account), `smallPrint` and `sheetModel` (the printed sheet) each carry them, from `bus-reach`'s Agency_Credit.

### Closed input (`closed.ts`)

```typescript
// What the closed-branches spec supplies. Nothing here reads its files.
export interface ClosedInput {
  branches: ClosedBranch[];               // the closed branches within reach (the reach in use), with their closing dates
  years: number[];                        // the years of the buttons after "before 2019": 2019 to the latest year the saved history holds, ascending
}
export interface ClosedBranch { id: string; bankName: string; position: LatLon; closedDate: string; year: number }  // closedDate is YYYY-MM-DD

export interface StripModel {
  sentence: string;                        // "[n] branches of these banks have closed within [reachKm] km: the crosses on the map. Pick a year." or the none-sentence
  countSentence: string;                   // "[m] of [n] are in this picture." (All), "[m] of [n] of that year are in this picture." (a year), "[m] of [n] from before 2019 are in this picture." (before 2019): ui-3d.md, "Closed branches"
  buttons: Array<{ pick: YearPick; label: string; count: number; barRatio: number; enabled: boolean }>;  // "before 2019", then the years, as the closed-branches spec counts them
}
// reachKm is the reach in use (the reach field's value as the answer reads it). The closings and their counts come from the closed-branches spec; this spec only shows them.
export function stripModel(closed: ClosedInput, reachKm: number, pick: YearPick, crossesDrawn: number): StripModel | null;

// The text list of the closed branches within reach, beside the crosses of the picture.
export interface ClosedListItem { text: string; closedDate: string }   // text: the bank's name and branch address as plain text
export function closedListModel(closed: ClosedInput | null): ClosedListItem[];
```

`null` is returned when there is no closed branch at all (the sentence says so and the strip is left out). When `ClosedInput` itself is absent, the strip, the crosses, the closed list and the count sentence are absent, and the README says so.

**The struck-out list.** The locked acceptance tests of `closed-branches` read the closed branches through `loadAllFiles`, `buildPageState`, `answerFor` and `render` of `src/page/dom.ts`, and count a branch as struck out only in an `s`, `del` or `strike` element, or an element with an inline `line-through` style, with its `YYYY-MM-DD` date in that element or in its nearest `li`, `tr`, `dt`, `dd` or `p`. So `render` writes, in the answer's root, a list of the closed branches within reach: one `li` for each, holding an `s` element with the bank's name and the branch address, and the closing date as text in the same `li`. The list holds every closed branch within reach, whatever year is picked, whatever the view and whatever the picture mode; the picture's crosses are beside it, not instead of it. Those four functions keep their names and inputs: `answerFor(state, postcodeText, reachRaw)` still takes the two boxes' text, and the closed branches reach `render` in the view model that `answerFor` returns, as the closed-branches spec supplies them.

### The two buttons out (`maps-links.ts`)

```typescript
// Addresses of tech-additions.md, "The pick". No key. Built when a button is pressed.
export function directionsUrl(branchAddress: string, trip: TripView | null): string;   // travelmode transit, or walking for a trip on foot
export function streetUrl(position: LatLon): string;
export function openInNewTab(win: { open(url: string, target: string, features: string): unknown }, url: string): void; // '_blank', 'noopener'
```

No other module holds the address templates (checked by a source scan, Property 20). The buttons are `<button>` elements. The screen shows no Google name or logo: the buttons read "Directions" and "See the street".

## Data Models

### The street file (`data/streets/streets-<postcode>.json`)

One file for each demonstration postcode, holding one area.

```typescript
export interface StreetFile { format: 1; area: StreetArea }
export interface StreetArea {
  postcode: string;                                  // 89169 or 89115
  originE5: number; originN5: number;                // whole numbers: longitude and latitude times 100,000
  boxE5: { west: number; south: number; east: number; north: number };   // offsets from the origin
  streets: Array<{ c: 1 | 2 | 3; n?: string; p: number[] }>;            // class large=1, middle=2, small=3; name only for 1; p = x0,y0,x1,y1,…
  parks: Array<{ p: number[] }>;                      // outlines
}
```

Validation (the parser throws naming the file and the fault): `format` is 1; the area has a five-digit postcode; every `p` has an even length, of at least 4 numbers (two points) for a street and at least 8 numbers (four points) for a park; every number is a whole number; a name appears only on class 1. A file with no street is "empty" for the fallback rule of the street file. The page asks for the file named by the five-digit postcode submitted; a postcode with no file has no street file.

### The building file (`data/buildings/buildings-<postcode>.json`)

```typescript
export interface BuildingFile { format: 1; area: BuildingArea }
export interface BuildingArea {
  postcode: string; originE5: number; originN5: number;
  boxE5: { west: number; south: number; east: number; north: number };
  buildings: Array<{ k: string; h: number | null; p: number[] }>;   // kind (the building tag), height in metres where the data gives one, outline x0,y0,…
}
```

A building outline has at least four points (eight numbers), as does a park; a street has at least two points. Shorter ones are refused by the parser as well as left out by the script. A building file with no building, or none for the postcode, is "empty": the city is not drawn (Property 13).

### The note beside each file

`streets-<postcode>.note.json` and `buildings-<postcode>.note.json`, in the shape of the existing `*.note.json` files: `addressAsked` (the one address), `requestsMade` (1), `requestedAt` (ISO date and time the script asked), the box asked for and `recordsReceived`. The date the script asked is also what the screen's small print and the README give for the file. A parser `parseOsmNote` returns `requestedAt` and throws on a missing field, as the existing note parsers do.

### Fonts (`data/fonts/`)

The four font files named by `tech.md` (Barlow 400, 500, 600; Barlow Semi Condensed 600) in WOFF2, each named as the fonts' own project names it, with the licence text and the copyright notice, put in place outside Kiro. `index.html`'s `<style>` declares them with relative addresses. No other file is in the folder.

## Algorithmic Pseudocode

### The camera and its fit

```pascal
ALGORITHM frameAndFit(input)
INPUT: input of type PictureInput
OUTPUT: camera of type Camera

BEGIN
  mustSee ← mustSeePoints(input)            // "What must be seen", per view; start only when no open row
  IF input.view = 'this-trip' THEN
    cam ← viewThisTrip(input, mustSee)       // direction, behind/up distances, looked-at point, focal length
    steps ← MEASURES.FIT_STEPS_THIS_TRIP
  ELSE
    cam ← viewWider(input, mustSee)
    steps ← MEASURES.FIT_STEPS_WIDER
  END IF

  i ← 0
  WHILE i < steps AND NOT allInside(cam, mustSee, input.band, input.scene) DO
    cam.pos ← cam.target + (cam.pos - cam.target) * MEASURES.FIT_BACKOFF   // height included: the angle never changes
    cam ← rederive(cam)
    i ← i + 1
  END WHILE
  RETURN cam                                  // a view that never fits stays at its last step
END

PROCEDURE allInside(cam, points, band, scene)
  FOR each p IN points DO
    q ← project(cam, p)
    IF q = null THEN RETURN false             // less than the near clip in front counts as outside
    IF q.x < band.left + MEASURES.FIT_SIDE OR q.x > band.right - MEASURES.FIT_SIDE THEN RETURN false
    IF q.y < scene.height * MEASURES.FIT_TOP OR q.y > scene.height * (1 - MEASURES.FIT_BOTTOM) THEN RETURN false
  END FOR
  RETURN true
END
```

**Preconditions:** `input.band.right > input.band.left`; `mustSee` is not empty (it holds at least the start). **Postconditions:** the returned camera has the same viewing direction as `viewThisTrip`/`viewWider` gave it; at most `steps` back-offs were made; if `allInside` is true for the result, no must-see point projects outside the margins. **Loop invariant:** `target` is unchanged and `|pos - target|` grows by the same factor each step.

### Grading, and the one rule of the picture

```pascal
ALGORITHM busLightOf(input)
BEGIN
  IF input.way ≠ 'bus' THEN RETURN null
  row ← the row of input.rows whose rowKey = input.openRowKey
  IF row = null OR row.reach ≠ 'in' OR NOT row.isBusTrip OR input.open = null THEN RETURN null
  ride ← the last 'ride' leg of input.open.legs
  RETURN { stop: toMetres(ride.to, input.start), arriveMinutesFromStart: ride.arriveMinutesFromStart }
END

ALGORITHM minutesTo(point, bus)
BEGIN
  foot ← walkMinutes(length(point))                       // straight line from the start
  IF bus = null THEN RETURN foot
  viaBus ← bus.arriveMinutesFromStart + walkMinutes(distance(point, bus.stop))
  RETURN min(foot, viaBus)
END

ALGORITHM gradeOf(minutes, limit)
BEGIN
  IF minutes ≤ limit - MEASURES.WELL_MARGIN THEN RETURN 'well'     // five or more under the limit
  ELSE IF minutes ≤ limit THEN RETURN 'last5'
  ELSE RETURN 'out'
END
```

The grade depends on the point, the limit, the start and, only when `busLightOf` is not null, the open row's last alighting stop. It does not depend on the other rows, the closed branches, the view, the year or the camera (Property 1).

### Streets

```pascal
ALGORITHM buildStreetLayers(input, cam, bus)
BEGIN
  groups ← empty map keyed by (grade, class, band)
  FOR each street IN input.streets.streets DO
    FOR each consecutive pair (a, b) of its points DO
      pa ← project(cam, a); pb ← project(cam, b)
      IF pa = null OR pb = null THEN CONTINUE           // both ends must be at least the near clip in front
      IF max(endpointDepth) > MEASURES.STREET_MAX_DEPTH THEN CONTINUE
      grade ← gradeStreetPiece(a, b, input.limitMinutes, bus)
      band ← bandOf((pa.depth + pb.depth) / 2)
      groups[(grade, street.c, band)].append(segment(pa, pb))
    END FOR
  END FOR
  // Order: out first, then last5, then the underlay, then well; in each, small class first, large last, far band first.
  RETURN one <path> per non-empty group, width = classWidth * focalPx / bandMiddleDepth * gradeFactor, never under MEASURES.MIN_STROKE
END
```

**Postconditions:** the number of paths is at most 3 grades × 3 classes × 5 bands plus the underlay's; the string is set once. Street names are not drawn in the city.

### Buildings

```pascal
ALGORITHM buildBuildingLayers(buildings, cam)
BEGIN
  dFit ← 0.75 * distance(cam.pos, cam.target)                 // "taken after the fit"
  far ← buildings WHERE depth ≥ dFit + MEASURES.FAR_ROOF_BEYOND AND role = 'plain'
  near ← the rest
  emit one roof path per grade for far                         // drawn before every other building
  SORT near BY depth DESCENDING (farthest first); ties broken by id
  FOR each b IN near DO
    colour ← mixTowardGround(tokenFor(b.role, b.grade), fadeShare(b.depth, dFit, b.grade))   // never faded for branch/closed roles
    FOR each wall IN b.outline's edges DO
      IF wall faces the camera THEN emit wall (lighter tone if its outside faces the start)
    END FOR
    IF b.role = 'branch-in' THEN emit the pool of light            // after the walls, before the roof
    emit roof
  END FOR
END
```

**Selection** (`selectBuildings`) keeps a building whose centre is within the depth limits and whose ground pixel is within the side and below limits of "Buildings"; no limit upward. `branch-in`, `branch-out` and `closed` roles come from `branchBuilding` (the nearest centre within the radius; a closed branch sharing a building with a row of the list gives the building to the row).

### Placing marks, crosses and labels

```pascal
ALGORITHM placeMarks(input, foots, stops)
BEGIN
  placed ← empty list
  order ← [the open row] followed by the other rows in list order, keeping only rows in the picture
  FOR each row IN order DO
    foot ← foots[row.rowKey]                       // rows whose foot fails the band/bottom test are not in the picture
    candidates ← PLACES for the view, applied to the mark's own box (flag for the open row, badge otherwise)
    chosen ← first c IN candidates SUCH THAT
               box(c) is clear of every box IN placed by MEASURES.MARK_CLEAR
               AND insideBand(box(c), band, MEASURES.MARK_INSET)
               AND box(c) top is below the scene top by more than MEASURES.MARK_TOP_MIN
               AND box(c) covers no stop by MEASURES.STOP_CLEAR
    IF chosen = none THEN chosen ← candidates[0]; forced ← true
    placed.append(Mark{ row, box(chosen), foot, forced })
  END FOR
  RETURN placed                                    // a row in the picture never loses its mark
END

ALGORITHM placeLabels(requests, obstacles, band, scene)
BEGIN
  placed ← empty
  FOR each r IN requests, in the order of "Labels" (start flag, stops, closed flags bottom to top, ring) DO
    FOR each candidate place IN the ordered list of "Labels" for r.kind DO       // right/left/below/above, corners, far corners, far places
      box ← box at candidate
      IF clear of every obstacle AND every box IN placed (sides and above/below clearances)
         AND inside band with margin AND below the scene top limit AND above the bottom limit THEN
        placed.append(box, line ← candidate is a far place)
        BREAK
      END IF
    END FOR
    IF no candidate was taken THEN omitted.append(r.id)       // a label is never forced
  END FOR
END
```

For the ring's label, the candidate anchors come first from points every few degrees round the ring that pass the band and horizon tests, starting from the lowest; the four places of "Labels" are tried at each. The obstacles include the box that holds the two view buttons and the credit at the band's bottom left.

`placeCrosses` follows "Closed branches": a cross is drawn when its foot passes the inclusion test; a cross within the stated distance of a beam foot, a badge's lower centre or a stop is moved to the side by the stated amount on the side where it already stands, tested against each of those points in turn. The result's `drawn.length` is `m` of the count sentence.

### The first drawing and the fallback

```pascal
PROCEDURE drawPicture(host, input)
BEGIN
  latch ← host.latch
  IF latch.state = 'unmeasured' THEN latch ← startLatch(input.streets, input.buildings)
  module ← moduleFor(latch, input.streets)
  IF module = 'none' THEN host.clearScene(); RETURN
  t0 ← host.clock()
  output ← module.compose(input)                  // synchronous: never cut short
  host.setSvg(output.svg); host.setOverlays(output.overlays, host.badgeReport)
  IF latch.state = 'unmeasured' AND module = city THEN
    host.requestFrame(PROCEDURE ()
      elapsed ← host.clock() - t0
      host.latch ← afterFirstFrame(latch, elapsed)      // 'flat' when elapsed > FIRST_DRAW_LIMIT_MS
      IF host.latch.state = 'flat' THEN host.redraw()   // the flat map in the city's place
    END)
  ELSE
    host.latch ← latch
  END IF
END

PROCEDURE onControl(host, action)
BEGIN
  host.state ← reduce(host.state, action)
  renderPanels(host)                               // the panels change at once, synchronously
  host.scheduleRedraw()                            // the picture is drawn again in the next frame; presses in one frame coalesce
END
```

**Preconditions:** the panels are rendered before the first `drawPicture`; while the first drawing runs the scene shows the ground colour and no spinner. **Postconditions:** once `latch.state = 'flat'` it never becomes `'city'` again in this page load. The measure is made once, for the first drawing of the city only.

### The street and building fetch scripts

```pascal
ALGORITHM fetchOne(fetchFn, kind, area, branchAndStopPoints, now)
INPUT: fetchFn(url, init) -> Response; kind in {'streets','buildings'}; area: {postcode, centre};
       branchAndStopPoints: positions of every branch of the postcode's answer and of the stops of its trips; now: Date
OUTPUT: { text, note }  OR throws

BEGIN
  box ← the box of size SIZE[kind] centred on area.centre, grown to hold every point of branchAndStopPoints plus MARGIN_M
  query ← buildQuery(kind, box)                     // one request for the file
  response ← fetchFn(OVERPASS_URL, { method: 'POST', body: query, headers: { 'User-Agent': CLIENT_NAME, accept: 'application/json' } })
  IF response.status ≠ 200 THEN THROW "service refused or failed"
  answer ← parse(response.json())                   // throws on a shape it does not know
  area' ← classify (streets) or keep (buildings); quantise; drop a building outline or a park under four points and a street under two points
  IF area' has no element THEN THROW "empty area"
  RETURN { text: stringify({ format: 1, area: area' }), note: { addressAsked: OVERPASS_URL, requestsMade: 1, requestedAt: now.toISOString(), ... } }
END

PROCEDURE saveBoth(dir, result, name)
BEGIN
  write result.text to a temporary file in dir; write result.note to a temporary file in dir
  IF either write fails THEN delete both temporary files; THROW
  rename both onto their final names                // nothing is changed before both are ready
END
```

**Postconditions:** if any step before the renames fails, no file in `data/streets/` or `data/buildings/` is created or changed. The note's `requestedAt` is the time the script asked. The box holds every point of `branchAndStopPoints`.

## The street and building scripts

- `scripts/fetch-streets.mjs` and `scripts/fetch-buildings.mjs` export their pure parts (`buildQuery`, `parseAnswer`, `classOfStreet`, `quantise`, `boxFor`, `fetchOne`, `saveBoth`) and call `main` only when run directly, as `scripts/fetch-offices.mjs` does. Tests import the pure parts and never call `main`.
- **One request for each file:** four requests in all, two for each demonstration postcode, one after the other. At most one request is in flight.
- **The service** is the public Overpass service at `https://overpass-api.de/api/interpreter`, the one constant `OVERPASS_URL`. The tasks write the script with that constant; no test makes a request, and no task runs the script.
- **The client name.** The `User-Agent` header carries the project's script name and a version, such as `night-teller-fetch/1`. It carries no personal detail and no e-mail address.
- **The box** of a file is centred on the postcode's centre from the saved gazetteer copy through the existing reader, at the size that `tech-additions.md` (streets and parks, about 7 km across) and `tech-additions-3d.md` (buildings, about 6 km across) give, and grown where needed to hold every branch of that postcode's answer and the stops of its trips, plus a margin. The branches come from the saved offices and the answer's own rule; the stops come from the positions in the Trips_File. If the Trips_File is absent, the script stops and says so. The size and the margin are named constants, and the note records the box asked for.
- **Streets.** Ways with `highway` of `motorway`, `trunk` or `primary` are class large (1); `secondary` or `tertiary`, middle (2); `residential`, `unclassified` or `living_street`, small (3); no other value is kept. A name is kept for the large class only.
- **Parks.** Ways with `leisure=park` only; no other tag and no relation.
- **What is kept, how it is quantised and the height rule** are those of "How the building file is made" in `tech-additions-3d.md` and "How the map file is made" in `tech-additions.md`.
- Package scripts: `"fetch:streets"` and `"fetch:buildings"`, each taking the postcode. No package is added.

## Serving and publishing

**`scripts/dev-server.mjs`.** `SERVED` gains three prefix entries, each of the same form as the existing `/data/cache/` entry: `/data/streets/` (root `data/streets`), `/data/buildings/` (root `data/buildings`) and `/data/fonts/` (root `data/fonts`). Each folder holds only the files of its kind, so the prefix reveals nothing else. Nothing under `data/timetables/` is added, and no other entry changes. Climbing out of a folder, encoded paths and the folder path itself stay refused by the existing resolution.

**`.github/workflows/pages.yml`.** The "Assemble the site folder" step gains three copy lines, each guarded as `bus-reach` guards its file so that a clone with the folder absent does not fail the step:

```
if [ -d data/streets ]; then cp -r data/streets _site/data/streets; fi
if [ -d data/buildings ]; then cp -r data/buildings _site/data/buildings; fi
if [ -d data/fonts ]; then cp -r data/fonts _site/data/fonts; fi
```

The "Check the site folder" step gains a check that each of the three folders in `_site` holds only files with the extensions of its kind (`.json` in the first two; `.woff2` and `.txt` in the fonts folder), and that `_site/data/timetables` is absent, as it already checks. Lines that `bus-reach` adds for `data/derived/trips.json` stay as they are. `.gitignore` is not changed by these tasks.

**Tests** (`tests/designed-screen-publish.test.ts`, example tests that read the two files as text and import `SERVED`): the three entries exist and no other new one; request paths inside each folder resolve; a path that climbs out, an encoded one, the folder path and a path under `data/timetables/` do not; `pages.yml` holds the three guarded copy lines, no line copies `data/` as a whole, and no line names `data/timetables/`. No test runs the workflow.

## Amendments to the earlier specs

Each is made first, in the tasks, in the requirements (and, where it names one, the design and test) of the earlier spec, with a dated note that names this spec, as `bus-reach` amended `plain-screen`. The date is the day the task is carried out. A test that an amendment changes is changed before the code, and no test is weakened, skipped or deleted to pass.

| Spec and part | Change |
|---|---|
| `bus-reach` Requirement 7, criteria 1 to 3, and its Glossary entries Chosen_Minutes, Mode | The minutes that can be chosen are 15, 30 and 45, and 30 is chosen first. The Mode is chosen by two buttons, "On foot" and "On foot or by bus", with "On foot or by bus" chosen first (it is `bus`). The choices are visible buttons, not drop-downs. |
| `bus-reach` Requirement 7, criteria 5 and 6 | A branch that is out of reach by the chosen Mode and minutes stays in the list, in grey, with its minutes struck through. Only a branch within reach is counted and lit. A branch with no trip computed is never counted as within reach and never called out of reach (criterion 12 stands). A grey row can be opened, in the state "open and out of reach" of `ui.md`; "offered" means counted in the headline as in reach, and a grey row never is. |
| `bus-reach` Requirement 7, criteria 8, 10 and 11 | The trip is shown as steps in the open row's card. The headline takes the place of the Count_Sentence and of the Smallest_Minutes sentence. The Count_Sentence, the Smallest_Minutes sentence and their tests are removed with a note that the headline replaces them; the line that some accounts have no trip computed here stays under the headline whenever it applies, as `bus-reach` has it, and its test stays. |
| `bus-reach` Requirement 6, its writer, its reader and their round-trip property | Each ride in the Trips_File gains `boardingPosition` and `alightingPosition`, each a latitude and a longitude, taken by `npm run trips` from the timetable's own stop records (the stop's latitude and longitude as the timetable gives them). The reader requires both on every ride and refuses a ride without them as malformed, so a Trips_File written before this amendment is unusable and is treated as absent, as `bus-reach` already says of an unusable file. The round-trip property of the writer and reader covers the two positions. No trip is computed differently: the search, the times, the transfers and the walks are unchanged. The saved `data/derived/trips.json` is written again by the maintainer; no task runs `npm run trips` on a real timetable. |
| `bus-reach` Requirement 7, criterion 9 (the page computes no time itself) | Amended to allow exactly one more computation: the picture grades every street piece and building by its minutes on foot, by the answer's rule (straight line times 1.3 at 4.5 km an hour), and, for an open bus trip in reach, by the minutes from the Start_Time to the arrival at the last alighting stop plus the walk from that stop. These minutes only light the picture. They are never shown as a time, never put in a label, and never used to decide which rows are within reach. The amendment allows that grading and nothing more. |
| `bus-reach` Requirement 7, criteria 16 to 21 (tests) | Changed to match: the tests find the new options, the headline's three forms, the grey rows, and no Count_Sentence. |
| `bus-reach` Requirement 9 | Amended to allow, besides the Agency_Link, the two Google Maps addresses that `maps-links.ts` builds when "Directions" or "See the street" is pressed, opened in a new tab from a button. No other address. The agency's name, its one text link and its line stand with every trip shown: in the open account, in the small print and on the printed sheet. |
| `plain-screen` Requirement 6, criteria 2 and 7, and its test | Same allowance as above. Font files named by `index.html`'s `@font-face` are loaded from the page's own origin under `data/fonts/`, which criterion 2 already allows (nothing from outside the origin). |
| `account-terms` Requirement 7, criteria 1 and 5, and the test named "account-terms Req 7.1, 7.2" in `tests/page-build.test.ts` | "No style that loads an address" is amended to allow the `@font-face` addresses under `data/fonts/`, relative, of the page's own origin and no other. The two Google Maps addresses are allowed only in `src/page/maps-links.ts`; the built page's rendered output holds none, and no other module holds them. The one anchor and the one `href` stay the Agency_Link's. The built page still holds no image element and no logo (an inline SVG is not an image element). |

`tests/page-render-rule.property.test.ts` is read and changed only if it searches more than the rule's own element for an anchor or an `href`, as `bus-reach` Requirement 9, criterion 11, says. `plain-screen` Requirement 1 is not amended: its Postcode_Box, Reach_Box and submit button stay, and so do its tests of them.

## Documents and README

**`docs/kiro/data-terms.md`** gains two sections:
- **The OpenStreetMap files** (streets and parks; building outlines): the source, the terms as read (Open Database License 1.0, read on 25 November 2026, from `tech-additions.md` and `tech-additions-3d.md`), what the terms ask (the credit "© OpenStreetMap contributors" on the picture; the files stay under that licence and the README says so), and the date each file was fetched, written when the files exist.
- **The Barlow typefaces** (Barlow 400, 500, 600 and Barlow Semi Condensed 600): the source, SIL Open Font License 1.1 (read on 25 November 2026), what the terms ask (the licence text and the copyright notice travel with the files; no credit on the page).
Its list of what is not under the MIT licence names the two kinds of file. A dated note says that its sections on the aerial photographs (8), the laser survey (7), the terrain tiles (9), the sky photograph (10), the typefaces Source Serif 4 (11) and Libre Franklin (12), three.js (13) and laz-perf (14) are of sources weighed for an earlier design and not used, so that none of them is credited on the screen or in the README. The text block that the file gives for the README is not copied for those sources.

**The screen's credit lines.** The city shows "© OpenStreetMap contributors · Light marks reach; heights not to scale". The flat map shows "© OpenStreetMap contributors" alone. The picture's accessible name is the one of "For a screen reader" in `ui-3d.md`, for each mode.

**`README.md`.** "Sources and credits" gains the two OpenStreetMap files with "© OpenStreetMap contributors" and the statement that they stay under the Open Database License; the font files keep their licence beside them and need no credit on the page. No other credit is added. "What it does today", "Not built yet" and "How to run it" (the two new fetch commands, run outside Kiro, and the new folders) are updated. Each of these parts carries its own marker "not run" until it has been seen: the city, the flat map and the fallback, the strip and crosses, the two buttons out, the printed sheet. A last task turns each marker to "run" with the date, only after the Walk and the Hand_Check are recorded.

## The closed-branches input and the tasks that come last

The strip of years, its count sentence and the crosses of closed branches take the closed branches within reach as an input of the screen: `ClosedInput`, with each branch's position, bank name, closing date and year. Everything about them is written from `ui.md` and `ui-3d.md`: `closed.ts`, `placeCrosses`, the stubs and crosses, the closed flags when a year is picked, the count sentence, the "closed strip" states (all years, "before 2019", one year, a year with 0, none at all), and the pick-year transition that moves the view to "wider area".

The tasks that need that input come last: `closed.ts` and its tests, the strip's DOM, the closed list that `render` writes, `placeCrosses` and the closed layers of both modules, the closed flags, the count sentence, the strip's part of the print sheet, and the Walk's and the Hand_Check's steps 1 and 4. If `closed-branches` is not merged when they come, they are not run. The README says so beside the strip and the crosses, and the tasks list each one that was not run. Until then `PictureInput.closed` is `null` and the screen has no strip, no cross, no closed list and no count sentence.

## Walk and Hand_Check

**The Walk** closes the spec's tasks. Kiro walks the screen in a real browser through the playwright MCP server, on the page the Dev_Server serves, for 89169 and 89115, through each state the demonstration path shows: the first screen with "This trip" and "All"; each time limit and each way; a row opened and another opened by its badge; "Wider area"; a picked year (once the closed input exists); "Directions" and "See the street" (the addresses they would open, read from the button's press with the new tab intercepted, not followed); the print preview; the fallback, forced by taking the building file away or by the injected clock. It saves a report and screenshots under `docs/kiro/evidence/` that name no bank, and records which steps of `.kiro/steering/demo-path.md` it covered (2, 3, 5, 6 and 7; 1 and 4 once the closed input exists). A mocked step counts as not done.

**The Hand_Check** is made outside Kiro, in a browser, for 89169 and 89115. It finds that the screen shows each value as the project's files hold it, the credits, the two buttons' addresses, the printed sheet, and, by eye, the two states `ui-3d.md` says to check that way: the stacked layout under 1360 px and the fallback. It is recorded in `docs/kiro/log.md`.

The README says "not run" of the screen until both are recorded.

## Correctness Properties

**Properties for the rules that must never break (Properties 1 to 9)**

### Property 1: Light means reach

For any state, any limit and any start, the grade of a street piece or a building is a function of its point, the limit, the start and, only when `busLightOf` is not null, the open row's last alighting stop and arrival. A point is `well` or `last5` exactly when `minutesTo(point, bus) ≤ limit`; otherwise `out`. Changing the other rows, the closed branches, the view, the year, the camera or the size of the scene does not change any grade. A street that a bus runs along is not lit for that reason. **Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5**

### Property 2: Widening the limit never makes a point colder

For any point, start and limits `a ≤ b`, `gradeOf(m, a)` is not warmer than `gradeOf(m, b)` for the same `m`; and for any state, adding the bus light never makes any point's `minutesTo` larger. **Validates: Requirements 10.7**

### Property 3: The picture's walking minutes agree with the answer's

For any straight distance `d ≥ 0`, `ceil(walkMinutes(d) * 60)` equals `walkSeconds(d)` of `src/timetable/search.ts` (a model property; the model is `bus-reach`'s function, imported by the test only). **Validates: Requirements 10.1, 10.8, 22.7**

### Property 4: A row in the picture never loses its mark

For any state, every row that is in the picture (its foot passes the band and bottom test) has exactly one flag or badge in `PictureOutput.overlays`, whether or not any candidate place was free, and the open row's mark is the flag. **Validates: Requirements 12.1, 12.2, 12.6**

### Property 5: A mark is placed by the lists or forced

For any state, every mark either satisfies all clearances of its place list or equals the first place of its list with `forced = true`, and `forced` is set only when every place in the list failed. **Validates: Requirements 12.3, 12.4**

### Property 6: No placed label overlaps

For any set of label requests and obstacles, no two placed labels overlap with the stated clearances; no placed label overlaps a flag, badge, beam, stop, cross, the start disc, the bus line or the box of the view buttons and the credit; every placed label is inside the band by its margin; a label with no free place is in `omitted` and is not drawn. A label is never forced. **Validates: Requirements 13.1, 13.2, 13.3, 13.4**

### Property 7: The fallback shows the whole answer

For any answer, any state and any picture mode (`city`, `flat`, `none`), the list, the headline, the open account, the strip, the closed list, the small print and the print sheet are equal: the functions of `screen-model.ts` take no picture mode and no picture file, and the page rendered with the building file taken away holds every text of the page rendered with it. **Validates: Requirements 1.11, 7.8, 8.5**

### Property 8: The fallback decision

For any building file and any elapsed time `t`, `moduleFor(afterFirstFrame(startLatch(streets, buildings), t), streets)` is `flat` exactly when the building file is absent or empty or `t > FIRST_DRAW_LIMIT_MS`; for any later sequence of `afterFirstFrame` calls and redraws, a `flat` latch stays `flat`. **Validates: Requirements 7.2, 7.3, 7.4**

### Property 9: One state, two modules

For any `PictureInput`, `composeCity` and `composeFlat` both return an output whose badges and open flag carry only `rowKey`s of input rows; and for any `rowKey` in the input, `reduce(state, badge-pressed rowKey)` equals the state with that row open and every other field, `view` included, unchanged. **Validates: Requirements 6.1, 6.2, 6.3, 6.4**

**Properties of the camera and the drawing (Properties 10 to 17)**

### Property 10: The fit keeps the angle and is bounded

For any input, the returned camera's `pos - target` is a positive multiple of the first camera's `pos - target`; the number of back-offs is at most the step cap of the view; and when it is below the cap, every must-see point projects inside the margins. **Validates: Requirements 9.1, 9.2, 9.3, 9.4**

### Property 11: Near points are not drawn; projection is invertible on the ground

For any camera and any point with depth under the near clip, `project` is null and no street piece with that end, no park or building with a corner that near, appears in the SVG. For any ground point with depth above the near clip, `unprojectGround(project(p)) = p` within a tolerance. **Validates: Requirements 9.5, 11.4**

### Property 12: Draw order and batching

For any input, the layers of the SVG string appear in the order of "What is drawn, back to front"; the street paths appear small class before large and far band before near within each grade; buildings appear farthest first; far roofs are at most one path per grade and come before every other building; the number of street paths is at most the number of (grade, class, band) groups. **Validates: Requirements 11.1, 11.2, 11.5**

### Property 13: Buildings and walls

For any building set, no wall that faces away from the camera is emitted; the building of a row of the list and of a closed branch is never faded and never merged into far roofs; a building shared by two rows is emitted once and is a branch in reach if either row is in reach. An empty or absent building area gives no city. **Validates: Requirements 11.5, 11.6, 11.7, 11.8**

### Property 14: The reducer

For any state and action: `pick-year` sets `view` to `wider-area`; `badge-pressed` and `open-row` do not change `view`, `way`, `limitMinutes` or `yearPick`; `set-way`, `set-limit` change only their own field; `new-answer` sets the submitted postcode and reach text, opens the nearest row, sets `this-trip` and `all`; applying the same action twice gives the same state as applying it once. The first state has `this-trip`, `all`, 30 minutes, `bus` and the Trips_Record's reach as its reach text. **Validates: Requirements 2.5, 2.7, 2.8, 2.9, 2.10, 2.11**

### Property 15: Rows are conserved and keep their order

For any list of listed accounts and any trips, the rows of `classifyRows` are the listed accounts in the Answer's order, each exactly once; the count of rows `in`, `out` and `no-trip` adds up to the number of rows; the headline's number equals the count `in`; a row with no trip is in none of the first two. **Validates: Requirements 3.1, 3.3, 3.5, 3.7**

### Property 16: The closed count

For any closed input, state and `PictureOutput`, `m` of the count sentence equals `crossesDrawn`, equals the number of crosses in the SVG, is at most `n`, and `n` equals the count of the chosen button; the sentence is present whenever the closed input is present, for the city and the flat map alike. The struck-out closed list that `render` writes holds each closed branch within reach exactly once, each with its `YYYY-MM-DD` date in the same `li` as its `s` element, whatever the picked year, the view or the picture mode. **Validates: Requirements 15.5, 16.1, 16.2, 16.8**

### Property 17: The picture is a function of its inputs

For any `PictureInput`, composing twice gives the same string; and, when the depths of the buildings are distinct, permuting the order of the buildings or of the streets in the files does not change the output string. **Validates: Requirements 9.6**

**Properties of the links, the files and the words (Properties 18 to 21)**

### Property 18: Links round-trip

For any address string and position, the `destination` of `directionsUrl` decodes to the address; the URL has no parameter other than those of `tech-additions.md`; `travelmode` is `walking` exactly when the trip holds no ride; `streetUrl` holds the position. No other module of `src/` holds an address template of those two. **Validates: Requirements 5.2, 5.3, 5.4, 5.5**

### Property 19: The files' round trip and the script's no-write on failure

For any made-up service answer, quantising and reading back gives coordinates within one unit of the fifth decimal; a building outline or a park with fewer than four points, or a street with fewer than two points, never reaches a file; and for any step at which a request or a write fails, no file of the folder is created or changed. Each request carries the client name and no e-mail address. **Validates: Requirements 18.2, 18.4, 18.6, 18.9, 18.10**

### Property 20: Nothing raw, nothing claimed

For any state, every colour in the SVG string, the overlays and the stylesheet is a token (or a mix of tokens); no file of `src/` other than `tokens.ts` holds a colour literal; every sentence, label and heading that the screen itself writes passes the existing word and naming tests of `plain-screen` and `account-terms` (including the Banned_Words and "low-cost" naming) and the lists of `product.md`, "Never claimed". **Validates: Requirements 1.3, 1.13, 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.7, 23.8**

### Property 21: The print sheet is the text

For any answer, the sheet model holds, for every listed row, the cells that the list shows, character for character, the branch address, the open trip, the sources and their dates; it holds no picture data and does not depend on the view, the year or the picture mode. **Validates: Requirements 17.2, 17.6**

## Error Handling

| Condition | Response |
|---|---|
| A street file is missing, unreadable or malformed, or the postcode has no file | The picture mode is `none`: the scene stays at the ground colour with no marks and no view buttons; the panels carry the whole answer. The credit line is not shown. |
| The building file is missing, unreadable, malformed or empty | The flat map is drawn (`flat`, reason `no-buildings`). |
| The first drawing of the city takes longer than 3 seconds | The flat map is drawn in its place and stays until the page is loaded again. |
| A font file is missing | The browser's fallback face is used by the stylesheet's own font stack; no text changes. |
| The Trips_File is absent or unusable | As `bus-reach` Requirement 8 says: the Trip_Absent_Text, no trip; every row has reach `no-trip`; nothing is lit by a bus; the picture still shows the start, its flag, the ring and the branches as plain marks. |
| A ride in the Trips_File lacks a stop position | The reader refuses the file as malformed; it is unusable and treated as absent (the row above). |
| A press on a badge whose row is missing | Ignored; no state change. |
| A new tab is blocked | The press has no other effect. |
| The fetch script's request fails or answers in an unknown shape | It stops with a plain message, saves nothing, and leaves any earlier file as it was. |

## Testing Strategy

- **No browser in `npm test`.** The pure modules are tested directly. The host and the DOM glue are tested with `tests/page-fake-dom.ts`, a fake clock and a fake frame queue. The build test of `plain-screen` is extended to read the built `index.html` and modules as text.
- **Example tests** (`*.test.ts`): one concrete case each, named by the case — the first screen's state, with the postcode field, the reach field filled with the Trips_Record's reach, and the submit button; the closed list read the way the locked tests read it (an `s` element, the date in its `li`); each headline form; a grey row; a no-trip row; the two options groups; the badge press that keeps the view; the pick-year that moves it; the fallback with the building file removed; the fallback by the clock at 3000 and 3001 ms; the credit line of each mode; the two URLs for a made-up address; the sheet for one and five rows; the stacked layout's scale; the "no answer" states of the city.
- **Property tests** (`*.property.test.ts`, fast-check): the 21 properties above, at least 100 cases each and 1,000 for Properties 1, 4, 6, 7 and 8. Each carries `Feature: designed-screen, Property <n>: <title>` and the requirements it validates. Generators (`tests/picture-generators.ts`) make awkward inputs on purpose: no rows, one row, two rows in one building, a branch exactly at the edge of the band, a point exactly at the limit and at the limit less five minutes, a stop at the near clip, a building with no height, a street piece with an end behind the camera, a scene of the stacked size, an empty building area, labels that fit nowhere, and badges whose every place is taken.
- **On a failure** the shrunk counterexample is kept as an example test named after the fault, then the code is fixed; no property, generator or case count is loosened.
- **Source scans** (example tests): no network use in `src/picture`, no Node module in the page build, no colour literal outside `tokens.ts`, no image element, anchor or `href` other than the Agency_Link, address templates only in `maps-links.ts`, no bank's name in any file of `src/`, no `Math.random` or clock read in `src/picture`.
- **Fetch scripts:** made-up service answers, a fake `fetchFn`, a temporary folder; no network and no run of `main`.
- **Not tests, not gates:** the Walk and the Hand_Check.
- **The last task** of the spec runs `npm run accept` and records the result; if it says `keys file missing`, that is reported and nothing is changed.

## Performance Considerations

The research measured about 15,000 paths and 1.2 to 1.8 seconds to the first picture. What keeps the city under the 3-second rule is kept as design rules: street pieces batched into one path per class, grade and band; far roofs batched per grade; nothing drawn beyond the depth limits; one string per change; buildings selected before sorted. `composeCity` does no per-building allocation of strings beyond the emitted path text. The files are fetched in the background after a postcode is submitted, and the first drawing's time is measured from the start of the drawing, so the fetch time is not counted.

## Security Considerations

Every string from a file or from a bank's cell is set as text, never as markup. The SVG string holds only numbers, class names and tokens produced by the app; bank names appear only in overlay elements created with `textContent` and in `aria-label` values set as attributes, not in the SVG string. The two outside addresses are built from the branch's address with `encodeURIComponent` and opened with `noopener`. No key, no secret and no outside request while a visitor uses the app. The fetch scripts carry no personal detail and no e-mail address in their requests. Nothing under `data/timetables/` is served or published, and the new folders hold only their own files.

## Dependencies

No new package. The same Node 24, TypeScript, Vitest and fast-check. New data, approved by name in `tech.md`: the four OpenStreetMap files (a street file and a building file for each of the two postcodes; Open Database License 1.0) and the Barlow font files in WOFF2 (SIL Open Font License 1.1), all in the repository, fetched once outside Kiro. The Overpass service at `https://overpass-api.de/api/interpreter` is asked only by the fetch scripts, never by the page. External technologies the code relies on: SVG, `requestAnimationFrame`, `window.open`, `@font-face`, the browser's print.

## Not designed, and the plainest thing done

What `ui.md` and `ui-3d.md` say is not designed, and the few parts this design adds to that list, each with the plainest thing that keeps the screen complete.

| Not designed | The plainest thing that keeps the screen complete |
|---|---|
| The phone beyond the stacking under 1360 px | The stacked layout of `ui.md` and `ui-3d.md` and nothing more. No rule for narrower widths; the parts stack and the picture's band is the whole scene width. |
| The stacked city (not drawn in the design step) | The same functions with the stated scale of 0.6 on the beam and limit measures; checked by eye in the Hand_Check. |
| The fallback state (not drawn) | The flat map in the same layout with the same buttons; checked by eye in the Hand_Check. |
| The printed sheet beyond its list | One column of text in the text tokens: the listed accounts in list order, each with its branch address and the cells the list shows, the open trip, the sources with their dates, the two sentences about the banks and the agency. No page-break rules. |
| Motion | None. |
| A row with no trip computed (neither in reach nor out of reach) | The row is shown in the list with the minutes square holding an en dash, no strike-through and no amber, and the second line reading "no trip computed here". It has no mark in the picture. It is in no count. |
| No street file (the picture cannot be drawn at all) | The scene stays at the ground colour; no marks, no view buttons, no credit. |
| A closed branch whose foot is outside the picture | Not drawn; counted in `n` and not in `m`, as the count sentence says. |
| The open row when it is out of reach, on a bus trip | Its flag is grey, there is no bus light, and the bus line and stops are drawn as for any open trip (the rule of the picture lights nothing for it). |
| What "On foot or by bus" shows for a row whose bus trip is the walking journey | The row shows "on foot" as its way, as `bus-reach`'s "No bus is faster." says in words in the card. |
| The postcode field's place name | Not shown: the saved gazetteer gives no place name. |
| The reach field | It stands in the top bar beside the postcode field, as plainly as it can: a label and one number box with the page's own id, filled at first with the Trips_Record's reach. No unit control, no slider. |
| The margin of the box of each street and building file | One named constant, set when the script is written and written in the file's note with the box asked for. |

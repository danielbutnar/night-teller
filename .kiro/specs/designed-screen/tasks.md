# Implementation Plan: designed-screen

## Overview

These tasks run after `bus-reach` is merged. They are written against `bus-reach`'s requirements and design, not against its code, which is only partly in this folder. Where a task says "the module that holds it", the agent finds that module under `src/` and reads it before editing it.

The design names TypeScript files (Node 24, Vitest, fast-check, `typescript` as in `package.json`). No task adds a dependency. No task runs `git commit` or `git push`. No task runs a fetch script, `npm run trips` on a real timetable, or the Dev_Server against real data. No task reads or writes `data/timetables/`, `data/accounts/`, `docs/research/`, `docs/kiro/hook-log.jsonl` or `tests/acceptance/`. Tests read `docs/research/` only as text, never write there.

Order of the work:

1. The amendments to the earlier specs, each first in its spec with a dated note that names this spec, with the tests they change (Requirement 22).
2. Tokens and measures, geometry, the picture's types and file parsers, the reducer, and the screen model.
3. The shared placing of marks and labels, then the flat map, built before the city (Requirement 7, criterion 1).
4. The city: camera, grading, streets, buildings, the city module, the fallback latch.
5. The page glue: the host, the screen's panels, `dom.ts`, `index.html`.
6. The fetch scripts, serving and publishing, the documents.
7. The tasks that need the `closed-branches` input, last before the closing tasks (Requirement 24).
8. The Walk, the Hand_Check, the README markers, and the run of `npm run accept`.

Every task is required. No task is optional. Tests are written before the code they test (`n.1` before `n.2`), and a property-test task follows the task it checks. Each test's name starts with the Requirement and criterion it checks, for example `Req 3.1: ...`. A criterion counts as covered only when a named test cites it.

**Every finished task ends with one line for `docs/kiro/log.md`**: what changed and which tests cover it. The agent does not write that file.

**Choices the design leaves open, made here:**

- The placing functions of marks and labels work on pixel positions and take their feet as input. They are written before the flat map because the flat map uses them. The flat map is built first of the two modules, as the brief asks; the city's camera, grading, streets, buildings and beams follow.
- The test that with the building file taken away the page still shows the whole answer comes in two parts. The pure part (Requirement 7, criterion 8 and Requirement 8, criterion 5) comes with the flat map, task 11. The made-up-document part comes with the page glue, task 18.
- Property tests each have their own file, so tasks in one wave never write the same file. Shared generators are in `tests/picture-generators.ts` (not a `*.test.ts` file), created in the first task that needs them and extended only by a new file after that.
- Property 12 is tested in three files: streets (task 14), buildings (task 15) and the whole SVG (task 16).
- Requirement 25, criteria 6 and 7 and the conventions both speak of "the last task". The conventions say the last task of every spec runs `npm run accept`. This plan puts the run of `npm run accept` last (task 25.4) and the turning of the markers just before it (task 25.3), and the plan states that the markers task needs both records first. Requirement 25, criterion 6 says the markers task comes after the accept task; the requirements are not changed here and the difference is reported.

**Demo path.** `.kiro/steering/demo-path.md` steps 2, 3, 5, 6 and 7 are served by tasks 5 to 18. Steps 1 and 4 are served by task 23 only if `closed-branches` is merged. The screen can first be opened when tasks 18.9 and 18.10 are done and the data folders hold files that the maintainer put in place. Until the Walk and the Hand_Check are recorded, every text about the screen says "not run".

**Files put in place outside Kiro.** The four street and building files and their notes (written by the fetch scripts, run by the maintainer after the address is read) and the font files with their licence text and copyright notice. No task downloads or fetches any of them. Tests that read those folders skip with a stated reason when they are empty.

## Tasks

- [x] 1. Amend the earlier specs first, and the tests they change
  - Demo path: touches no step. Every amendment is made in its own spec first, with a dated note that names `designed-screen`, the date being the day the task is carried out. No test is weakened, skipped or deleted to pass: a test that a rule replaces is replaced by a test of the new rule.
  - [x] 1.1 Amend `bus-reach` Requirement 6 in its requirements and design
    - In `.kiro/specs/bus-reach/requirements.md` and its design: each ride in the Trips_File gains `boardingPosition` and `alightingPosition`, each a latitude and a longitude, taken from the timetable's own stop records. The reader requires both on every ride and refuses a ride without them as malformed, so that an older Trips_File is an Unusable_Trips_File and is treated as absent. The round-trip property covers the two positions. No trip is computed differently. Add the dated note.
    - _Requirements: 22.1, 22.5, 22.6_
  - [x] 1.2 Write the changed tests of the Trips_File writer and reader
    - Find the existing tests of the Trips_File's writer, reader and round-trip property under `tests/`, and read them first. Add the two positions to the round-trip generator (at least 100 cases). Add the example test "Req 22.5: a ride without `boardingPosition` or without `alightingPosition` is refused as malformed, and a Trips_File that holds such a ride is an Unusable_Trips_File". Add the example test "Req 22.5: a made-up timetable fixture's computed ride carries the positions of its boarding and alighting stops as the fixture's stop records give them". Run them once and see them fail before task 1.3.
    - _Requirements: 22.5, 22.14_
  - [x] 1.3 Change the Trips_File writer, reader and the code of `npm run trips` that fills a ride
    - Write the two positions from the timetable's stop records, and require them in the reader. Change no search, time, transfer or walk. Test with made-up fixtures only. Never run `npm run trips` and never read `data/timetables/`.
    - _Requirements: 22.5, 22.6_
  - [x] 1.4 Amend `bus-reach` Requirement 7 in its requirements and design
    - Criteria 1 to 3 and the Glossary entries Chosen_Minutes and Mode: minutes 15, 30 and 45 with 30 first; the two Way_Buttons with "On foot or by bus" first; visible buttons, not drop-downs. Criteria 5 and 6: a row out of reach stays in the list in grey with its minutes struck through and can be opened; "offered" means counted in the Headline; a branch with no trip is never counted as within reach and never called out of reach. Criteria 8, 10 and 11: the trip is shown as steps in the open account; the Headline takes the place of the Count_Sentence and the Smallest_Minutes sentence; the No_Trip_Line stays under it. Criterion 9: allow exactly the picture's grading, which only lights the picture and is never shown as a time. Criteria 16 to 21 (its tests): changed to match. Add the dated note.
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.7, 22.8_
  - [x] 1.5 Amend `bus-reach` Requirement 9, `plain-screen` Requirement 6 and `account-terms` Requirement 7
    - `bus-reach` Requirement 9: allow, besides the Agency_Link, the two Google Maps addresses that the Maps_Links_Module builds when a Maps_Button is pressed, opened in a new tab from a button, and no other; the Agency_Credit stands with every trip shown, in the open account, the small print and the sheet. `plain-screen` Requirement 6, criteria 2 and 7: the same allowance, and the `@font-face` files load from the page's own origin under `data/fonts/`. `account-terms` Requirement 7, criteria 1 and 5, and its named test in `tests/page-build.test.ts`: `@font-face` addresses under `data/fonts/` are allowed, relative; the two Google Maps addresses are allowed only in the Maps_Links_Module and the built output holds none; the one anchor and the one `href` stay the Agency_Link's; no image element and no logo. Add a dated note in each. Do not amend `plain-screen` Requirement 1.
    - _Requirements: 22.1, 22.9, 22.10, 22.11, 22.12_
  - [x] 1.6 Change the scan tests that the amendments of task 1.5 change
    - Read `tests/page-build.test.ts`, the `plain-screen` tests of Requirement 6 and the `bus-reach` tests of Requirement 9, and change only the scans that forbid every address in a style or in a source file, so that they allow `@font-face` addresses that are relative and under `data/fonts/`, and nothing else. Read `tests/page-render-rule.property.test.ts` and change it only if it searches more than the rule's own element for an anchor or an `href`. Keep the one anchor and the one `href` of the Agency_Link as the only ones.
    - Test "Req 22.11: a planted `@font-face` address outside `data/fonts/`, a planted absolute address, and a planted second anchor each fail the scan": 22.11, 22.15.
    - Run the changed tests and see them pass. Report each test changed by name.
    - _Requirements: 22.10, 22.11, 22.13, 22.15_

- [x] 2. Tokens and measures (`src/picture/tokens.ts`, `src/picture/measures.ts`)
  - Demo path: touches no step yet.
  - [x] 2.1 Write `tests/picture-tokens.test.ts`
    - Reads `docs/research/ui-3d.md` and `docs/research/ui.md` as text, and `src/` as text. The test copies no value from them into the code.
    - Test "Req 1.5: one token for each row of the table 'Tokens that change' of ui-3d.md and of the table 'Tokens' of ui.md, each with a comment that names its table row": 1.5, 1.15.
    - Test "Req 1.6: every named measure has a comment that cites a part of ui-3d.md or ui.md": 1.6.
    - Test "Req 1.3, 1.13: no file of `src/` other than `tokens.ts` holds a colour literal, and the scan fails on a planted literal": 1.3, 1.13, 1.14.
    - _Requirements: 1.3, 1.5, 1.6, 1.13, 1.14, 1.15_
  - [x] 2.2 Write `tokens.ts` and `measures.ts`
    - `TOKENS` from the two named tables, each with its row named in a comment; `MEASURES` for every measure that `ui-3d.md` names in the parts the Measures_Module cites, including the place lists, the fit margins, the near clip, the first-draw limit and the stacked scale. Values are read from the named parts. `tokens.ts` is the only file of `src/` with a colour literal. Pure, no DOM.
    - _Requirements: 1.3, 1.5, 1.6, 9.6, 26.2_

- [x] 3. Geometry and rectangles (`src/picture/geo.ts`, `src/picture/rects.ts`)
  - [x] 3.1 Write example tests in `tests/picture-geo.test.ts`
    - Test "Req 10.1: `toMetres` of the start is the origin and of a point one degree north is about 111 km north": 10.1.
    - Test "Req 10.1: `walkMinutes` is the straight line times 1.3 at 4.5 km an hour, for 0 m, 1,000 m and 2,500 m": 10.1.
    - Test "Req 12.3: `overlaps` is false at exactly the clearance and true one pixel inside it; `insideBand` is true at exactly the inset and false one pixel outside": 12.3, 13.2.
    - _Requirements: 10.1, 12.3, 13.2_
  - [x] 3.2 Implement `geo.ts` and `rects.ts`
    - `LatLon`, `Metres`, `toMetres`, `WALK_FACTOR`, `WALK_METRES_PER_MINUTE`, `walkMinutes`, `Rect`, `overlaps`, `insideBand`. Pure. Imports only `src/distance/great-circle.ts` if it needs it.
    - _Requirements: 9.6, 10.1_
  - [x] 3.3 Write `tests/picture-walk.property.test.ts`
    - **Property 3: For any distance `d` of at least 0 metres, `ceil(walkMinutes(d) * 60)` equals `walkSeconds(d)` of `src/timetable/search.ts`.** At least 100 cases. The test imports the function; the page build never does. Validates 10.8.
    - _Requirements: 10.1, 10.8_

- [x] 4. The picture's types and file parsers (`src/picture/picture-types.ts`, `src/picture/files.ts`)
  - [x] 4.1 Write example tests in `tests/picture-files.test.ts` and `tests/picture-purity.test.ts`
    - Made-up file text only.
    - Test "Req 18.2: `parseStreetFile` and `parseBuildingFile` each throw, naming the file and the fault, on a `format` other than 1, a missing or non-five-digit postcode, an odd coordinate list, a building outline or a park under four points, a street under two points, a number that is not whole, and a name on a street that is not of class 1": 18.2.
    - Test "Req 18.11: `parseOsmNote` returns `requestedAt` and throws on each missing field": 18.11.
    - Test "Req 7.2, 11.8: a building file with no building is empty, and `cityPossible` is false for it, for an absent one and for an absent street file": 7.2, 11.8.
    - Test "Req 9.6: `src/picture/` imports no DOM type, no `fetch` and no Node module, reads no clock and uses no `Math.random`; the scan fails on a planted `Math.random()`": 9.6, 9.9.
    - Test "Req 18.17: `tsconfig.page.json` includes `src/picture`": 18.17, 9.6.
    - _Requirements: 7.2, 9.6, 9.9, 11.8, 18.2, 18.11, 18.17_
  - [x] 4.2 Implement `picture-types.ts` and `files.ts`, and add `src/picture` to `tsconfig.page.json`
    - The interfaces of the design (`PictureInput`, `PictureOutput`, `PictureModule`, `Overlay`, `BadgeReport`, `StreetFile`, `StreetArea`, `BuildingFile`, `BuildingArea`), `parseStreetFile`, `parseBuildingFile`, `parseOsmNote`, `areaFor`. Edit only the `include` list of `tsconfig.page.json`.
    - _Requirements: 6.2, 9.6, 18.2, 18.11_

- [x] 5. The screen state (`src/page/screen-state.ts`)
  - [x] 5.1 Write example tests in `tests/screen-state.test.ts`
    - Test "Req 2.5: the first state has the limit 30, the way `bus`, the view `this-trip`, the year `all` and the Trips_Record's reach (not 10) as its reach text": 2.4, 2.5, 2.13.
    - Test "Req 2.7: `new-answer` sets the postcode and reach text, opens the nearest row, sets `this-trip` and `all`": 2.7.
    - Test "Req 2.8: `set-way` changes only the way and `set-limit` only the limit": 2.8.
    - Test "Req 2.9, 6.4: `open-row` and `badge-pressed` open the row and leave the view, the way, the limit and the year as they were": 2.9, 6.4.
    - Test "Req 2.10: `pick-year` sets the year and sets the view to `wider-area`": 2.10.
    - Test "Req 6.5: `badge-pressed` for a row key that no row holds changes no state": 6.5, 6.8.
    - _Requirements: 2.4, 2.5, 2.7, 2.8, 2.9, 2.10, 2.13, 6.4, 6.5, 6.8_
  - [x] 5.2 Implement `ScreenState`, `ScreenAction` and `reduce`
    - Pure, no DOM. The reducer is told the row keys of the answer in `new-answer`, and a press for an unknown key is ignored.
    - _Requirements: 2.5, 2.7, 2.8, 2.9, 2.10, 6.4, 6.5_
  - [x] 5.3 Write `tests/screen-state.property.test.ts`
    - **Property 14: The reducer.** For any state and action, `pick-year` sets `wider-area`; `badge-pressed` and `open-row` change neither `view`, `way`, `limitMinutes` nor `yearPick`; `set-way` and `set-limit` change only their field; applying the same action twice gives the same state as once. At least 100 cases. Validates 2.7 to 2.11.
    - _Requirements: 2.7, 2.8, 2.9, 2.10, 2.11, 2.14_

- [x] 6. Rows, the Headline and the no-trip line (`src/page/screen-model.ts`, first part)
  - [x] 6.1 Write example tests in `tests/screen-model-rows.test.ts`
    - Made-up listed accounts and made-up `BranchTrips`. Expected values are worked out in the test, never read from the code's own output.
    - Test "Req 3.1: the three forms of the Headline, with the count and the chosen limit filled in": 3.1, 3.10.
    - Test "Req 3.2: the No_Trip_Line says `1 has no trip computed here.` for one and `2 have no trip computed here.` for two, and is absent for none": 3.2, 3.10.
    - Test "Req 3.3: a trip of exactly the limit in seconds is in reach, and one second more is out": 3.3, 3.10.
    - Test "Req 3.4: a row out of reach is in the list, grey, with its minutes struck through, and is not counted": 3.4, 3.10.
    - Test "Req 3.5, 26.6: a row with no trip is neither in reach nor out of reach, shows an en dash and `no trip computed here`, and has no mark": 3.5, 26.6.
    - Test "Req 3.6: the minutes are whole minutes rounded up and the way is `on foot` or `by bus`": 3.6.
    - Test "Req 3.9: a row whose bus trip is the Walking_Journey shows `on foot`": 3.9.
    - Test "Req 4.8: with the Trips_File absent every row is a no-trip row and nothing is lit by a bus": 4.8, 4.10.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.9, 3.10, 4.8, 4.10, 26.6_
  - [x] 6.2 Implement `classifyRows`, `headline` and `noTripLine`
    - Compare in seconds as `offerBranches` of `bus-reach` does, and take the trip of the chosen way. Pure. Takes no picture mode.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9, 3.13, 4.8_
  - [x] 6.3 Write `tests/screen-model-rows.property.test.ts`
    - **Property 15: Rows are conserved and keep their order.** The rows are the listed accounts in the Answer's order, each once; the counts `in`, `out` and `no-trip` add up to the number of rows; the Headline's number equals the count `in`; a no-trip row is in neither of the first two. At least 100 cases. Also: for any state, the Headline's number equals the count `in` whichever row is open (Requirement 3, criterion 14). Validates 3.3, 3.5, 3.7, 3.11, 3.14.
    - _Requirements: 3.3, 3.5, 3.7, 3.11, 3.14_

- [x] 7. The open account's card and the small print (`src/page/screen-model.ts`, second part)
  - [x] 7.1 Write example tests in `tests/screen-model-card.test.ts`
    - Test "Req 4.1: the card holds each leg with its stops, Route_Labels, the Headsign where the file holds one, and the First_Departure for a trip with a ride": 4.1, 4.9.
    - Test "Req 4.2: a Walking_Journey in the bus way shows `No bus is faster.` and no First_Departure": 4.2.
    - Test "Req 4.4, 4.5: the card, the small print and the sheet model each carry the Day_And_Time and the Agency_Credit with a trip, in five rows and in one": 4.4, 4.5, 4.9.
    - Test "Req 4.7: with no trip shown no Agency_Link is carried": 4.7.
    - Test "Req 3.4: an open row out of reach gives the card state `open and out of reach`": 3.4, 3.14.
    - Test "Req 17.4, 23.6, 23.7: the small print carries the three source dates and the not-endorsed sentence once": 17.4, 23.6, 23.7.
    - _Requirements: 3.4, 4.1, 4.2, 4.4, 4.5, 4.7, 4.9, 17.4, 23.6, 23.7_
  - [x] 7.2 Implement `cardModel`, `smallPrint` and `underHeadline`
    - Takes trip fields from the Trips_File only; computes no time, stop or route except the rounding of seconds up to minutes. The Agency_Credit is the words of `bus-reach`. Pure.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.7, 17.4_

- [x] 8. The sheet model and the picture's input (`src/page/screen-model.ts`, third part)
  - [x] 8.1 Write example tests in `tests/screen-model-sheet.test.ts`
    - Test "Req 17.2: the sheet model holds, for a row, the cells the list shows character for character, the branch address, the open trip, the sources and their dates": 17.2, 17.9.
    - Test "Req 17.5: an account whose page was not read says `terms not read; see the bank's page`": 17.5.
    - Test "Req 17.4: the sentence `This app is not endorsed by, sponsored by or affiliated with any bank it names.` appears once, for one row and for five": 17.4, 17.9.
    - Test "Req 4.5, 17.3: a sheet that shows a trip carries the Agency_Credit and the Day_And_Time": 4.5, 17.3.
    - Test "Req 10.2, 12.2: `pictureInputFor` gives each row `reach`, whole `minutes` and `isBusTrip`; a no-trip row has no minutes; the open trip's legs carry the positions the Trips_File holds": 10.2, 12.2, 26.6.
    - _Requirements: 4.5, 10.2, 12.2, 17.2, 17.3, 17.4, 17.5, 17.9, 26.6_
  - [x] 8.2 Implement `sheetModel` and `pictureInputFor`
    - The sheet model holds no picture data and takes no view, year or picture mode. `pictureInputFor` builds the Picture_Input of the design from the state, the answer, the trips and the parsed files, and sets `closed` to `null`.
    - _Requirements: 6.1, 17.2, 17.3, 17.4, 17.5, 17.6, 24.4_
  - [x] 8.3 Write `tests/screen-model-sheet.property.test.ts`
    - **Property 21: The print sheet is the text.** For any answer, the sheet model holds each listed row's cells character for character, the branch address, the open trip, the sources and their dates; it holds no picture data; it is the same for every view, year and picture mode. At least 100 cases. Validates 17.2, 17.6.
    - _Requirements: 17.2, 17.6, 17.8_
  - [x] 8.4 Write `tests/screen-model-words.property.test.ts`
    - **Property 20 (words half): every sentence, label and heading that the screen model writes passes the word and naming tests of `plain-screen` and `account-terms` and the lists of `product.md`, "Never claimed".** The tests import the existing word lists; they do not copy them. At least 100 cases. Cells are not scanned. Validates 23.1 to 23.7.
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.9_

- [x] 9. The two buttons out (`src/page/maps-links.ts`)
  - [x] 9.1 Write example tests in `tests/maps-links.test.ts`
    - Read `docs/research/tech-additions.md`, "The pick", as text to know the parameters; the test holds the made-up address.
    - Test "Req 5.4: `directionsUrl` carries the encoded address as the destination and `travelmode` `transit` for a trip with a ride and `walking` for one without": 5.4.
    - Test "Req 5.5: `streetUrl` carries the position and no other parameter than the named part gives": 5.5.
    - Test "Req 5.2, 5.7: `openInNewTab` calls `open(url, '_blank', 'noopener')` and does nothing else when `open` returns nothing": 5.2, 5.7.
    - _Requirements: 5.2, 5.4, 5.5, 5.7, 5.9_
  - [x] 9.2 Implement `directionsUrl`, `streetUrl` and `openInNewTab`
    - The only module of `src/` that holds the two address templates. Addresses are built with `encodeURIComponent`. No key.
    - _Requirements: 5.2, 5.3, 5.4, 5.5_
  - [x] 9.3 Write `tests/maps-links.property.test.ts`
    - **Property 18: Links round-trip.** For any address string and position, the destination decodes to the address; no parameter other than those of the named part is present; `travelmode` is `walking` exactly when the made-up trip holds no ride; `streetUrl` holds the position. At least 100 cases. Validates 5.4, 5.5, 5.8.
    - _Requirements: 5.4, 5.5, 5.8_

- [x] 10. Place marks and labels (`src/picture/marks.ts`, `src/picture/labels.ts`)
  - Pixel-level and shared by both modules. The foots are given by the module.
  - [x] 10.1 Write example tests in `tests/picture-marks.test.ts`
    - Test "Req 12.1, 12.6: the open row gets the flag first and the others a badge each in list order": 12.1, 12.6.
    - Test "Req 12.3: a mark takes the first free place of its list": 12.3, 12.9.
    - Test "Req 12.4: when every place is taken the mark sits at the first place with `forced` set and is not dropped": 12.4.
    - Test "Req 12.2: a row whose foot fails the band and bottom test and a no-trip row get no mark": 12.2.
    - Test "Req 12.5: a row out of reach has a grey mark": 12.5, 12.9.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.9_
  - [x] 10.2 Implement `placeMarks`
    - Uses the place lists of the Measures_Module. Pure.
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_
  - [x] 10.3 Write `tests/picture-marks.property.test.ts` and `tests/picture-generators.ts`
    - **Properties 4 and 5 (placing half): every row in the picture has exactly one mark, the open row's is the flag; every mark either meets all clearances of its list or equals the first place with `forced` set, and `forced` is set only when every place failed.** At least 1,000 cases. Generators produce on purpose: a branch exactly at the edge of the band, two rows in one building, and badges whose every place is taken. Validates 12.1, 12.3, 12.4, 12.6, 12.7, 12.8.
    - _Requirements: 12.1, 12.3, 12.4, 12.6, 12.7, 12.8_
  - [x] 10.4 Write example tests in `tests/picture-labels.test.ts`
    - Test "Req 13.1: labels are placed in the order start flag, stops, closed flags bottom to top, ring, each at the first place that satisfies the clearances": 13.1.
    - Test "Req 13.2, 13.3: no placed label overlaps another label or an obstacle, and each lies inside the band by its margin": 13.2, 13.3.
    - Test "Req 13.4: a label with no free place is omitted and not forced": 13.4.
    - _Requirements: 13.1, 13.2, 13.3, 13.4_
  - [x] 10.5 Implement `placeLabels`
    - Pure. A label is never forced.
    - _Requirements: 13.1, 13.2, 13.3, 13.4_
  - [x] 10.6 Write `tests/picture-labels.property.test.ts`
    - **Property 6: No placed label overlaps.** For any set of requests and obstacles, no two placed labels overlap by the clearances, none overlaps an obstacle, each lies inside the band, and a label with no free place is in `omitted`. At least 1,000 cases. Generators include labels that fit nowhere. Validates 13.1 to 13.6.
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_

- [x] 11. The flat map, built first (`src/picture/flat.ts`)
  - Demo path: step 2 and part of step 3. The flat map stays in the app as the fallback.
  - [x] 11.1 Write example tests in `tests/picture-flat.test.ts`
    - Test "Req 7.1: the flat map draws the streets and parks of a made-up street area in token colours, with the start and the ring": 7.1, 1.13.
    - Test "Req 7.6, 21.1: the credit is `© OpenStreetMap contributors` alone, and the accessible name is the flat map's own": 7.6, 14.1, 21.1.
    - Test "Req 6.2: the badges and the open flag carry only row keys of the input, as `badge` and `open-flag` overlays": 6.2, 6.3.
    - Test "Req 14.2: no bank name appears in the SVG string; names appear only in overlays and `ariaLabel`": 14.2, 14.5.
    - Test "Req 26.3, 26.11: with no building area the module still draws a whole flat map; with no street area `composeFlat` is not asked and the scene stays at the ground colour": 7.5, 26.3, 26.11.
    - Test "Req 12.5, 26.7: a grey flag for an open row out of reach, with no bus light": 12.5, 26.7.
    - _Requirements: 1.13, 6.2, 6.3, 7.1, 7.5, 7.6, 12.5, 14.1, 14.2, 14.5, 21.1, 26.3, 26.7, 26.11_
  - [x] 11.2 Implement `composeFlat`
    - Implements `PictureModule`. A plan view of the street file in the night tokens only, the ring, the start, the stops and the open trip's line, marks from `placeMarks`, labels from `placeLabels`. Pure. No clock, no DOM.
    - Demo path: not run until the page is glued (task 18).
    - _Requirements: 6.1, 6.2, 7.1, 7.6, 12.1, 12.5, 13.1, 14.1, 14.2, 21.1_
  - [x] 11.3 Write the pure whole-answer test in `tests/screen-flat-whole.test.ts`
    - Test "Req 7.8, 8.5: with the building area taken away, the made-up answer's list, Headline, open card, small print and sheet model are equal to those with it, and the flat map holds a mark for every row in the picture": 7.2, 7.8, 8.5.
    - _Requirements: 7.2, 7.8, 8.5_
  - [x] 11.4 Write `tests/screen-independence.property.test.ts`
    - **Property 7 (model half): The fallback shows the whole answer.** For any answer, state and picture mode (`city`, `flat`, `none`), the functions of `screen-model.ts` give equal results; they take no picture mode and no picture file. At least 1,000 cases. Validates 8.5, 8.7.
    - _Requirements: 8.5, 8.7_

- [x] 12. The camera (`src/picture/camera.ts`)
  - [x] 12.1 Write example tests in `tests/picture-camera.test.ts`
    - Test "Req 9.1: `viewThisTrip` and `viewWider` give the direction, the distances behind and up, the looked-at point with its cap and the focal length of the table of the two views, for a made-up open row": 9.1.
    - Test "Req 9.2: with no open row the start is the only must-see point": 9.2.
    - Test "Req 9.3: the fit multiplies the whole vector, height included, so the angle is unchanged": 9.3.
    - Test "Req 9.4: a view that never fits stays at its last step": 9.4.
    - Test "Req 9.5: a point nearer than the near clip projects to null": 9.5.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_
  - [x] 12.2 Implement `Camera`, `project`, `unprojectGround`, `viewThisTrip`, `viewWider`, `mustSeePoints` and `fitCamera`
    - Follows "The camera" of `ui-3d.md` line by line. Pure.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [x] 12.3 Write `tests/picture-camera.property.test.ts`
    - **Property 10: The fit keeps the angle and is bounded.** The fitted camera's vector to the target is a positive multiple of the first one's; at most the step cap of back-offs; below the cap every must-see point is inside the margins. At least 100 cases. Generators include no rows, one row, a stop at the near clip and the stacked size. Validates 9.1 to 9.4, 9.7, 9.10.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.7, 9.10_
  - [x] 12.4 Write `tests/picture-projection.property.test.ts`
    - **Property 11: Near points are not drawn; projection is invertible on the ground.** For any camera and any point with depth under the near clip, `project` is null; for any ground point above it, unprojecting the projection gives the point within a stated tolerance. At least 100 cases. Validates 9.5, 9.8, 11.4.
    - _Requirements: 9.5, 9.8, 11.4_

- [x] 13. Grading, and the one rule of the picture (`src/picture/grade.ts`)
  - [x] 13.1 Write example tests in `tests/picture-grade.test.ts`
    - Test "Req 10.3: a point at exactly the limit is `last5`, at the limit less the margin is `well`, and one second over is `out`": 10.3, 10.9.
    - Test "Req 10.2: `busLightOf` is null for the foot way, for a foot trip, for a row out of reach, and present only for a bus trip in reach": 10.2.
    - Test "Req 10.2: with a bus light a point near the last alighting stop takes the smaller minutes": 10.2.
    - Test "Req 10.5, 10.6: a street along a bus line far from the stop is not lit, and the SVG, overlays and screen model text hold no minutes figure of the grading": 10.5, 10.6, 10.10.
    - _Requirements: 10.2, 10.3, 10.5, 10.6, 10.9, 10.10_
  - [x] 13.2 Implement `gradeOf`, `busLightOf`, `minutesTo`, `gradeStreetPiece` and `gradeBuilding`
    - The street piece by its midpoint; the building by the mean of its corners. The grade depends on the point, the limit, the start and the bus light only. Pure.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_
  - [x] 13.3 Write `tests/picture-grade.property.test.ts`
    - **Property 1: Light means reach.** A point is `well` or `last5` exactly when `minutesTo(point, bus) <= limit`; changing the other rows, the closed branches, the view, the year, the camera or the scene size changes no grade. At least 1,000 cases. Generators place a point exactly at the limit and at the limit less five minutes. Validates 10.1 to 10.5.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.9_
  - [x] 13.4 Write `tests/picture-grade-wider.property.test.ts`
    - **Property 2: Widening the limit never makes a point colder, and the bus light never makes a point's minutes larger.** At least 100 cases. Validates 10.7.
    - _Requirements: 10.7, 10.9_

- [x] 14. The streets (`src/picture/streets.ts`)
  - [x] 14.1 Write example tests in `tests/picture-streets.test.ts`
    - Test "Req 11.2: the street paths are one for each (grade, class, band) group, in the order out, last5, underlay, well, small before large, far before near": 11.2, 11.9.
    - Test "Req 11.3: no street name is drawn": 11.3, 11.10.
    - Test "Req 11.4: a piece with an end nearer than the near clip or beyond the depth limit is left out": 11.4.
    - _Requirements: 11.2, 11.3, 11.4, 11.9, 11.10_
  - [x] 14.2 Implement `buildStreetLayers`
    - As the design's pseudocode. Never narrower than the minimum stroke. Pure.
    - _Requirements: 11.1, 11.2, 11.3, 11.4_
  - [x] 14.3 Write `tests/picture-streets.property.test.ts`
    - **Property 12 (streets half): the street paths appear in the stated order, and their number is at most the number of groups.** At least 100 cases. Validates 11.1, 11.2, 11.9.
    - _Requirements: 11.1, 11.2, 11.9_

- [x] 15. The buildings (`src/picture/buildings.ts`)
  - [x] 15.1 Write example tests in `tests/picture-buildings.test.ts`
    - Test "Req 11.5: the height of a building with no height follows the table and the area rule, times the exaggeration": 11.5, 11.9.
    - Test "Req 11.5: far roofs are at most one path for each grade and come before every other building; the rest are farthest first with ties by id": 11.5, 11.9.
    - Test "Req 11.5: a wall that faces away from the camera is not emitted": 11.5.
    - Test "Req 11.6: the building of a row of the list is never faded and never merged into the far roofs": 11.6.
    - Test "Req 11.7: two rows in one building give it once, and it is a branch in reach when either row is": 11.7, 11.10.
    - Test "Req 11.8: an absent or empty building area gives no city": 11.8, 11.10.
    - _Requirements: 11.5, 11.6, 11.7, 11.8, 11.9, 11.10_
  - [x] 15.2 Implement `heightOf`, `selectBuildings`, `fadeShare`, `buildBuildingLayers` and `branchBuilding`
    - As the design's pseudocode and "Buildings" of `ui-3d.md`. Pure; no per-building allocation of strings beyond the path text.
    - _Requirements: 11.5, 11.6, 11.7, 11.8_
  - [x] 15.3 Write `tests/picture-buildings.property.test.ts`
    - **Property 13: Buildings and walls.** No wall that faces away is emitted; a row's building and a closed branch's building are never faded or merged; a building shared by two rows is emitted once; an empty building area gives no city. **Property 12 (buildings half):** buildings appear farthest first and far roofs before every other building. At least 100 cases. Validates 11.5 to 11.8, 11.9.
    - _Requirements: 11.5, 11.6, 11.7, 11.8, 11.9_

- [x] 16. The city module (`src/picture/city.ts`)
  - Demo path: step 2 and part of step 3. Not run until the page is glued.
  - [x] 16.1 Write example tests in `tests/picture-city.test.ts`
    - Test "Req 21.1: the credit is `© OpenStreetMap contributors · Light marks reach; heights not to scale`": 21.1, 21.8.
    - Test "Req 14.1: the accessible name is the one of 'For a screen reader' for the city": 14.1, 14.5.
    - Test "Req 11.1: the layers appear in the order of 'What is drawn, back to front'": 11.1, 11.9.
    - Test "Req 12.1, 12.6: each row in the picture has one mark; the open row's is the flag": 12.1, 12.6.
    - Test "Req 9.2: with no answer the city is framed on the start alone": 9.2.
    - Test "Req 26.2: the stacked layout uses the stated scale on the beam and limit measures": 1.10, 1.16, 26.2.
    - Test "Req 26.7: an open row out of reach on a bus trip has a grey flag, no bus light, and the bus line and stops drawn as for any open trip": 26.7.
    - Test "Req 14.2: no bank name appears in the SVG string": 14.2, 14.5.
    - _Requirements: 1.10, 1.16, 9.2, 11.1, 11.9, 12.1, 12.6, 14.1, 14.2, 14.5, 21.1, 21.8, 26.2, 26.7_
  - [x] 16.2 Implement `composeCity`
    - Uses the camera, the grading, the street and building layers, the beams, the shared placing and the shared overlay kinds, so that it returns the same `Overlay` records as the flat map. Pure.
    - _Requirements: 6.1, 6.2, 9.6, 11.1, 12.1, 13.1, 14.1, 21.1_
  - [x] 16.3 Write `tests/picture-city.property.test.ts`
    - **Property 4 (module half): for any Picture_Input, each row in the picture has exactly one flag or badge in the overlays of the city and of the flat map.** **Property 12 (whole string): the layers of the city's SVG appear in the stated order.** At least 1,000 cases for Property 4, 100 for Property 12. Validates 11.1, 12.1, 12.2, 12.6.
    - _Requirements: 11.1, 11.9, 12.1, 12.2, 12.6, 12.7_
  - [x] 16.4 Write `tests/picture-modules.property.test.ts`
    - **Property 9: One state, two modules.** For any Picture_Input both modules return outputs whose badges and open flag carry only row keys of the input, and pressing any such badge gives the state with that row open and every other field unchanged. **Property 17: The picture is a function of its inputs.** Composing twice gives the same string; with distinct building depths, permuting the order of the buildings or streets does not change the string. **Property 20 (colour half):** every colour in the SVG string and the overlays is a token or a mix of tokens. At least 100 cases each. Validates 1.13, 1.17, 6.1 to 6.4, 6.7, 9.6, 9.9.
    - _Requirements: 1.13, 1.17, 6.1, 6.2, 6.3, 6.4, 6.7, 9.6, 9.9_

- [x] 17. The fallback latch (`src/picture/fallback.ts`)
  - [x] 17.1 Write example tests in `tests/picture-fallback.test.ts`
    - Test "Req 7.3, 7.9: a first drawing of exactly 3,000 ms keeps the city and one of 3,001 ms gives the flat map": 7.3, 7.9.
    - Test "Req 7.2: an absent, empty or unreadable building file gives `flat` with the reason `no-buildings`": 7.2.
    - Test "Req 7.4: a `flat` latch stays `flat` over later frames and redraws": 7.4.
    - Test "Req 7.5, 7.9: no street file gives the mode `none`": 7.5, 7.9.
    - _Requirements: 7.2, 7.3, 7.4, 7.5, 7.9_
  - [x] 17.2 Implement `decidePicture`-level functions: `startLatch`, `afterFirstFrame`, `moduleFor`, `FIRST_DRAW_LIMIT_MS`
    - Pure state machine; the time is passed in, never read.
    - _Requirements: 7.2, 7.3, 7.4, 7.5_
  - [x] 17.3 Write `tests/picture-fallback.property.test.ts`
    - **Property 8: The fallback decision.** For any building file and elapsed time `t`, the module is `flat` exactly when the building file is absent or empty or `t > 3000`; for any later sequence of frames and redraws a `flat` latch stays `flat`. At least 1,000 cases. Validates 7.2, 7.3, 7.4, 7.7.
    - _Requirements: 7.2, 7.3, 7.4, 7.7_

- [x] 18. The page glue (`src/page/picture-host.ts`, `src/page/screen-dom.ts`, `src/page/dom.ts`, `index.html`)
  - Demo path: steps 2, 3, 5, 6 and 7. After tasks 18.9 and 18.10 the page is built with `npm run build`, served with `npm run dev` and opened in a browser outside the tasks, once the maintainer has put the data folders in place; what was seen goes into the build log. That check is not the Hand_Check. The agent does not start the Dev_Server. Every text says "not run".
  - [x] 18.1 Write example tests in `tests/picture-host.test.ts`
    - Uses `tests/page-fake-dom.ts`, a made-up clock and a made-up frame queue.
    - Test "Req 8.2: a press changes the panels at once, the picture is drawn in the next frame, and presses within one frame give one redraw": 8.2, 8.6.
    - Test "Req 8.3: while the first drawing runs the scene shows the ground colour and no spinner": 8.3.
    - Test "Req 6.3: the one Badge_Report is attached to every badge, from either module": 6.3.
    - Test "Req 7.3, 7.4: a first drawing measured at 3,001 ms redraws as the flat map and the latch stays `flat` after a later submit": 7.3, 7.4, 8.6.
    - Test "Req 1.4: `installTokens` writes every token and every measure the stylesheet needs as a custom property before the first render": 1.4.
    - Test "Req 14.3: each badge is a button reachable by the keyboard": 14.3, 14.5.
    - Test "Req 14.4: bank names are set as text and as `aria-label`, never as markup; `innerHTML` is never set for them": 14.2, 14.4.
    - _Requirements: 1.4, 6.3, 7.3, 7.4, 8.2, 8.3, 8.6, 14.2, 14.3, 14.4, 14.5_
  - [x] 18.2 Implement `picture-host.ts`
    - `installTokens`, the scene's SVG and overlay layer, the latch, the first-draw measure, frame scheduling with coalescing. Takes its document, clock and frame function as parameters. The SVG string is set once per change; overlays are created with `textContent`.
    - _Requirements: 1.4, 6.3, 7.3, 7.4, 8.2, 8.3, 14.3, 14.4_
  - [x] 18.3 Write example tests in `tests/screen-dom-controls.test.ts`
    - Test "Req 2.1, 2.2: the Limit_Buttons 15, 30 and 45 and the Way_Buttons are visible buttons, each with a text label, and are not drop-downs": 2.1, 2.2, 2.13.
    - Test "Req 2.3, 2.4, 2.13: the Postcode_Box `postcode`, the Reach_Box `reach` and one submit button are in one form, and the Reach_Box holds the Trips_Record's reach (not 10)": 2.3, 2.4, 2.13.
    - Test "Req 2.5, 2.6: the first values are 30, `On foot or by bus`, `This trip` and, where the Strip is shown, `All`": 2.5, 2.6, 2.13.
    - Test "Req 3.4, 26.6: a row out of reach is grey with its minutes struck through, a no-trip row shows an en dash, and the minutes and the way are elements of their own": 1.8, 1.14, 3.4, 26.6.
    - Test "Req 3.8, 3.12: no Count_Sentence and no Smallest_Minutes sentence in the output": 3.8, 3.12.
    - Test "Req 2.12: the Postcode_Box, the Reach_Box and the submit button keep the ids and behaviour that `plain-screen` Requirement 1 gives": 2.12, 2.15.
    - _Requirements: 1.8, 1.14, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.12, 2.13, 2.15, 3.4, 3.8, 3.12, 26.6_
  - [x] 18.4 Implement the top bar, the list and the Headline in `screen-dom.ts`
    - Builders that take a document and a model and return elements; text only through `textContent`; no anchor and no `href`. Wire each control to a `ScreenAction`.
    - _Requirements: 1.8, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.4, 3.8, 26.6_
  - [x] 18.5 Write example tests in `tests/screen-dom-account.test.ts`
    - Test "Req 4.1, 4.6: the open account shows the trip as steps, and the Agency_Link is the one anchor of the page, with the address `https://www.rtcsnv.com/`": 4.1, 4.6, 4.9.
    - Test "Req 4.8: with the Trips_File absent the Trip_Absent_Text shows, no trip, no Agency_Link, and the rest of the answer shows": 4.8, 4.10.
    - Test "Req 5.1, 5.6: the Maps_Buttons are `button` elements reading `Directions` and `See the street`, with no Google name or logo": 5.1, 5.6, 5.9.
    - Test "Req 5.2, 5.3, 5.7: a press builds the address and calls `open` with `_blank` and `noopener`; before any press the output holds neither address": 5.2, 5.3, 5.9.
    - Test "Req 3.4, 3.14: pressing a row out of reach opens its card in the state `open and out of reach` and leaves the Headline's number unchanged": 3.4, 3.14.
    - _Requirements: 3.4, 3.14, 4.1, 4.6, 4.8, 4.9, 4.10, 5.1, 5.2, 5.3, 5.6, 5.7, 5.9_
  - [x] 18.6 Implement the open account, the Maps_Buttons and the small print in `screen-dom.ts`
    - Uses `cardModel`, `smallPrint` and `maps-links.ts`. The agency's name, its one text link and its line stand with every trip shown.
    - _Requirements: 4.1, 4.4, 4.5, 4.6, 4.7, 4.8, 5.1, 5.2, 5.6, 5.7_
  - [x] 18.7 Write example tests in `tests/screen-dom-render.test.ts`
    - Uses the made-up document and a made-up `fetch`. Replaces the `bus-reach` tests of Requirement 7 that the amendment of task 1.4 replaces (the Count_Sentence, the Smallest_Minutes sentence, the drop-downs and the first values of the old controls), each by a test of the new rule; report each changed test by name.
    - Test "Req 16.3: `loadAllFiles`, `buildPageState`, `answerFor` and `render` keep their names and inputs, and `answerFor` still takes the two boxes' text": 16.3, 16.12.
    - Test "Req 8.1, 8.4: the list, the trip, what each bank's page says and the sheet are written before the street and building files are read, and those files are read in the background after a postcode is submitted": 8.1, 8.4, 8.6.
    - Test "Req 7.8: with the building file refused, the made-up page holds every text that it holds with it, on the flat map": 7.8.
    - Test "Req 7.5, 26.11: with no street file the panels carry the whole answer and the scene has no marks, no View_Buttons and no credit": 7.5, 7.9, 26.11, 26.12.
    - Test "Req 17.1, 17.3, 17.4, 17.5: the print stylesheet is in the one `<style>` element; a sheet of one row and of five carries the Agency_Credit, the Day_And_Time, the source dates and the not-endorsed sentence once": 17.1, 17.3, 17.4, 17.5, 17.9.
    - Test "Req 24.4, 24.5: with the Closed_Input absent there is no Strip, no cross, no Closed_List and no Closed_Count_Sentence": 15.8, 24.4, 24.5.
    - Test "Req 18.14: no request names a street, building or font file before a postcode is submitted, and no request leaves the page's own origin": 18.14, 18.17.
    - _Requirements: 7.5, 7.8, 7.9, 8.1, 8.4, 8.6, 15.8, 16.3, 16.12, 17.1, 17.3, 17.4, 17.5, 17.9, 18.14, 18.17, 24.4, 24.5, 26.11, 26.12_
  - [x] 18.8 Write example tests in `tests/screen-index.test.ts`
    - Reads the repository's own `index.html` as text, and no other file. Written before task 18.9.
    - Test "Req 1.9, 17.1: one `<style>` element holds the stylesheet, its print rules and its `@font-face` rules, and no `<link>` loads a stylesheet": 1.9, 1.14, 17.1.
    - Test "Req 19.2, 19.6: every `@font-face` address is relative and under `data/fonts/`, and the font stack names a fallback face": 19.2, 19.3, 19.6.
    - Test "Req 1.3, 1.4: the stylesheet uses only `var(--…)` for colours and sizes, with no raw colour or pixel value": 1.3, 1.4, 1.14.
    - Test "Req 2.3, 2.15: the ids `postcode` and `reach`, one form and one submit button": 2.3, 2.15.
    - Test "Req 4.6, 22.11: no anchor, no `href`, no image, no frame and no address outside the page's own origin in the file; the one anchor is written by the code": 4.6, 22.11.
    - Test "Req 19.5: the page shows no credit for the fonts": 19.5.
    - _Requirements: 1.3, 1.4, 1.9, 1.14, 2.3, 2.15, 4.6, 17.1, 19.2, 19.3, 19.5, 19.6, 22.11_
  - [x] 18.9 Write `index.html`
    - The structure of the sections "What the screen is" and "The layout at 1440 by 810", with the stacked layout under 1360 px, the print rules, the `@font-face` rules with relative addresses, the plain form and its two boxes. Keep the ids and the disk notice of `plain-screen`. Every colour and size is `var(--…)`. Uses only relative addresses. Holds no bank name and none of the rule's words.
    - Demo path: steps 2, 3, 5, 6 and 7 once task 18.10 is done. Not run until the Hand_Check.
    - _Requirements: 1.1, 1.2, 1.3, 1.9, 1.10, 1.11, 2.3, 17.1, 19.2, 19.3, 26.1_
  - [x] 18.10 Change `src/page/dom.ts` to start the screen
    - Keep `loadAllFiles`, `buildPageState`, `answerFor` and `render` under their names and inputs; `render` builds its panels with the builders of `screen-dom.ts`. Start-up: write the tokens, load the nine files and the Trips_File as `plain-screen` and `bus-reach` do, write the panels, then read the street and building files for the submitted postcode in the background and draw. The handler calls `reduce`, rewrites the panels at once and asks the host to redraw. `dom.ts` stays the only file that touches `fetch`, which is handed to `startPage`. No storage, no cookie, no address-bar write. Remove the Count_Sentence and the Smallest_Minutes sentence from the output.
    - Demo path: steps 2, 3, 5, 6 and 7. Not run until the Hand_Check.
    - _Requirements: 1.4, 2.7, 3.8, 6.6, 7.2, 7.3, 8.1, 8.2, 8.4, 16.3, 18.14, 26.11_
  - [x] 18.11 Write `tests/screen-fallback.property.test.ts`
    - **Property 7 (page half): the made-up page rendered with the building file taken away holds every text of the page rendered with it, for any made-up answer, state and picture mode.** At least 1,000 cases. Validates 7.8, 8.5, 8.7.
    - _Requirements: 7.8, 8.5, 8.7_
  - [x] 18.12 Write `tests/screen-source-scans.test.ts`
    - Test "Req 5.3: the two address templates are in `src/page/maps-links.ts` only, and the built output holds none before a press": 5.3, 5.9.
    - Test "Req 14.4, 18.17: no network call in `src/` other than `dom.ts`'s handing of `fetch` to `startPage`; no file of `src/picture/` names `fetch`": 9.6, 18.17.
    - Test "Req 23.8: no bank name from the name columns of `accounts.csv` or `trade-names.csv` appears in any new file of `src/`, `scripts/` or `index.html`": 23.8, 23.9. The failure names the file and row and never prints the cell. Reads those two tables only.
    - Test "Req 1.13: no raw colour literal in `index.html`": 1.13.
    - _Requirements: 1.13, 5.3, 5.9, 9.6, 18.17, 23.8, 23.9_
  - [x] 18.13 Write `tests/screen-words.property.test.ts`
    - **Property 20 (whole screen): every sentence, label and heading the screen writes, including the overlays' texts, passes the word and naming tests of `plain-screen` and `account-terms` and the lists of `product.md`, "Never claimed"; every credit and label of the Maps_Buttons is as the requirements give it.** At least 100 cases. Cells and rule text are not scanned. Validates 23.1 to 23.7.
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.7, 23.9_

- [x] 19. The street and building scripts (`scripts/osm-fetch.mjs`, `scripts/fetch-streets.mjs`, `scripts/fetch-buildings.mjs`)
  - Run outside Kiro. **No task runs either script, and no task makes a request.** The maintainer runs them after reading the address in `docs/research/tech-additions.md` and `tech-additions-3d.md`. The tests use a made-up `fetchFn`, made-up service answers and a temporary folder.
  - [x] 19.1 Write example tests in `tests/fetch-osm.test.ts`
    - Test "Req 18.4: `classOfStreet` gives class 1 for `motorway`, `trunk`, `primary`, 2 for `secondary`, `tertiary`, 3 for `residential`, `unclassified`, `living_street`, and nothing for any other value; a name is kept for class 1 only": 18.4, 18.15.
    - Test "Req 18.5: only ways with `leisure=park` are kept as parks, and no relation": 18.5, 18.15.
    - Test "Req 18.6: quantising, the building height rule, and the leaving out of an outline or park under four points and a street under two": 18.6, 18.15.
    - Test "Req 18.7, 26.10: `boxFor` is centred on the postcode's centre, grown to hold every branch and stop plus the named margin, and the note records the box and the margin": 18.7, 18.11, 26.10, 26.12.
    - Test "Req 18.9: `buildQuery` and the request headers carry the project's script name and a version and no e-mail address": 18.9, 18.15.
    - _Requirements: 18.4, 18.5, 18.6, 18.7, 18.9, 18.11, 18.15, 26.10, 26.12_
  - [x] 19.2 Implement `scripts/osm-fetch.mjs`
    - Pure helpers with no top-level effect: `OVERPASS_URL`, `buildQuery`, `parseAnswer`, `classOfStreet`, `quantise`, `boxFor`, `fetchOne`. Names the project and no person.
    - _Requirements: 18.3, 18.4, 18.5, 18.6, 18.7, 18.9, 18.11_
  - [x] 19.3 Write `tests/fetch-osm.property.test.ts`
    - **Property 19: The files' round trip and the no-write on failure.** For any made-up service answer, quantising and reading back gives coordinates within one unit of the fifth decimal; an outline or park under four points or a street under two never reaches a file; each request carries the client name and no e-mail address. At least 100 cases. Validates 18.2, 18.4, 18.6, 18.9, 18.16.
    - _Requirements: 18.2, 18.4, 18.6, 18.9, 18.16_
  - [x] 19.4 Write example tests in `tests/fetch-osm-scripts.test.ts`
    - Test "Req 18.3: four requests in all, one for each file, one after the other, with at most one in flight": 18.3, 18.15.
    - Test "Req 18.10: for a failed request, a non-200 answer, an unknown shape, an empty area and a failed write at each step, no file is created and no earlier file is changed; the two files of a pair are renamed only when both are ready": 18.10, 18.15.
    - Test "Req 18.8: with the Trips_File absent the script stops and says so": 18.8.
    - Test "Req 18.12: `package.json` holds `fetch:streets` and `fetch:buildings` and no new package": 18.12.
    - Test "Req 18.12, 18.13: importing the two scripts runs no `main` and makes no request": 18.12, 18.13.
    - _Requirements: 18.3, 18.8, 18.10, 18.12, 18.13, 18.15_
  - [x] 19.5 Write `scripts/fetch-streets.mjs` and `scripts/fetch-buildings.mjs`, and add the two package scripts
    - Each exports its pure parts and calls `main` only when run directly, as `scripts/fetch-offices.mjs` does. Each writes its file and its OSM_Note (address asked, requests made, `requestedAt`, the box, the margin, the number of records) through temporary files and renames. Add `fetch:streets` and `fetch:buildings` to `package.json`, each taking the postcode. Change no other script and add no package.
    - _Requirements: 18.1, 18.3, 18.8, 18.10, 18.11, 18.12, 18.13, 18.14_

- [x] 20. Serve and publish the new folders (`scripts/dev-server.mjs`, `.github/workflows/pages.yml`)
  - [x] 20.1 Write `tests/designed-screen-publish.test.ts` and `tests/designed-screen-data.test.ts`
    - The first imports `SERVED` from `scripts/dev-server.mjs` and reads `.github/workflows/pages.yml` as text. It never runs the workflow and never starts the Dev_Server on real data.
    - Test "Req 20.1: SERVED holds `/data/streets/`, `/data/buildings/` and `/data/fonts/` as prefix entries of the form of `/data/cache/`, and no other new entry": 20.1, 20.7.
    - Test "Req 20.2: a path inside each folder resolves; a path that climbs out, an encoded one, the folder path and any path under `data/timetables/` do not": 20.2, 20.7.
    - Test "Req 20.3, 20.5: `pages.yml` holds three guarded copy lines, no line copies `data/` as a whole, and none names `data/timetables/`": 20.3, 20.5, 20.8.
    - Test "Req 20.4: the site check fails on a file of the wrong extension in a copied folder and when `_site/data/timetables` is present": 20.4, 20.8.
    - Test "Req 20.6: the existing SERVED entries and the existing lines for `data/derived/trips.json` are unchanged": 20.6.
    - The second test file, by listing only `data/streets/`, `data/buildings/` and `data/fonts/`: "Req 18.1, 19.1: each folder holds only its own files, parsed by the parsers of task 4.2 and, for the notes, `parseOsmNote`", skipping with the reason "files not yet put in place by the maintainer" when a folder is empty.
    - _Requirements: 18.1, 19.1, 19.7, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8_
  - [x] 20.2 Change `scripts/dev-server.mjs` and `.github/workflows/pages.yml`
    - Add the three entries to `SERVED`. In the "Assemble the site folder" step add the three guarded copy lines of the design; in "Check the site folder" add the extension check. Change nothing else. Do not change `.gitignore`.
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6_

- [x] 21. Documents: tests first, then README, data terms and the steering files
  - [x] 21.1 Write `tests/designed-screen-docs.test.ts`
    - Reads `README.md`, `docs/kiro/data-terms.md`, `.kiro/steering/structure.md` and `.kiro/steering/tech.md` as text, and the evidence folder's file names.
    - Test "Req 21.2: the README's 'Sources and credits' adds the two OpenStreetMap files with `© OpenStreetMap contributors` and says they stay under the Open Database License, and adds no credit for the fonts": 21.2, 21.8.
    - Test "Req 21.4: beside each of the city, the flat map, the fallback, the Strip and crosses, the two Maps_Buttons and the sheet, the README holds a marker of its own that reads `not run` or `run` with a date, and no blanket statement stands in its place": 21.4, 21.9, 25.9.
    - Test "Req 25.5, 25.9: the marker `run` appears for a part only when a Walk report under `docs/kiro/evidence/` and a Hand_Check entry in `docs/kiro/log.md` both exist": 25.5, 25.9.
    - Test "Req 21.5, 21.6: data-terms has a section for the OpenStreetMap files and one for the Barlow typefaces, and its list of what is not under the MIT licence names the two kinds of file": 21.5, 21.6, 21.8.
    - Test "Req 21.7: data-terms has a dated note that the sections on the aerial photographs, the laser survey, the terrain tiles, the sky photograph, Source Serif 4, Libre Franklin, three.js and laz-perf are of sources not used, and no credit for any of them is in the README": 21.7, 21.8.
    - Test "Req 21.3: the README names `npm run fetch:streets` and `npm run fetch:buildings` as run outside Kiro, and the three new folders": 21.3.
    - _Requirements: 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8, 21.9, 25.5, 25.9_
  - [x] 21.2 Update `README.md`
    - "Sources and credits", "What it does today", "Not built yet" and "How to run it", as the design's "Documents and README" gives. Each part of the screen carries its own marker, "not run". Where the Strip and the crosses wait for `closed-branches`, say so beside them.
    - _Requirements: 21.2, 21.3, 21.4, 15.8_
  - [x] 21.3 Update `docs/kiro/data-terms.md`
    - The two new sections with the source, the terms as read and their date (read on 25 November 2026 as the two technology pages give it), what the terms ask, and the date each file was fetched (written when the files exist); the two kinds of file in the list of what is not under the MIT licence; the dated note on the sources weighed and not used. Do not copy the README text block for those sources.
    - _Requirements: 21.5, 21.6, 21.7_
  - [x] 21.4 Update `.kiro/steering/structure.md` and `.kiro/steering/tech.md`
    - `structure.md`: `src/picture/`, the new files of `src/page/`, the three data folders, the new scripts and tests. `tech.md`: add `npm run fetch:streets` and `npm run fetch:buildings` to the command list, and the three folder paths to the data-source rows that already name those files. Change nothing else in either file.
    - _Requirements: 18.12, 20.1_

- [x] 22. Checkpoint - Ensure all tests pass
  - [x] 22.1 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test and its smallest counterexample; do not weaken, skip or edit a test to make it pass. Ask if a test fails.
    - _Requirements: 14.5, 18.17_
  - [x] 22.2 Check the untouched files with `git status`
    - Run `git status` only. Report whether anything under `docs/research/`, `data/accounts/`, `data/timetables/`, `tests/acceptance/`, `docs/kiro/hook-log.jsonl` or `.gitignore` shows a change from this spec's work, and whether `src/answer/`, `src/join/`, `src/accounts/`, `src/register/`, `src/offices/`, `src/gazetteer/` and `src/distance/` show one. Change nothing.
    - _Requirements: 20.6, 22.15_

- [x] 23. The tasks that need the closed-branches input (waiting for `closed-branches`)
  - **Not run unless `closed-branches` is merged.** If it is not merged, tasks 23.2 to 23.11 are not run and are listed in the README by task 23.12; the Picture_Input's `closed` stays `null` and the screen has no Strip, no cross, no Closed_List and no Closed_Count_Sentence. The tests never read a file of `closed-branches`: they use made-up Closed_Inputs. The acceptance tests of `closed-branches` are not touched. Demo path: steps 1 and 4.
  - [x] 23.1 Check whether `closed-branches` is merged
    - List `.kiro/specs/closed-branches/` and `src/` by directory listing only, never `data/accounts/`, never `tests/acceptance/` content. Report the finding. If it is not merged, run task 23.12 only and skip tasks 23.2 to 23.11, marking each "not run".
    - _Requirements: 15.11, 24.2, 24.3_
  - [x] 23.2 Write example tests in `tests/screen-closed.test.ts`
    - Made-up Closed_Inputs, including one with no closed branch, one with a year of 0, one with a branch whose foot lies outside the picture, and a reach in the Reach_Box other than 10.
    - Test "Req 15.2: the buttons are `before 2019` and each year from 2019 to the latest year of the input, each with its count as the input gives it": 15.2, 15.9.
    - Test "Req 15.3: the Strip_Sentence carries the number of closed branches and the reach in use, with 10 replaced by the Reach_Box's value": 15.3, 15.9.
    - Test "Req 15.4: with no closed branch the none-sentence shows and the buttons are left out": 15.4, 15.9.
    - Test "Req 15.5: the three forms of the Closed_Count_Sentence, with `m` the crosses drawn and `n` the count on the chosen button": 15.5, 15.9.
    - Test "Req 15.6: the Strip's states: all years, `before 2019`, one year, a year with none, none at all": 15.6, 15.9.
    - Test "Req 15.1: `closedListModel` holds each closed branch once with its bank's name, address and `YYYY-MM-DD` date": 15.1, 16.1.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.9, 15.11, 16.1_
  - [x] 23.3 Implement `src/page/closed.ts`
    - `ClosedInput`, `ClosedBranch`, `stripModel`, `closedListModel`. Pure. Reads no file of `closed-branches`.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_
  - [x] 23.4 Write example tests in `tests/picture-crosses.test.ts`
    - Test "Req 16.5: a cross is drawn for a closed branch whose foot passes the inclusion test, by the city and by the flat map": 16.5, 16.11.
    - Test "Req 16.6: a cross within the stated distance of a beam foot, a badge's lower centre or a stop is moved aside, on the side where it already stands, tested against each in turn": 16.6, 16.11.
    - Test "Req 16.7: with a year picked the closed flags of that year are drawn": 16.7, 16.11.
    - Test "Req 16.8: a closed branch whose foot is outside the picture is not drawn, and counts in `n` and not in `m`": 16.8.
    - _Requirements: 16.5, 16.6, 16.7, 16.8, 16.11_
  - [x] 23.5 Implement `placeCrosses`, the closed layers of both modules and the closed flags
    - Changes `marks.ts`, `flat.ts` and `city.ts` only where closed branches enter; `crossesDrawn` of the output is the number of crosses in the SVG.
    - _Requirements: 15.5, 16.5, 16.6, 16.7, 16.8_
  - [x] 23.6 Write `tests/picture-crosses.property.test.ts`
    - **Property 16 (picture half): for any Closed_Input, state and Picture_Output, `m` equals `crossesDrawn` equals the number of crosses in the SVG, is at most `n`, and `n` equals the count of the chosen button; the sentence is present whenever the Closed_Input is, for the city and the flat map alike.** At least 100 cases. Validates 15.5, 16.8, 16.10.
    - _Requirements: 15.5, 16.8, 16.10_
  - [x] 23.7 Write example tests in `tests/screen-closed-dom.test.ts`
    - The closed branches are read through `loadAllFiles`, `buildPageState`, `answerFor` and `render` on the made-up document; a branch counts as struck out only in an `s`, `del` or `strike` element or an element with an inline `line-through` style, with its `YYYY-MM-DD` date in that element or in its nearest `li`, `tr`, `dt`, `dd` or `p`.
    - Test "Req 16.1: `render` writes one `li` for each closed branch within reach, with an `s` element holding the bank's name and the address, and the date as text in the same `li`": 16.1, 16.9.
    - Test "Req 16.2: the list holds every closed branch within reach whatever year is picked, whatever the view and whatever the picture mode": 16.2, 16.9.
    - Test "Req 16.4: the closed branches reach `render` in the view model that `answerFor` returns": 16.4.
    - Test "Req 15.7: pressing a year button moves the view to `Wider area`": 2.10, 15.7.
    - Test "Req 15.8: with the Closed_Input absent none of the Strip, the crosses, the list or the count sentence shows": 15.8, 24.4.
    - _Requirements: 2.10, 15.7, 15.8, 16.1, 16.2, 16.3, 16.4, 16.9, 24.4_
  - [x] 23.8 Implement the Strip's DOM and the Closed_List in `screen-dom.ts` and `dom.ts`
    - Each button is a visible button with a text label. `render` writes the Closed_List; `answerFor` still takes the two boxes' text. Closed input passes to the picture input.
    - Demo path: steps 1 and 4. Not run until the Hand_Check.
    - _Requirements: 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 16.1, 16.2, 16.3, 16.4_
  - [x] 23.9 Write `tests/screen-closed.property.test.ts`
    - **Property 16 (list half): for any Closed_Input, state and picture mode, the Closed_List holds each closed branch within reach exactly once, each with its `YYYY-MM-DD` date in the same `li` as its `s` element.** At least 100 cases. Validates 16.2, 16.10.
    - _Requirements: 16.1, 16.2, 16.10_
  - [x] 23.10 Write example tests in `tests/screen-closed-sheet.test.ts`
    - Test "Req 17.7: with the Closed_Input present the sheet shows the Strip's part, and with it absent shows none": 17.7, 17.9.
    - Test "Req 8.5: the Strip, the closed list and the sheet are equal for every picture mode": 8.5.
    - _Requirements: 8.5, 17.7, 17.9_
  - [x] 23.11 Add the Strip's part to the sheet model
    - Change `sheetModel` only for the Strip's text, taken from `stripModel`, when the Closed_Input is present.
    - _Requirements: 17.7_
  - [x] 23.12 List the tasks not run in the README, if `closed-branches` is not merged
    - Test "Req 15.8, 24.3: if the README's Strip marker says the strip and crosses wait for `closed-branches`, it lists tasks 23.2 to 23.11": 15.8, 24.3. Add that test to `tests/designed-screen-docs.test.ts` as a new `it` that runs only when task 23.1 found `closed-branches` not merged and is skipped with that reason otherwise.
    - Then add the lines to `README.md`, beside the Strip and the crosses, listing each task not run. If `closed-branches` was merged and tasks 23.2 to 23.11 ran, add nothing and say so.
    - _Requirements: 15.8, 24.3_

- [x] 24. Checkpoint - Ensure all tests pass
  - [x] 24.1 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test with its smallest counterexample; do not weaken, skip or edit a test. Then run `git status` only and report any file this spec was not to touch.
    - _Requirements: 25.8_

- [ ] 25. Walk, Hand_Check, README markers and `npm run accept`
  - [-] 25.1 The Walk, by the playwright MCP server
    - The maintainer builds and starts the Dev_Server outside the tasks (`npm run build`, `npm run dev`) and puts the data folders in place. The agent walks the page that the Dev_Server serves in a real browser through the playwright MCP server, for 89169 and 89115, through each state the demonstration path shows: the first screen with "This trip" and "All"; each limit and each way; a row opened and another opened by its badge; "Wider area"; a picked year (only if task 23 ran); "Directions" and "See the street" (the address each would open, read from the press with the new tab intercepted and not followed); the print preview; the fallback, forced by taking the building file away or by the injected clock. It saves a report and screenshots under `docs/kiro/evidence/` that name no bank, and says which steps it covered (2, 3, 5, 6 and 7; and 1 and 4 only if task 23 ran). No step is mocked. If the Dev_Server is not running, the data folders are empty or a step cannot work, stop and say what blocks it. The Walk is not a gate of `npm test`.
    - _Requirements: 25.1, 25.2, 25.3, 25.8, 24.1_
  - [ ] 25.2 The Hand_Check (made outside Kiro)
    - The agent does not make it and does not write `docs/kiro/log.md`. The maintainer makes it in a browser, through the Dev_Server, on the real saved files, for 89169 and 89115, and records it in `docs/kiro/log.md`: each value as the project's files hold it, the credits, the addresses of the two buttons, the printed sheet, and, by eye, the stacked layout under 1360 px and the fallback. Until it is recorded, every text about the screen says "not run". Stop here and say that the Hand_Check is waiting.
    - _Requirements: 25.4, 25.5, 25.8_
  - [ ] 25.3 Turn the README's "not run" to "run"
    - Only when the Walk report under `docs/kiro/evidence/` and the Hand_Check entry in `docs/kiro/log.md` both exist: change the marker of each part that the records cover to "run", with the date, and leave every other marker as it is, the Strip and the crosses included if task 23 did not run. If either record is missing, change nothing and say which. The test of task 21.1 holds this.
    - _Requirements: 25.5, 25.6, 25.9_
  - [ ] 25.4 Run `npm run accept` and record the result
    - Run `npm run accept`. If it prints `keys file missing`, report that and change nothing. Do not create, copy, open or fake a keys file, and do not set `ACCEPT_KEYS` in a shell. If it runs, report only what it prints. Give the one-line record for `docs/kiro/log.md`. No task runs `git commit` or `git push`.
    - _Requirements: 25.7_

## Notes

- Every task is required. No task, test task or property-test task is optional.
- Tests are written before the code they test. A property-test task follows the task it checks.
- No task commits, pushes, runs a fetch script, runs `npm run trips` on a real timetable, starts the Dev_Server, or touches `docs/research/`, `docs/kiro/hook-log.jsonl`, `data/accounts/`, `data/timetables/` or `tests/acceptance/`.
- The Walk and the Hand_Check are records, not gates of `npm test`.
- Tasks 23.2 to 23.11 are marked not run unless `closed-branches` is merged.
- Requirement 25, criterion 6 puts the markers task after the accept task; this plan puts accept last, as the conventions say, and keeps the markers task before it. Report the difference.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["1.5"] },
    { "id": 5, "tasks": ["1.6"] },
    { "id": 6, "tasks": ["2.1"] },
    { "id": 7, "tasks": ["2.2"] },
    { "id": 8, "tasks": ["3.1"] },
    { "id": 9, "tasks": ["3.2"] },
    { "id": 10, "tasks": ["3.3", "4.1"] },
    { "id": 11, "tasks": ["4.2"] },
    { "id": 12, "tasks": ["5.1"] },
    { "id": 13, "tasks": ["5.2"] },
    { "id": 14, "tasks": ["5.3", "6.1"] },
    { "id": 15, "tasks": ["6.2"] },
    { "id": 16, "tasks": ["6.3", "7.1"] },
    { "id": 17, "tasks": ["7.2"] },
    { "id": 18, "tasks": ["8.1"] },
    { "id": 19, "tasks": ["8.2"] },
    { "id": 20, "tasks": ["8.3", "8.4", "9.1"] },
    { "id": 21, "tasks": ["9.2"] },
    { "id": 22, "tasks": ["9.3", "10.1"] },
    { "id": 23, "tasks": ["10.2"] },
    { "id": 24, "tasks": ["10.3", "10.4"] },
    { "id": 25, "tasks": ["10.5"] },
    { "id": 26, "tasks": ["10.6", "11.1"] },
    { "id": 27, "tasks": ["11.2"] },
    { "id": 28, "tasks": ["11.3", "11.4", "12.1"] },
    { "id": 29, "tasks": ["12.2"] },
    { "id": 30, "tasks": ["12.3", "12.4", "13.1"] },
    { "id": 31, "tasks": ["13.2"] },
    { "id": 32, "tasks": ["13.3", "13.4", "14.1"] },
    { "id": 33, "tasks": ["14.2"] },
    { "id": 34, "tasks": ["14.3", "15.1"] },
    { "id": 35, "tasks": ["15.2"] },
    { "id": 36, "tasks": ["15.3", "16.1"] },
    { "id": 37, "tasks": ["16.2"] },
    { "id": 38, "tasks": ["16.3", "16.4", "17.1"] },
    { "id": 39, "tasks": ["17.2"] },
    { "id": 40, "tasks": ["17.3", "18.1"] },
    { "id": 41, "tasks": ["18.2"] },
    { "id": 42, "tasks": ["18.3"] },
    { "id": 43, "tasks": ["18.4"] },
    { "id": 44, "tasks": ["18.5"] },
    { "id": 45, "tasks": ["18.6"] },
    { "id": 46, "tasks": ["18.7", "18.8"] },
    { "id": 47, "tasks": ["18.9"] },
    { "id": 48, "tasks": ["18.10"] },
    { "id": 49, "tasks": ["18.11", "18.12", "18.13", "19.1"] },
    { "id": 50, "tasks": ["19.2"] },
    { "id": 51, "tasks": ["19.3", "19.4"] },
    { "id": 52, "tasks": ["19.5"] },
    { "id": 53, "tasks": ["20.1"] },
    { "id": 54, "tasks": ["20.2"] },
    { "id": 55, "tasks": ["21.1"] },
    { "id": 56, "tasks": ["21.2"] },
    { "id": 57, "tasks": ["21.3", "21.4"] },
    { "id": 58, "tasks": ["22.1"] },
    { "id": 59, "tasks": ["22.2"] },
    { "id": 60, "tasks": ["23.1"] },
    { "id": 61, "tasks": ["23.2"] },
    { "id": 62, "tasks": ["23.3"] },
    { "id": 63, "tasks": ["23.4"] },
    { "id": 64, "tasks": ["23.5"] },
    { "id": 65, "tasks": ["23.6", "23.7"] },
    { "id": 66, "tasks": ["23.8"] },
    { "id": 67, "tasks": ["23.9", "23.10"] },
    { "id": 68, "tasks": ["23.11"] },
    { "id": 69, "tasks": ["23.12"] },
    { "id": 70, "tasks": ["24.1"] },
    { "id": 71, "tasks": ["25.1"] },
    { "id": 72, "tasks": ["25.2"] },
    { "id": 73, "tasks": ["25.3"] },
    { "id": 74, "tasks": ["25.4"] }
  ]
}
```

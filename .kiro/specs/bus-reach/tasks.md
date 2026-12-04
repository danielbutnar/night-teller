# Implementation Plan: bus-reach

## Overview

The code is TypeScript under `src/timetable/` (new) and `src/page/` (extended), plus two scripts: `scripts/trips.mjs` (new) and `scripts/dev-server.mjs` (one more served file), and one workflow, `.github/workflows/pages.yml` (a guarded copy of the Trips_File and a Site_Folder check, Requirement 14). Node 24, Vitest, fast-check and `typescript` are already in `package.json`. No dependency is added: the zip reader uses `node:zlib`.

This spec serves steps 2, 3, 5, 8 and 9 of the demonstration path, not steps 7 to 9 as a block (step 7 is the printed sheet, which belongs to the designed screen).

Order:

1. Task 1 amends `plain-screen` and `account-terms` (Requirement 9, criteria 9 to 11) so that the one agency link is allowed, before any page code adds it.
2. Tasks 2 to 7 build the core with no file access in `src/`: settings, zip, calendar, timetable reader, the test generators and the Reference_Calculator, and the search. In each task the tests are written and seen to fail first, then the code, then the property tests.
3. Tasks 8 to 10 give the Trips_File format (writer and reader), the offer rules and the page's words.
4. Task 11 wires the Page: the served file, the load, the controls, the render.
5. Task 12 reads the Built_Page.
6. Tasks 13 and 14 add the Trips_Command and the Trip_Report, each with its `package.json` change.
7. Tasks 15 to 18 hold the source hygiene, `checks.yml`, the README and `structure.md`.
8. Task 19 is the checkpoint. Tasks 20 and 21 need the real timetable file. Task 22 runs `npm run accept` and records its output. Task 23 only changes the README's "not run" markers, from the records of tasks 20 to 22 and of the Hand_Check, once they are in `docs/kiro/log.md`; it runs nothing.

**Tasks that need the real Timetable_File.** Tasks 20, 21 and 22 are marked "needs the timetable file". Task 23 needs their records, not the file. The timetable file `data/timetables/rtcsnv/google_transit.zip` is put in place outside Kiro; if it is not there, the task stops and says so. Every other task, and every test, uses made-up timetables built in memory or under a temporary path (Requirement 12.2, 12.8). No task downloads a timetable or writes a script that does.

**Modules of the design's file layout.** To make Property 9 and Property 10 testable without a script that opens files, the design puts the pure parts in three modules, `src/timetable/settings.ts` (parse the Settings_File text), `src/timetable/trips-file.ts` (write the Trips_File text from Trips) and `src/timetable/trips-build.ts` (Served_Postcodes and the Trips of one Answer), and keeps only file access in `scripts/trips.mjs`. None imports `node:fs`. The tasks that create them (2.2, 8.2, 13.2) use these names. The list in `structure.md` follows (task 18.1).

**Not scheduled.** No task changes `.gitignore`, `docs/research/`, any other spec, any `tests/acceptance/<spec>/` folder of another spec, `scripts/accept.mjs`, `data/accounts/` or the keys file. No task runs `git commit` or `git push`, starts the Dev_Server, runs a fetch script, or runs `npm test` or `npm run build` from inside a test (Requirement 12.8). The change that lets `data/derived/trips.json` past `.gitignore`, and its commit, are made outside the tasks.

**Hook refusal.** While this file was written, `grep_search` over the `plain-screen` requirements, and again over this file, was refused by the "Guard the keys" hook ("the guard could not read the event"). No way round it was tried; this file was read directly instead. Task 1.2 therefore lists the `plain-screen` test files to read one by one and does not search.

**Test names.** Each new test's name starts `bus-reach Req N.M:` or `bus-reach Property N:`. Every task that writes or runs a test is required. A criterion counts as covered only when a named test cites it.

**Demo path.** Steps 2, 3, 5, 8 and 9 of `.kiro/steering/demo-path.md`. Until task 20 and task 21 are recorded, every comment and text outside the tests says the trips, the trip on the page, the agency's credit and the Trip_Report are "not run" (Requirement 10.6).

**Task record.** After each finished task the agent gives one line: what changed and which tests cover it. The line is entered into `docs/kiro/log.md` outside the tasks; the agent does not write that file.

## Tasks

- [x] 1. Amend `plain-screen` and `account-terms` first
  - [x] 1.1 Edit `.kiro/specs/plain-screen/requirements.md` and `.kiro/specs/account-terms/requirements.md`
    - Use the agent's file tool, one edit at a time. Read Requirement 6 of `plain-screen` first. Change criterion 2 so that it allows one anchor element, the Agency_Link of `bus-reach`, shown only with a Trip, and no other anchor, no other element with an `href`, no `action` leaving the origin, and nothing loaded from outside the origin. Change criterion 7 in the same way (the search of the output finds no anchor other than the Agency_Link). Keep every other word of both criteria.
    - Read Requirement 7 of `account-terms`. Change criteria 1 and 5, which say that the built page holds no anchor element and no `href`, in the same way: the Agency_Link is the one anchor element and the one `href` allowed, and no other.
    - Add to each file a dated note (3 December 2026 or the day of the edit), in the line itself, that names the spec `bus-reach`, Requirement 9.
    - Change nothing else. Run `validate_spec_format` on each file and fix errors.
    - _Requirements: 9.9, 9.10_
  - [x] 1.2 Change the tests that forbid every anchor
    - Read, one by one, these files: `tests/page-build.test.ts`, `tests/page-index.test.ts`, `tests/page-render.test.ts`, `tests/page-render-markup.property.test.ts`, `tests/page-addresses.property.test.ts`, `tests/page-scripts.test.ts`, `tests/source-hygiene-plain-screen.test.ts`, `tests/page-render-rule.property.test.ts`, and the tests of `account-terms` (`tests/account-terms-*.test.ts`). Do not search `tests/` with a tool a hook refuses; report any other file found to hold such a check.
    - The test named "account-terms Req 7.1, 7.2" in `tests/page-build.test.ts` scans `index.html` and the built modules as text for an anchor element and an `href`. Change it to allow the Agency_Link in that text and no other anchor element and no other `href`.
    - `tests/page-render-rule.property.test.ts` checks that the rule's own element holds no link and no `href`. Change it only if it searches more than that element.
    - Every other match of "href" under `tests/` is an address-bar or URL-object property, a hostile cell text of the generators, or a comment of the made-up document, and needs no change.
    - In each check that finds "no anchor element" or "no `href`" in the Page's output, allow exactly an anchor whose `href` is `https://www.rtcsnv.com/`, and only where the output holds a Trip. Every other anchor still fails. In `tests/page-build.test.ts` keep the one build of its `beforeAll`.
    - Add to the same files one made-up case each: an output with a second anchor (to a made-up address) still fails, and an output with the Agency_Link and no Trip still fails (Requirement 9.6). Show each case failing on a planted made-up string.
    - Run the changed files and see them pass. Do not weaken a check beyond the one allowed anchor.
    - _Requirements: 9.3, 9.6, 9.8, 9.9, 9.10, 9.11_

- [x] 2. Read the settings file
  - [x] 2.1 Write `tests/trips-settings.test.ts`
    - Made-up settings texts and the repository's own `data/trips-settings.json`.
    - Test "bus-reach Req 2.2, 2.9: the Settings_File of the repository holds the Service_Day 2026-11-24, the Start_Time 10:00 and the Reach 10": 2.2, 2.9.
    - Test "bus-reach Req 2.3, 2.10: each fault (missing, not valid JSON, a day `24/11/2026`, a time `10.00`, a Reach of 0, below 0 and text) throws a message that names `data/trips-settings.json`": 2.3, 2.10.
    - Test "bus-reach Req 2.1: the parsed settings hold only the three values and the Start_Time is read as seconds since midnight": 2.1.
    - Run it and see it fail.
    - _Requirements: 2.1, 2.2, 2.3, 2.9, 2.10_
  - [x] 2.2 Implement `src/timetable/settings.ts` and create `data/trips-settings.json`
    - `parseTripsSettings(text: string | undefined): TripsSettings` (`serviceDay`, `startTime`, `startSeconds`, `reachKm`), throwing a message that names the file for each of the five fault shapes. The file holds `{ "serviceDay": "2026-11-24", "startTime": "10:00", "reachKm": 10 }`. No file access in `src/`.
    - Run the tests of 2.1 and see them pass.
    - _Requirements: 2.1, 2.2, 2.3_

- [x] 3. Read the zip file
  - [x] 3.1 Write `tests/timetable-writer.ts` (not a test file)
    - Made-up values only. Exports `makeTimetable(partial)` (a `Timetable` with defaults), `writeGtfsEntries(timetable)` (the GTFS_Files as a `Map<string, Uint8Array>`, `feed_info.txt` only when the made-up Timetable has a Feed_Version, times of 24:00:00 and later written as GTFS writes them) and `writeZip(entries, { method })` (a zip with its central directory, entries stored or deflated with `node:zlib`).
    - _Requirements: 1.8, 1.9, 12.2_
  - [x] 3.2 Write `tests/timetable-zip.test.ts`
    - Test "bus-reach Req 1.7, 1.9: a zip of stored entries and a zip of deflated entries each give back every entry's name and bytes": 1.7, 1.9.
    - Test "bus-reach Req 1.7: a zip holding one entry of another compression method throws a message naming the entry": 1.7.
    - Run it and see it fail.
    - _Requirements: 1.7, 1.9_
  - [x] 3.3 Implement `src/timetable/zip.ts`
    - `readZipEntries(zipBytes: Uint8Array): Map<string, Uint8Array>`: read the central directory, inflate with `inflateRawSync` from `node:zlib`, no file access, no dependency.
    - Run the tests of 3.2 and see them pass.
    - _Requirements: 1.7_

- [x] 4. Decide the calendar day
  - [x] 4.1 Write `tests/timetable-calendar.test.ts`
    - Made-up calendars built with `makeTimetable`.
    - Test "bus-reach Req 2.7, 2.11: a weekday inside and outside the dates of `calendar.txt`": 2.7, 2.11.
    - Test "bus-reach Req 2.7, 2.11: a day removed by `calendar_dates.txt` is not active and a day added by it is": 2.7, 2.11.
    - Test "bus-reach Req 2.7, 2.11: a Timetable with only `calendar.txt` and one with only `calendar_dates.txt`": 2.7, 2.11.
    - Test "bus-reach Req 2.4, 2.5, 2.6, 2.8: `isCalendarDayActive` is true for 2026-11-24 and false for 2026-11-25 for a calendar that runs on the first only, and no other day is chosen": 2.4, 2.5, 2.6, 2.8.
    - Run it and see it fail.
    - _Requirements: 2.4, 2.5, 2.6, 2.7, 2.8, 2.11_
  - [x] 4.2 Implement `src/timetable/calendar.ts`
    - `CalendarRules`, `isServiceActive`, `isCalendarDayActive`, as in the design. Pure; days compared as `YYYY-MM-DD` text and weekday computed in UTC.
    - Run the tests of 4.1 and see them pass.
    - _Requirements: 2.4, 2.5, 2.6, 2.7_

- [x] 5. Read the timetable
  - [x] 5.1 Write `tests/timetable-read.test.ts`
    - Entries built with `tests/timetable-writer.ts`.
    - Test "bus-reach Req 1.1: the GTFS_Files of a made-up Timetable are read into stops, routes, trips, stop times and calendar": 1.1.
    - Test "bus-reach Req 1.4, 1.9: no `stop_times.txt`, an unreadable `calendar.txt`, and neither calendar file each throw a message naming the file (both calendar files for the last)": 1.4, 1.9.
    - Test "bus-reach Req 1.5, 1.9: a stop time of 25:10:00 is read as 90600 seconds": 1.5, 1.9.
    - Test "bus-reach Req 1.9: `calendar_dates.txt` alone is read": 1.9.
    - Test "bus-reach Req 13.2, 13.3, 13.7: a `feed_info.txt` with a version gives it, one with none gives null, and no `feed_info.txt` gives null": 13.2, 13.3, 13.7.
    - Test "bus-reach Req 4.6: a trip with a `trip_headsign` keeps it and a trip without gives null": 4.6.
    - Run it and see it fail.
    - _Requirements: 1.1, 1.4, 1.5, 1.9, 4.6, 13.2, 13.3, 13.7_
  - [x] 5.2 Implement `src/timetable/read-timetable.ts`
    - The interfaces of the design (`Stop`, `Route`, `StopTime`, `GtfsTrip`, `Timetable`) and `readTimetable(entries)`. Stop times in seconds since midnight of the Service_Day; stop times of one trip sorted by sequence; `feedVersion` from `feed_info.txt` or null. No file access.
    - Run the tests of 5.1 and see them pass.
    - _Requirements: 1.1, 1.4, 1.5, 1.6, 13.2, 13.3_
  - [x] 5.3 Write `tests/timetable-read.property.test.ts`
    - **Property 17: Writing a Timetable as GTFS files and reading it back gives an equivalent Timetable (round trip).** For any made-up Timetable, writing it with `writeGtfsEntries` and reading it with `readTimetable` gives an equivalent Timetable; also through `writeZip` and `readZipEntries`, stored and deflated, with stop times later than 24:00:00 and with each calendar shape. At least 100 cases. Report the smallest counterexample. Validates 1.8, 1.5, 1.7.
    - _Requirements: 1.5, 1.7, 1.8_

- [x] 6. Generators and the Reference_Calculator (test code)
  - [x] 6.1 Write `tests/timetable-generators.ts` and `tests/timetable-generators.test.ts`
    - `timetable-generators.ts` is not a test file. Generators for made-up Timetables, starts and Destinations that produce, on purpose: an empty Timetable; a Timetable of one trip; the shape of the Worked_Case (stops on one line from the start, a stop reached on foot earlier than a bus reaches it, where only the bus's arrival allows the change on foot that follows, one too far to walk to first and within 300 metres of an alighting stop, a destination too far to walk to within the Chosen_Minutes); a stop at exactly 1,000 metres; a stop at exactly 300 metres from an alighting stop; a Destination at exactly 1,000 metres from an alighting stop; a rider at a stop at exactly a departure time; a trip with a stop time later than 24:00:00; the calendar shapes of Requirement 2.11.
    - The test file finds each of those shapes among the generated cases (a count above zero in a sample of 1,000), and the Worked_Case shape by its four distances.
    - _Requirements: 3.16, 3.17, 5.7_
  - [x] 6.2 Write `tests/reference-calculator.ts` and `tests/reference-calculator.test.ts`
    - The Reference_Calculator: the earliest arrival at every stop, one priority-queue sweep over all stops, sharing no code with `src/timetable/search.ts`; it may import `src/distance/great-circle.ts` and the Timetable types. Each Walk_Time rounded up to a whole second. Rules of Requirement 3: start walk at most 1,000 metres; change on foot at most 300 metres and only directly after a Ride; Last_Walk at most 1,000 metres and only directly after a Ride; walking all the way always allowed.
    - The example test builds the Worked_Case from made-up values (positions on one line from the start, the four stops at 50, 950, 1,200 and 6,000 metres) and finds 11:44:00 walking, 10:16:28 to B and 10:40:00 at D, with the expected values taken from the brief's arithmetic and not from the calculator's output.
    - _Requirements: 3.12, 3.13, 5.3, 5.6_

- [x] 7. Search the timetable
  - [x] 7.1 Write `tests/search.test.ts`
    - Made-up Timetables only.
    - Test "bus-reach Req 3.12, 3.13: the Worked_Case gives walking 11:44:00, the walk to B 10:16:28, and the Earliest_Arrival at D 10:40:00 by walk to A, bus 1, walk B to N, bus 2, with a Last_Walk of 0 metres that is not a Leg": 3.12, 3.13.
    - Test "bus-reach Req 3.14: the walk from the start to N is refused, the walk B to N after the walk from the start is refused, and the same walk after bus 1 is allowed": 3.3, 3.4, 3.5, 3.14.
    - Test "bus-reach Req 3.2, 3.15: a walk whose exact time is not a whole second takes the next whole second up": 3.2, 3.15.
    - Test "bus-reach Req 3.9, 3.15: a Branch 1,000 metres from an alighting stop is reached by the Last_Walk, and one 1,001 metres from every alighting stop only by walking": 3.9, 3.15.
    - Test "bus-reach Req 3.10, 3.15: a Last_Walk after a walk is refused": 3.10, 3.15.
    - Test "bus-reach Req 3.6: a rider arriving at a stop at the departure time boards, one second later does not, and a trip not running on the Service_Day is never boarded": 3.6.
    - Test "bus-reach Req 3.7: a Destination with no stop within reach is the Walking_Journey": 3.7.
    - Run it and see it fail.
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9, 3.10, 3.12, 3.13, 3.14, 3.15_
  - [x] 7.2 Implement `src/timetable/search.ts`: the Earliest_Arrival
    - `findEarliestArrival`, `walkSeconds` and the three limits, as in the design. Legs carry stop ids and times at this step. Every Journey ends at the Destination; the Walking_Journey is always one.
    - Run the tests of 7.1 and see them pass.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10_
  - [x] 7.3 Write `tests/search-monotone.property.test.ts`
    - **Property 1: Adding a bus never makes any arrival later.** At least 1,000 cases from the generators of 6.1. Validates 5.1, 5.7.
    - _Requirements: 5.1, 5.7_
  - [x] 7.4 Write `tests/replay.ts` (not a test file) and `tests/search-replay.property.test.ts`
    - `replay(timetable, day, journey)` checks each Ride is a trip of the Service_Day with those stops and times in that order and each Leg starts after the one before. The property test adds one made-up Journey that fails to replay and finds it refused.
    - **Property 2: Every journey the search returns replays against the timetable.** At least 1,000 cases. Validates 5.2, 3.6, 3.9, 3.10.
    - _Requirements: 5.2, 5.7_
  - [x] 7.5 Write `tests/search-model.property.test.ts`
    - **Property 3: The Reference_Calculator gives the same earliest arrival at every stop as the search.** At least 1,000 cases, including the Worked_Case shape and the boundary cases. Validates 5.3, 3.1 to 3.5, 3.8, 3.11.
    - _Requirements: 3.11, 5.3, 5.7_
  - [x] 7.6 Write `tests/search-walk.property.test.ts`
    - **Property 4: A walk is never slower than the answer.** The Arrival is no later than the Walking_Journey's, and when the Walking_Journey is no later than every other Journey, the Walking_Journey is returned. At least 1,000 cases. Validates 5.4, 5.5, 3.7.
    - _Requirements: 3.7, 5.4, 5.5, 5.7_
  - [x] 7.7 Write `tests/search-trip.test.ts`
    - Test "bus-reach Req 4.1, 4.8: each Leg of the Worked_Case gives its kind, times, and for each Ride its boarding and alighting stop names, times and Route_Label, with names that differ for every stop and route": 4.1, 4.4, 4.8.
    - Test "bus-reach Req 4.2, 4.3: the First_Departure is the first Ride's departure and a pure walk has none": 4.2, 4.3.
    - Test "bus-reach Req 4.5: a walk starts at the end of the Leg before it and at the Start_Time for the first walk, and a wait is only before a Ride": 4.5, 4.8.
    - Test "bus-reach Req 4.6: a Ride on a trip with a headsign carries it and one without carries none": 4.6, 4.8.
    - Test "bus-reach Req 4.7: the Trip_Minutes of a Journey with a wait between two Rides is its Arrival minus the Start_Time in seconds": 4.7, 4.8.
    - Run it and see it fail.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_
  - [x] 7.8 Complete `src/timetable/search.ts`: the Trip fields
    - Legs gain stop names, `routeLabel` (short and long names as the Timetable gives them) and `headsign`; add `tripMinutesSeconds` and `firstDepartureSeconds`. Compute no time that is not derived from the Timetable or from a Walk_Time.
    - Run the tests of 7.7 and see them pass. Run the tests of 7.1 to 7.6 again.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_
  - [x] 7.9 Write `tests/search-fields.property.test.ts`
    - **Property 7: Every Trip's fields come only from the Timetable, in the stated shape.** At least 100 cases. Validates 4.1 to 4.6.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_
  - [x] 7.10 Add Property 8 to `tests/search-fields.property.test.ts`
    - **Property 8: Trip_Minutes is the time from the Start_Time to the Arrival, in whole seconds.** At least 100 cases. Validates 4.7.
    - _Requirements: 4.7_

- [x] 8. The Trips_File: write it and read it
  - [x] 8.1 Write `tests/trips-file.test.ts`
    - Made-up Trips and a made-up Trips_Record.
    - Test "bus-reach Req 6.5, 13.1: the written text holds each Trip with its Postcode, Branch, Legs, stops, Route_Labels, Headsigns where given, times and its Walking_Journey, and the Trips_Record with Service_Day, Start_Time and Reach": 6.5, 13.1.
    - Test "bus-reach Req 13.2, 13.3: the Feed_Version is written when the Timetable gives one, and a statement that it gives none is written when it does not, with the Trips still written": 13.2, 13.3.
    - Test "bus-reach Req 8.4, 13.10: `readTripsFile` returns not usable for an absent file, a refusal, an empty file, text that is not JSON, a file with Trips and no Trips_Record, a record with no Service_Day, no Start_Time, and no Reach": 8.4, 8.6, 13.10.
    - Run it and see it fail.
    - _Requirements: 6.5, 8.4, 8.6, 13.1, 13.2, 13.3, 13.10_
  - [x] 8.2 Implement `src/timetable/trips-file.ts` and the reader in `src/page/trips.ts`
    - `src/timetable/trips-file.ts`: pure `writeTripsFileText(record, trips): string`, which writes the Trips_File text and nothing else. It has no reader and declares no Trips_File type; it imports the types from `src/page/trips.ts` as types only (`import type`), so no runtime import runs between `src/timetable/` and `src/page/`. `src/page/trips.ts`: the types of the design (`TripsRecord`, `TripView`, `BranchTrips`, `TripsFileRead`) and `readTripsFile`, which stays there. Neither file imports `node:fs`. `src/page/trips.ts` imports nothing from `src/timetable/`, so the build of the page does not carry `node:zlib`. Check `tsconfig.page.json`: change it only if it lists files and must now list `src/page/trips.ts`.
    - Run the tests of 8.1 and see them pass.
    - _Requirements: 6.5, 8.4, 13.1, 13.2, 13.3, 13.10_
  - [x] 8.3 Write `tests/trips-file.property.test.ts`
    - **Property 10: Writing the Trips_File and reading it back gives an equivalent set of Trips and Trips_Record.** The test ties the writer, `writeTripsFileText` of `src/timetable/trips-file.ts`, to the reader, `readTripsFile` of `src/page/trips.ts`: the text the first produces is read by the second. At least 100 cases, with and without a Feed_Version. Validates 6.8, 13.1 to 13.4.
    - _Requirements: 6.8, 13.4_

- [x] 9. Offer the branches
  - [x] 9.1 Write `tests/trips-offer.test.ts`
    - Made-up `BranchTrips` whose Trip_Minutes include 10, 20, 30 and 45 minutes exactly and one second more than each.
    - Test "bus-reach Req 7.5, 7.16: by bus offers only Branches within the Chosen_Minutes, compared in seconds": 7.5, 7.16.
    - Test "bus-reach Req 7.6, 7.16: on foot offers only Branches whose Walking_Journey is within the Chosen_Minutes": 7.6, 7.16.
    - Test "bus-reach Req 7.7: a Branch whose Trip is the Walking_Journey is offered as a walk, with no First_Departure, by bus": 7.7.
    - Test "bus-reach Req 7.10, 7.12, 7.17, 7.18: counts of accounts in reach, within the minutes and with no Trip; a Branch with no Trip is never counted within the minutes; a Reach_Box value above the Reach of the Trips_Record counts the accounts beyond it only as having no Trip; one at or below it counts none": 7.10, 7.12, 7.17, 7.18.
    - Test "bus-reach Req 7.11: `smallestMinutes` is the smallest Trip_Minutes rounded up by the chosen Mode among the accounts in reach that have a Trip, and undefined when none has": 7.11.
    - Expected counts are derived in the test by a separate calculation. Run it and see it fail.
    - _Requirements: 7.5, 7.6, 7.7, 7.10, 7.11, 7.12, 7.16, 7.17, 7.18_
  - [x] 9.2 Implement the offer rules in `src/page/trips.ts`
    - `Mode`, `CHOSEN_MINUTES_OPTIONS`, `DEFAULT_MODE`, `DEFAULT_MINUTES`, `offerBranches`, `smallestMinutes`. The certs in reach come from the Answer; this module never recomputes "in reach".
    - Run the tests of 9.1 and see them pass.
    - _Requirements: 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.10, 7.11, 7.12, 7.18_
  - [x] 9.3 Write `tests/trips-offer.property.test.ts`
    - **Property 11: The Page offers exactly the branches whose chosen-Mode Trip fits the chosen minutes, correctly counted.** At least 100 cases. Expected values from the generated input by a separate calculation. Validates 7.4, 7.5, 7.6, 7.7, 7.10, 7.11, 7.12, 7.18.
    - _Requirements: 7.4, 7.5, 7.6, 7.7, 7.10, 7.11, 7.12, 7.18_

- [x] 10. The page's words
  - [x] 10.1 Write `tests/trips-words.test.ts`
    - Test "bus-reach Req 7.10, 7.19: the Count_Sentence for each Mode, for no account, one account and two accounts with no Trip, in the exact words of the Glossary, for example `3 of the 5 low-cost accounts in reach are within 30 minutes by bus.` followed, when some have no Trip, by `1 has no trip computed here.` or `2 have no trip computed here.`": 7.10, 7.19.
    - Test "bus-reach Req 7.11, 7.19: the Smallest_Minutes sentence for each Mode": 7.11, 7.19.
    - Test "bus-reach Req 7.7, 7.19: the Walk_Offer_Words are exactly `No bus is faster.`": 7.7, 7.19.
    - Test "bus-reach Req 7.13, 7.20: the No_Trips_Sentence, ending `and only to the low-cost accounts within 10 km.`, and with a Reach of the Trips_Record that is not 10": 7.13, 7.20.
    - Test "bus-reach Req 9.2, 9.3, 9.5: the Agency_Name, the address `https://www.rtcsnv.com/` and the Agency_Line are exactly as the Glossary gives them": 9.2, 9.3, 9.5.
    - Run it and see it fail.
    - _Requirements: 7.7, 7.10, 7.11, 7.13, 7.19, 7.20, 9.2, 9.3, 9.5_
  - [x] 10.2 Extend `src/page/view-model.ts`
    - Add, keeping every existing export: `WALK_OFFER_WORDS`, `TRIP_ABSENT_TEXT` (a plain sentence that says the trip is not shown here and points to the README), `AGENCY_NAME`, `AGENCY_LINK_HREF`, `AGENCY_LINE`, `countSentence`, `smallestMinutesSentence`, `NO_TRIPS_SENTENCE`, `TripOfferView` and `buildTripsSection`, as in the design. `buildViewModel` and its four outcomes do not change. The Day_And_Time is carried from the Trips_Record and computed in no other way. Comments say "not run" (Requirement 10.6).
    - Run the tests of 10.1 and see them pass. Run `npm test` for the files of `plain-screen` and `account-terms`.
    - _Requirements: 7.7, 7.8, 7.9, 7.10, 7.11, 7.13, 9.1, 9.2, 9.3, 9.5, 13.5_
  - [x] 10.3 Hold the new strings to the word checks
    - Add the new strings of 10.2 to the strings that `tests/page-view-model-banned.property.test.ts`, `tests/page-view-model.test.ts` and `tests/page-naming.property.test.ts` scan, importing the lists from `tests/page-words.ts` and copying none.
    - The Count_Sentence (`3 of the 5 low-cost accounts in reach are within 30 minutes by bus.`, with its second sentence `1 has no trip computed here.` or `2 have no trip computed here.`) and the No_Trips_Sentence (ending `and only to the low-cost accounts within 10 km.`) are worded to meet the naming rule of `account-terms` (Property 24): "account" is always preceded by "low-cost". Run the naming check on them and see it pass. Do not weaken or skip the check.
    - _Requirements: 7.10, 7.13, 7.19, 7.20_

- [x] 11. Wire the page
  - [x] 11.1 Write the served-file part of `tests/trips-publish.test.ts`
    - A new test file. It reads `scripts/dev-server.mjs` by importing its `SERVED` list and reads no file of `data/derived/` (Requirement 14.9).
    - Test "bus-reach Req 14.1, 14.7: `SERVED` holds exactly one entry for `/data/derived/trips.json`, whose file is `data/derived/trips.json`": 14.1, 14.7.
    - Test "bus-reach Req 14.2, 14.7: the Trips_File path is served, and another file under `/data/derived/`, a path that climbs out of it, a path that differs only by encoded characters, and the folder path itself are not served and make no file call": 14.2, 14.7.
    - Test "bus-reach Req 7.14, 12.1: `/data/timetables/x` is not served": 7.14, 12.1.
    - `tests/dev-server.test.ts` and `tests/dev-server.property.test.ts` check the whitelist of `data/accounts/` and the refusal of the keys file; neither pins the length of `SERVED`, so the new entry breaks neither. Keep the new checks in `tests/trips-publish.test.ts`. Add `'/data/derived'` to `TRAVERSE_FROM` in `tests/dev-server.property.test.ts`, so that the keys property also covers a climb from the new folder; change nothing else in that file.
    - Run it and see it fail.
    - _Requirements: 7.14, 12.1, 14.1, 14.2, 14.7, 14.9_
    - (The `TRAVERSE_FROM` line is part of this task's work and is run with the tests of 11.2.)
  - [x] 11.2 Add one entry to `SERVED` in `scripts/dev-server.mjs`
    - `{ urlPath: '/data/derived/trips.json', filePath: 'data/derived/trips.json' }`. Add no rule that serves a folder. Change nothing else. Run the tests of 11.1 and see them pass.
    - _Requirements: 7.14, 14.1, 14.2_
  - [x] 11.3 Write `tests/trips-load.test.ts`
    - A made-up fetch function and the made-up document of `tests/page-fake-dom.ts`.
    - Test "bus-reach Req 7.14: `loadTripsFile` asks for `data/derived/trips.json` as a relative path of the Page's own origin and for no GTFS file": 7.14.
    - Test "bus-reach Req 8.1, 8.2, 8.3, 8.5: a loader that refuses and one that answers an empty file give the Trip_Absent_Text, no Trip, no anchor, and the rest of the Answer as `plain-screen` gives it": 8.1, 8.2, 8.3, 8.5.
    - Test "bus-reach Req 8.1, 8.6, 13.10: each unusable shape of task 8.1 (not JSON, no Trips_Record, no Service_Day, no Start_Time, no Reach) gives the same": 8.1, 8.6, 13.10.
    - Test "bus-reach Req 8.1: a file load that fails does not change the nine files' load order or its messages": 8.1.
    - Run it and see it fail.
    - _Requirements: 7.14, 8.1, 8.2, 8.3, 8.5, 8.6, 13.10_
  - [x] 11.4 Implement the load of the Trips_File in `src/page/dom.ts`
    - `loadTripsFile(fetchFn)` returns the text or an `Error`; `startPage` calls it beside the nine files and keeps its result in `PageState`. `FILE_ORDER` in `loading.ts` does not change. The Trip_Absent_Text (`TRIP_ABSENT_TEXT`, added to `src/page/view-model.ts` in task 10.2) is shown when the result is not usable.
    - Run the tests of 11.3 and see them pass.
    - _Requirements: 7.14, 8.1, 8.2, 8.3, 8.4, 13.10_
  - [x] 11.5 Write `tests/trips-controls.test.ts`
    - Test "bus-reach Req 7.1: `index.html` holds a Mode choice and a Chosen_Minutes choice, each with a label text": 7.1.
    - Test "bus-reach Req 7.2: on opening, by bus and 30 are chosen": 7.2.
    - Test "bus-reach Req 7.3: the same four values 10, 20, 30 and 45 are offered under each Mode": 7.3.
    - Test "bus-reach Req 7.4, 7.16: changing the Mode or the minutes does not change which accounts are in reach, and the Reach_Box still decides that": 7.4, 7.16.
    - Run it and see it fail.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.16_
  - [x] 11.6 Add the two controls to `index.html` and `src/page/dom.ts`
    - Two `<select>` controls with `<label>`, the defaults of Requirement 7.2, no other change to the page; `readBoxes` returns the two values. No image, no frame, no script from outside the origin.
    - Run the tests of 11.5 and see them pass.
    - _Requirements: 7.1, 7.2, 7.3, 7.4_
  - [x] 11.7 Write `tests/trips-render.test.ts`
    - Made-up Trips_File, made-up Answer, the made-up document.
    - Test "bus-reach Req 7.8, 13.5: a Trip is shown with its stops, Route_Labels, Headsigns, First_Departure and the Day_And_Time of a made-up Trips_Record that differs from the first values of the Settings_File": 7.8, 13.5.
    - Test "bus-reach Req 7.7: a walk offer shows `No bus is faster.` and no First_Departure": 7.7.
    - Test "bus-reach Req 7.10, 7.11, 7.19: the Count_Sentence above the list, and the Smallest_Minutes sentence when none is within the minutes": 7.10, 7.11, 7.19.
    - Test "bus-reach Req 7.12, 7.15: a Branch with no Trip is not counted within the minutes, is not called out of reach, and shows no Trip": 7.12, 7.15.
    - Test "bus-reach Req 7.13, 7.20: a Postcode with no Trip shows the Answer as `plain-screen` gives it and the No_Trips_Sentence": 7.13, 7.20.
    - Test "bus-reach Req 9.1, 9.2, 9.3, 9.4, 9.5, 9.7: with one Trip and with five, the Agency_Name as text, one anchor with the address and no frame, no `target`, the Agency_Line word for word; the Agency_Credit appears once with the list of Trips, not once per Trip": 9.1 to 9.5, 9.7.
    - Test "bus-reach Req 9.6, 8.1: with no Trip, no Agency_Link and no anchor": 9.6.
    - Test "bus-reach Req 13.6, 13.9: a made-up Feed_Version in the Trips_File appears nowhere in the output": 13.6, 13.9.
    - Test "bus-reach Req 7.18: a Reach_Box value above the Reach of the Trips_Record counts the accounts beyond it as having no Trip computed here and says nothing more": 7.18.
    - Run it and see it fail.
    - _Requirements: 7.7, 7.8, 7.10, 7.11, 7.12, 7.13, 7.15, 7.18, 7.19, 7.20, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 13.5, 13.6, 13.8, 13.9_
  - [x] 11.8 Render the trip in `src/page/dom.ts`
    - One more branch inside the `'listed'` case: the Count_Sentence or the Smallest_Minutes sentence, the offered list with each Trip's fields and the Day_And_Time, the Walk_Offer_Words for a walk offer, and the Agency_Credit once with the list, only when a Trip is shown. Text nodes and `textContent` only; the Agency_Link is the Page's one anchor, with `rel` and no `target`. Compute no time, stop or route; only the rounding of seconds up to minutes and the counts.
    - Run the tests of 11.7 and see them pass. Run all the tests of `plain-screen` and `account-terms`.
    - _Requirements: 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 7.12, 7.13, 7.15, 8.1, 8.2, 8.3, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 13.5, 13.6_
  - [x] 11.9 Write `tests/trips-render-values.property.test.ts`
    - **Property 12: Every value the Page shows for a Trip traces to the Trips_File alone.** At least 100 cases. Validates 7.8, 7.9, 7.14, 7.15.
    - _Requirements: 7.8, 7.9, 7.14, 7.15_
  - [x] 11.10 Write `tests/trips-render-outcome.property.test.ts`
    - **Property 13: Exactly the right outcome is shown for a Trips_File's condition.** At least 100 cases over the eight conditions (absent, unreadable, no Trips_Record, no Service_Day, no Start_Time, no Reach, no Trip for the Postcode, at least one Trip). Validates 7.13, 8.1 to 8.4, 13.10.
    - _Requirements: 7.13, 8.1, 8.2, 8.3, 8.4, 13.10_
  - [x] 11.11 Write `tests/trips-render-credit.property.test.ts`
    - **Property 14: The Agency_Credit appears exactly when, and only when, a Trip is shown, once with the list of Trips and not once per Trip.** At least 100 cases, with one Trip and with several. Validates 9.1 to 9.6.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [x] 11.12 Write `tests/trips-render-day.property.test.ts`
    - **Property 15: The shown day and time come only from the Trips_Record, and the Feed_Version is never shown.** At least 100 cases, with a Feed_Version made to collide with a generated stop name or route label. Validates 13.5, 13.6.
    - _Requirements: 13.5, 13.6_

- [x] 12. Read the Built_Page
  - [x] 12.1 Extend `tests/page-build.test.ts`
    - Reuse the one build of its `beforeAll` (a temporary `--outDir`); run no second build; write nothing to `dist/`. Import the built modules by file URL and render with the made-up document.
    - Test "bus-reach Req 9.7, 9.8: the built Page with one Trip and with five holds the Agency_Name, the Agency_Link and the Agency_Line, one anchor in all, no image, no frame; a planted output missing each of the three fails": 9.7, 9.8.
    - Test "bus-reach Req 13.8: the built Page with one Trip and with five holds the Day_And_Time of a made-up Trips_Record that differs from the Settings_File; a planted output without it fails": 13.8.
    - Test "bus-reach Req 13.9: the made-up Feed_Version is in the Trips_File text and not in the built output": 13.9.
    - Test "bus-reach Req 8.1, 9.6, 13.11: with each unusable Trips_File of Requirement 8.6 the built Page shows the Trip_Absent_Text and no anchor": 8.6, 9.6, 13.11.
    - Test "bus-reach Req 7.14: no built module names a GTFS file or the timetable path": 7.14.
    - No test of the file runs `npm test` or `npm run build` itself beyond the existing `beforeAll`, and none reads `data/timetables/`.
    - _Requirements: 7.14, 8.6, 9.6, 9.7, 9.8, 12.8, 13.8, 13.9, 13.11_

- [x] 13. The Trips_Command
  - [x] 13.1 Write `tests/trips-build.test.ts`
    - Made-up Gazetteer_Copy, Offices_Copy, Register, Accounts_Table and Trade_Names_Table, read through the existing code of the join, and a made-up Timetable.
    - Test "bus-reach Req 6.2, 6.4, 6.9: a Postcode within the Reach of a stop is a Served_Postcode and one above the Reach from every stop is not, and no Trip is computed for it": 6.2, 6.4, 6.9.
    - Test "bus-reach Req 6.3, 6.9: a Trip and a Walking_Journey for each Branch the Answer lists at the Reach, and none for a Branch it does not list": 6.3, 6.9.
    - Test "bus-reach Req 6.9: an account tied to its Branch only through a trade name has its Trip": 6.9.
    - Test "bus-reach Req 6.3, 6.9: the expected Arrivals are those of the Reference_Calculator, not of the code's output": 6.3, 6.9.
    - Run it and see it fail.
    - _Requirements: 6.2, 6.3, 6.4, 6.9_
  - [x] 13.2 Implement `src/timetable/trips-build.ts`
    - `findServedPostcodes` (the Gazetteer_Copy's Postcodes whose Centre is within the Reach of a stop, with `distanceKm` of `src/distance/`) and `tripsForAnswer`, which takes the Answer of `computeAnswer`, calls `findEarliestArrival` for each listed Branch and gets the Walking_Journey by the same search over a Timetable that has no trips. No file access, no network.
    - Run the tests of 13.1 and see them pass.
    - _Requirements: 6.2, 6.3, 6.4_
  - [x] 13.3 Write `tests/trips-build.property.test.ts`
    - **Property 9: The command computes a Trip and a Walking_Journey for exactly the Served_Postcode and listed-Branch pairs, and no other.** At least 100 cases. Validates 6.2, 6.3, 6.4.
    - _Requirements: 6.2, 6.3, 6.4_
  - [x] 13.4 Write `tests/trips-command.test.ts`
    - Runs the command's `run(paths)` against made-up files under a temporary path (the zip built with `tests/timetable-writer.ts`); the command takes every path as a parameter, as `scripts/accept.mjs` does. The real `data/` is never read or written.
    - Test "bus-reach Req 1.2, 6.6: no Timetable_File says the timetable file is not there, computes nothing, and leaves a made-up Trips_File unchanged": 1.2, 6.6.
    - Test "bus-reach Req 1.4, 6.6: a zip with no `stop_times.txt` stops naming the file and leaves the Trips_File unchanged": 1.4, 6.6.
    - Test "bus-reach Req 2.3, 2.10, 6.6: each settings fault names the Settings_File, computes nothing and leaves the Trips_File byte for byte as it was": 2.3, 2.10, 6.6.
    - Test "bus-reach Req 2.4, 2.5, 2.8: a Service_Day that is not a Calendar_Day_Active stops, says so, computes no Trip, and chooses no other day": 2.4, 2.5, 2.8.
    - Test "bus-reach Req 2.6, 6.1, 6.5: a good run writes the Trips_File with the Trips of the made-up Postcodes and the Trips_Record": 2.6, 6.1, 6.5.
    - Test "bus-reach Req 13.1, 13.2, 13.3, 13.7: the Trips_Record holds the settings and the Feed_Version of a made-up Timetable with one, with an empty one, and with no `feed_info.txt`": 13.1, 13.2, 13.3, 13.7.
    - Test "bus-reach Req 6.7: no file other than the Trips_File is written under the made-up `data/derived/`": 6.7.
    - Run it and see it fail.
    - _Requirements: 1.2, 1.4, 2.3, 2.4, 2.5, 2.6, 2.8, 2.10, 6.1, 6.5, 6.6, 6.7, 13.1, 13.2, 13.3, 13.7_
  - [x] 13.5 Implement `scripts/trips.mjs`
    - The only code of the command that opens the Timetable_File. A `RunFailure` class and `run(paths)` as `scripts/accept.mjs` has; sources loaded through `ts-specifier-hook.mjs`. Reads the Settings_File, the zip, the Gazetteer_Copy, the Offices_Copy, the Register, the Accounts_Table and the Trade_Names_Table; stops with a message naming the file for each fault; writes `data/derived/trips.json` only after every read has succeeded, creating `data/derived/` if it is absent. No network, no download.
    - Run the tests of 13.4 and see them pass.
    - _Requirements: 1.2, 1.3, 1.4, 2.3, 2.4, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 12.7, 13.1, 13.2, 13.3_
  - [x] 13.6 Write `tests/trips-command.property.test.ts`
    - **Property 5: Settings faults stop the command and leave the Trips_File unchanged.** At least 100 cases over the five fault shapes.
    - **Property 6: Only an active calendar day gets trips, and no other day is substituted.** At least 100 cases over generated calendars and days.
    - Both run `run(paths)` on made-up files under a temporary path. Validates 2.3, 2.4, 2.5, 2.6, 2.7.
    - _Requirements: 2.3, 2.4, 2.5, 2.6, 2.7_
  - [x] 13.7 Add the `trips` script to the test of `package.json`
    - In `tests/package-scripts.test.ts` add the test "bus-reach Req 6.1: `package.json` has `scripts.trips` that runs `scripts/trips.mjs`". Run it and see it fail.
    - _Requirements: 6.1_
  - [x] 13.8 Add `"trips": "node scripts/trips.mjs"` to `package.json`
    - Change nothing else. Run the test of 13.7 and see it pass.
    - _Requirements: 6.1_

- [x] 14. The Trip_Report
  - [x] 14.1 Write `tests/bus-reach-report.test.ts`
    - Runs the report's functions against made-up files under a temporary path (a made-up Trips_File, zip, settings and the Test_Postcodes of a made-up list). Expected counts are derived from the made-up inputs by a separate calculation. The real `docs/research/postcodes-nevada.json` is read only to take the list of the thirty Postcodes.
    - Test "bus-reach Req 11.1: the pairs within 30 minutes on foot or by bus among the Test_Postcodes": 11.1, 11.9.
    - Test "bus-reach Req 11.2: how many Trips replay out of the number of Trips, with one made-up Trip that fails to replay": 11.2, 11.9.
    - Test "bus-reach Req 11.3: a Test_Postcode with no Trip counts no pair and is counted in the number of such Postcodes": 11.3, 11.9.
    - Test "bus-reach Req 11.4: a Service_Day, a Start_Time, a Reach and a Feed_Version that differ each say which differs and count nothing; two statements of no Feed_Version count as the same": 11.4, 11.9.
    - Test "bus-reach Req 11.5: with no Timetable_File the output is `trip not run: no timetable file` and nothing else for the trip": 11.5, 11.9.
    - Test "bus-reach Req 11.6: whatever it counts, the report returns without throwing and sets no failing exit status": 11.6, 11.9.
    - Test "bus-reach Req 11.7: each figure is printed with the dates the sources were read and no figure of the research is printed": 11.7, 11.9.
    - Test "bus-reach Req 11.8: the report writes no file": 11.8, 11.9.
    - Run it and see it fail.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9_
  - [x] 14.2 Implement `tests/acceptance/bus-reach/run.mjs`
    - Mirrors `tests/acceptance/postcode-answer/run.mjs`. Reads `data/derived/trips.json`, the Settings_File and, when present, the Timetable_File; computes no Trip itself; replays each Trip of the Test_Postcodes against the Timetable with the same rule as `tests/replay.ts`, written apart; prints the figures with the dates read; writes no file; always exits 0. Opens no keys file. This folder is not frozen by this spec.
    - Run the tests of 14.1 and see them pass.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 12.7_
  - [x] 14.3 Write `tests/bus-reach-report.property.test.ts`
    - **Property 16: The Trip_Report's printed counts and replay result match a separately computed expectation.** At least 100 cases, with deliberate replay failures and each of the four mismatch kinds. Validates 11.1, 11.2, 11.3, 11.4, 11.6.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.6_
  - [x] 14.4 Add the `accept` chain to the test of `package.json`
    - In `tests/package-scripts.test.ts` add the test "bus-reach Req 11.1: `scripts.accept` also runs `tests/acceptance/bus-reach/run.mjs`, after the two commands it runs now". Run it and see it fail.
    - _Requirements: 11.1, 11.6_
  - [x] 14.5 Extend `scripts.accept` in `package.json`
    - Append ` && node tests/acceptance/bus-reach/run.mjs`. Change nothing else. Run the test of 14.4 and see it pass.
    - _Requirements: 11.1_

- [x] 15. Keep the timetable out of committed files and tests
  - [x] 15.1 Write `tests/source-hygiene-bus-reach.test.ts`
    - Reads the source files by their names, not by a search of `data/`.
    - Test "bus-reach Req 1.3, 1.10: no file under `src/timetable/` or `scripts/trips.mjs` uses `fetch`, `http`, `https`, `node:net` or `XMLHttpRequest`": 1.3, 1.10.
    - Test "bus-reach Req 12.7: no file under `src/` imports `node:fs`, and only `scripts/trips.mjs` and `tests/acceptance/bus-reach/run.mjs` name the Timetable_File's path": 12.7.
    - Test "bus-reach Req 12.8: no `*.test.ts` file other than this one names the Timetable_File's path or runs `npm test` or `npm run build`, except the one build already in `tests/page-build.test.ts`": 12.8. The test excludes its own file by name.
    - Test "bus-reach Req 12.9, 1.6, 12.1: the committed files of `src/`, `tests/` and `docs/` hold no line in the shape of a GTFS file's header or row": 1.6, 12.1, 12.9. This is the test that committed files hold no row of the real timetable. It searches `src/`, `tests/` and `docs/` (never `data/`) for lines in the shape of a GTFS header (for example `stop_id,stop_name,stop_lat,stop_lon`) or row. The test is written first and shown failing on a made-up row planted in a made-up file built at run time under a temporary path, so no committed file holds it; then it passes on the repository. Its expectation is never a copy of any real row. Its own file builds the header shapes from parts so that it does not match itself, or is excluded by name.
    - Show each other check failing on a planted made-up string.
    - _Requirements: 1.3, 1.6, 1.10, 12.1, 12.2, 12.7, 12.8, 12.9_

- [x] 16. The pull request's checks and the publishing workflow
  - [x] 16.1 Write `tests/checks-workflow.test.ts`
    - Test "bus-reach Req 12.6: `.github/workflows/checks.yml` runs `npm run build` and `npm test`, and has no step that fetches or copies a timetable": 12.6, 12.3, 12.4. Read the file as text, as `tests/package-scripts.test.ts` reads `package.json`. Run it and see it fail.
    - _Requirements: 12.3, 12.4, 12.6_
  - [x] 16.2 Edit `.github/workflows/checks.yml`
    - Add `- run: npm run build` after `- run: npm test` and before `- run: npm run accept`. Change nothing else. Run the test of 16.1 and see it pass.
    - _Requirements: 12.6_
  - [x] 16.3 Add the workflow part to `tests/trips-publish.test.ts`
    - Read `.github/workflows/pages.yml` as text; never run the workflow and read no file of `data/derived/` (Requirement 14.9). The tests look for the guarded copy in its step "Assemble the site folder" and for the check in its step "Check the site folder".
    - Test "bus-reach Req 14.3, 14.4, 14.8: a step copies `data/derived/trips.json` to `_site/data/derived/trips.json` only when that file exists": 14.3, 14.4, 14.8.
    - Test "bus-reach Req 14.5, 14.8: no command copies the whole of `data/derived/`": 14.5, 14.8.
    - Test "bus-reach Req 14.6, 14.8: the check of the Site_Folder fails on any file under `_site/data/derived/` other than `trips.json` and names the files found": 14.6, 14.8.
    - Run it and see it fail.
    - _Requirements: 14.3, 14.4, 14.5, 14.6, 14.8, 14.9_
  - [x] 16.4 Edit `.github/workflows/pages.yml`
    - Read it first. Put the guarded copy in its step "Assemble the site folder" and the Site_Folder check rule of Requirement 14 in its step "Check the site folder"; the copy copies nothing from `data/derived/` and succeeds while the file is absent. Change nothing else, and do not touch `.gitignore`. Run the tests of 16.3 and see them pass.
    - _Requirements: 14.3, 14.4, 14.5, 14.6_

- [x] 17. The README
  - [x] 17.1 Write `tests/readme-bus-reach.test.ts`
    - Test "bus-reach Req 10.1: the four headings are there": 10.1, 10.7.
    - Test "bus-reach Req 10.4: `npm run trips` is named, with the Timetable_File and the statement that it is never committed": 10.4, 10.7.
    - Test "bus-reach Req 10.5: the Agency_Name and the Agency_Line are under Sources and credits": 10.5, 10.7.
    - Test "bus-reach Req 10.6: beside each of the four parts (the trips computed by `npm run trips`, the trip on the page by bus and on foot, the agency's credit, and the Trip_Report) stands a marker of its own that reads either `not run` or `run` with a date, and no single blanket statement stands in its place; and the closed branches and the designed screen stand under Not built yet": 10.3, 10.6, 10.7. A part is marked `run` only by task 23, from its records; until then the test finds `not run` there.
    - Run it and see it fail.
    - _Requirements: 10.1, 10.3, 10.4, 10.5, 10.6, 10.7_
  - [x] 17.2 Edit `README.md`
    - Read it first. Change only the four parts "What it does today", "Not built yet", "How to run it" and "Sources and credits", as Requirement 10 says. The four named parts carry a marker of their own, "not run", and no blanket statement. No claim in the README's text contradicts the "Never claimed" list of `product.md`.
    - Run the tests of 17.1 and see them pass.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

- [x] 18. Structure
  - [x] 18.1 Update `.kiro/steering/structure.md`
    - Add, in the form of the lines already there: `src/timetable/` with `zip.ts`, `calendar.ts`, `read-timetable.ts`, `search.ts`, `settings.ts`, `trips-build.ts`, `trips-file.ts`; `src/page/trips.ts` in the `page/` line; `scripts/trips.mjs` (the only code that opens the timetable, `npm run trips`); `data/trips-settings.json`; `data/timetables/` (never committed, never published) and `data/derived/` (only `trips.json` is ever committed, outside the tasks); `tests/acceptance/bus-reach/` (the Trip_Report's `run.mjs`); and the new shared test files `timetable-writer.ts`, `timetable-generators.ts`, `reference-calculator.ts`, `replay.ts` (not tests). Read the file first and copy its spacing. Change no other line.
    - _Requirements: 12.1_

- [x] 19. Checkpoint - Ensure all tests pass
  - [x] 19.1 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test and its smallest counterexample; do not weaken, skip or edit a test to make it pass. If a test fails, stop and report it. Also report that no test needed the Timetable_File.
    - _Requirements: 12.3, 12.8_
  - [x] 19.2 Check the untouched files with `git status`
    - Run `git status` only. Report whether `.gitignore`, `docs/research/`, `data/accounts/`, `src/accounts/`, `src/register/`, `src/offices/`, `src/gazetteer/`, `src/join/`, `src/distance/`, `src/answer/`, `src/accept/`, `scripts/accept.mjs` or another spec's folder shows a change from this spec's work, and whether `data/timetables/` or `data/derived/` shows as a new file to commit. Change nothing.
    - _Requirements: 6.7, 12.1_

- [x] 20. Run `npm run trips` on the real timetable (needs the timetable file)
  - Needs `data/timetables/rtcsnv/google_transit.zip`, put in place outside Kiro. If it is not there, stop and say so; do not download it. Run `npm run trips`. Report only what it prints and the count of Trips written and of Served_Postcodes. Do not open, copy or quote any row of the Timetable_File. If it stops with a message (the Service_Day is not in the calendar, a file is missing), report the message and change nothing.
  - Do not touch `.gitignore` and do not commit. The file stays out of git until its line in `.gitignore` is changed outside the tasks.
  - This task is the record of the output of `npm run trips` on real data. The README keeps "not run" beside the trips computed until that output is recorded (Requirement 10, criterion 8); this task does not edit the README, task 23 changes the marker, and the records check that criterion, not a test of `npm test`.
  - _Requirements: 1.2, 2.4, 6.1, 6.5, 10.8, 13.1_

- [x] 21. The Walk (needs the timetable file and the trips file of task 20)
  - Kiro walks the Page in a real browser through the playwright MCP server, on the Page that the Dev_Server serves, for the Postcode 89169 and for the Postcode 89115, each with the Reach 10, by bus and on foot, with 30 minutes, so that step 5's sentence (none within 30 minutes, and the quickest) is seen where it applies. `npm run build` and `npm run dev` are started outside the tasks; the agent does not start the Dev_Server. If it is not running, or `data/derived/trips.json` is not there, stop and say so.
  - Save a report and one screenshot under `docs/kiro/evidence/`. Change no other file. The report names no bank. It names the demo-path steps it covers (2, 3 and 5). It lists, for each Mode, the counts the Page shows (within the minutes, in reach, no trip computed here), whether a Trip showed its stops, route, headsign and First_Departure, the Day_And_Time, the Agency_Name, the one link and the line, and the Count_Sentence's words as shown. No figure of the research.
  - The Walk is not a gate of `npm test`. Say "not run" if the Dev_Server is down. Until the Walk and the Hand_Check made outside Kiro are recorded, every text says the trips, the trip on the page, the agency's credit and the Trip_Report are "not run".
  - The Hand_Check is not part of this task. It is made in a browser, outside Kiro and its tests, through the Dev_Server, for the Postcodes 89169 and 89115, each with the Reach 10, by bus and on foot, at 30 minutes. It finds that the Page shows each trip as `data/derived/trips.json` holds it (stops, route, headsign, times, day and time), the counts, the agency's credit and its one link. It does not read the agency's website: the agreement of the trips with the timetable is the Trip_Report's replay.
  - This task is the record of the Walk. The README keeps "not run" beside the trip on the page and beside the agency's credit until both the Walk and the Hand_Check are recorded (Requirement 10, criterion 8). The Hand_Check is made outside Kiro, so this task alone does not lift either marker, and it does not edit the README; task 23 changes the markers. The records, not a test of `npm test`, check that criterion.
  - _Requirements: 7.5, 7.6, 7.7, 7.8, 7.10, 9.1, 9.2, 9.3, 9.5, 10.6, 10.8, 13.5_

- [x] 22. Run `npm run accept` and record the result (needs the timetable file for the trip part)
  - Run `npm run accept`. If it prints `keys file missing`, report that and change nothing; do not create, copy, fake or open a keys file. With no timetable file, the Trip_Report prints `trip not run: no timetable file`; report that and say the trip part did not run. If it runs, report only what it prints: the Trip_Report's figures with their dates.
  - Give the one-line record for `docs/kiro/log.md`: what changed and which tests cover it. The agent does not write that file and does not commit.
  - This task is the record of the output of `npm run accept` on real data. The README keeps "not run" beside the Trip_Report until that output is recorded (Requirement 10, criterion 8); this task does not edit the README, task 23 changes the marker, and the records check that criterion, not a test of `npm test`.
  - _Requirements: 10.8, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

- [x] 23. Change the README's markers from the records (needs the records of tasks 20, 21 and 22 and of the Hand_Check)
  - Needs the Walk's report, the Hand_Check's record and the outputs of `npm run trips` and `npm run accept` on real data to be recorded in `docs/kiro/log.md`. If any is missing, stop and say which; change nothing.
  - Edit `README.md` only. Change the "not run" marker of each part that those records cover (the trips computed, the trip on the page, the agency's credit, the Trip_Report) to "run", with the date of the record, as `account-terms` changed its status texts after its Walk and Hand_Check. A part whose record is missing keeps "not run". Leave every other marker as it is, including the closed branches and the designed screen under "Not built yet". Change no other file, and do not run `git commit`.
  - Run `npm test` and see it pass (the README test of 17.1 must still pass).
  - _Requirements: 10.6, 10.8_

## Notes

- Every test sub-task is required. None is optional.
- Example tests are written, and seen to fail, before the code they test (2.1 before 2.2; 3.2 before 3.3; 4.1 before 4.2; 5.1 before 5.2; 7.1 before 7.2; 7.7 before 7.8; 8.1 before 8.2; 9.1 before 9.2; 10.1 before 10.2; 11.1 before 11.2; 11.3 before 11.4; 11.5 before 11.6; 11.7 before 11.8; 13.1 before 13.2; 13.4 before 13.5; 13.7 before 13.8; 14.1 before 14.2; 14.4 before 14.5; 16.1 before 16.2; 17.1 before 17.2). Property tests follow the task they check.
- Test files that no `*.test.ts` name runs by itself (`tests/timetable-writer.ts`, `tests/timetable-generators.ts`, `tests/reference-calculator.ts`, `tests/replay.ts`) are shared code, not tests.
- Files written by more than one task stand in different waves: `tests/trips-publish.test.ts` (11.1, 16.3), `src/timetable/search.ts` (7.2, 7.8), `src/page/trips.ts` (8.2, 9.2), `src/page/dom.ts` (11.4, 11.6, 11.8), `tests/package-scripts.test.ts` (13.7, 14.4), `package.json` (13.8, 14.5).
- The tests of Properties 1 to 4 run at least 1,000 cases; the others at least 100.
- No task runs `git commit` or `git push`, and none changes `.gitignore`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1"] },
    { "id": 1, "tasks": ["1.2", "2.2", "3.2", "4.1"] },
    { "id": 2, "tasks": ["3.3", "4.2", "5.1"] },
    { "id": 3, "tasks": ["5.2"] },
    { "id": 4, "tasks": ["5.3", "6.1"] },
    { "id": 5, "tasks": ["6.2"] },
    { "id": 6, "tasks": ["7.1"] },
    { "id": 7, "tasks": ["7.2"] },
    { "id": 8, "tasks": ["7.3", "7.4", "7.5", "7.6", "7.7"] },
    { "id": 9, "tasks": ["7.8"] },
    { "id": 10, "tasks": ["7.9", "8.1", "13.1"] },
    { "id": 11, "tasks": ["7.10", "8.2", "13.2"] },
    { "id": 12, "tasks": ["8.3", "9.1", "13.3", "13.4"] },
    { "id": 13, "tasks": ["9.2", "13.5"] },
    { "id": 14, "tasks": ["9.3", "10.1", "13.6", "13.7"] },
    { "id": 15, "tasks": ["10.2", "13.8"] },
    { "id": 16, "tasks": ["10.3", "11.1", "11.3", "14.1"] },
    { "id": 17, "tasks": ["11.2", "11.4", "11.5", "14.2"] },
    { "id": 18, "tasks": ["11.6", "14.3"] },
    { "id": 19, "tasks": ["11.7", "14.4"] },
    { "id": 20, "tasks": ["11.8", "14.5"] },
    { "id": 21, "tasks": ["11.9", "11.10", "11.11", "11.12", "15.1", "16.1", "16.3", "17.1"] },
    { "id": 22, "tasks": ["12.1", "16.2", "16.4", "17.2", "18.1"] },
    { "id": 23, "tasks": ["19.1"] },
    { "id": 24, "tasks": ["19.2"] },
    { "id": 25, "tasks": ["20"] },
    { "id": 26, "tasks": ["21"] },
    { "id": 27, "tasks": ["22"] },
    { "id": 28, "tasks": ["23"] }
  ]
}
```

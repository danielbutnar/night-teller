# Requirements Document

## Introduction

This spec covers the bus trip. It has three parts. The first reads a transit timetable in the common open format (GTFS) and searches it for the earliest trip from a postcode's centre to a branch, on foot or by bus, giving the stops, the route and the first departure. The second is the command `npm run trips`, which runs where the timetable file has been put in place, computes those trips and writes them to `data/derived/trips.json`. The third shows each trip on the plain screen, with a choice of on foot or by bus and of the minutes.

The dated notes at the top of `docs/research/acceptance.md` and `docs/research/tech.md` govern; both are reference only. The requirement sentence of `acceptance.md` that this spec uses is its sentence 7: WHEN "by bus" is chosen THE system SHALL offer only branches that the timetable reaches within the chosen minutes, and SHALL show the stops, the route and the first departure. It is Requirement 7 here. The four properties of `acceptance.md` that concern the trip become correctness properties in the design; Requirement 5 holds them as criteria so that the design has them to cite.

**Where the timetable is, and where it never goes.** The timetable file is in `data/timetables/rtcsnv/`. It is never committed and never published, because the agency's terms do not allow it to be passed on. No program of this spec downloads a timetable, and no script that does is written. If the file is not there, the System stops and says so.

**The page never reads the timetable.** The published site is built on GitHub, where the timetable file is not present. The page reads only `data/derived/trips.json`, which holds computed trips. Computed trips may be public, so that one file will be committed. The change to `.gitignore` that lets it in, and its commit once the trips are right, are made outside the tasks. This spec changes no `.gitignore`, and nothing else under `data/derived/` is ever committed.

**The demonstration path.** This spec serves steps 2, 3, 5, 8 and 9 of the demonstration path. It does not serve steps 7 to 9 as a block: step 7 is the printed sheet, which belongs to the designed screen. Step 5's sentence (none within 30 minutes, and the quickest) is the Smallest_Minutes sentence of Requirement 7. The manual walk through the Page that this spec's tasks record covers Postcode 89115 as well as Postcode 89169, so that step 5's sentence is seen, and its report names steps 2, 3 and 5.

**Out of scope, left to later specs:** the closed branches, and the designed screen (design, map, printable sheet). The headline of the demonstration path's step 5 belongs to the designed screen; this spec gives the plain sentence of its facts.

**Test set, measure and pass line.** The test set of every test of this spec is made-up timetables, made-up settings files, made-up trips files and made-up Answers, built in memory or under a temporary path, run by Vitest. No test of `npm test` reads the real Timetable_File. The measure is the result of the named tests, one or more for each acceptance criterion that a test can check. The pass line is that `npm test` passes with every one of those tests. The pull request's checks run `npm test` and `npm run build` in a clone that has no `data/timetables/`, and so check that both pass there. The Trip_Report of Requirement 11 reports and never gates.

**Decided for this spec.**
- The minutes that the user can choose are one list, 10, 20, 30 and 45, which serves on foot and by bus alike. The Page opens with by bus and 30 minutes chosen, because the demonstration path and the Trip_Report both use 30.
- The Reach_Box of `plain-screen` stays as it is and still decides which accounts are in reach. The choice of Mode and of minutes sits beside it and decides which of those accounts are offered.
- The one settings file is `data/trips-settings.json`. It holds a service day, first 2026-11-24, a time, first 10:00, and the reach in kilometres, first 10. The reach is the Page's first value and the one `npm run accept` uses.
- A journey that uses a bus ends with a walk from the last Ride to the branch (the Last_Walk). Walking all the way is always allowed.
- Each walk time is rounded up to the next whole second, in the search and in the Reference_Calculator alike; a walk time no more than a millionth of a second above a whole second counts as that second, so that rounding errors of the distance add no second. The Page shows minutes rounded up, and compares with the Chosen_Minutes in seconds.
- The reader of the zip file is the System's own code, with no new dependency.

**Status: not run.** Nothing of this spec has run in this repository. The research ran its own router once on one agency's timetable; none of its code is here.

**Amends `plain-screen`.** Requirement 6 of `plain-screen` allows no anchor element on the page. Requirement 9 here requires one link, to the agency's site. This is agreed. Requirement 9, criterion 9, makes the change to `plain-screen` Requirement 6, criteria 2 and 7, and to its test, part of this spec's tasks. A second amendment goes beside it: `account-terms` Requirement 7, criteria 1 and 5, also say that the built page holds no anchor element and no `href`, and the test named "account-terms Req 7.1, 7.2" in `tests/page-build.test.ts` checks that by scanning `index.html` and the built modules as text. Requirement 9, criterion 9, amends those two criteria and that test in the same way.

## Glossary

- **System**: the timetable reader, the search, the Trips_Command, the Trip_Report and the page's trip display of this spec. The design step gives the product its name.
- **Timetable_File**: the GTFS zip file in `data/timetables/rtcsnv/`, `google_transit.zip`, from the Regional Transportation Commission of Southern Nevada. Never committed, never published.
- **Timetable**: the content of a Timetable_File as the reader holds it: stops, routes, trips, stop times and the calendar.
- **GTFS_Files**: `stops.txt`, `routes.txt`, `trips.txt`, `stop_times.txt`, `calendar.txt` and `calendar_dates.txt` of a Timetable_File. `calendar.txt` and `calendar_dates.txt` may each be absent, but not both. The Feed_Info_File is not one of them, and the System does not need it.
- **Feed_Info_File**: `feed_info.txt` of a Timetable_File, where the Timetable_File has one.
- **Feed_Version**: the value of `feed_version` in the Feed_Info_File, as the Timetable_File gives it.
- **Trips_Record**: the part of the Trips_File that records what its Trips were computed for: the Service_Day, the Start_Time and the Reach from the Settings_File, and the Feed_Version or the statement that the Timetable gives no Feed_Version.
- **Day_And_Time**: the Service_Day and the Start_Time that the Trips_Record holds, shown together by the Page.
- **Default_Mode**: by bus, the Mode with which the Page opens.
- **Default_Minutes**: 30, the Chosen_Minutes with which the Page opens.
- **Settings_File**: `data/trips-settings.json`, the one file that holds the Service_Day, the Start_Time and the Reach.
- **Service_Day**: the calendar day on which the computed trips leave. First value: 2026-11-24 (a Tuesday). Written as `YYYY-MM-DD`.
- **Start_Time**: the time of day, on the Service_Day, at which each trip leaves its start. First value: 10:00. Written as `HH:MM`.
- **Reach**: the distance in kilometres within which accounts are in reach, as `postcode-answer` defines it. First value in the Settings_File: 10. A number greater than zero.
- **Reach_Box**: the box of the Page in which the user sets the reach in kilometres, as `plain-screen` defines it.
- **Reach of the Trips_Record**: the Reach that the Trips_Record holds.
- **Calendar_Day_Active**: a Service_Day on which the Timetable's own calendar runs at least one trip. A service runs on a day when `calendar.txt` runs it on that weekday within its start and end dates, unless `calendar_dates.txt` removes that day; `calendar_dates.txt` can also add a day.
- **Trips_Command**: the command `npm run trips`.
- **Trips_File**: `data/derived/trips.json`.
- **Centre**: the position that the Gazetteer_Copy gives for a Postcode, as defined in `postcode-answer`.
- **Answer**, **Listed_Account**, **Nearest_Office**, **Test_Postcodes**, **Gazetteer_Copy**, **Offices_Copy**: as defined in `postcode-answer`. The Reach and the Centre are defined there too.
- **Register**, **Accounts_Table**, **Trade_Names_Table**: as defined in `account-join`, which `postcode-answer` cites for them.
- **Trade_Names_Table**: the file `data/accounts/trade-names.csv`, as defined in `account-join`, read through the existing code of the join, because the Answer of `postcode-answer` reads it.
- **Served_Postcode**: a Postcode of the Gazetteer_Copy whose Centre lies within the Reach of at least one stop of the Timetable.
- **Branch**: the Nearest_Office of a Listed_Account.
- **Destination**: the point at which a Journey ends. For a Branch it is the Branch; in the Worked_Case it is the stop D.
- **Straight_Distance**: the great-circle distance in metres between two positions, with no factor applied, rounded to the nearest millimetre before any walk limit is compared with it and before any Walk_Time is computed from it, so that a stop or Destination lying on a limit, up to the error of the arithmetic or of a test's geometry, counts as on it.
- **Walk_Distance**: the Straight_Distance times 1.3.
- **Walk_Time**: the Walk_Distance divided by 1.25 metres a second, rounded up to the next whole second; a walk time no more than a millionth of a second above a whole second counts as that second, so that rounding errors of the distance add no second.
- **Start_Walk_Limit**: a walk from the start to a stop is allowed when the Straight_Distance is at most 1,000 metres.
- **Change_Walk_Limit**: a change on foot between two stops is allowed when the Straight_Distance is at most 300 metres and the change comes only after a ride.
- **Last_Walk**: the walk from the alighting stop of the last Ride of a Journey to its Destination. It is allowed when the Straight_Distance is at most 1,000 metres, and it follows a Ride directly. A Last_Walk of 0 metres is not a Leg.
- **Ride**: one stay on one trip of the Timetable, from a boarding stop to an alighting stop, on the Service_Day.
- **Leg**: one walk or one Ride of a Journey.
- **Journey**: a list of Legs from a start to a Destination, each Leg starting after the one before.
- **Walking_Journey**: the Journey that is one walk from the start to the Destination, whatever its length. It is always a Journey.
- **Arrival**: the time at which a Journey reaches its Destination.
- **Earliest_Arrival**: the smallest Arrival among all Journeys that the rules of Requirement 3 allow.
- **Trip**: the Journey that the System returns for one Postcode and one Branch, with its Legs, stops, routes and times. Where no Ride arrives earlier than walking, the Trip is the Walking_Journey.
- **First_Departure**: the departure time of the first Ride of a Trip, at its boarding stop.
- **Trip_Minutes**: the time from the Start_Time to the Arrival of a Trip, waits included, held in seconds and shown in minutes rounded up.
- **Route_Label**: the values of `route_short_name` and `route_long_name` of a route, as the Timetable gives them, joined by a space, where both are given; where `route_short_name` and `route_long_name` are the same, or one holds the other, the label shows that name once (the one that holds the other). *Amended 4 December 2026, after the Walk found the route's name shown twice in a Trip's label; tested in `tests/route-label.test.ts`.*
- **Headsign**: the value of `trip_headsign` of the trip of a Ride, as the Timetable gives it, where it gives one.
- **Reference_Calculator**: a second calculator of the earliest arrival at every stop, written apart from the search and sharing no code with it.
- **Replay**: the check of a Journey against the Timetable: each Ride is a trip of the Service_Day with those stops and times in that order, and each Leg starts after the one before.
- **Worked_Case**: the four stops A, B, N and D of Requirement 3, criterion 10.
- **Mode**: on foot or by bus, as the user chooses with the two Way_Buttons "On foot" and "On foot or by bus", the second chosen first, as visible buttons and not drop-downs (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 2).
- **Chosen_Minutes**: one of 15, 30 or 45, as the user chooses with the three Limit_Buttons, 30 chosen first; the same list for both Modes (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 2).
- **Count_Sentence**: the plain sentence above the list of accounts that says how many of the accounts in reach are within the Chosen_Minutes by the chosen Mode, and how many have no Trip computed here. Its words are `3 of the 5 low-cost accounts in reach are within 30 minutes by bus.` and, when some accounts in reach have no Trip, a second sentence `1 has no trip computed here.` or, for more than one, `2 have no trip computed here.` The numbers and the minutes are filled in from the data, and `on foot` replaces `by bus` when that Mode is chosen. Removed from the Page by the Headline (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 4); the No_Trip_Line stays.
- **Smallest_Minutes**: the smallest Trip_Minutes, shown rounded up, by the chosen Mode among the accounts in reach that have a Trip. Its sentence is `None is within 30 minutes by bus. The quickest takes 47 minutes.` with the Chosen_Minutes and the Smallest_Minutes filled in from the data, and `on foot` in place of `by bus` when that Mode is chosen. Removed from the Page by the Headline (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 4).
- **Walk_Offer_Words**: the words `No bus is faster.`, shown on an offered Branch whose Trip is the Walking_Journey.
- **No_Trips_Sentence**: one plain sentence, shown for a Postcode that has no Trip at all in the Trips_File, that names both conditions of the Trips_Command, with the Reach taken from the Trips_Record: `No trip is computed for this postcode: trips are computed only where a stop of the timetable lies within 10 km of the postcode's centre, and only to the low-cost accounts within 10 km.` Here 10 is the Reach of the Trips_Record.
- **Agency_Name**: the words `Regional Transportation Commission of Southern Nevada (RTC)`.
- **Agency_Link**: a link to `https://www.rtcsnv.com/`, whose visible text is plain text and which opens the agency's site as a page of its own and never in a frame.
- **Agency_Line**: the line `This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.`
- **Agency_Credit**: the Agency_Name, the Agency_Link and the Agency_Line, shown together.
- **Trip_Absent_Text**: a sentence that says that the trip is not shown here and that points to the README.
- **Unusable_Trips_File**: a Trips_File that cannot be read, that lacks its Trips_Record, or whose Trips_Record lacks the Service_Day, the Start_Time or the Reach.
- **README**: `README.md` at the project root.
- **Walk**: the manual walk through the Page on real data, with the Timetable_File in place and the Trips_File computed from it, for the Postcodes 89169 and 89115, each with the Reach 10, by bus and on foot, at 30 minutes, recorded as a report and a screenshot under `docs/kiro/evidence/` that name no bank.
- **Hand_Check**: the check made in a browser, outside Kiro and its tests, through the Dev_Server, for the Postcodes 89169 and 89115, each with the Reach 10, by bus and on foot, at 30 minutes. It finds that the Page shows each trip as `data/derived/trips.json` holds it (the stops, the route, the headsign, the times, and the day and the time), the counts, the agency's credit and its one link. It does not read the agency's website: the agreement of the trips with the timetable is the Trip_Report's replay. It is recorded outside the code.
- **Trip_Report**: the part of `npm run accept` for this spec, in `tests/acceptance/bus-reach/`, that reports and never fails the run.
- **Page**: the plain page of `plain-screen`, with the trip display of this spec.
- **Dev_Server**: `scripts/dev-server.mjs`, the local server of the Page, whose list of served files is `SERVED`.
- **Pages_Workflow**: `.github/workflows/pages.yml`, which assembles the Site_Folder and publishes it.
- **Site_Folder**: the folder `_site` that the Pages_Workflow assembles and publishes.

## Requirements

### Requirement 1: Read a timetable in the common open format

**User Story:** As a maintainer, I want the System to read the transit timetable file, so that trips come from the agency's own times.

**Source:** the brief of this spec (a reader of a transit timetable in the common open format; the file is in `data/timetables/rtcsnv/`; never download one; if the file is not there, stop and say so). `docs/research/tech.md`, "The outside technologies" (public transit timetables in the common open format). The answers to the open points of the requirements (the reader of the zip file).

#### Acceptance Criteria

1. WHEN the Timetable_File is present, THE System SHALL read the GTFS_Files from it into a Timetable.
2. IF the Timetable_File is not in `data/timetables/rtcsnv/`, THEN THE System SHALL stop and say that the timetable file is not there, and SHALL compute no trip.
3. THE System SHALL NOT download a timetable, and no program of this spec SHALL make a network request.
4. IF a GTFS_File that the System needs is missing from the Timetable_File, or its content cannot be read, THEN THE System SHALL stop and name that file, and SHALL compute no trip. A Timetable_File that has neither `calendar.txt` nor `calendar_dates.txt` is such a case, and the System SHALL name both files.
5. WHEN a stop time of the Timetable is later than 24:00:00, THE System SHALL read it as a time on the day after the Service_Day.
6. THE System SHALL keep no row, stop, trip or time of the Timetable in any file, except the computed trips of the Trips_File.
7. THE System SHALL read the zip file with its own code and no added dependency, by reading the zip's central directory and inflating each entry with `node:zlib`, for entries that are stored and for entries that are deflated.
8. FOR ALL made-up Timetables, writing the Timetable as GTFS_Files, with a writer that belongs to the tests, and reading it with the System SHALL give an equivalent Timetable (round-trip property).
9. THE test suite SHALL test criteria 1, 2, 4, 5 and 7 with made-up zip files built under a temporary path by a writer that uses `node:zlib`, including one with no `stop_times.txt`, one with an unreadable `calendar.txt`, one with neither calendar file, one with `calendar_dates.txt` only, one with a stop time of 25:10:00, and one with entries stored and one with entries deflated.
10. THE test suite SHALL test criterion 3 by searching the source files of this spec for any use of the network, and SHALL find none.

### Requirement 2: Take the service day, the time and the reach from one settings file

**User Story:** As a maintainer, I want one settings file for the day, the time and the reach, so that every trip leaves on the same day at the same time and is computed for the same reach.

**Source:** the brief of this spec (the service day and the time named in one settings file, to start with Tuesday 24 November 2026 at 10:00; if that day is not in the timetable's calendar, stop and say so; do not pick another day). The answers to the open points (the reach in the settings file; the checks of the file; the calendar rule). Decided for this spec: the file is `data/trips-settings.json`.

#### Acceptance Criteria

1. THE System SHALL take the Service_Day, the Start_Time and the Reach of every Trip from the Settings_File and from nowhere else.
2. THE Settings_File SHALL hold the Service_Day 2026-11-24, the Start_Time 10:00 and the Reach 10 as its first values.
3. IF the Settings_File is missing, is not valid JSON, holds a Service_Day that is not of the form `YYYY-MM-DD`, holds a Start_Time that is not of the form `HH:MM`, or holds a Reach that is not a number greater than zero, THEN THE Trips_Command SHALL stop, say what is wrong and name the Settings_File, SHALL compute no trip, and SHALL leave the Trips_File as it was.
4. IF the Service_Day is not a Calendar_Day_Active, THEN THE System SHALL stop and say that the Service_Day is not in the Timetable's calendar, and SHALL compute no trip.
5. THE System SHALL NOT choose another day when the Service_Day is not a Calendar_Day_Active.
6. WHEN the Settings_File names a Service_Day that is a Calendar_Day_Active, THE System SHALL compute every Trip for that day and that time.
7. THE System SHALL decide a Calendar_Day_Active by the rule of the Glossary: `calendar.txt` runs a service on its weekday within its dates, `calendar_dates.txt` removes a day, and `calendar_dates.txt` adds a day.
8. THE test suite SHALL test criteria 1, 4, 5 and 6 with a made-up Timetable whose calendar runs on 2026-11-24 and not on 2026-11-25, and a made-up Settings_File for each day, and SHALL test that no Trip is computed for the second.
9. THE test suite SHALL test criterion 2 by reading the Settings_File of the repository and finding the three first values.
10. THE test suite SHALL test criterion 3 with a made-up Settings_File for each fault (missing, not valid JSON, a day such as `24/11/2026`, a time such as `10.00`, a Reach of 0, a Reach below 0 and a Reach that is text), and SHALL find that the message names the file and that a made-up Trips_File is unchanged.
11. THE test suite SHALL test criterion 7 with made-up calendars: a weekday inside and outside the dates, a day removed by `calendar_dates.txt`, a day added by it, a Timetable with only `calendar.txt` and a Timetable with only `calendar_dates.txt`.

### Requirement 3: Find the earliest arrival, on foot or by bus

**User Story:** As a caseworker, I want the earliest trip from the postcode to a branch, so that "by bus within thirty minutes" is a fact.

**Source:** the brief of this spec (the search for the earliest trip from a postcode's centre to a branch, on foot or by bus; walks are the straight line times 1.3 at 1.25 metres a second; the walk limits; walking all the way is always an answer; the worked case). The answers to the open points (the last walk; rounding). `docs/research/tech.md`, "Join and trip" (walking distance is the straight line times 1.3, no street map; an earliest-arrival search over the timetable).

#### Acceptance Criteria

1. WHEN a Trip is requested for a start, a Destination, a Service_Day and a Start_Time, THE System SHALL return the Journey whose Arrival is the Earliest_Arrival at the Destination.
2. THE System SHALL compute each Walk_Time as the Straight_Distance times 1.3, divided by 1.25 metres a second and rounded up to the next whole second (a walk time no more than a millionth of a second above a whole second counts as that second, so that rounding errors of the distance add no second), with no street map. Every Straight_Distance is rounded to the nearest millimetre before any walk limit is compared with it and before any Walk_Time is computed from it, so that a stop or Destination lying on a limit, up to the error of the arithmetic or of a test's geometry, counts as on it.
3. THE System SHALL allow a walk from the start to a stop only where the Straight_Distance is at most 1,000 metres.
4. THE System SHALL allow a change on foot between two stops only where the Straight_Distance is at most 300 metres and the change directly follows a Ride.
5. THE System SHALL NOT allow a change on foot after a walk from the start.
6. THE System SHALL allow a Ride to board at a stop only when the rider is at that stop no later than the departure time of the trip at that stop, and only on a trip of the Service_Day.
7. THE System SHALL treat a Walking_Journey as a Journey for every Destination, whatever the Straight_Distance.
8. THE System SHALL NOT count a walk from the start to a stop as an Arrival that rules out the Rides that board at that stop or at a stop reached by a Ride.
9. THE System SHALL end a Journey that holds a Ride with a Last_Walk from the alighting stop of its last Ride to the Destination, and SHALL allow it only where the Straight_Distance is at most 1,000 metres.
10. WHERE a Journey holds a Last_Walk, THE System SHALL NOT allow that Last_Walk after a walk, and SHALL allow it only directly after a Ride; a Journey that holds no Last_Walk is not bound by this criterion.
11. FOR ALL made-up Timetables, starts and Destinations, the Arrival of the Journey that the System returns SHALL be the Earliest_Arrival among the Journeys that criteria 2 to 10 allow (model property, with the Reference_Calculator of Requirement 5 as the model).
12. WHEN the Worked_Case is run, with the start, the stop A 50 metres from the start, the stop B 950 metres out, the stop N 250 metres past B (1,200 metres out), and the Destination D 6 kilometres out, all on one line, bus 1 leaving A at 10:01 and reaching B at 10:20, and bus 2 leaving N at 10:30 and reaching D at 10:40, with the start at 10:00, THE System SHALL return the Walking_Journey with Arrival 11:44:00 as the walking-all-the-way Arrival, the walk to B with Arrival 10:16:28, and, as the Earliest_Arrival at D, the Journey of Arrival 10:40:00 made of: a walk to A, bus 1 from A to B, a walk from B to N, and bus 2 from N to D, with a Last_Walk of 0 metres, which is not a Leg, because D is a stop.
13. THE test suite SHALL hold the Worked_Case as an example test, with the Timetable and the positions built from made-up values, and SHALL find in it the three Arrivals and the four Legs of criterion 12.
14. THE test suite SHALL test, in the Worked_Case, that the walk from the start to N is refused (1,200 metres, above 1,000), that the walk from B to N after the walk from the start is refused, and that the same walk from B to N after bus 1 is allowed (250 metres, within 300).
15. THE test suite SHALL test criteria 2, 9 and 10 with made-up cases: a walk whose exact time is not a whole second and whose Walk_Time is the next whole second up; a Branch 1,000 metres from the alighting stop of a Ride, which is reached; a Branch 1,001 metres from every alighting stop, which is reached only by walking; and a Last_Walk that would follow a walk, which is refused.
16. THE generators of the property tests SHALL be able to produce cases of the shape of the Worked_Case: stops on one line from the start, a stop reached on foot earlier than a bus reaches it, where only the bus's arrival allows the change on foot that follows, a stop too far to walk to first and within 300 metres of an alighting stop, and a destination too far to walk to within the Chosen_Minutes.
17. THE generators of the property tests SHALL produce on purpose: an empty Timetable, a Timetable of one trip, a stop at exactly 1,000 metres, a stop at exactly 300 metres from an alighting stop, a Destination at exactly 1,000 metres from an alighting stop, a rider at a stop at exactly the departure time, and a trip with a stop time later than 24:00:00.

### Requirement 4: Return each trip with its stops, its route and its times

**User Story:** As a caseworker, I want the trip with its stops, route, direction and times, so that I can tell a person where to board, which way the bus goes and when.

**Source:** the brief of this spec (the stops, the route and the first departure; each trip is written with its stops, its route and its times). The answers to the open points (the headsign; the times of a walk; the minutes from the start time, waits included).

#### Acceptance Criteria

1. WHEN the System returns a Trip, THE System SHALL give for each Leg its kind (walk or Ride), its start and end times, and, for each Ride, the boarding stop, the alighting stop, the departure time at the boarding stop, the arrival time at the alighting stop and the Route_Label.
2. WHEN a Trip holds at least one Ride, THE System SHALL give the First_Departure as the departure time of its first Ride.
3. WHEN a Trip holds no Ride, THE System SHALL give no First_Departure.
4. THE System SHALL give each stop by the name that the Timetable gives it.
5. THE System SHALL give each time as the Timetable gives it for a Ride, and, for a walk, as the time at which the walk starts plus its Walk_Time, and SHALL compute no time that it does not derive from those. A walk SHALL start at the end time of the Leg before it, or at the Start_Time for the first walk, with no gap before a walk; a wait occurs only before the boarding of a Ride.
6. WHERE the Timetable gives a Headsign for the trip of a Ride, THE System SHALL give the Headsign with that Ride.
7. THE System SHALL give the Trip_Minutes of a Trip as the time from the Start_Time to its Arrival, waits included, in whole seconds.
8. THE test suite SHALL test criteria 1 to 7 on the Worked_Case and on a Timetable of one trip and one route, with made-up names that differ for every stop and route, with a Headsign on one trip and none on another, and with a wait between two Rides.

### Requirement 5: Hold the four properties of the trip

**User Story:** As a maintainer, I want the four properties of the trip held by tests, so that the search is checked by more than examples.

**Source:** the brief of this spec (every property of `acceptance.md` that concerns the trip becomes a correctness property in the design). `docs/research/acceptance.md`, "Properties a property-based test could hold the build to". The answers to the open points (the walk property in the form of `acceptance.md`).

#### Acceptance Criteria

1. FOR ALL made-up Timetables, starts and stops, adding a bus to the Timetable SHALL NOT make the Earliest_Arrival at any stop or at the Destination later (monotonicity property).
2. FOR ALL made-up Timetables, starts and Destinations, every Journey that the System returns SHALL replay against the Timetable (Replay property).
3. FOR ALL made-up Timetables, starts and stops, the Reference_Calculator SHALL give the same Earliest_Arrival at every stop as the System (model property).
4. FOR ALL made-up Timetables, starts and Destinations, the Arrival of the Journey that the System returns SHALL be no later than the Arrival of the Walking_Journey (walk property, bound).
5. FOR ALL made-up Timetables, starts and Destinations, IF the Arrival of the Walking_Journey is no later than the Arrival of every other Journey, THEN THE System SHALL return the Walking_Journey (walk property, tie).
6. THE Reference_Calculator SHALL share no code with the search, SHALL round each Walk_Time up to the next whole second as the search does, and SHALL be written in a file of its own under `tests/`.
7. THE test suite SHALL run each property of criteria 1 to 5 on at least 1,000 generated cases, with generators that satisfy criteria 16 and 17 of Requirement 3, and SHALL report the smallest counterexample on a failure.

### Requirement 6: Compute the trips and write the trips file

**User Story:** As a maintainer, I want one command that computes the trips where the timetable file has been put in place, so that the published page needs no timetable.

**Source:** the brief of this spec (the command `npm run trips`; for each postcode area that has an account in reach, and each branch the answer lists for it, the earliest trip that leaves on the service day and at the time named in the settings file; each trip is written with its stops, its route and its times; the output goes to `data/derived/trips.json`). The answers to the open points (the reach; which postcodes).

#### Acceptance Criteria

1. WHEN the Trips_Command runs, THE System SHALL read the Timetable_File, the Settings_File, the Gazetteer_Copy, the Offices_Copy, the Register, the Accounts_Table and the Trade_Names_Table, the last through the existing code of the join.
2. WHEN the Trips_Command has read its files, THE System SHALL compute the Answer of `postcode-answer`, at the Reach of the Settings_File, for every Served_Postcode.
3. WHEN the Trips_Command has an Answer for a Served_Postcode, THE System SHALL compute, for each Branch that the Answer lists at that Reach, the Trip that leaves the Centre at the Start_Time of the Service_Day, and the Walking_Journey to that Branch.
4. THE System SHALL compute no Trip for a Postcode of the Gazetteer_Copy that is not a Served_Postcode.
5. WHEN the Trips_Command has computed its Trips, THE System SHALL write them to the Trips_File, each Trip with its Postcode, its Branch, its Legs, its stops, its Route_Labels, its Headsigns where given and its times, together with its Walking_Journey and the Trips_Record of Requirement 13. Each Ride also carries `boardingPosition` and `alightingPosition`, each a latitude and a longitude taken from the Timetable's own stop records for its boarding and alighting stops (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 5). No Trip is computed differently because of them.
6. IF the Timetable_File is not there, or the Settings_File is faulty (Requirement 2, criterion 3), or the Service_Day is not a Calendar_Day_Active, THEN THE Trips_Command SHALL stop as Requirements 1 and 2 say and SHALL NOT write or change the Trips_File.
7. THE Trips_Command SHALL write no file under `data/derived/` other than the Trips_File.
8. FOR ALL made-up sets of Trips, writing them to the Trips_File format and reading the file back SHALL give an equivalent set of Trips (round-trip property), the `boardingPosition` and `alightingPosition` of every Ride included (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 5).
9. THE test suite SHALL test criteria 1 to 7 with made-up Timetable files, made-up cache files and a temporary output path, including a Postcode within the Reach of a stop, a Postcode at a distance above the Reach from every stop, and a Branch that the Answer lists at the Reach and one it does not, and a made-up account tied to its Branch only through a trade name, whose Trip SHALL be found, and SHALL derive the expected Trips by the Reference_Calculator and not from the System's own output.
10. THE reader of the Trips_File SHALL require `boardingPosition` and `alightingPosition`, each a latitude and a longitude that are finite numbers, on every Ride of every Trip and every Walking_Journey, and SHALL refuse a Ride without them as malformed, so that a Trips_File written before this amendment is an Unusable_Trips_File and is treated as absent (Requirement 8, criterion 4). THE test suite SHALL test this with an example test of a Ride without either position and a property test (criterion 8) over the two positions (added 4 December 2026 by the spec `designed-screen`, Requirement 22, criteria 5 and 14).

### Requirement 7: Offer, on the page, only the branches the trips reach within the chosen minutes

**User Story:** As a caseworker, I want to choose on foot or by bus and the minutes, so that I see only the branches a person can reach.

**Source:** `docs/research/acceptance.md`, requirement 7 (WHEN "by bus" is chosen THE system SHALL offer only branches that the timetable reaches within the chosen minutes, and SHALL show the stops, the route and the first departure). The brief of this spec (show that trip on the plain screen, with a choice of on foot or by bus and of the minutes). The answers to the open points (the defaults; the Reach_Box; the walk as an offer; the counts; the sentences). Decided for this spec: the minutes are 10, 20, 30 and 45, for both Modes.

#### Acceptance Criteria

1. THE Page SHALL offer a choice of the Mode by the two Way_Buttons "On foot" and "On foot or by bus", and a choice of the Chosen_Minutes among 15, 30 and 45 by the three Limit_Buttons, each as a visible button and not a drop-down, under a text label that a screen reader can read (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 2).
2. WHEN the Page opens, THE Page SHALL have the Default_Mode, "On foot or by bus", and the Default_Minutes, 30, chosen (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 2).
3. THE Page SHALL offer the same three Chosen_Minutes, 15, 30 and 45, whether the user has chosen "On foot" or "On foot or by bus" (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 2).
4. THE Reach_Box SHALL keep deciding which accounts are in reach, and THE choice of Mode and of Chosen_Minutes SHALL decide which of those accounts the Page offers.
5. WHEN the user chooses "On foot or by bus", THE Page SHALL count as within reach, and offer, only the Branches whose Trip in the Trips_File has a Trip_Minutes no larger than the Chosen_Minutes, compared in seconds. A Branch whose Trip is larger stays in the list, in grey, with its minutes struck through, and can be opened in the state "open and out of reach" of `ui.md`; it is never counted as within reach and never lit (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 3).
6. WHEN the user chooses "On foot", THE Page SHALL count as within reach, and offer, only the Branches whose Walking_Journey in the Trips_File has a Trip_Minutes no larger than the Chosen_Minutes, compared in seconds; a Branch whose Walking_Journey is larger stays in the list as criterion 5 says. "Offered" means counted in the Headline as within reach, and a row out of reach never is (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 3).
7. WHEN the user chooses by bus and the Trip of an offered Branch is the Walking_Journey, THE Page SHALL offer that Branch as a walk, SHALL show the Walk_Offer_Words `No bus is faster.` with it, and SHALL show no First_Departure for it.
8. WHEN the Page shows a Trip for a Branch, THE Page SHALL show it as steps in the open account: its stops, its Route_Labels, the Headsign of each Ride where the Trips_File holds one and, where the Trip holds a Ride, its First_Departure (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 4).
9. THE Page SHALL take every time, stop and route that it shows from the Trips_File, and SHALL compute no time, stop or route itself, except the rounding of seconds up to minutes for display, the counts of the Headline, and exactly one more computation: the grading of `designed-screen` Requirement 10, which only lights the Picture and is never shown as a time, never put in a label and never used to decide which rows are within reach. Every clock time that the Page shows is `HH:MM`. A time at which a person leaves or boards (the start of a walk, the departure of a Ride, the First_Departure) is rounded down to the minute, so that the Page never tells anyone to come later than the bus; a time of arrival (the end of a walk, the arrival of a Ride) is rounded up to the minute. The Trip_Minutes are still shown rounded up. *Amended 4 December 2026, after the Walk found the First_Departure shown with seconds, as in 10:12:21; this replaces the rule that allowed only rounding seconds up. Tested in `tests/trips-clock.test.ts`: a departure at 10:12:21 is shown as 10:12 and an arrival at 10:40:01 as 10:41.* *Amended 4 December 2026, after the page showed a walk after a ride starting one minute before the ride's arrival: a walk that follows a Ride is not a time to leave by, so its start is shown as the Ride's arrival, rounded up, the same minute; a walk from the start keeps the rule for leaving, rounded down. Tested in `tests/trips-clock.test.ts`: a Ride arriving at 10:20:30 and the walk after it are both shown at 10:21.* (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 7).
10. WHEN the Page shows a list of accounts, THE Page SHALL show above it the Headline of `designed-screen` Requirement 3, in the three forms of `ui.md`, with the number of accounts in reach that are within the Chosen_Minutes by the chosen Mode, and under it the No_Trip_Line, `1 has no trip computed here.` or `2 have no trip computed here.`, whenever some accounts in reach have no Trip, for example when the Reach_Box is set above the Reach of the Trips_Record (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 4).
11. The Headline takes the place of the Count_Sentence and of the Smallest_Minutes sentence. Those two sentences and their tests are removed, with this note that the Headline replaces them, and the Page no longer shows either (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 4).
12. THE Page SHALL NOT count a Branch that has no Trip in the Trips_File as within the Chosen_Minutes, and SHALL NOT say that it is out of reach.
13. IF a Postcode has no Trip at all in the Trips_File, THEN THE Page SHALL show the Answer as `plain-screen` gives it, with the No_Trips_Sentence in the words of the Glossary, its Reach taken from the Trips_Record.
14. THE Page SHALL read the Trips_File from its own origin and SHALL read no GTFS_File and no Timetable_File.
15. THE Page SHALL show no Trip for a Branch that the Trips_File does not hold.
16. THE test suite SHALL test criteria 1 to 15 on the Page's modules with a made-up document and a made-up Trips_File, whose Trip_Minutes include 15, 30 and 45 exactly and one second more than each, without a browser and without a network call, and SHALL find the Default_Mode and the Default_Minutes chosen on opening and the same three values offered in each Mode (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 8).
17. THE test suite SHALL test criteria 7, 10, 12 and 13 with a made-up Trips_File that holds a Branch whose Trip is a walk, a Branch with no Trip, a Postcode with no Trip, a Branch out of reach shown in grey, and a Reach_Box value above the Reach of the Trips_Record, and SHALL derive each expected count from the made-up input by a separate calculation (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 8).
18. WHILE the Reach_Box value is at or below the Reach of the Trips_Record, THE Page SHALL count no account in reach as having no Trip computed here, because every account in reach then has its Trip in the Trips_File. WHILE the Reach_Box value is above the Reach of the Trips_Record, THE Page SHALL use the Trips it holds, and SHALL count each account in reach beyond that Reach only in the No_Trip_Line, and SHALL say nothing more about it (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 4).
19. THE test suite SHALL test criterion 10 by finding the exact words of the three forms of the Headline and of the No_Trip_Line for each Mode, with a made-up Trips_File, for one account with no Trip and for two, SHALL find no Count_Sentence and no Smallest_Minutes sentence, and SHALL test criterion 7 by finding the exact words `No bus is faster.` (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 8).
20. THE test suite SHALL test criterion 13 by finding the exact words of the No_Trips_Sentence, with the Reach of a made-up Trips_Record that is not 10.
21. THE test suite SHALL test criterion 18 with a Reach_Box value below the Reach of the Trips_Record, for which no account is counted as having no Trip, and with one above it, for which the accounts beyond that Reach are counted in the No_Trip_Line (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 8).

### Requirement 8: Say that the trip is not shown when the trips file is absent

**User Story:** As a visitor to the published page, I want a plain sentence when no trips are held, so that a missing trip is not read as "no bus".

**Source:** the brief of this spec (where the file is absent, the page says that the trip is not shown here and points to the README).

#### Acceptance Criteria

1. IF the Trips_File is absent or unusable, THEN THE Page SHALL show the Trip_Absent_Text.
2. IF the Trips_File is absent or unusable, THEN THE Page SHALL show no Trip, and SHALL NOT say that no bus or no branch is in reach.
3. IF the Trips_File is absent or unusable, THEN THE Page SHALL keep showing the rest of the Answer as `plain-screen` gives it.
4. THE Page SHALL treat a Trips_File that cannot be read, that lacks its Trips_Record, or whose Trips_Record lacks the Service_Day, the Start_Time or the Reach, as an Unusable_Trips_File, and SHALL treat an Unusable_Trips_File as an absent Trips_File.
5. THE test suite SHALL test criteria 1 to 3 with a made-up loader whose answer for the Trips_File is a refusal, and with a made-up loader whose answer is an empty file.
6. THE test suite SHALL test criteria 1 to 4 with a made-up Trips_File that is not valid JSON, one that has Trips and no Trips_Record, one whose Trips_Record has no Service_Day, one whose Trips_Record has no Start_Time, and one whose Trips_Record has the Service_Day and the Start_Time but no Reach, and SHALL find in each case the Trip_Absent_Text, no Trip, no Agency_Link, and the rest of the Answer as `plain-screen` gives it.

### Requirement 9: Show the agency's credit wherever a trip is shown

**User Story:** As a maintainer, I want the agency named and the unofficial line shown with every trip, so that the page claims no tie to the agency.

**Source:** the brief of this spec (wherever the page shows a trip, it shows the agency's name in plain text with no logo, a plain text link to `https://www.rtcsnv.com/` that opens the agency's site as a page of its own and never in a frame, and the line word for word; a test fails when the built page shows a trip without them). The answers to the open points (the one anchor element; the change to `plain-screen`).

#### Acceptance Criteria

1. WHEN the Page shows a Trip, THE Page SHALL show the Agency_Credit with it, wherever it shows: in the open account, in the small print and on the Sheet (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 9).
2. THE Page SHALL show the Agency_Name as plain text and SHALL show no logo or image of the agency.
3. THE Page SHALL show the Agency_Link with the address `https://www.rtcsnv.com/`, and SHALL show the Agency_Link as the one anchor element of the Page. Besides the Agency_Link, the Page may hold the two Google Maps addresses that the Maps_Links_Module of `designed-screen` builds when a Maps_Button is pressed, each opened in a new tab from a button, in no anchor element and in no other place, and no other address (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 9).
4. THE Agency_Link SHALL open the agency's site as a page of its own, and THE Page SHALL hold no frame.
5. THE Page SHALL show the Agency_Line word for word.
6. WHEN the Page shows no Trip, THE Page SHALL NOT show the Agency_Link.
7. THE test suite SHALL fail when the built Page shows a Trip without the Agency_Name, without the Agency_Link or without the Agency_Line, and SHALL test this for a Page that shows one Trip and for a Page that shows five.
8. THE test suite SHALL test criteria 2 to 6 on the built Page's output, and SHALL search it for images, frames and anchor elements other than the Agency_Link.
9. WHEN the tasks of this spec are carried out, THE System SHALL change Requirement 6, criteria 2 and 7, of `plain-screen`, and the test of `plain-screen` that checks them, to allow the Agency_Link as the one anchor element and no other, and SHALL add to the requirements of `plain-screen` a dated note that names this spec, and SHALL complete these changes within the tasks of this spec before this spec is considered done.
10. WHEN the tasks of this spec are carried out, THE System SHALL change Requirement 7, criteria 1 and 5, of `account-terms` in task 1.1's work, to allow the Agency_Link as the one anchor element and the one `href` of the built page and no other, and SHALL add to the requirements of `account-terms` a dated note that names this spec; and SHALL change the test named "account-terms Req 7.1, 7.2" in `tests/page-build.test.ts`, in task 1.2's work, to allow the Agency_Link in the text of `index.html` and of the built modules and no other anchor element and no other `href`, and SHALL complete these changes before this spec is considered done.
11. WHEN the tasks of this spec are carried out, THE System SHALL read `tests/page-render-rule.property.test.ts` and SHALL change it only if it searches more than the rule's own element for an anchor or an `href`.

### Requirement 10: Say in the README what the app does when this spec ends

**User Story:** As a reader of the repository, I want the README to say what the app does, so that nobody reads a claim the app does not meet.

**Source:** the brief of this spec (the README's parts "What it does today", "Not built yet", "How to run it" with `npm run trips`, and "Sources and credits" with the agency's credit and the Agency_Line change in this spec, so that they say what the app does when it ends).

#### Acceptance Criteria

1. THE README SHALL hold the four parts "What it does today", "Not built yet", "How to run it" and "Sources and credits".
2. THE part "What it does today" SHALL say what the app does when this spec ends, including the trip on the page and the choice of Mode and minutes.
3. THE part "Not built yet" SHALL say what the app does not do when this spec ends, including the closed branches and the designed screen. *Amended 4 December 2026 by the specs `closed-branches` (Requirement 14, criterion 3) and `designed-screen`: the closed branches and the designed screen are built, and neither stands under "Not built yet" any longer. The part says what the app still does not do, in the words that those two specs give.*
4. THE part "How to run it" SHALL name `npm run trips`, say that it needs the Timetable_File in place where it runs, and say that the Timetable_File is never committed.
5. THE part "Sources and credits" SHALL hold the Agency_Name and the Agency_Line.
6. THE README SHALL say "not run" of each of these parts of this spec until it has been seen working in this repository on real data: the trips computed by `npm run trips`, the trip on the page by bus and on foot, the agency's credit, and the Trip_Report. Each SHALL carry a marker of its own next to its description, with no single blanket statement in its place. The closed branches and the designed screen are not parts of this spec and SHALL stay under "Not built yet", as criterion 3 says. *Amended 4 December 2026 by the specs `closed-branches` and `designed-screen`: they no longer stand under "Not built yet", as criterion 3 now says; the markers of the designed screen's parts are those of `designed-screen` Requirement 21, criterion 4, and none is marked "run" until its Walk is done.*
7. THE test suite SHALL test criteria 1, 4 and 5 by reading the README and finding the four headings, the text `npm run trips`, the Agency_Name and the Agency_Line, and criterion 6 by finding, next to each of the four parts that criterion 6 names, a marker of its own that reads either "not run" or "run" with a date, with no single blanket statement in its place, and the closed branches and the designed screen not under "Not built yet" (amended 4 December 2026 by the specs `closed-branches` and `designed-screen`, as criterion 3 says); a part SHALL carry "run" only after the last task of the tasks has set it from the records, as criterion 8 describes.
8. THE README SHALL keep "not run" beside the trip on the page and beside the Agency_Credit until both the Walk and the Hand_Check are recorded, and SHALL keep "not run" beside the trips computed and beside the Trip_Report until the output of `npm run trips` and of `npm run accept` on real data is recorded. These records, and not a test of `npm test`, SHALL check this criterion, as the `account-terms` spec checked its status texts. WHEN the Walk's report, the Hand_Check's record and the outputs of `npm run trips` and of `npm run accept` on real data are recorded in `docs/kiro/log.md`, THE last task of the tasks (the one after the task that runs `npm run accept`) SHALL change the README's "not run" marker of each part that those records cover to "run", with the date, and SHALL leave every other marker as it is, as `account-terms` changed its status texts after its Walk and Hand_Check.

### Requirement 11: Report the trips of the thirty postcodes without gating the run

**User Story:** As a maintainer, I want the acceptance command to print what the trips reach, so that I can see it without it failing the run.

**Source:** the brief of this spec (a reporting part for this spec, in `tests/acceptance/bus-reach/`, that never fails the run: for the thirty Nevada test postcodes it prints the pairs of postcode and account within thirty minutes on foot or by bus, and how many of the trips replay against the timetable; it prints no figure of the research). The answers to the open points (the report reads the Trips_File and computes no trip; it writes no file). The testing steering (with no timetable file, the acceptance command says `trip not run: no timetable file` and reports nothing for it; each figure is printed with the dates the sources were read).

#### Acceptance Criteria

1. WHEN `npm run accept` runs and the Timetable_File is present, THE Trip_Report SHALL read the Trips_File, SHALL compute no Trip itself, and SHALL print, for the Test_Postcodes of `docs/research/postcodes-nevada.json`, the number of pairs of a Postcode and a Listed_Account whose Trip_Minutes is at most 30 on foot or by bus.
2. WHEN `npm run accept` runs and the Timetable_File is present, THE Trip_Report SHALL replay each Trip of the Test_Postcodes against the Timetable, and SHALL print how many of the Trips replay, out of the number of Trips.
3. WHEN a Test_Postcode has no Trip in the Trips_File, THE Trip_Report SHALL count no pair for it, and SHALL print how many Test_Postcodes have no Trip.
4. IF the Trips_Record differs from the Settings_File in the Service_Day, the Start_Time or the Reach, or differs from the Timetable in place in the Feed_Version, THEN THE Trip_Report SHALL say which differs and SHALL count nothing. A Trips_Record that states that the Timetable gives no Feed_Version, with a Timetable in place that gives none, SHALL count as the same Feed_Version, and the Service_Day, the Start_Time and the Reach SHALL still have to match.
5. IF the Timetable_File is not there, THEN THE Trip_Report SHALL print `trip not run: no timetable file` and SHALL report nothing else for the trip.
6. THE Trip_Report SHALL NOT fail the run, and SHALL NOT change the exit status of `npm run accept`, whatever it counts.
7. THE Trip_Report SHALL print each figure with the dates that the sources were read, and SHALL print no figure of the research.
8. THE Trip_Report SHALL print its figures and SHALL write no file, and the `accept-result.json` of the acceptance command SHALL stay out of git.
9. THE test suite SHALL test criteria 1 to 8 with made-up files under a temporary path, including one run with no Timetable_File, one run in which a Trip fails to replay, one run with a Test_Postcode that has no Trip, one run for each difference of criterion 4, and one run with no Feed_Version in the Trips_Record and none in the Timetable in place, which SHALL count, and SHALL derive the expected counts from the made-up inputs by a separate calculation.

### Requirement 12: Keep the timetable out of every committed file and out of every test run

**User Story:** As a maintainer, I want no timetable data in the repository and the tests to pass without the file, so that the agency's terms hold and any clone can test.

**Source:** the brief of this spec (no row, stop, trip or time copied from the timetable goes into any committed file other than `data/derived/trips.json`: every test uses a made-up timetable; `npm test` and `npm run build` pass in a clone that has no `data/timetables/`; a test that needs the file is skipped there, with a reason that says so). The answers to the open points (no test reads the real file; the pull request's checks).

#### Acceptance Criteria

1. THE System SHALL hold no row, stop, trip or time copied from the Timetable in any committed file other than the Trips_File.
2. THE test suite SHALL build every Timetable that it reads from made-up values, in memory or under a temporary path.
3. WHEN `npm test` runs in a clone that has no `data/timetables/`, THE test suite SHALL pass.
4. WHEN `npm run build` runs in a clone that has no `data/timetables/`, THE build SHALL pass.
5. WHERE a test of a later spec needs the Timetable_File and the file is not present, THE test suite SHALL skip that test with a reason that says that the timetable file is not present.
6. THE checks of the pull request, in `.github/workflows/checks.yml`, SHALL run `npm run build` beside `npm test`, in a clone that has no `data/timetables/`, and WHEN the tasks of this spec are carried out THE System SHALL make that change to `checks.yml`. The change to `pages.yml` is made under Requirement 14.
7. THE Timetable_File SHALL be read only by the Trips_Command and by the Trip_Report, and each SHALL say that the timetable file is not there, and stop, when it is not.
8. THE tests of `npm test` SHALL NOT read the Timetable_File, and no test SHALL run `npm test` or `npm run build` itself.
9. THE test suite SHALL include a test that searches `src/`, `tests/` and `docs/` for lines in the shape of a GTFS file's header or row, and SHALL show that test failing on a planted made-up row, so that criterion 1 is checked by a test that is seen to detect what it looks for.

### Requirement 13: Record what the trips were computed for, and show the day and the time with every trip

**User Story:** As a caseworker, I want each trip shown with the day and the time it leaves, so that nobody reads it as a trip for any day.

**Source:** the project's plan (the Trips_File records the Service_Day, the Start_Time and the Reach from the Settings_File and the Timetable's version from its own feed information; wherever the Page shows a trip, it shows the day and the time the trip leaves, as steps 8 and 9 of the demonstration path ask; a test fails when the built Page shows a trip without them).

#### Acceptance Criteria

1. WHEN the Trips_Command writes the Trips_File, THE System SHALL write the Trips_Record into it, holding the Service_Day, the Start_Time and the Reach from the Settings_File.
2. WHEN the Timetable_File has a Feed_Info_File that gives a Feed_Version, THE System SHALL write that Feed_Version into the Trips_Record.
3. IF the Timetable_File has no Feed_Info_File, or the Feed_Info_File gives no Feed_Version, THEN THE System SHALL write into the Trips_Record that the Timetable gives no Feed_Version, and SHALL still write the Trips.
4. FOR ALL made-up Trips_Records, writing the Trips_Record to the Trips_File format and reading the file back SHALL give an equivalent Trips_Record (round-trip property).
5. WHEN the Page shows a Trip, THE Page SHALL show the Day_And_Time with it, taken from the Trips_Record and computed by the Page in no other way.
6. THE Page SHALL keep the Feed_Version in the Trips_File and SHALL NOT show it.
7. THE test suite SHALL test criteria 1 to 3 with made-up Timetable files under a temporary path: one with a Feed_Info_File that gives a Feed_Version, one with a Feed_Info_File that gives none, and one with no Feed_Info_File.
8. THE test suite SHALL fail when the built Page shows a Trip without the Day_And_Time, and SHALL test this for a Page that shows one Trip and for a Page that shows five, with a made-up Trips_File whose Service_Day and Start_Time differ from the first values of the Settings_File.
9. THE test suite SHALL test criterion 6 by finding the made-up Feed_Version in the Trips_File and not in the built Page's output.
10. IF the Trips_File lacks its Trips_Record, or its Trips_Record lacks the Service_Day, the Start_Time or the Reach, THEN THE Page SHALL treat the Trips_File as absent, as Requirement 8 says, and SHALL show no Trip and no Day_And_Time.
11. THE test suite SHALL test criterion 10 with the made-up Trips_Files of Requirement 8, criterion 6.

### Requirement 14: Serve and publish the trips file, and no other file of the derived folder

**User Story:** As a visitor to the published page, I want the page to be able to read the trips file from its own origin, so that the trips computed where the timetable file has been put in place reach the page, locally and on the published site.

**Source:** the project's plan (the Page reads `data/derived/trips.json` from its own origin, and neither the Dev_Server nor the Pages_Workflow serves or publishes it yet). Requirements 7, criterion 14, and 12, criterion 1. Decided for this spec: the Trips_File is the one file of `data/derived/` that is served or published; its commit and the change to `.gitignore` are made outside the tasks, as the Introduction says.

#### Acceptance Criteria

1. THE Dev_Server SHALL hold in SERVED one entry for the path `/data/derived/trips.json`, whose file is `data/derived/trips.json`.
2. THE Dev_Server SHALL serve no other file of `data/derived/`, and SHALL answer a request for any other path under `/data/derived/` as not found without any file call.
3. WHEN the Trips_File is present in the repository, THE Pages_Workflow SHALL copy it into the Site_Folder at `data/derived/trips.json`.
4. WHILE the Trips_File is not in the repository, THE Pages_Workflow SHALL copy nothing from `data/derived/` and SHALL complete the step without failing.
5. THE Pages_Workflow SHALL copy no file of `data/derived/` into the Site_Folder other than the Trips_File.
6. IF the Site_Folder holds any file under `data/derived/` other than `trips.json`, THEN THE check of the Site_Folder in the Pages_Workflow SHALL fail and SHALL name the files that it found.
7. THE test suite SHALL test criteria 1 and 2 by reading `scripts/dev-server.mjs`, importing its SERVED list, and finding the one entry for `/data/derived/trips.json`, and by resolving made-up request paths with it: the Trips_File path, which is served; and another file under `/data/derived/`, a path that climbs out of it, a path that differs only by encoded characters, and the folder path itself, none of which is served.
8. THE test suite SHALL test criteria 3 to 6 by reading `.github/workflows/pages.yml` as text and finding the step that copies `data/derived/trips.json` only when that file exists, no command that copies the whole of `data/derived/`, and a check of the Site_Folder that fails on any file under `data/derived/` other than `trips.json`.
9. THE test suite SHALL NOT run the Pages_Workflow, and SHALL read no file of `data/derived/`.

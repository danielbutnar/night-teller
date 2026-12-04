# bus-reach task 21: the Walk, 4 December 2026

Status: the Walk was made. The trips, the trip on the page, the agency's credit and the Trip_Report remain **not run** in every text until the Hand_Check is recorded. This report does not lift any marker.

## How it was made

- Page: `http://127.0.0.1:5173/`, served by the Dev_Server that was already running. I did not start it and did not run `npm run build`.
- `data/derived/trips.json` was present (listed by name only; not opened).
- Browser: the playwright MCP server, driven by tools (navigate, fill, select, click, snapshot, screenshot).
- Postcodes 89169 and 89115, Reach 10, 30 minutes, by bus and on foot. The page re-renders only after the button "Show low-cost accounts" is pressed, not on a change of Mode.
- Not opened: `data/accounts/keys.csv`, `data/timetables/`, any bank site. This report names no bank (the screenshot is of the Page and shows what the Page shows).
- Demo-path steps covered: 2, 3 and 5.
- No figure of the research is used. Every figure below is read from the Page as shown.

## Postcode 89169

### By bus, 30 minutes

- Count_Sentence as shown: "5 of the 5 low-cost accounts in reach are within 30 minutes by bus."
- Counts: within the minutes 5, in reach 5, no trip computed here 0 (no "has no trip computed here" sentence shown).
- Trips: five. Three showed a walk only, with the words "No bus is faster." and no First_Departure. Two showed a bus Trip.
- A bus Trip showed: stops (board at one named stop, get off at another, with times), route (a line name, shown twice in the label), headsign ("towards ..."), First_Departure (10:12:21), a walk before and a walk after, and "Time from the start" (25 and 27 minutes).
- Day_And_Time as shown: "Day and time: 2026-11-24 10:00" on each Trip.
- Agency_Name as shown: "Regional Transportation Commission of Southern Nevada (RTC)".
- The one link: text "The RTC website", address `https://www.rtcsnv.com/`. One anchor in the answer.
- The line as shown: "This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC."
- The credit appeared once, below the list of Trips.

### On foot, 30 minutes

- Count_Sentence as shown: "3 of the 5 low-cost accounts in reach are within 30 minutes on foot."
- Counts: within the minutes 3, in reach 5, no trip computed here 0 (no such sentence shown).
- Trips: three, each a walk, with a "Time from the start" (9, 12 and 15 minutes). No stops, route, headsign or First_Departure shown (a walk has none).
- Day_And_Time as shown: "Day and time: 2026-11-24 10:00" on each.
- Agency_Name, the one link and the line: shown as above, once.

## Postcode 89115

### By bus, 30 minutes

- Count_Sentence as shown: "0 of the 5 low-cost accounts in reach are within 30 minutes by bus."
- Second sentence as shown (step 5): "None is within 30 minutes by bus. The quickest takes 47 minutes."
- Counts: within the minutes 0, in reach 5, no trip computed here 0 (no such sentence shown).
- Trips shown: none. No stops, route, headsign or First_Departure. No Day_And_Time. No Agency_Name, no link, no line.

### On foot, 30 minutes

- Count_Sentence as shown: "0 of the 5 low-cost accounts in reach are within 30 minutes on foot."
- Second sentence as shown (step 5): "None is within 30 minutes on foot. The quickest takes 115 minutes."
- Counts: within the minutes 0, in reach 5, no trip computed here 0.
- Trips shown: none. No Day_And_Time, no Agency_Name, no link, no line.

## Observation for the maintainer

For 89169 on foot, the Agency_Name, the link and the line appeared although every Trip shown was a walk with no bus. Requirement 9.6 reads "no Agency_Link without a Trip"; whether a walk offer counts as a Trip there is for the maintainer to decide. I changed nothing.

## What this report does not show

- It does not show that the trips agree with the timetable (that is the Trip_Report's replay, task 22) or with `data/derived/trips.json` (that is the Hand_Check, made outside Kiro).
- Counts were read from the Page's text. I did not count anchors with a script; the one link is the one anchor seen in the accessibility snapshots.

Screenshot: `bus-reach-walk-89169-bus-30-2026-12-04.png` (89169, by bus, 30 minutes, full page).

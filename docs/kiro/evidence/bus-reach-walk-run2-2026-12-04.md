# bus-reach task 21: the Walk, second run, 4 December 2026

Status: the Walk was made. The trips, the trip on the page, the agency's credit and the Trip_Report stay **not run** in every text. The Hand_Check is a separate check, made outside Kiro, and it is not recorded here. Until it is recorded, the trip on the page and the agency's credit stay "not run". This report lifts no marker.

An earlier report of the same day, `bus-reach-walk-2026-12-04.md`, was left as it was. This is a second, separate run, so it has its own names.

## How it was made

- Page: `http://127.0.0.1:5173/`, served by the Dev_Server that was already running. I did not start it and did not run `npm run build`.
- `data/derived/trips.json` was present (seen in a folder listing; not opened).
- Browser: the playwright MCP server. The Page re-renders only when "Show low-cost accounts" is pressed, not when the Mode changes.
- Reach 10 and 30 minutes in every run, by bus and on foot, for 89169 and 89115.
- Not opened: `data/accounts/keys.csv`, `data/timetables/`. No bank page fetched. This report names no bank.
- Demo-path steps covered: 2, 3 and 5.
- No figure of the research is used. Every figure below is read from the Page as shown.

## Postcode 89169

### By bus, 30 minutes

- Count_Sentence as shown: "5 of the 5 low-cost accounts in reach are within 30 minutes by bus."
- Counts: within the minutes 5, in reach 5, no trip computed here 0 (no "no trip computed here" sentence shown).
- Trips shown: five. Three are walks with the words "No bus is faster." and no First_Departure. Two are bus Trips.
- A bus Trip showed stops (board at a named stop with its time, get off at a named stop with its time), route (a line name), headsign ("towards ..."), First_Departure ("First departure: 10:12"), a walk before and a walk after, and "Time from the start" (27 and 25 minutes).
- Day_And_Time as shown: "Day and time: 2026-11-24 10:00" on each Trip.
- Agency_Name as shown: "Regional Transportation Commission of Southern Nevada (RTC)".
- The one link: text "The RTC website", address `https://www.rtcsnv.com/`. It is the only anchor in the answer.
- The line as shown: "This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC."
- The credit appeared once, below the list of Trips.

### On foot, 30 minutes

- Count_Sentence as shown: "3 of the 5 low-cost accounts in reach are within 30 minutes on foot."
- Counts: within the minutes 3, in reach 5, no trip computed here 0 (no such sentence shown).
- Trips shown: three walks ("Time from the start": 9, 12 and 15 minutes). A walk shows no stops, route, headsign or First_Departure.
- Day_And_Time as shown: "Day and time: 2026-11-24 10:00" on each.
- Agency_Name, the one link and the line: as above, once.

## Postcode 89115

### By bus, 30 minutes

- Count_Sentence as shown: "0 of the 5 low-cost accounts in reach are within 30 minutes by bus."
- Second sentence as shown (step 5): "None is within 30 minutes by bus. The quickest takes 47 minutes."
- Counts: within the minutes 0, in reach 5, no trip computed here 0 (no such sentence shown).
- Trips shown: none. No stops, route, headsign, First_Departure or Day_And_Time. No Agency_Name, no link, no line.

### On foot, 30 minutes

- Count_Sentence as shown: "0 of the 5 low-cost accounts in reach are within 30 minutes on foot."
- Second sentence as shown (step 5): "None is within 30 minutes on foot. The quickest takes 115 minutes."
- Counts: within the minutes 0, in reach 5, no trip computed here 0.
- Trips shown: none. No Day_And_Time, no Agency_Name, no link, no line.

## For the maintainer

- For 89169 on foot, the Agency_Name, the link and the line appear although every Trip shown is a walk with no bus. Requirement 9.6 allows the link only with a Trip. Whether a walk offer counts as a Trip there is for the maintainer to decide. I changed nothing.
- The same figures as the earlier report of today were seen again.

## What this report does not show

- It does not show that the trips agree with the timetable (the Trip_Report's replay, task 22) or with `data/derived/trips.json` (the Hand_Check, outside Kiro).
- The one link was counted from the accessibility snapshots, not by a script.

Screenshot: `bus-reach-walk-run2-89169-bus-30-2026-12-04.png` (89169, by bus, 30 minutes, full page).

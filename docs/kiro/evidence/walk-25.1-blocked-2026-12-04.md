# Walk, task 25.1 of designed-screen: stopped, blocked

Date: 2026-12-04. Page: http://127.0.0.1:5173/ (Dev_Server started by the maintainer). Browser: playwright MCP server. Viewport 1440 by 810.

## What was done
1. Opened the page. First screen: Reach box 10, "On foot or by bus" pressed, "30 min" pressed, "This trip" shown.
2. Typed 89169 and pressed "Show". The answer, the list of five accounts, the strip with its year buttons ("All" first), the closed list and the small print were written.
3. Screenshot: `walk-25.1-blocked-controls-89169-2026-12-04.png` (the top bar only; it holds no bank name).

## What blocks the Walk
The page shows the Trip_Absent_Text: "The trip is not shown here: the file of computed trips could not be used." Every row reads "no trip computed here", and the No_Trip_Line reads "5 have no trip computed here."

Cause, read from the browser: `/data/derived/trips.json` (215,368 characters, top keys `record` and `trips`) holds neither `boardingPosition` nor `alightingPosition`. Task 1.3 requires both on every ride (amended Requirement 6 of bus-reach; Requirement 22, criterion 5). The reader therefore refuses the file as an Unusable_Trips_File and treats it as absent. The file was written before the amendment. Requirement 22, criterion 6 says only the maintainer writes it again (`npm run trips`), so no task may do it.

## Steps not walked, and why
With no trip, these cannot be seen working on real data, and none was mocked:
- each limit and each way (no row changes with them);
- a row opened and another opened by its badge (no row is in reach, no badge is placed on a lit trip);
- "Directions" for a trip with a ride (the `transit` address), and the open trip's steps;
- the grading of the picture by bus.

Not attempted because the walk stopped at this point: 89115, "Wider area", a picked year, "See the street", the print preview and the fallback.

## Steps of the demonstration path covered
None completed. Step 2 (the list) was seen only as far as the five rows without trips for 89169. Steps 1 to 7 are all "not run".

## Other things seen
- Console: two 404 answers for `data/fonts/BarlowSemiCondensed-SemiBold.woff2` and `data/fonts/Barlow-Regular.woff2`. Those two font files are not in `data/fonts/`; the page falls back to the browser's face (Requirement 19, criterion 3). The maintainer puts font files in place.

## What the maintainer needs to do
Run `npm run trips` (outside Kiro, on the timetable) to write `data/derived/trips.json` again with the two positions on each ride, then ask for task 25.1 again.

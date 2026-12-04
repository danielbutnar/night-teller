Design notes made outside Kiro, with Claude (Anthropic), 18 November to 4 December 2026, before the designed screen's spec. Reference only: no code from it is in this repository.

# For Kiro: the interface of the designed screen

Written 4 December 2026 by the design step, and revised the same day, when the 3D night city was chosen. It replaces the page of 18 November.

**The designed screen is the 3D night city of `ui-3d.md`.** This page holds for everything that page does not change: what the screen is, the controls and what each does, every word of the answer, the card, the closed strip, the states, print, the tokens of the light surfaces, and the flat street map, which is built first and stays in the app as the fallback. Where the two pages differ, `ui-3d.md` governs; the parts it changes are marked here with "(3D: …)".

Reference only: no code comes from the design step, and the pictures it made are private and not in this repository.

This page is fit for a public repository: it holds no bank's name, no route, stop or clock time, and no count taken from the research. Slots stand in square brackets.

## What the screen is

**The answer for one postcode, as a list beside a map of the place.** It takes the place of the plain screen and keeps everything the plain screen shows. A visitor types a postcode and sees, without scrolling at 1440 by 810: how many low-cost accounts are in reach, each with its minutes; one account open with its trip, its two ways out and what the bank's own page says; and a map of the place with the branches, the trip and the closed branches on it. (3D: that map is the city at night.)

Three rules decide everything else:

1. **A map of the place leads the screen,** and everything in the list has its mark on the map. (3D: the city fills the whole main part, and the list and the open account lie over it. A row whose branch is outside the picture in "This trip" has its mark in "Wider area".)
2. **Every control does something.** A control that changes nothing is taken out. A small chart is also a control: it can be pressed and it changes the map.
3. **Few words.** Labels of one to three words. No paragraph on the screen except the small print.

## The layout at 1440 by 810

Three bands: a top bar 56 px high; the main part; the small print, at most two lines.

### The top bar, one row, left to right

| Part | What it is | What it does |
|---|---|---|
| The name | "Night Teller", with its mark | Nothing |
| The postcode | A field, five digits, then the place's name as plain text | A new postcode gives a new answer |
| How you travel | Two buttons side by side: "On foot", "On foot or by bus" | Changes which rows are in reach, the headline's count and the map |
| The time limit | The word "within", then three buttons side by side: "15 min", "30 min", "45 min" | The same |
| "Print the sheet" | A button at the right end | Prints the answer through the browser's own print |

The chosen button of each group is filled: amber with ink text on a dark surface, ink on a light one. The time limit is three visible buttons, not a drop-down list.

### The main part: the answer

(3D: the answer is two panels over the city, a dark panel for the list and a white sheet for the open account. Their sizes, the headline's size and the form of a row are in `ui-3d.md`. The words, their order and what each part does are as written here.)

- **The headline,** on two lines: "[n] low-cost accounts at branches you can reach in [limit] minutes". With one account: "1 low-cost account at a branch you can reach in [limit] minutes". With none: "No low-cost account at a branch you can reach in [limit] minutes".
- **One line under it:** "From the centre of [postcode], with no car." and then, once, what "low-cost" means here, in the words of the project's own rule for its table.
- **The rows,** nearest first. Each row is a button: its minutes, the way of travel ("on foot" or "by bus"), the bank's name and the account's name. The open row is filled. (3D: the minutes stand in a square amber badge, the way of travel opens the second line, and the open row is filled with amber; `ui-3d.md`.) A row that is out of reach under the chosen limit or way of travel stays in the list, in grey, with its minutes struck through. When an answer first shows, its nearest row is open; pressing another row, or its badge on the map, opens that one.
- **Under the rows, the closed branches:** one sentence, "[n] branches of these banks have closed within 10 km: the crosses on the map. Pick a year.", and a strip of buttons: "All" with the total of every year in the saved copy of the register; one button "before 2019" for all earlier years together; then one button for each year since 2019. No year is ever hidden by the strip: with "All" chosen, the closed branches of every year are drawn. Not every one of them is inside the picture, so after "Pick a year." the strip says "[m] of [n] are in this picture." (`ui-3d.md`, "Closed branches"), with the city and with the fallback map alike. A year's button shows its count, a bar whose height follows the count, and the year. Pressing a year shows only that year's closed branches on the map, in red, each with the bank's name and the closing date, and moves the map to the wider area. "All" shows every cross again.
- **The open row's card** (3D: the white sheet at the right of the city):
  1. **The trip,** as steps on a vertical line: dots for a walk, a solid thick line for the bus. "Leave [time], walk [n] min to the stop"; "[route] leaves [time] from [stop], off at [time]"; "Walk [n] min, there by [time]". A trip on foot is one step. Clock times are set bolder. The last line is the branch's address.
  2. **Two buttons:** "Directions" and "See the street". Each opens the person's own maps app or site in a new tab (`tech-additions.md`).
  3. **"What [the bank]'s own page says":** five lines, label left, the page's own words right: Monthly fee; Fee waived; Opening deposit; Overdraft; Who may open it. Where the page states nothing: "Not stated on the page".
  4. **One line on the national account standards,** with a small mark: "The page says it meets the national account standards." or "The page does not say that it meets the national account standards." Never more than what the page says.
  5. **The page's address as plain text, and the date it was read.** The address is text, not a link.

If the list or the card is taller than its space, that panel scrolls inside itself; the picture stays in place.

### The flat street map: built first, kept as the fallback

(3D: the city of `ui-3d.md` is drawn in this map's place. This flat map is what the screen shows when the city cannot be drawn: in its night colours, in the layout of `ui-3d.md`, with the same two view buttons.)

Drawn by the app itself as one inline SVG from a local file of streets and parks. No map library and no tiles.

| On the map | How it is drawn |
|---|---|
| Streets and parks | Three widths of street by their class; parks as flat areas; a few street names, placed from the data where there is room |
| The start | A ring with a dot, and the postcode beside it |
| A branch in the list | A square badge with its minutes. The open row's badge is larger and filled. Pressing a badge opens its row. Badges that would touch are moved apart |
| The open row's trip | The walks as dotted lines; the bus as one thick amber line along its streets, from the stop where you get on to the stop where you get off; each stop a ring with its clock time, and the first stop's name |
| A closed branch | A cross. With a year picked: only that year's, in red, each with the bank's name and "closed [date]". A cross never sits under a badge or a stop: it is moved beside it |
| How far the time limit reaches on foot | In the wider view only: a dashed ring around the start, labelled "[limit] min on foot" |
| The credit | A small line: "© OpenStreetMap contributors" |

One group of buttons on the picture:

- **"This trip" / "Wider area".** On the flat map the first frames the start, the branches of the list and the open trip, and the second frames the whole of the saved street file. (3D: what each view shows is in `ui-3d.md`, "The camera".) **The screen opens on "This trip", with "All" years chosen** (decided on 4 December 2026).
- **Not built:** a second group, "Map" / "Photo" / "Night". The flat map is drawn in its night colours only; the light ground is not built and the aerial photograph is not fetched.

No label may cover another label, a badge, a stop or the buttons. A label that finds no room is left out.

### The small print

One or two lines: where each fact comes from and when it was read (the branch register; the timetable's one day and hour; that walks are straight lines times 1.3; the banks' own pages), and the sentence that the app is not endorsed by, sponsored by or affiliated with any bank or transit agency it names.

## Tokens

Use the tokens; never a raw value. (3D: these are the tokens of the light surfaces, which are the open account's sheet and the printed sheet, and of the fallback map. The tokens of the dark surfaces and of the city are in `ui-3d.md`.)

| Role | Value |
|---|---|
| Page | `#ffffff` |
| Text | `#141b22`; secondary `#4a555c` |
| Lines between rows | `#d5dbd8`; control borders `#7d8a84`; hover `#edf1ef` |
| What can be pressed on the white sheet: the card's two buttons | an ink `#141b22` border and ink text; pale hover `#eef0ef`; anything set on ink is `#ffffff`. (3D: the open row and a chosen button are amber, and the mark is light with an amber window, all on dark; `ui-3d.md`) |
| A branch in reach, on the fallback map | amber `#ffc857`. A badge is amber with an ink number and an ink border; the open row's badge is ink with an amber number |
| The bus, on the card's line of steps and in print | ink `#141b22`, as one thick solid line |
| The bus, on the fallback map | amber `#ffc857`, as one thick solid line |
| Closed, and a picked year, on a light surface | `#b3261e`; its pale ground `#fbeceb` |
| The fallback map, in night colours: ground, parks, small, middle and large streets | `#18202c`, `#1e3529`, `#2a3547`, `#38465d`, `#566986`; labels `#eef1f5`, street names `#aab4c2`, each with a soft edge in the ground colour; crosses `#dbe1ea` on an outline in the ground colour |
| The fallback map's marks | the start's label: ink on a white chip; a walk: dots `#eef1f5`; the bus: amber on a wider line of the ground colour; the reach on foot: the dashed ring of `ui-3d.md`, `#ffe2a8` at 50%; a picked year's cross `#ff8a7c`, its date `#ff9c8f`, the bank's name `#eef1f5`; a badge 30 px and the open row's 40 px, with a white edge of 2 px (3 px on the open row's); a badge out of reach: `#8792a1` with an ink number |
| Radii | 3, 6 and 10 px. No pill shapes |
| Headline | Barlow Semi Condensed 600 (3D: 27 px on 31) |
| Minutes | Barlow Semi Condensed 600 (3D: 24 px in a row's square and in a flag, 19 px in a badge) |
| Bank names, small headings | Barlow Semi Condensed 600, 19 to 22 px |
| Body | Barlow 400 to 600, 17 px on 23. Nothing under 16 px. Figures tabular |

These colours were chosen on 4 December 2026 from four. Ink is for what can be pressed on a light surface; amber is for a branch in reach and, on the dark surfaces, for what is chosen. No green. Amber is never text on white, and never a button's colour on a light surface. No band of colour across the screen.

## Components and their states

| Component | States that must exist |
|---|---|
| Postcode field | an example at first load; typing; an unknown postcode; a postcode outside the places with data, with what is covered |
| The two groups in the top bar | each choice; "On foot or by bus" not available where no timetable is loaded, with the reason |
| Headline | several accounts; one; none |
| Row | closed; open; out of reach (grey, minutes struck through); open and out of reach |
| The card | a trip on foot; a trip by bus; no trip (no timetable for this city: the distance in km and one line that says so) |
| What the bank's page says | every field filled; a field "Not stated on the page"; the standards line both ways |
| The closed strip | all years; "before 2019" picked; one year picked; a year with no closed branch (its button is there, with 0, and cannot be pressed); no closed branch at all (the sentence says so and the strip is left out) |
| The flat map (the fallback) | each of the two views, in night colours |
| Narrow screens | under 1360 px wide the parts stack: the top bar wraps, then the headline and the rows with the open card under its own row, then the closed strip, then the map 440 px high, then the small print |
| Print | the answer as text: the accounts, each branch's address, the open trip, what each bank's page says with its address and the date read, the sources and their dates. No buttons and no map controls |

## Not allowed

- A control, a chart or a number box with no use.
- A drop-down where two or three visible buttons do.
- A band of one strong colour across the top; a coloured phrase inside a headline; a cream page; pill-shaped buttons; a letter-spaced capital label over a heading; neon glow (the three soft lights of `ui-3d.md`, each with a meaning, are not that); a gradient headline; three identical cards in a row; emoji as icons.
- The form of a printed timetable, or a ruler of minutes, as the screen.
- A bank's or the transit agency's logo, colours or typeface. Names are plain text. The agency gets a text-only link and the line that the app is not affiliated with it. The timetable file is never offered for download.
- "You can open", or any words that say a bank will accept the person. "Certified", "guaranteed", "free", "no fee" or "no minimum" of an account, unless that bank's own page says it. Everything on the project's list of claims that are never made.
- Any text read from a bank's website by a program. What a bank's page says comes only from the project's own table of accounts.

## Not designed

The phone beyond the stacking above; the printed sheet beyond the list above; motion (none is needed: a pressed control changes the screen at once).

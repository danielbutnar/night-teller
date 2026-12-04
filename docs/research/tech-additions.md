Design notes made outside Kiro, with Claude (Anthropic), 18 November to 4 December 2026, before the designed screen's spec. Reference only: no code from it is in this repository.

# For Kiro: what the designed screen adds to the build's technology

Written 4 December 2026 by the design step, and revised the same day, when the 3D night city was chosen: the city is drawn by the app as plain SVG, and what it adds is in `tech-additions-3d.md`. This page replaces the page of 18 and 25 November, which planned a 3D city drawn with `three`: that is not built, and neither `three` nor `laz-perf` is asked for. Reference only: no code comes from the design step.

This page is fit for a public repository.

## The pick

- **One static screen,** in the language and with the bundler the build already uses, with the browser's own elements. No interface framework.
- **The map is drawn by the app itself,** as one inline SVG, from a local file of streets and parks. **No map library, no map tiles, no key, no 3D library.** The flat street map is built first and stays in the app as the fallback; the city is drawn in its place (`tech-additions-3d.md`).
- **The sheet prints** through the browser's own print, with a print stylesheet. No PDF library.
- **The two buttons out** are plain Google Maps addresses, which need no key. Directions: `https://www.google.com/maps/dir/?api=1&destination=<the branch's address, encoded>&travelmode=transit` (or `walking` for a trip on foot). The street: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=<lat>,<lon>`. Each opens in a new tab. No Google name or logo on the screen.

## New packages

**None.** The designed screen needs no new dependency.

## New data and files: both approved on 4 December 2026

| What | For | Source | Terms, as read | What the terms ask |
|---|---|---|---|---|
| Streets and parks around each demonstration postcode, as one file in the repository | The map and the city's streets | OpenStreetMap, fetched once by a script that Kiro writes, run outside Kiro after its address is read | Open Database License 1.0 (read 25 November 2026) | The credit "© OpenStreetMap contributors" on the map. The file stays under that licence, and the README says so |
| The font files of Barlow (400, 500, 600) and Barlow Semi Condensed (600) | All text | The fonts' own repository or Google Fonts, downloaded once | SIL Open Font License 1.1 (read 25 November 2026) | The licence text and the copyright notice travel with the files. No credit on the page |

- **Nothing is fetched while a visitor uses the app:** no font host, no tile server, no image service. Each file above is in the repository.
- **Not used:** an aerial photograph. One was approved earlier for a "Photo" ground of the map; that ground is not built and no photograph is fetched.
- **One more file,** the outlines of the buildings, is asked for in `tech-additions-3d.md`.

## Sizes, measured in the design step for one postcode

| File | Size |
|---|---|
| The streets and parks of an area about 7 km across, as numbers | about 180 kB |

Both demonstration postcodes together, with the building outlines of `tech-additions-3d.md`, stay under 5 MB, far inside the limits of GitHub Pages.

## How the map file is made (for the script Kiro writes)

- The area: a box around each demonstration postcode's centre that holds every branch of its answer and the stops of its trips, with a margin; about 7 km across is enough.
- What is kept: for each street its class (three classes: large, middle, small), its name if it is large, and its points; for each park its outline. Coordinates as whole numbers from an origin, to keep the file small.
- The app turns longitude and latitude into pixels with one scale for both directions, corrected for the latitude, and frames either the open trip or the whole file.
- The fetch is one request to a public OpenStreetMap service for that box. It is run once, outside Kiro, after its address is read, and its result is committed with the date it was fetched.

## Credits the app and the README must show

"© OpenStreetMap contributors"; the licence files of the two typefaces; and, as before, the federal register, the gazetteer and the transit agency in plain text, with the line that the app is not affiliated with it.

## Constraints the look must not break

- At no cost, and reachable until 29 January 2027. Nothing above costs money or needs an account.
- No secret anywhere. Nothing above has a key.
- The timetable file is never public and never offered for download. Trips computed from it may be shown.
- Bank and agency names are plain text: no logo, no brand colour, no brand typeface.
- Nothing is read from a bank's website by a program.

## What was dropped, and why

- **The laser survey drawn as points with `three`.** On integrated graphics that live scene ran at 2.5 frames a second. The research's measurements stay in the research; nothing of it is needed here. The 3D night city that is built is another thing: outlines of buildings drawn as plain SVG, with no library (`tech-additions-3d.md`).
- **The light ground of the map and the aerial photograph.** The screen is the city at night, and its fallback is the street map in night colours.

Design notes made outside Kiro, with Claude (Anthropic), 18 November to 4 December 2026, before the designed screen's spec. Reference only: no code from it is in this repository.

# For Kiro: what the 3D night city adds to the build's technology

Written 4 December 2026 by the design step, corrected the same day after a review. **The 3D night city is the designed screen, chosen on 4 December 2026.** Everything in `tech-additions.md` holds, and this page adds to it. Reference only: no code comes from the design step. Fit for a public repository.

## The pick

- **The city is drawn by the app itself, as one inline SVG,** with a small camera of the app's own: a few functions that turn a point in metres into pixels. **No 3D library, no scene engine, no map library, no tiles, no key.** `three` is not asked for.
- **No new package.**
- The city is a second map module beside the flat map's. The flat one is built first and stays in the app as the fallback (below). The dark surfaces and the closed strip's added sentence are in `ui-3d.md`.
- **Not built:** the light ground of the flat map, the "Photo" ground, and the buttons "Map / Photo / Night". The aerial photograph is not fetched. The flat street map is drawn in its night colours only.

## One more file: approved by name on 4 December 2026

| What | For | Source | Terms, as read | What the terms ask |
|---|---|---|---|---|
| The outlines of the buildings around each demonstration postcode, as one file in the repository | The city | OpenStreetMap, fetched once by a script Kiro writes, run outside Kiro after its address is read | Open Database License 1.0 (read 25 November 2026) | The credit "© OpenStreetMap contributors" on the picture, which the street file already brings. The file stays under that licence, and the README says so |

- It is the same source and the same credit as the street file; it is still a file of its own, so it is asked for by name.
- **Fetched once.** The design step's own copy is a reference and is not used.

## Size and speed, measured in the design step for one postcode

Measured on integrated Intel graphics, in Chrome, at 1440 by 810, on the design step's reference page.

| Measure | Result |
|---|---|
| The box of buildings | about 6 km across |
| Buildings in it | about 12,600 |
| The file, as whole numbers | about 1.5 MB |
| Buildings with a height of their own in the data | about one in forty; the rest are estimated |
| Paths in the drawn SVG, "Wider area" | about 15,000 |
| From opening the page to the picture | 1.2 to 1.8 seconds |
| Drawing again after a control is pressed | 0.5 to 1.2 seconds, over 24 presses of the limit buttons in four runs |

- One demonstration postcode's file is about 1.5 MB. A second of the same size would make about 3 MB together (not measured), far inside the limits of GitHub Pages.
- **Up to a second for a press is acceptable for buttons only if the words do not wait for it.** So: the panels change at once and the city is drawn again in the next frame (`ui-3d.md`, "When a control is pressed"). It is too slow for a control that is dragged, so the limit stays three buttons, as in `ui.md`.
- What keeps it at this speed, and must be kept: one string for the whole SVG, set once for each change; streets of one class, grade and band of distance in one path; far roofs of one grade in one path; nothing drawn beyond 9,000 m.

## How the building file is made (for the script Kiro writes)

- One request to a public OpenStreetMap query service for every way tagged as a building inside the box, with its tags and its geometry. The service refuses a request that names no client: the script sends a plain client name in its request header, with no personal detail in it, and asks for JSON.
- What is kept for each building: its outline as whole numbers from an origin (longitude and latitude times 100,000), its kind (the value of its building tag), and its height where the data gives one (the height tag, or the levels tag times 3.2 m). A way with fewer than four points is left out.
- **The box:** it has to hold the ring of the longest limit, which is 45 minutes on foot, about 2.6 km from the start in a straight line, and every branch of the answer with the stops of its trips. About 6 km across, centred on the start, is enough for one postcode.
- Committed with the date it was fetched.

## How the city is drawn (for the map's module)

1. Turn every position into metres east and north of the start: degrees of longitude times 111,320 times the cosine of the latitude; degrees of latitude times 110,950.
2. The camera: its position, the point it looks at, a focal length, and the fit that backs it away (`ui-3d.md`, "The camera"). From them three directions: forward, right and up. A point's pixel is the picture's centre plus the focal length times its right and up parts divided by its forward part. A point whose forward part is under 25 m is not drawn.
3. Grade every street piece and every building by its minutes (`ui-3d.md`, "Minutes, and what is lit").
4. Draw in the order of `ui-3d.md`, "What is drawn, back to front". Buildings are sorted by their distance in front of the camera, farthest first; of each building only the walls that face the camera are drawn, then its roof; far buildings are roofs alone, merged by grade.
5. Build the whole SVG as one string and set it once for each change of state.
6. Flags, badges and labels are the page's own elements, placed over the SVG at the pixels the camera gives, by the placing rules of `ui-3d.md`. The thin line from a far label to its point is added to the SVG after the labels are placed.

## If it cannot be drawn

The flat street map of `tech-additions.md`, in its night colours, is drawn in place of the city when the place has no file of building outlines or the file is empty, or when the first drawing takes longer than 3 seconds; the screen then stays on the flat map until the page is loaded again (`ui-3d.md`, "Fallback"). **So the flat map's module is built first and stays in the app,** and it has a test of its own: the page with the building file taken away still shows the whole answer.

## What the README lists, beside what `tech-additions.md` names

The building outlines, with "© OpenStreetMap contributors" and the Open Database License.

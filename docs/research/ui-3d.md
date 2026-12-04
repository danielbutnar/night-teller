Design notes made outside Kiro, with Claude (Anthropic), 18 November to 4 December 2026, before the designed screen's spec. Reference only: no code from it is in this repository.

# For Kiro: the 3D night city, the designed screen

Written 4 December 2026, corrected the same day after two reviews. **The 3D night city is the designed screen, chosen on 4 December 2026.**

It is written as a change to `ui.md`, not as a page of its own: everything in `ui.md` holds, except what is named here, and where the two pages differ this page governs. `ui.md` marks the parts this page changes with "(3D: …)". Reference only: no code comes from the design step. Fit for a public repository.

Every measure in pixels is for a screen of 1440 by 810. Two states of this page were not drawn in the design step and have no picture behind them: the stacked layout under 1360 px, and the fallback. They are marked where they stand.

## The lights that are allowed

`ui.md` forbids neon glow. This screen has three soft lights, each with a meaning, and no other glow: the pool at the start, the pool under a branch in reach, and the soft underlay of the streets well in reach.

## What the city changes in `ui.md`

| Part | On this screen |
|---|---|
| **The picture** | A city in 3D at night, one inline SVG, drawn by the app with a camera of its own. It is a second map module beside the flat street map, which is built first and stays in the app as the fallback |
| **Layout** | The picture fills the whole main part. The list lies over its left as a dark panel; the open account lies over its right as a white sheet |
| **Colours of the surfaces** | Dark top bar, dark list panel, dark small print; the open account is a white sheet |
| **The rows** | Minutes in a square amber badge. The second line is "[way of travel] · [account]" |
| **Marks of a branch** | A beam of light with a badge; the open row's is a flag with its minutes and the bank's name |
| **The start** | A bright disc in a pool of light, with a flag: "You start here", the postcode |
| **The buttons on the picture** | One group, "This trip / Wider area"; what each view shows is under "The camera". The screen opens on "This trip", with "All" years chosen |
| **The closed strip's sentence** | After "Pick a year.", one more sentence: how many of the closed branches are in the picture (below) |
| **The credit on the picture** | "© OpenStreetMap contributors · Light marks reach; heights not to scale" |
| The top bar's controls and what each does; the headline's three forms and the line under it; the card's content; the closed strip's buttons and what they do; the small print; print | As in `ui.md`. The sheet that prints is the answer as text, with no picture |

The layout, the dark surfaces, the rows and the closed strip's added sentence belong to the screen, with the city and with the fallback map alike. Only the picture differs between the two. No data, no control and no word of the answer changes.

## The one rule of the picture

**Light means reach.** A building or a street is warm when a person can get to it within the chosen limit, and cold when they cannot:

- **On foot from the start,** always.
- **On foot from the stop where the open bus trip gets off,** counted from the minute the bus arrives there. This holds only when the way of travel is "On foot or by bus", the open row is a bus trip, and that row is in reach.

Nothing else is lit. The street the bus runs along is not lit for being a bus street, and the other rows' bus trips light nothing until one of them is opened. Press "15 min" or "On foot" and most of the city goes dark; press "45 min" and the light spreads.

## The layout at 1440 by 810

- **Top bar,** 56 px, dark. The same parts as in `ui.md`.
- **The city** fills everything under the top bar and above the small print. "The scene" below means this area.
- **The list,** a dark panel 392 px wide, 16 px from the left and the top of the scene, with a 1 px edge and corners of 10 px: the headline at 27 px on two lines; the line under it; the rows, each 60 px high; the closed strip. If its content is taller than the scene less 32 px, the panel scrolls inside itself.
- **The open account,** a white sheet 420 px wide, 16 px from the right and the top of the scene, with corners of 10 px, no border and a soft shadow: the content of the card of `ui.md`, unchanged. If it is taller than the scene less 32 px, it scrolls inside itself.
- **The free band** is the part of the city between the two panels: from 424 px from the left to 452 px from the right, about 560 px wide at 1440. The camera is centred on it, and every flag, label and badge stays inside it.
- **The two view buttons** sit at the bottom left of that band, 44 px above the scene's bottom, and the credit under them, 10 px above it.
- **Small print,** dark, at most two lines.

**Under 1360 px wide** the free band is too narrow, and the parts stack as in `ui.md`: top bar, list panel at full width, the open card under its row, the city 440 px high, small print. There the band runs from the scene's left edge to its right edge, with the view buttons and the credit at its bottom left. Because that scene is lower, the beams and the limits under the scene's top are taken at 0.6 of their value: beams of 80 and 50 px in "This trip" and of 46 and 16 px in "Wider area"; a beam is shortened where its top would come within 66 px of the scene's top; a flag or badge stays 42 px under the scene's top. Every other measure stays. **The stacked city was not drawn in the design step: check it by eye.**

## Tokens that change

| Role | Value |
|---|---|
| Sky and ground | `#0f1420`; over it, from the scene's top to 30 px below the horizon, a gradient: `#0b0f19` at the top, `#181c28` at 70% of the way down, the ground colour at its end, so that no edge shows |
| Top bar and small print | `#12151d`, edge `#2b3342`; the bar's text `#f3ead8`, its secondary text `#a9a394`; the small print's text `#a9a394`; the mark `#f3ead8`, its small window amber `#ffc857` |
| List panel | `#12161f` at 95%, edge `#2b3342`; bank names `#f3ead8`; second line `#a9a394`; the line between rows `#2b3342` |
| Controls on dark | ground `#1b212c`, border `#465064`, text `#d9d3c4`; a chosen button amber `#ffc857` with ink text |
| A row's minutes | a square 46 by 40 px, amber `#ffc857`, ink figure, corners 6 px |
| The open row | filled amber `#ffc857`, ink text; its square ink with an amber figure |
| A row out of reach | square `#39414f`, figure `#a9b2bf` struck through, name `#8b94a1` |
| The open row when it is out of reach | filled amber as any open row, ink text; its square ink with the amber figure struck through. Its flag in the picture is grey |
| The closed strip on dark | sentence `#c9c3b4`, its count `#f3ead8`; a year's bar `#5a6474`, its figure `#f3ead8`, its label `#a9a394`; the picked year: ground `#3a1c1a`, bar `#ff6a5c`, figure and label `#ff8a7c`; "All" when chosen: ground `#f3ead8`, ink text |
| The open account | sheet `#ffffff`, text `#141b22` |
| Parks | `#121d1a` |
| Building, well in reach | roof `#6b5232`; the wall facing the start `#8a6a35`, the other `#3d3024`; within 1,500 m in front of the camera a 1 px roof edge `#c9983f` at 55% |
| Building, in the last five minutes of the limit | roof `#4a3d2c`; walls `#5a4a30` and `#2e261e` |
| Building, out of reach | roof `#1c222e`; walls `#161b25` and `#11151d` |
| Street, out of reach, by class (large, middle, small) | `#2a3140`, `#232a37`, `#1b212c` |
| Street, in reach, by class | `#ffb637`, `#e8a233`, `#b98230`; at 90% when well in reach, at 42% in the last five minutes; the two farthest bands at 0.6 of that |
| Streets well in reach, underlay | the same lines once more underneath, nearly twice as wide (0.75 in place of 0.4 in the width rule under "Streets"), all `#ffb637`, softened by 3 px, at 22% |
| A branch in reach | roof `#ffe2a0`, walls `#f0b040` and `#b07a1e`, a 1.5 px outline `#fff3d0`; a pool of light on the ground under it, `#ffb637` from 55% at its centre fading out (its size is under "The two pools") |
| A branch of the list out of reach | roof `#5d6573`, walls `#474e5a` and `#3a4049`; a 2 px line `#8792a1` up to a badge or flag `#8792a1` |
| A closed branch | roof `#232833`, walls `#181c24` and `#141820`; where its cross is drawn, a 1.2 px outline `#a8483f`; a stub `#a8483f` at 85%, 22 px high, 6 px wide at the foot and 4 px at the top, with a cross `#ff6a5c` on top of it, 12 px wide and high, its two strokes 3 px with round ends, drawn over the same strokes at 6.5 px in the ground colour |
| The beam over a branch in reach | a shape 12 px wide at the building and 4 px at the badge (16 and 6 for the open row), `#ffd067` from 95% at the foot to 14% at the top; the open row's beam also has a 2 px core `#fff6dc` at 90% |
| The bus | a 5 px white line on a 12 px underlay `#ffb637` at 35%; each stop a ring on the ground, 15 m in radius, a 2.6 px white edge, filled with the ground colour |
| A walk | round dashes `#fff3d6`, 4 px wide, 2 on and 10 off, along the straight line between its two ends |
| The start | a disc 26 m in radius, `#fff3d6` with a 5 px ring `#ffb637`, in a pool of light `#ffe6b0` from 75% at its centre fading out |
| Flags and badges | a branch: `#ffc94d`, ink text, corners 6 px, a 2 px edge in the ground colour; the start's flag: `#fff3d6`, text `#14161c`, corners 4 px; a closed branch's flag: `#2a1716`, name white, date `#f0c9c2`, corners 4 px |
| Labels of the stops and of the ring | on a chip of the ground colour at 84%, corners 4 px; the stops' text `#f3ead8`, the ring's `#c9c3b4` |
| The reach on foot | a dashed ring on the ground, `#ffe2a8` at 50%, 1.6 px, 2 on and 7 off |

**The two pools.** Both are flat ellipses on the screen with a round gradient from the centre outwards. The start's pool is centred on the start: take the length in pixels of 85 m at the start's distance in front of the camera (85 times the focal length, divided by that distance); the ellipse reaches 1.9 times that to each side and 0.8 times that up and down. A branch's pool is centred on the ground under the centre of its building: take the length of 70 m at the building's distance in front of the camera, never under 30 px; the ellipse reaches 1.8 times that to each side and 0.75 times that up and down.

## What is drawn, back to front

1. The sky and the ground.
2. Parks, as dark flat areas.
3. Streets (below).
4. The pool of light at the start.
5. Buildings, far ones first (below). The pool of a branch in reach is drawn after that building's walls and before its roof.
6. The open row's trip: the walks as dashes on the ground, the bus as a line, its two stops as rings.
7. The start's disc; the dashed ring of the reach on foot. The ring and its label are drawn in both views (the fallback map draws the ring in the wider view only).
8. The beams over the branches in reach; the stubs and crosses over the closed branches.
9. Over the SVG, as the page's own elements, so that they can be pressed and read by a screen reader: the flags, the badges, the stops' labels, the label of the ring.

## Minutes, and what is lit

- **Minutes to a point on foot:** the straight line from the start, times 1.3, at 4.5 km an hour (about 58 m of straight line a minute). This is the same rule the answer uses.
- **With the open bus trip** (the three conditions above): the smaller of the minutes on foot, and the minutes from leaving the start to getting off the bus plus the minutes on foot from that stop.
- **A point is "well in reach"** when its minutes are five or more under the limit, **"in the last five minutes"** when they are under or at the limit by less, **"out of reach"** otherwise.
- **A street piece** is the stretch between two neighbouring points of a street's line. It takes the grade of the point halfway between them. **A building** takes the grade of the centre of its outline, which is the mean of its corners.
- The grade is worked out again whenever the limit, the way of travel or the open row changes.
- **The ring** is the limit on foot from the start: a circle on the ground with that radius.

## The camera

The world is in metres, east and north of the start, with height up. A point is turned into pixels by a camera with a position, a point it looks at, and a focal length. The picture's centre is the middle of the free band, 44% down the scene.

- **Forward** is the line from the camera to the point it looks at. **Right** is level with the ground and to the right hand of forward (looking north, right is east). **Up** is square to both and points to the sky.
- A point's pixel is, sideways, the centre plus the focal length times its right part divided by its forward part; and, downwards, the centre less the focal length times its up part divided by its forward part.
- **A point less than 25 m in front of the camera is not drawn.** A street piece is drawn only when both of its ends are 25 m or more in front. A park or a building with any corner nearer than that is left out whole.

**What must be seen.** In "This trip": the start, the open row's branch, every other branch in reach, and both stops of a bus trip. In "Wider area": the start and every branch of the list.

| View | Direction of looking | Where the camera stands | What it looks at | Focal length |
|---|---|---|---|---|
| **This trip** | Along the line on the ground from the start to the open row's branch | Behind the rearmost point by 620 m plus 12% of the length, at the middle from side to side, 330 m plus 13% of the length up | The point on the ground 55% of the way along the length from the rearmost point (the length counted as 1,700 m at most), at the middle from side to side | 1.05 times the scene's height in pixels |
| **Wider area** | Almost due north (one part east to ten parts north) | 2,500 m back from the point it looks at, 150 m west, 1,750 m up | The middle of the box around what must be seen, moved 150 m south | 1.22 times the scene's height |

**The measures of "This trip".** Measure each point that must be seen along the direction, from the start (negative behind the start). The rearmost point is the one with the smallest measure; the length is the largest less the smallest; the middle from side to side is halfway between the leftmost and the rightmost point. The full length is used for "behind" and "up"; only the point looked at counts it as 1,700 m at most.

**The fit.** After that, the camera backs away from the point it looks at until every point that must be seen is inside the free band: 60 px from each side of the band, 31% of the scene's height from its top and 17% from its bottom (215 and 120 px at 1440 by 810). Each step multiplies the whole line from the point looked at to the camera, height included, by 1.06, so the angle stays. The points tested are the positions on the ground; a point less than 25 m in front of the camera counts as outside. At most 20 steps in "This trip" and 14 in "Wider area"; a view that never fits is left at its last step.

**Closed branches do not change what a view frames.** Picking a year still switches the view to "Wider area", as in `ui.md`, and that view is framed by the start and the branches of the list alone. A closed branch that falls outside the picture stays outside; the closed strip says how many are in it (below).

No camera movement that the person did not start. A change of view may be a cut.

## Streets

- Three classes with widths of 20, 11 and 6.5 m.
- A piece is put into one of five bands by its distance in front of the camera, which is the mean of its two ends' distances: up to 600 m, 1,000 m, 1,600 m, 2,600 m, and beyond. A piece with an end beyond 6,500 m is not drawn.
- All pieces of one class, one grade and one band are one path. Its width in pixels is the class's width times the focal length, divided by the band's middle distance (420, 800, 1,300, 2,100, 3,800 m), times 0.5 for streets out of reach and 0.4 for streets in reach; never under 0.6 px. Round ends.
- **Order:** the streets out of reach first, then those in the last five minutes, then the underlay, then those well in reach. Within each: the small class first and the large last, and of each class the farthest band first.
- **No street names** in the city; they are on the fallback map only.

## Buildings

- From the file of building outlines (`tech-additions-3d.md`). Each has its outline, the value of its building tag and, rarely, a height.
- **Height:** the file's height where it has one; else by the value of its building tag (house and detached 5 m; residential 6 m; apartments 11 m; retail 7 m; commercial 8 m; office 14 m; school 8 m; university 12 m; hospital 16 m; hotel 28 m); every other value, "yes" among them, goes by the area of its outline (over 2,500 m²: 9 m; over 600 m²: 7 m; else 5 m). **Every height is drawn 1.7 times taller**, so that a low city reads as a city. The credit on the picture says that heights are not to scale.
- **Which are drawn:** those whose centre is at least 25 m and at most 9,000 m in front of the camera, and whose centre, as a pixel on the ground, lies no more than 160 px left or right of the scene and no more than 200 px below it. There is no limit upwards.
- **Order:** sort by the distance of the centre in front of the camera and draw the farthest first.
- **Walls:** only the walls that face the camera are drawn, then the roof. A wall whose outside faces the start takes the lighter tone, the others the darker.
- **Fading with distance.** Let d be three quarters of the straight distance from the camera to the point it looks at, taken after the fit. A building's distance, here and for far roofs, is the distance of its centre in front of the camera, the same number the order uses. A building nearer than d keeps its colours. Beyond d the share mixed towards the ground colour is (distance less d) divided by 5,200 m, at most 1, times 0.8 for a building out of reach and times 0.4 for one in reach. No blur.
- **Far roofs.** A building 1,500 m or more beyond d is drawn as its roof alone, and all such roofs of one grade are one path, drawn before every other building: the roof tone mixed 60% towards the ground colour when out of reach, 30% when in reach.
- **Never faded, never merged:** the building of a branch of the list and the building of a closed branch.
- **The branch's building** is the building whose centre is nearest the branch's position, within 70 m. If there is none, the beam stands on the position itself, 8 m up.
- **Two marks in one building:** when two branches of the list share a building, the building is drawn once and each keeps its own badge. The building is drawn as a branch in reach, with its pool of light, if either row is in reach, and as a branch out of reach only if both are; each row keeps its own beam or its own grey line. When a closed branch shares a building with a branch of the list, the building is the list's, and the cross is still drawn.

## Beams, flags and badges

- **The foot of a beam** is the pixel of the centre of the building's outline at roof height (or of the branch's position 8 m up, where it has no building). **A row is in the picture, and has a mark,** only when that foot is at least 24 px inside each side of the band and at least 20 px above the scene's bottom.
- **Height of a beam,** from its foot: in "This trip" 132 px for the open row and 84 px for the others; in "Wider area" 76 px and 26 px, so that a badge sits close to its building. A beam is shortened where its top would come within 110 px of the scene's top, but never under 24 px.
- **The open row:** a flag, 128 by 58 px: its minutes ("[n] min") in bold, the bank's name under it. It is text, not a button: its row is already open.
- **Every other row in the picture:** a square badge, 34 px, with its minutes. Pressing it opens that row and keeps the view the person is in.
- **A row out of reach:** grey flag or badge on a thin grey line, no beam.
- **Placing.** The open row's flag is placed first, then the badges in the order of the list. "The top of its beam" means: the flag or badge stands on the beam, centred sideways on the foot, with its lower edge at the beam's top; "higher", "lower", "right" and "left" move the whole flag or badge by that many pixels from there. Each tries these places and takes the first where it touches no flag or badge already placed (6 px clear), stays 8 px inside the band, has its upper edge more than 70 px under the scene's top, and covers no stop (12 px clear):
  - in "This trip": the top of its beam; 42 px higher; 84 px higher; 42 px lower; 126 px higher; 46 px to the right; 46 px to the left; those two 42 px higher; 92 px to the right; 92 px to the left;
  - in "Wider area": the top of its beam; 40 px to the right; 40 px to the left; 40 px higher; right and higher; left and higher; 80 px to the right; 80 px to the left; 40 px lower.
- If no place in the list is free it takes the first place anyway: a row in the picture never loses its mark.
- **Each beam ends at its own badge,** wherever the badge was placed: the beam is drawn from the foot to the badge's lower edge.
- A badge may float over the bus line when its branch stands on the bus street. Two branches side by side have two beams from nearly the same foot.

## Closed branches

- A closed branch gets its stub and cross when its foot (the centre of its building's outline at roof height, or its position 8 m up where it has no building) is at least 10 px inside each side of the band, more than 80 px under the scene's top, at least 12 px above its bottom, and within 7,000 m in front of the camera. The stub stands on that foot.
- A cross whose foot would stand within 26 px sideways and 40 px up or down of the foot of a branch's beam, of the point 16 px under the centre of a placed badge or flag, or of a stop, is put 28 px to the side of that point, on the side where it already stands. The test is made against each of these points in turn.
- **The count.** After "Pick a year." the closed strip says "[m] of [n] are in this picture."; with a year picked, "[m] of [n] of that year are in this picture."; with "before 2019" picked, "[m] of [n] from before 2019 are in this picture." m is the number of crosses drawn and n the count on the chosen button. This sentence is always shown, so that the picture never passes for the whole register.
- **A closed branch carries a flag only when its year is picked:** the bank's name on one line and "closed [date]" on the next. With "All" chosen it is a cross without words.

## Labels

- **The start:** a flag beside its disc: "You start here", and the postcode. It tries the side away from the first walk first.
- **The stops of a bus trip, in "This trip" only:** the clock time and the stop's name at the first stop; the clock time and "get off" at the second. In "Wider area" the stops are rings without words; the sheet has the times.
- **The ring:** "[limit] min on foot". Take a point every 5 degrees around the ring and keep those more than 20 px inside the band on each side, more than 20 px under the horizon and more than 60 px above the scene's bottom. Starting from the lowest, try at each point: centred under it with a 6 px gap; centred above it with a 6 px gap; 10 px to its right; 10 px to its left, the last two level with the point. The first free place wins; if none is free, the label is left out.
- **Order of placing:** the start's flag, the stops, the closed branches' flags from the bottom of the picture upwards, the ring's label.
- **Places a label tries,** in order, around its point, at a gap of 34 px for the start's flag, 16 px for the first stop, 14 px for the second stop and 13 px for a closed branch's flag (from the centre of its cross):
  1. right, left, below, above, each at the gap;
  2. the four corners, the gap away sideways and up or down: right and below, left and below, right and above, left and above;
  3. the four corners farther out, 2.5 gaps sideways and 2 gaps up or down: right and below, left and below, left and above, right and above;
  4. the far places: at 44 px, then 76 px, then 110 px to the side, and at each of these distances: level with the point, 30 px higher, 30 px lower, 60 px higher, 60 px lower, each time to the right first and then to the left.
- A label takes the first place where it stays 6 px clear sideways and 5 px clear above and below of every flag, badge, beam, stop, cross, label, of the start's disc and of the bus line, and of a box 250 px wide and 100 px high at the band's bottom left that holds the two view buttons and the credit; and where it stays 6 px inside the band, more than 64 px under the scene's top and more than 36 px above its bottom.
- A label that lands in one of the far places gets a line 1.2 px wide to its point (`#fff3d6` at 70%; for a closed branch `#f0c9c2`). If no place is free, the label is left out and its mark stays.

## When a control is pressed

The panels change at once; the city is drawn again in the next frame, so that a slow drawing never holds back the words. Nothing is animated.

## Components and their states (added to the table of `ui.md`)

| Component | States that must exist |
|---|---|
| The city | drawn; **no answer, rows out of reach** (the list shows the headline's no-answer form of `ui.md` and every row in grey; the open row stays open with its sheet; in the city its grey flag and the other rows' grey badges stand on thin grey lines, without beams, where they are in the picture; the camera works as always; the start, its flag and the ring are drawn, and nothing is lit beyond the rule of the picture); **no answer, no row at all** (no sheet and no flag or badge of a branch; the city with the start, its flag and the ring; "This trip" looks one part east to ten parts north, with the start as the only point that must be seen); **fallback** (below) |
| A building | well in reach; last five minutes; out of reach; a branch in reach; a branch out of reach; a closed branch with its cross; a closed branch whose cross is not in the picture |
| The two views | "This trip" for a walk; "This trip" for a bus trip; "Wider area" |
| A flag or badge | the open row's flag; the open row's flag out of reach (grey, no beam); another row's badge; a row out of reach (grey); two badges over one building; the start's flag; a closed branch's flag |
| The closed strip's count | "All"; a year picked; "before 2019" picked; none in the picture ("0 of [n] …") |
| The panels | content fits; content taller than the scene (the panel scrolls inside itself) |
| Narrow screens | stacked under 1360 px, as above |

**Fallback.** The flat street map of `ui.md`, in its night colours, is drawn in place of the city, in the same layout, when the place has no file of building outlines or the file is empty, or when the first drawing of the city takes longer than 3 seconds. **This state was not drawn in the design step.**

- The time is measured once, for the first drawing of the city after the page is loaded: from the start of that drawing to the first frame after its SVG has been set. The drawing is not cut short. If it took longer than 3 seconds, the flat map is drawn in its place, and the screen stays on the flat map until the page is loaded again.
- While the first drawing runs, the two panels already show the whole answer and the scene shows the ground colour, with no spinner.
- On the fallback both views are framed inside the free band, not in the picture as a whole: "This trip" fits the start, the branches of the list and the open trip into the band, and its streets run on under the panels; "Wider area" fits the whole of the street file into the band. Every badge and label stays inside the band. The view buttons and the credit sit where the city's do, and the credit is "© OpenStreetMap contributors" alone.
- The closed strip's count is shown on the fallback too: m is then the number of crosses inside the band.
- Every control still works.

**For a screen reader.** The SVG is one picture with a name: "The answer as a city at night: lit buildings and streets are within reach." On the fallback its name is "The answer as a street map at night." Each badge is a button named "[bank], [n] minutes [way of travel]"; a grey one adds ", out of reach". The open row's flag is text with the same name and ", open" (and ", out of reach" when it is grey). After a badge is pressed, keyboard focus moves to that row in the list; after a row of the list is pressed, focus stays on that row. The start's flag, the stops' labels, the closed branches' flags and the ring's label are text. The list and the sheet carry the whole answer without the picture.

## Not allowed (added to the list of `ui.md`)

- Light, glow or height that means nothing. A building is warm only because it is in reach; a beam stands only over a branch of the list.
- Blur over the whole picture, lens effects, fog as decoration, a moving camera that the person did not start.
- A 3D library or a scene engine: the city is plain SVG drawn by the app.
- Saying or suggesting that the picture shows the city's real lamps, real building heights or a real photograph, or that the crosses in the picture are all the closed branches.

# Requirements Document

## Introduction

This spec covers the designed screen: the night city of `docs/research/ui-3d.md`, laid over the answer's list and the open account, with the flat street map of `docs/research/ui.md` kept as its fallback. The Screen takes the place of the plain screen and keeps everything the plain screen shows. `ui.md` holds for everything that `ui-3d.md` does not change; where the two differ, `ui-3d.md` governs. Both pages and the two technology pages (`tech-additions.md`, `tech-additions-3d.md`) were written outside Kiro, are reference only, and no code comes from them. Their measures and tokens are named here by the part of the page that gives them and are not restated.

The picture is plain SVG built by the app. It has no 3D library, scene engine, map library, tiles, key or new package. Two modules draw it from the same state. The flat map is built first and stays as the fallback. The city is drawn from a street file and a building-outline file. The list, the open account, the headline, the sheet and the controls never wait for the picture and never depend on it.

**Where the design stands.** `design.md` of this spec is reviewed. These requirements are derived from it and from the brief `docs/kiro/briefs/designed-screen.md`. The correctness properties of `design.md` name the requirements below.

**What this spec depends on.**
- `bus-reach` is merged before the tasks of this spec run. These requirements are written against `bus-reach`'s requirements and design, not against its code.
- `closed-branches` is written at the same time on another branch. Its output is an input of the Screen (Requirement 15). The requirements and tasks that need that input come last (Requirement 24). If `closed-branches` is not merged when they come, they are not run, the README says so, and they are listed.

**Test set, measure and pass line.** The test set of every test of this spec is made-up files, made-up states, made-up answers and made-up trips files, built in memory or under a temporary path, run by Vitest with `tests/page-fake-dom.ts`, a made-up clock and a made-up frame queue. No test of `npm test` opens a browser, makes a network request, reads `data/timetables/` or runs a fetch script's `main`. The measure is the result of the named tests, one or more for each acceptance criterion that a test can check. The pass line is that `npm test` passes with every one of those tests. Property tests run at least 100 generated cases each, and at least 1,000 for the properties named in Requirement 10, criterion 9. The Screen_Walk and the Screen_Hand_Check are records, not gates of `npm test`.

**Property tests and counterexamples.** On a failure the smallest counterexample is reported and kept as an example test named after the fault, then the code is fixed. No property, generator or case count is loosened, and no test is weakened, skipped or deleted to pass.

**Status: not run.** Nothing of this spec has run in this repository. The research drew its own pictures once; none of its code is here.

**Decided by the brief.**
- The Screen opens on the view "This trip", with "All" chosen in the strip of years.
- The time limits are 15, 30 and 45 minutes, with 30 chosen first. The two ways are "On foot" and "On foot or by bus", with the second chosen first.
- The picture's minutes only light the picture. They are never shown as a time.
- The two buttons out open the Google Maps addresses of `tech-additions.md`, from buttons and not from anchors.
- The street file and the building file are fetched once, outside Kiro, by scripts that the tasks write and test with made-up data and no network.

**Not changed by this spec.** Which accounts are listed, and how a trip is computed. No new data source beyond the files of Requirement 18 and Requirement 19. Nothing under `data/timetables/` is ever served, published or offered for download. Every line of `product.md`'s "Never claimed" holds (Requirement 23).

## Glossary

- **System**: the picture modules, the screen model, the screen state, the fetch scripts and the page's code of this spec. The design step gives the product its name.
- **Screen**: the designed screen of this spec. It takes the place of the Page of `plain-screen` and `bus-reach`; where an earlier spec says Page, this spec's Screen is meant once the amendments of Requirement 22 are made.
- **Screen_Controls**: the Postcode_Box, the Reach_Box, the submit button, the Limit_Buttons, the Way_Buttons, the View_Buttons and the year buttons of the Strip.
- **Postcode_Box**, **Reach_Box**: the two boxes of `plain-screen`, with the ids `postcode` and `reach`, inside the page's form.
- **Limit_Buttons**: the visible buttons 15, 30 and 45 minutes.
- **Way_Buttons**: the two visible buttons "On foot" and "On foot or by bus".
- **View_Buttons**: the two buttons "This trip" and "Wider area".
- **Picture**: the SVG scene, with its overlay elements, drawn by one of the two Picture_Modules.
- **Picture_Module**: the City_Module or the Flat_Module. Each implements `PictureModule` of `design.md` and is given the same Picture_Input.
- **City_Module**: `composeCity`, the module of the city of `ui-3d.md`.
- **Flat_Module**: `composeFlat`, the module of the flat street map of `ui.md`, in its night colours only.
- **Picture_Input**: the state given to both Picture_Modules: the start, the size of the scene, the layout, the free band, the time limit, the way, the view, the rows, the open row, the open row's trip geometry, the closed branches, the picked year, the street area and the building area.
- **Picture_Output**: what a Picture_Module returns: its mode, the SVG string, the accessible name, the credit line, the overlays, the number of crosses drawn and the counts lit.
- **Overlay**: a flag, badge or label that the Screen places as an element of its own at pixels.
- **Badge_Report**: the one report by which a pressed badge gives its row key to the screen state.
- **Screen_State**: the state of `design.md` (`ScreenState`): the postcode, the reach text, the way, the limit, the open row, the view and the picked year.
- **Reducer**: the pure function `reduce` from a Screen_State and an action to a Screen_State.
- **Row_Key**: the table row number of an account in the Accounts_Table, which identifies a Listed_Account in one list.
- **Start**: the Centre of the submitted postcode.
- **Scene**: the area of the Screen in which the Picture is drawn.
- **Band**: the free band of the Scene, in pixels, in which the Picture's marks must lie, as `ui-3d.md` gives it for the layout in use.
- **Row_In_Reach**: a row whose trip, by the chosen way, takes no more than the chosen limit, compared in seconds as `bus-reach`'s `offerBranches` does.
- **Row_Out_Of_Reach**: a row that has a trip by the chosen way that takes more than the chosen limit.
- **Row_No_Trip**: a row for which no trip is computed here. It is never a Row_In_Reach and is never called out of reach.
- **Headline**: the sentence above the list, in the three forms of the part "The headline" of `ui.md`, that takes the place of the Count_Sentence and the Smallest_Minutes sentence of `bus-reach`.
- **No_Trip_Line**: the line of `bus-reach` that says `1 has no trip computed here.` or `2 have no trip computed here.` with the number filled in.
- **Open_Account**: the card of the open row, with its trip as steps, the account's terms as the plain screen shows them, and the Maps_Buttons.
- **Trip_Steps**: the trip shown as steps in the Open_Account: each Leg with its stops, its Route_Label, its Headsign where the Trips_File holds one and, for a trip with a ride, its First_Departure.
- **Maps_Buttons**: the two buttons "Directions" and "See the street".
- **Maps_Links_Module**: `src/page/maps-links.ts`, the one module that holds the two address templates.
- **Grade**: one of `well`, `last5` and `out`, the lit state of a street piece or building, as "Minutes, and what is lit" of `ui-3d.md` gives it.
- **Bus_Light**: the bus's contribution to the grade of a point: the open row's last alighting stop and the arrival there in minutes from the Start_Time. It is present only under the three conditions of Requirement 10, criterion 2.
- **Camera**: the Picture's camera of `ui-3d.md` ("The camera"), with its position, target, focal length and centre, all computed by the app.
- **Fit**: the back-off of the Camera along its viewing vector until every must-see point lies inside the margins.
- **Mark**: the flag of the open row or the badge of another row, with its beam.
- **Latch**: the state `unmeasured`, `city` or `flat` that records which module the page uses after the first drawing.
- **Closed_Input**: the closed branches within reach, each with its position, its bank's name, its closing date (`YYYY-MM-DD`) and its year, and the years of the Strip's buttons, as the `closed-branches` spec supplies them.
- **Strip**: the strip of years of `ui.md` and `ui-3d.md`: a sentence, the buttons "before 2019" and one for each year from 2019 to the latest year the saved history holds, each with its count.
- **Strip_Sentence**: the sentence of the Strip, word for word from `ui.md`, "The main part: the answer": "[n] branches of these banks have closed within 10 km: the crosses on the map. Pick a year." The number 10 stands for the reach in use (Requirement 15, criterion 3).
- **Closed_Count_Sentence**: the sentence of the Strip that says how many of the closed branches (`n`, the count on the chosen button) are in this Picture (`m`, the crosses drawn). Its three forms are word for word from `ui-3d.md`, "Closed branches", and follow Strip_Sentence after "Pick a year.": with "All" chosen, "[m] of [n] are in this picture."; with a year picked, "[m] of [n] of that year are in this picture."; with "before 2019" picked, "[m] of [n] from before 2019 are in this picture."
- **Closed_List**: the text list that `render` writes in the answer's root: one `li` for each closed branch within reach, holding an `s` element with the bank's name and the branch address, and the closing date as text in the same `li`.
- **Page_Dom_Functions**: `loadAllFiles(fetchFn)`, `buildPageState(files)`, `answerFor(state, postcodeText, reachRaw)` and `render(doc, root, vm)` of `src/page/dom.ts`.
- **Sheet**: the printed sheet, written by the browser's own print with a print stylesheet, from the Sheet_Model.
- **Sheet_Model**: the pure model of the Sheet's text.
- **Street_File**: `data/streets/streets-<postcode>.json`, the streets and parks around a demonstration postcode, from OpenStreetMap.
- **Building_File**: `data/buildings/buildings-<postcode>.json`, the outlines of the buildings around a demonstration postcode, from OpenStreetMap.
- **OSM_Note**: the note file beside each Street_File and Building_File.
- **Demonstration_Postcodes**: 89169 and 89115.
- **Fetch_Scripts**: `scripts/fetch-streets.mjs`, `scripts/fetch-buildings.mjs` and their shared helpers `scripts/osm-fetch.mjs`.
- **Overpass_Address**: `https://overpass-api.de/api/interpreter`.
- **Font_Files**: the WOFF2 files of Barlow 400, 500 and 600 and Barlow Semi Condensed 600, with their licence text and copyright notice, in `data/fonts/`.
- **Tokens_Module**: `src/picture/tokens.ts`, the one file of `src/` that holds colour literals.
- **Measures_Module**: `src/picture/measures.ts`, which holds every named measure; each name cites the part of `ui-3d.md` or `ui.md` that gives it.
- **Dev_Server**, **SERVED**, **Pages_Workflow**, **Site_Folder**: as defined in `bus-reach`.
- **Trips_File**, **Trips_Record**, **Day_And_Time**, **Agency_Credit**, **Agency_Name**, **Agency_Link**, **Agency_Line**, **Walk_Offer_Words**, **Trip_Absent_Text**, **Unusable_Trips_File**, **First_Departure**, **Route_Label**, **Headsign**, **Trip**, **Walking_Journey**, **Trip_Minutes**: as defined in `bus-reach`.
- **Answer**, **Listed_Account**, **Nearest_Office**, **Centre**, **Reach**: as defined in `postcode-answer`.
- **README**: `README.md` at the project root.
- **Data_Terms**: `docs/kiro/data-terms.md`.
- **Screen_Walk**: the walk through the Screen in a real browser by Kiro, through the playwright MCP server, on the page that the Dev_Server serves, for the Demonstration_Postcodes, recorded as a report and screenshots under `docs/kiro/evidence/` that name no bank.
- **Screen_Hand_Check**: the check made in a browser, outside Kiro and its tests, through the Dev_Server, for the Demonstration_Postcodes. It is recorded in `docs/kiro/log.md`.
- **Demonstration_Path**: the steps of `.kiro/steering/demo-path.md`.

## Requirements

### Requirement 1: Lay out the Screen from the research pages, in tokens only

**User Story:** As a caseworker, I want the designed Screen laid out as its design pages say, so that the answer, the picture and the controls are where a person looks for them.

**Source:** the brief of this spec (the layout, the parts and their order are the sections "What the screen is" and "The layout at 1440 by 810" of `ui.md`, as the sections "What the city changes in ui.md" and "The layout at 1440 by 810" of `ui-3d.md` change them; the states are the tables "Components and their states"; every colour, size and radius is a token; both lists "Not allowed" are binding). `design.md`, decisions D1 to D3.

#### Acceptance Criteria

1. THE Screen SHALL have the parts, and place them in the order, that the sections "What the screen is" and "The layout at 1440 by 810" of `ui.md` give, as the sections "What the city changes in ui.md" and "The layout at 1440 by 810" of `ui-3d.md` change them.
2. THE Screen SHALL have every state that the tables "Components and their states" of `ui.md` and of `ui-3d.md` name, and where the two tables differ, the table of `ui-3d.md` SHALL govern.
3. THE Screen SHALL take every colour and surface from a token of the Tokens_Module, and every size, radius and distance from a named measure of the Measures_Module, and SHALL use no raw value.
4. WHEN the Screen starts, THE System SHALL write every token and every measure that the stylesheet needs as a CSS custom property on the document root before the first render, and THE stylesheet SHALL use only `var(--…)` for them.
5. THE Tokens_Module SHALL hold one token for each row of the table "Tokens that change" of `ui-3d.md` and of the table "Tokens" of `ui.md`, each with a comment that names its table row.
6. THE Measures_Module SHALL name each measure by the part of `ui-3d.md` or `ui.md` that gives it ("The layout at 1440 by 810", "The camera", "Streets", "Buildings", "Beams, flags and badges", "Closed branches", "Labels").
7. THE Screen SHALL follow both lists "Not allowed", of `ui.md` and of `ui-3d.md`.
8. THE list, the Open_Account and the Picture SHALL be placed by the stylesheet alone, and THE minutes and the way of travel in each row SHALL each be an element of their own.
9. THE stylesheet, with its print rules and its `@font-face` rules, SHALL be one `<style>` element in `index.html`, and no stylesheet file SHALL be added.
10. WHILE the window is narrower than 1360 px, THE Screen SHALL use the stacked layout of `ui.md` and `ui-3d.md`, and the Picture SHALL use the scale that `ui-3d.md` gives for it.
11. THE Screen SHALL show the same layout, dark surfaces, rows and Closed_Count_Sentence whether the Picture is the city, the flat map or absent.
12. THE Screen SHALL keep everything that the plain screen shows: for each Listed_Account, its name, fee and opening deposit in the page's words, its source as the bank's own website with the address of the account's page as text and never as a link, the date read, its branch, its trip and its first departure.
13. THE source files of `src/` other than the Tokens_Module SHALL hold no colour literal, and every colour in the SVG string, the overlays and the stylesheet SHALL be a token or a mix of tokens.
14. THE test suite SHALL test criteria 3, 4, 8, 9 and 13 by scanning `src/` and the built `index.html` as text for colour literals, raw pixel values in the stylesheet and anything other than `var(--…)` for a token, and by finding in the made-up document the minutes and the way of each row as elements of their own, and SHALL show that scan failing on a planted colour literal.
15. THE test suite SHALL test criteria 5 and 6 by comparing the names of the tokens and measures with the rows of the named tables, read as text from `docs/research/` by the test and not copied into the code, and SHALL find one token for each row.
16. THE test suite SHALL test criterion 2 with one example test for each state of the two tables that a made-up document can show, and criterion 10 with one example test of the stacked layout's scale.
17. THE test suite SHALL test criterion 13 with a property test of at least 100 cases: FOR ALL Picture_Inputs, every colour in the SVG string, the overlays and the stylesheet is a token or a mix of tokens.

### Requirement 2: Offer the controls and keep their first values

**User Story:** As a caseworker, I want plain controls with the right first values, so that I can set the postcode, the reach, the minutes and the way and see the result at once.

**Source:** the brief of this spec (the time limits 15, 30 and 45 with 30 chosen first; the two ways with the second chosen first; the screen opens on "This trip" with "All" chosen; the Reach_Box and the submit button of `plain-screen` stay). `design.md`, decision D7 and "Shared state". Amends `bus-reach` Requirement 7 (Requirement 22).

#### Acceptance Criteria

1. THE Screen SHALL offer the Limit_Buttons 15, 30 and 45 minutes as visible buttons and not as a drop-down, each under a text label that a screen reader can read.
2. THE Screen SHALL offer the Way_Buttons "On foot" and "On foot or by bus" as visible buttons and not as a drop-down, each under a text label that a screen reader can read.
3. THE Screen SHALL have the Postcode_Box with the id `postcode`, the Reach_Box with the id `reach` beside it, and one submit button, in the page's own form, each as plain as it can be.
4. WHEN the Screen opens, THE Reach_Box SHALL be filled with the Reach of the Trips_Record, and THE Screen SHALL offer no other control of the reach, no unit control and no slider.
5. WHEN the Screen opens, THE Screen SHALL have the limit 30 minutes chosen, the way "On foot or by bus" chosen, the view "This trip" chosen and, where the Strip is shown, "All" chosen in the Strip.
6. THE Screen SHALL offer the View_Buttons "This trip" and "Wider area".
7. WHEN the submit button is pressed, THE Reducer SHALL set the submitted postcode and reach text, open the nearest row, set the view to "This trip" and set the year to "All".
8. WHEN a Limit_Button or a Way_Button is pressed, THE Reducer SHALL change only the limit or only the way respectively.
9. WHEN a row of the list is pressed, THE Reducer SHALL open that row and leave the view, the way, the limit and the year as they were.
10. WHEN a year button of the Strip is pressed, THE Reducer SHALL set the picked year and set the view to "Wider area".
11. FOR ALL Screen_States and actions, THE Reducer SHALL give the same state when the same action is applied twice as when it is applied once.
12. THE Screen SHALL keep the Postcode_Box, the Reach_Box and the submit button of `plain-screen` Requirement 1 as they are.
13. THE test suite SHALL test criteria 1 to 6 on the made-up document, with a made-up Trips_Record whose Reach is not 10, and SHALL find the first values.
14. THE test suite SHALL test criteria 7 to 11 with a property test of at least 100 cases over all Screen_States and actions (the Reducer property), and with one example test of each action.
15. THE test suite SHALL test criterion 3 by finding the ids `postcode` and `reach` and one form in the built `index.html`, so that the locked acceptance tests of `closed-branches` can type the postcode and the reach of 10 into them.

### Requirement 3: Show the headline, the rows and the rows out of reach

**User Story:** As a caseworker, I want one headline and a list in which the rows out of reach are plainly marked, so that I see what a person can reach and what not.

**Source:** the brief of this spec (the headline takes the place of the Count_Sentence and of the Smallest_Minutes sentence; a row out of reach stays in the list, in grey, with its minutes struck through, and only a row within reach is offered; a branch with no trip computed is never counted as within reach and never called out of reach). `design.md`, "The screen model". Amends `bus-reach` Requirement 7 (Requirement 22).

#### Acceptance Criteria

1. THE Screen SHALL show the Headline in the three forms of the part "The headline" of `ui.md`, with the number of Rows_In_Reach and the chosen limit filled in from the data.
2. WHEN some rows are Rows_No_Trip, THE Screen SHALL show the No_Trip_Line under the Headline, and WHEN none is, THE Screen SHALL show no such line.
3. THE Screen SHALL classify each row by comparing its trip's seconds with the chosen limit in seconds, taking the trip of the way chosen: the trip for "On foot or by bus" and the Walking_Journey for "On foot".
4. THE Screen SHALL show each Row_Out_Of_Reach in the list, in grey, with its minutes struck through, SHALL NOT count it in the Headline, and WHEN it is pressed, THE Screen SHALL open its card, in the state "open and out of reach" of `ui.md`.
5. THE Screen SHALL NOT count a Row_No_Trip as within reach and SHALL NOT call it out of reach.
6. THE Screen SHALL show the minutes of a row as whole minutes rounded up, and the way of a row as `on foot` or `by bus`.
7. THE Screen SHALL keep the rows of the list in the Answer's order, each Listed_Account exactly once.
8. THE Screen SHALL NOT show the Count_Sentence or the Smallest_Minutes sentence of `bus-reach`.
9. WHERE a row's bus trip is the Walking_Journey, THE Screen SHALL show `on foot` as its way.
10. THE test suite SHALL test criteria 1 to 6 and 9 with example tests of each form of the Headline, a grey row, a Row_No_Trip, the exact words of the No_Trip_Line for one account and for two, and made-up trips whose Trip_Minutes are exactly the limit and one second more.
11. THE test suite SHALL test criteria 3, 5, 7 and the Headline's number with a property test of at least 100 cases: FOR ALL lists of Listed_Accounts and trips, the rows are the Listed_Accounts in the Answer's order, each exactly once; the numbers of Rows_In_Reach, Rows_Out_Of_Reach and Rows_No_Trip add up to the number of rows; the Headline's number equals the number of Rows_In_Reach; and a Row_No_Trip is in neither of the first two.
12. THE test suite SHALL test criterion 8 by finding no Count_Sentence and no Smallest_Minutes sentence in the built Screen's output.
13. THE Screen SHALL treat "offered" as counted in the Headline as within reach, and a Row_Out_Of_Reach SHALL never be offered, while it stays in the list and can be opened (criterion 4).
14. THE test suite SHALL test criteria 4 and 13 with example tests: pressing a Row_Out_Of_Reach opens its card in the state "open and out of reach" and leaves the Headline's number unchanged, and a property test of at least 100 cases that FOR ALL states the Headline's number equals the number of Rows_In_Reach whichever row is open.

### Requirement 4: Show the trip as steps in the open account, with the agency's credit

**User Story:** As a caseworker, I want the open account to show the trip as steps, with the day and the time and the agency's credit, so that I can tell a person where to board and the page claims no tie to the agency.

**Source:** the brief of this spec (the trip is shown as steps in the open row's card; the day and the time go with every trip; wherever a trip shows, the agency's name, its one text link and its line show with it; an unusable trips file is treated as absent). `bus-reach` Requirements 7, 8, 9 and 13.

#### Acceptance Criteria

1. WHEN a row is open and has a trip, THE Screen SHALL show in the Open_Account the Trip_Steps, taken from the Trips_File: each Leg with its stops, its Route_Labels, the Headsign of each ride where the Trips_File holds one, and, for a trip that holds a ride, its First_Departure.
2. WHEN the open row's trip is the Walking_Journey and the way is "On foot or by bus", THE Screen SHALL show the Walk_Offer_Words `No bus is faster.` in its card and no First_Departure.
3. THE Screen SHALL compute no time, stop or route itself, except the rounding of seconds up to minutes for display, the counts of the Headline and the minutes that only light the Picture (Requirement 10).
4. WHEN the Screen shows a trip, THE Screen SHALL show the Day_And_Time with it.
5. WHEN the Screen shows a trip, in the Open_Account, in the small print or on the Sheet, THE Screen SHALL show the Agency_Credit with it in that place: the Agency_Name as plain text, the Agency_Link and the Agency_Line word for word.
6. THE Screen SHALL show the Agency_Link as its one anchor element and the one `href` of the built page, with the address `https://www.rtcsnv.com/`, and SHALL hold no logo, no image element and no frame.
7. WHEN the Screen shows no trip, THE Screen SHALL NOT show the Agency_Link.
8. IF the Trips_File is absent or an Unusable_Trips_File, THEN THE Screen SHALL show the Trip_Absent_Text, no trip and no Day_And_Time, SHALL NOT say that no bus or no branch is in reach, and SHALL keep showing the rest of the Answer; every row is then a Row_No_Trip and nothing is lit by a bus.
9. THE test suite SHALL test criteria 1 to 7 on the made-up document and a made-up Trips_File for a Screen that shows one trip and for one that shows five, and SHALL fail when the built Screen shows a trip, in the Open_Account, the small print or the Sheet, without the Agency_Name, the Agency_Link, the Agency_Line or the Day_And_Time.
10. THE test suite SHALL test criterion 8 with the made-up Trips_Files of `bus-reach` Requirement 8, criterion 6, and with a made-up loader that refuses.

### Requirement 5: Offer the two buttons out

**User Story:** As a caseworker, I want "Directions" and "See the street" in the open account, so that I can open the route or the street in a new tab.

**Source:** the brief of this spec (the two buttons open the Google Maps addresses that `tech-additions.md` gives, in a new tab, as buttons and not as links, with no Google name or logo on the screen). `design.md`, decision D4 and "The two buttons out".

#### Acceptance Criteria

1. THE Open_Account SHALL hold the Maps_Buttons "Directions" and "See the street" as `button` elements and not as anchors.
2. WHEN a Maps_Button is pressed, THE System SHALL build its address in the Maps_Links_Module from the branch's address or position and open it with `window.open(url, '_blank', 'noopener')`.
3. THE Maps_Links_Module SHALL be the only module of `src/` that holds the address templates of the two buttons, and THE built Screen's output SHALL hold neither address before a button is pressed.
4. THE address of "Directions" SHALL carry the branch address, encoded, as its destination, and `travelmode` SHALL be `walking` exactly when the trip holds no ride and `transit` otherwise, and the address SHALL carry no parameter other than those that `tech-additions.md` gives in "The pick".
5. THE address of "See the street" SHALL carry the branch position and no other parameter than those that `tech-additions.md` gives in "The pick".
6. THE Screen SHALL show no Google name and no Google logo; the buttons SHALL read "Directions" and "See the street".
7. IF the new tab is blocked, THEN THE System SHALL have no other effect from the press.
8. THE test suite SHALL test criteria 4 and 5 with a property test of at least 100 cases: FOR ALL address strings and positions, the destination of the "Directions" address decodes to the address; `travelmode` is `walking` exactly when the made-up trip holds no ride; the "See the street" address holds the position; and no parameter other than those of the named part is present.
9. THE test suite SHALL test criteria 1 to 3, 6 and 7 with example tests on the made-up document and a made-up `window`, and by scanning `src/` for the address templates outside the Maps_Links_Module and the built output for any address of these two kinds.

### Requirement 6: Draw the Picture with two modules, one state and one report

**User Story:** As a maintainer, I want the two Picture_Modules to take the same state and report a pressed badge the same way, so that the list, the Open_Account and the controls never depend on the picture.

**Source:** the brief of this spec (two modules of its own, each given the same state and each reporting a pressed badge, so that the list, the open account and the controls do not change with the picture). `design.md`, "Shared state" and Property 9.

#### Acceptance Criteria

1. THE Screen SHALL give the City_Module and the Flat_Module the same Picture_Input, built by the screen model from the Screen_State and the Answer.
2. THE two modules SHALL each return a Picture_Output whose flags and badges carry only the Row_Keys of the rows of the Picture_Input, in the same overlay form.
3. THE Screen SHALL attach the one Badge_Report to every badge, whichever module drew it.
4. WHEN a badge is pressed, THE Reducer SHALL open that badge's row and leave the view, the way, the limit and the year as they were.
5. IF a badge is pressed whose row is missing, THEN THE System SHALL ignore the press and change no state.
6. THE list, the Open_Account, the Headline and the controls SHALL take no input from the Picture and SHALL be the same whichever module drew the Picture.
7. THE test suite SHALL test criteria 1 to 4 with a property test of at least 100 cases: FOR ALL Picture_Inputs, both modules return outputs whose badges and open flag carry only Row_Keys of the input rows, and FOR ALL Row_Keys of the input, pressing that badge gives the state with that row open and every other field unchanged.
8. THE test suite SHALL test criterion 5 with an example test.

### Requirement 7: Build the flat map first and keep it as the fallback

**User Story:** As a visitor, I want the flat street map drawn whenever the city cannot be, so that the Screen is complete wherever the city fails.

**Source:** the brief of this spec (the flat map of `ui.md`, in its night colours only, is built first and stays as the fallback; it is drawn in the city's place when the place has no file of building outlines, when that file is empty, or when the first drawing of the city takes longer than 3 seconds; a test of its own holds that with the building file taken away the page still shows the whole answer, on the flat map). `design.md`, "Fallback" and Properties 7 and 8.

#### Acceptance Criteria

1. THE Flat_Module SHALL draw the flat street map of `ui.md`, in its night colours only, from the Street_File, and the tasks SHALL build it before the City_Module.
2. WHEN the Building_File is absent, or has no building, or does not read, THE Screen SHALL draw the flat map in the city's place.
3. WHEN the first drawing of the city in a page load takes longer than 3,000 ms, THE Screen SHALL draw the flat map in the city's place, measuring from the start of that drawing and not counting the time that fetching the files took.
4. WHILE the Latch is `flat`, THE Screen SHALL keep the flat map until the page is loaded again, and the Latch SHALL NOT return to `city`; the measure is made once, for the first drawing of the city only.
5. IF no Street_File is read for the postcode, THEN THE Screen SHALL leave the Scene at the ground colour, with no marks, no View_Buttons and no credit line, and the panels SHALL carry the whole answer.
6. THE flat map SHALL show the credit "© OpenStreetMap contributors" alone.
7. THE test suite SHALL test criteria 2 to 4 with a property test of at least 1,000 cases: FOR ALL building files and elapsed times `t`, the module is `flat` exactly when the Building_File is absent or empty or `t` is more than 3,000 ms, and FOR ALL later sequences of frames and redraws a `flat` Latch stays `flat`.
8. THE test suite SHALL test, with an example test of its own, that with the Building_File taken away the made-up page shows the whole answer (the list, the Headline, the Open_Account, the closed list, the small print and the Sheet), on the flat map.
9. THE test suite SHALL test criterion 3 with a made-up clock at exactly 3,000 ms (city kept) and 3,001 ms (flat), and criterion 5 with an example test.

### Requirement 8: Never let the answer wait for the picture

**User Story:** As a visitor, I want the answer to appear first and change at once, so that a slow or missing picture never holds back the list, the trip or the sheet.

**Source:** the brief of this spec (the answer never waits for the picture; after a press the panels change at once and the picture is drawn again in the next frame; the screen is complete where the picture cannot be drawn). `design.md`, "Fallback", Property 7 and "Performance Considerations".

#### Acceptance Criteria

1. THE Screen SHALL write the list, the trip, what each bank's page says and the Sheet as plain HTML before the Street_File and the Building_File have been read.
2. WHEN a control or a badge is pressed, THE Screen SHALL change the panels synchronously and SHALL draw the Picture again in the next frame, and presses within one frame SHALL give one redraw.
3. WHILE the first drawing of the city runs, THE Scene SHALL show the ground colour and no spinner.
4. THE Screen SHALL read the Street_File and the Building_File in the background after a postcode is submitted.
5. FOR ALL answers, states and picture modes (`city`, `flat`, `none`), THE list, the Headline, the Open_Account, the Strip, the Closed_List, the small print and the Sheet_Model SHALL be equal, and the functions of the screen model SHALL take no picture mode and no picture file.
6. THE test suite SHALL test criteria 1 to 4 with a made-up document, a made-up clock and a made-up frame queue, finding the panels written before the files are read and changed before the frame runs.
7. THE test suite SHALL test criterion 5 with a property test of at least 1,000 cases, and with the page rendered with the Building_File taken away holding every text of the page rendered with it.

### Requirement 9: Compute the camera and its fit from the state alone

**User Story:** As a maintainer, I want the camera and its fit to be pure functions of the state, the files and the size of the scene, so that they are tested without a browser.

**Source:** the brief of this spec (the camera, the grading and the placing are functions of the state, the files and the size of the scene alone, so that each is tested without a browser). `ui-3d.md`, "The camera". `design.md`, "Camera" and Properties 10, 11 and 17.

#### Acceptance Criteria

1. THE Camera SHALL be computed for the view "This trip" and for the view "Wider area" as "The camera" of `ui-3d.md` gives, line by line: the direction, the distances behind and up, the looked-at point and its cap, the focal length and the table of the two views.
2. WHEN no row is open, THE Camera SHALL be computed by the "no answer" case of "The camera" of `ui-3d.md`, with the start as the only must-see point.
3. THE Fit SHALL multiply the whole vector from the looked-at point to the Camera, height included, by the back-off of "The camera", so that the viewing angle never changes, and SHALL stop when every must-see point lies inside the margins or after the step cap of the view.
4. IF a view never fits, THEN THE Fit SHALL leave the Camera at its last step.
5. WHEN a point lies less than the near clip in front of the Camera, THE projection SHALL give no point, and no street piece, park or building corner that near SHALL appear in the SVG.
6. THE Camera, the grading and the placing of marks and labels SHALL be pure functions of the Picture_Input and the files, and `src/picture/` SHALL import no DOM type, no `fetch` and no Node module, and SHALL read no clock and use no `Math.random`.
7. THE test suite SHALL test criteria 1 to 4 with a property test of at least 100 cases: FOR ALL Picture_Inputs, the fitted Camera's vector to the target is a positive multiple of the first Camera's, at most the step cap of back-offs is made, and below the cap every must-see point projects inside the margins.
8. THE test suite SHALL test criterion 5 with a property test of at least 100 cases: FOR ALL Cameras and points with depth under the near clip, the projection is null; and FOR ALL ground points with depth above it, projecting and then unprojecting gives the point within a stated tolerance.
9. THE test suite SHALL test criterion 6 with a property test of at least 100 cases (composing twice gives the same string; with distinct building depths, permuting the order of the buildings or the streets in the files does not change the string) and by scanning `src/picture/` for the forbidden imports and calls.
10. THE generators of the property tests SHALL produce on purpose: no rows, one row, a stop at the near clip, a street piece with an end behind the Camera, a scene of the stacked size and an empty building area.

### Requirement 10: Let light mean reach

**User Story:** As a caseworker, I want a lit street to mean a street that a person can reach within the chosen minutes, so that the picture never suggests a reach that the answer does not hold.

**Source:** the brief of this spec (the picture grades every street piece and building by its minutes on foot, by the same rule as the answer, straight lines times 1.3 at 4.5 km an hour; these minutes only light the picture and are never shown as a time; the amendment to `bus-reach` criterion 9 allows that grading and nothing more). `ui-3d.md`, "The one rule of the picture" and "Minutes, and what is lit". `design.md`, "Grading" and Properties 1 to 3.

#### Acceptance Criteria

1. THE System SHALL grade each street piece (by its midpoint) and each building (by the mean of its corners) by its minutes on foot from the Start: the straight line times 1.3, at 4.5 km an hour.
2. THE Bus_Light SHALL be present only WHEN the way is "On foot or by bus", the open row's trip is a bus trip and the open row is a Row_In_Reach, and the grade SHALL then take the smaller of the minutes on foot and the minutes to the last alighting stop plus the walk from it.
3. THE System SHALL give a point the Grade `well` when its minutes are at most the limit less the margin of "Minutes, and what is lit", `last5` when they are above that and at most the limit, and `out` when they are above the limit.
4. THE Grade of a point SHALL depend only on the point, the limit, the Start and the Bus_Light, and SHALL NOT depend on the other rows, the closed branches, the view, the year, the Camera or the size of the scene.
5. THE System SHALL NOT light a street because a bus runs along it.
6. THE System SHALL NOT show the minutes of the grading as a time, SHALL NOT put them in a label, and SHALL NOT use them to decide which rows are Rows_In_Reach.
7. WHEN the limit is widened, THE Grade of any point SHALL NOT become colder, and the Bus_Light SHALL NOT make the minutes of any point larger.
8. FOR ALL distances `d` of at least 0 metres, THE picture's walking minutes, rounded up to whole seconds, SHALL equal the whole seconds of `walkSeconds` of `src/timetable/search.ts` (a test may import it; the page build SHALL NOT).
9. THE test suite SHALL test criteria 1 to 5 and 7 with property tests of at least 1,000 cases for criterion 4 and at least 100 for the others (Properties 1 and 2 of `design.md`), with generators that place a point exactly at the limit and at the limit less five minutes.
10. THE test suite SHALL test criterion 8 with a property test of at least 100 cases and criterion 6 by scanning the SVG, the overlays and the screen model's text for a minutes figure of the grading.

### Requirement 11: Draw the streets and the buildings of the city

**User Story:** As a visitor, I want a city at night drawn from the street and building files, so that I can see where the branch is and how far it lies.

**Source:** the brief of this spec (the city of `ui-3d.md`, drawn with a camera of the app's own from the street file and a local file of building outlines). `ui-3d.md`, "What is drawn, back to front", "Streets" and "Buildings". `design.md`, "Streets, buildings" and Properties 12 and 13.

#### Acceptance Criteria

1. THE City_Module SHALL draw the layers of the SVG in the order of "What is drawn, back to front" of `ui-3d.md`.
2. THE City_Module SHALL draw the streets as one path for each class, grade and depth band, in the order of "Streets": out, then last5, then the underlay, then well; small class before large and far band before near within each grade, so that the number of street paths is at most the number of those groups.
3. THE City_Module SHALL draw no street name.
4. THE City_Module SHALL NOT draw a street piece with an end nearer than the near clip or beyond the depth limit of "Streets".
5. THE City_Module SHALL select, order and draw the buildings as "Buildings" of `ui-3d.md` gives: the height rule, the selection by depth and by ground pixel, the far roofs batched into at most one path for each grade and drawn before every other building, the rest sorted farthest first with ties broken by id, walls only where they face the Camera, then the roof.
6. THE City_Module SHALL give the building of a row of the list and of a closed branch its own role, SHALL NEVER fade it and SHALL NEVER merge it into the far roofs.
7. THE City_Module SHALL find the building of a branch as the nearest building centre within the radius of "Buildings", SHALL give a building shared by two rows once, and SHALL treat it as a branch in reach WHEN either row is in reach.
8. IF the building area is absent or empty, THEN THE City_Module SHALL draw no city (Requirement 7 then applies).
9. THE test suite SHALL test criteria 1 to 7 with property tests of at least 100 cases: FOR ALL Picture_Inputs, the layers appear in the stated order, the street paths in the stated order, buildings farthest first and far roofs before every other building; no wall that faces away is emitted; and a row's building and a closed branch's building are never faded or merged.
10. THE test suite SHALL test criteria 3 and 8 with example tests, and criterion 7 with two rows in one building.

### Requirement 12: Place the beams, flags and badges

**User Story:** As a caseworker, I want every row that is in the Picture to have its flag or badge, so that I can open any row from the Picture.

**Source:** the brief of this spec (the placing of flags, badges and labels is a function of the state, the files and the size of the scene). `ui-3d.md`, "Beams, flags and badges". `design.md`, "Marks and labels" and Properties 4 and 5.

#### Acceptance Criteria

1. THE System SHALL give each row that is in the Picture exactly one Mark: the flag for the open row and a badge for each other row.
2. THE System SHALL NOT draw a Mark for a row whose foot fails the band and bottom test of "Beams, flags and badges", and SHALL give a Row_No_Trip no Mark.
3. THE System SHALL place each Mark at the first place of the list for the view (`PLACES_THIS_TRIP` or `PLACES_WIDER` of the Measures_Module) that is clear of every Mark already placed by the stated clearance, lies inside the Band by the stated inset, is below the top limit and covers no stop by the stated clearance.
4. IF no place of the list is free, THEN THE System SHALL place the Mark at the first place of the list and mark it as forced, and SHALL NOT drop the Mark.
5. THE System SHALL draw the Mark of a Row_Out_Of_Reach in grey.
6. THE System SHALL place the open row's Mark first and the other rows' in list order.
7. THE test suite SHALL test criteria 1 to 4 and 6 with property tests of at least 1,000 cases: FOR ALL states, every row in the Picture has exactly one Mark, the open row's is the flag, and every Mark either meets all clearances of its list or equals the first place with `forced` set, which is set only when every place failed.
8. THE generators SHALL produce on purpose: a branch exactly at the edge of the Band, two rows in one building, and badges whose every place is taken.
9. THE test suite SHALL test criterion 5 with an example test.

### Requirement 13: Place the labels without overlap

**User Story:** As a caseworker, I want every label that is drawn to be readable, so that none lies on a flag, a badge or another label.

**Source:** `ui-3d.md`, "Labels". `design.md`, "Marks and labels" and Property 6.

#### Acceptance Criteria

1. THE System SHALL place the labels in the order of "Labels" of `ui-3d.md` (the start flag, the stops, the closed flags from bottom to top, the ring), each at the first place of its list that satisfies all clearances.
2. THE System SHALL place no label that overlaps another label by the stated clearances, or a flag, a badge, a beam, a stop, a cross, the start disc, the bus line, or the box that holds the View_Buttons and the credit.
3. THE System SHALL place every label inside the Band by its margin, below the top limit and above the bottom limit.
4. IF no place of a label's list is free, THEN THE System SHALL leave that label out and SHALL NOT force it.
5. THE test suite SHALL test criteria 1 to 4 with a property test of at least 1,000 cases: FOR ALL sets of label requests and obstacles, no two placed labels overlap by the clearances, none overlaps an obstacle, each lies inside the Band, and a label with no free place is in the list of omitted labels and is not drawn.
6. THE generators SHALL produce labels that fit nowhere.

### Requirement 14: Name the picture and its parts for a screen reader, and keep focus

**User Story:** As a visitor who uses a screen reader or a keyboard, I want the Picture and its marks to have names and focus, so that I can use them without seeing.

**Source:** `ui-3d.md`, "For a screen reader" and the tables "Components and their states" (the focus states). The brief of this spec (every state of the tables exists). `design.md`, "Security Considerations".

#### Acceptance Criteria

1. THE City_Module and the Flat_Module SHALL each give the Picture the accessible name that "For a screen reader" of `ui-3d.md` gives for that mode.
2. THE System SHALL give each badge and the open flag an accessible name that holds the bank's name as text, and SHALL set bank names only as element text and as `aria-label` attributes and never in the SVG string.
3. THE System SHALL make each badge a button reachable by the keyboard and SHALL show the focus state that the tables "Components and their states" give.
4. THE System SHALL set every string from a file or from a bank's cell as text, never as markup.
5. THE test suite SHALL test criteria 1 to 4 with example tests on the made-up document, and SHALL scan the SVG string for a bank name, and SHALL find none.

### Requirement 15: Take the closed branches as an input and show the strip of years

**User Story:** As a caseworker, I want a strip of years with a count sentence, so that I can see which branches have closed and in what year.

**Source:** the brief of this spec (the strip of years, with its count sentence, and the crosses show the closed branches that the `closed-branches` spec computes, with the closed branches within reach as an input of the screen, each with its position, its bank's name, its closing date and its year; the buttons run from "before 2019" to the latest year the saved history holds; the sentence's distance is the reach in use). `ui.md` and `ui-3d.md`, "The closed strip". `design.md`, "Closed input". Serves Demonstration_Path steps 1 and 4 only once `closed-branches` is done.

#### Acceptance Criteria

1. THE Screen SHALL take the closed branches within reach as an input, each with its position, its bank's name, its closing date as `YYYY-MM-DD` and its year, and SHALL read no file of the `closed-branches` spec.
2. THE Strip SHALL have the button "before 2019", then one button for each year from 2019 to the latest year that the saved history holds, each with its count as the `closed-branches` spec counts it, and the Screen SHALL only show those counts.
3. THE Strip's sentence SHALL be the sentence of "The closed strip" of `ui.md`, with the number of closed branches within reach and the distance filled in, the distance being the reach in use: the Reach_Box's value as the answer reads it.
4. IF no closed branch is within reach, THEN THE Screen SHALL show the sentence of `ui.md` for that case and SHALL leave the Strip's buttons out.
5. WHILE the Closed_Input is present, THE Screen SHALL show the Closed_Count_Sentence for the city and the flat map alike, with `m` equal to the number of crosses drawn in the Picture, `n` equal to the count on the chosen button, and `m` at most `n`.
6. THE Strip SHALL have the states of "Components and their states": all years, "before 2019", one year, a year with no closed branch, and none at all.
7. WHEN a year is picked, THE Screen SHALL move the view to "Wider area".
8. WHEN the Closed_Input is absent, THE Screen SHALL show no Strip, no cross, no Closed_List and no Closed_Count_Sentence, and the README SHALL say so beside the Strip and the crosses.
9. THE test suite SHALL test criteria 1 to 7 with made-up Closed_Inputs, including one with no closed branch, one with a year of 0, one with a branch whose foot lies outside the Picture, and a reach in the Reach_Box other than 10, and SHALL find the exact sentences.
10. THE test suite SHALL test criterion 5 with a property test of at least 100 cases (Property 16 of `design.md`).
11. THE tasks that need the Closed_Input SHALL be marked as waiting for `closed-branches`, and THE test suite SHALL NOT test criteria 1 to 7 against any file of `closed-branches`.

### Requirement 16: Write the struck-out list of closed branches and draw their crosses

**User Story:** As a caseworker, I want the closed branches in a plain text list, struck out and dated, beside the crosses of the Picture, so that the facts are in words as well as in a picture.

**Source:** the brief of this spec (the closed branches within reach as an input; the acceptance tests of `closed-branches`, locked on another branch, read the closed branches through `loadAllFiles`, `buildPageState`, `answerFor` and `render` of `src/page/dom.ts`). `design.md`, "Closed input", "The struck-out list" and Property 16.

#### Acceptance Criteria

1. WHEN `render` writes the answer, THE System SHALL write in the answer's root the Closed_List: one `li` for each closed branch within reach, holding an `s` element with the bank's name and the branch address, and the closing date as `YYYY-MM-DD` text in the same `li`.
2. THE Closed_List SHALL hold every closed branch within reach exactly once, whatever year is picked, whatever the view and whatever the Picture mode.
3. THE Page_Dom_Functions SHALL keep their names and inputs, and `answerFor(state, postcodeText, reachRaw)` SHALL still take the two boxes' text.
4. THE closed branches SHALL reach `render` in the view model that `answerFor` returns, as the `closed-branches` spec supplies them.
5. WHEN the Closed_Input is present, THE Picture SHALL draw a cross for each closed branch whose foot passes the inclusion test of "Closed branches" of `ui-3d.md`, beside the Closed_List and not instead of it.
6. THE System SHALL move a cross aside, on the side on which it already stands, by the stated amount, when it lies within the stated distance of a beam foot, a badge's lower centre or a stop, tested against each in turn.
7. WHEN a year is picked, THE Picture SHALL draw the closed flags of that year as "Closed branches" of `ui-3d.md` gives.
8. THE System SHALL NOT draw a cross for a closed branch whose foot is outside the Picture, and SHALL count it in `n` and not in `m`.
9. THE test suite SHALL test criteria 1 to 4 by reading the closed branches through the four Page_Dom_Functions on a made-up document, counting a branch as struck out only in an `s`, `del` or `strike` element or an element with an inline `line-through` style, with its `YYYY-MM-DD` date in that element or in its nearest `li`, `tr`, `dt`, `dd` or `p`.
10. THE test suite SHALL test criteria 2 and 8 with a property test of at least 100 cases (Property 16 of `design.md`): FOR ALL Closed_Inputs, states and Picture_Outputs, `m` equals `crossesDrawn` equals the number of crosses in the SVG, is at most `n`, and the Closed_List holds each closed branch within reach exactly once with its date in the same `li` as its `s` element.
11. THE test suite SHALL test criteria 5 to 7 with example tests.

### Requirement 17: Print the sheet from the text

**User Story:** As a caseworker, I want to print a sheet of the answer, so that a person can take it away without the picture.

**Source:** the brief of this spec (the sheet is plain HTML; the sheet is printed through the browser's own print with a print stylesheet). `tech.md`, "Stack and versions" and "What the app must keep by itself". `design.md`, "Not designed", Property 21.

#### Acceptance Criteria

1. THE Sheet SHALL be printed by the browser's own print, with a print stylesheet in the `<style>` element of `index.html`.
2. THE Sheet_Model SHALL hold, for every listed row, the cells that the list shows character for character, the branch address, the open trip, the sources and the dates they were read.
3. THE Sheet SHALL show the Agency_Credit and the Day_And_Time with every trip it shows.
4. THE Sheet SHALL show the date each source was read, and, wherever banks are named, the sentence "This app is not endorsed by, sponsored by or affiliated with any bank it names." once.
5. THE Sheet SHALL show, for an account whose page was not read, "terms not read; see the bank's page".
6. THE Sheet SHALL be one column of text in the text tokens, with no picture data, and SHALL NOT depend on the view, the year or the Picture mode.
7. WHEN the Closed_Input is present, THE Sheet SHALL show the Strip's part of the sheet; WHEN it is absent, THE Sheet SHALL show none.
8. THE test suite SHALL test criteria 2 and 6 with a property test of at least 100 cases (Property 21 of `design.md`): FOR ALL answers, the Sheet_Model holds each cell of the list, the branch address, the open trip, the sources and their dates, and holds no picture data, and is the same for every view, year and mode.
9. THE test suite SHALL test criteria 1, 3, 4, 5 and 7 with example tests for a sheet of one row and of five rows.

### Requirement 18: Fetch the street and building files once, outside Kiro

**User Story:** As a maintainer, I want one script for each file, run once by hand, so that the Picture has its map data and nothing is fetched while a visitor uses the app.

**Source:** the brief of this spec (the street file and the building file are fetched once by a script of this repository, which the tasks write and test with made-up data and no network; it asks one address for each file, saves nothing if a request fails, writes the date it asked beside each file, names the project and no person; it is run outside Kiro, after its address is read, and never by a task). `tech.md`, "Data sources". `design.md`, "The street and building scripts" and Property 19.

#### Acceptance Criteria

1. THE System SHALL have four data files, a Street_File and a Building_File for each Demonstration_Postcode, each with an OSM_Note beside it, in `data/streets/` and `data/buildings/` and nowhere else.
2. THE Street_File and the Building_File SHALL have the shapes of `design.md` ("Data Models"), and the parser SHALL throw, naming the file and the fault, on a `format` other than 1, a missing or non-five-digit postcode, an odd coordinate list, a building outline or a park with fewer than four points, a street with fewer than two points, a number that is not whole, or a name on a street that is not of class 1.
3. THE Fetch_Scripts SHALL ask the Overpass_Address, one request for each file, four in all, one after the other, with at most one in flight.
4. THE Fetch_Scripts SHALL keep a way with `highway` of `motorway`, `trunk` or `primary` as class 1, of `secondary` or `tertiary` as class 2, and of `residential`, `unclassified` or `living_street` as class 3, SHALL keep no other `highway` value, and SHALL keep a name for class 1 only.
5. THE Fetch_Scripts SHALL keep as parks only ways with `leisure=park`, and no relation and no other tag.
6. THE Fetch_Scripts SHALL keep and quantise the data and set the building height as "How the building file is made" of `tech-additions-3d.md` and "How the map file is made" of `tech-additions.md` give, and SHALL leave out a building outline or a park with fewer than four points and a street with fewer than two points.
7. THE Fetch_Scripts SHALL centre the box of each file on the postcode's Centre from the saved gazetteer copy, at the size that `tech-additions.md` and `tech-additions-3d.md` give, grown to hold every branch of that postcode's Answer and the stops of its trips plus a margin, the size and the margin being named constants, and the OSM_Note SHALL record the box asked for.
8. IF the Trips_File is absent, THEN THE Fetch_Scripts SHALL stop and say so.
9. THE Fetch_Scripts SHALL send a `User-Agent` header that names the project's script and a version, and SHALL send no personal detail and no e-mail address.
10. IF a request fails, answers other than 200 or answers in a shape the script does not know, or the area has no element, THEN THE Fetch_Scripts SHALL stop with a plain message, SHALL save nothing, and SHALL leave any earlier file as it was; the two files of a pair SHALL be written to temporary files first and renamed only when both are ready.
11. THE OSM_Note SHALL give the one address asked, the number of requests (1), the date and time the script asked (`requestedAt`), the box asked for and the number of records received, and the date the script asked SHALL be the date that the Screen's small print and the README give for the file.
12. THE Fetch_Scripts SHALL export their pure parts and SHALL call `main` only when run directly, and `package.json` SHALL hold the scripts `fetch:streets` and `fetch:buildings`, each taking the postcode, with no package added.
13. THE tasks SHALL NOT run a Fetch_Script, and the scripts SHALL be run outside Kiro by the maintainer after the address is read.
14. THE Screen SHALL fetch no outside file while a visitor uses the app.
15. THE test suite SHALL test criteria 3 to 12 with made-up service answers, a made-up `fetchFn` and a temporary folder, with no network and no run of `main`, including a failed request, a non-200 answer, an unknown shape, an empty area and a failed write at each step, and SHALL find in each failure no file created and no earlier file changed.
16. THE test suite SHALL test criteria 2, 4, 6 and 9 with a property test of at least 100 cases (Property 19 of `design.md`): FOR ALL made-up service answers, quantising and reading back gives coordinates within one unit of the fifth decimal; a building outline or a park with fewer than four points, or a street with fewer than two points, never reaches a file; each request carries the client name and no e-mail address.
17. THE test suite SHALL test criterion 14 by scanning `src/` for network calls other than the page's loading of its own files.

### Requirement 19: Keep the font files with their licence

**User Story:** As a maintainer, I want the font files in the repository with their licence, so that the Screen shows its type without an outside request and the licence holds.

**Source:** the brief of this spec (the font files of Barlow and Barlow Semi Condensed, with their licence, put in place outside Kiro, with their licence text and copyright notice). `tech.md`, "Data sources" (SIL Open Font License 1.1).

#### Acceptance Criteria

1. THE System SHALL have in `data/fonts/` the WOFF2 files of Barlow 400, 500 and 600 and Barlow Semi Condensed 600, each named as the fonts' own project names it, the licence text and the copyright notice, and no other file.
2. THE `@font-face` rules of `index.html` SHALL name the Font_Files by relative addresses of the page's own origin and no other address.
3. IF a Font_File is missing, THEN THE stylesheet's own font stack SHALL give the browser's fallback face and no text SHALL change.
4. THE Font_Files, the licence text and the copyright notice SHALL be put in place outside Kiro, and no task SHALL download them.
5. THE Screen SHALL show no credit for the fonts on the page.
6. THE test suite SHALL test criterion 2 by scanning the built `index.html` for every address in `@font-face` and every other style address, and SHALL find only relative addresses under `data/fonts/`.
7. THE test suite SHALL test criterion 1 by reading the folder when the files are present, and SHALL skip with a reason that says that the font files are not yet in place when they are not.

### Requirement 20: Serve and publish the new folders and nothing else

**User Story:** As a visitor to the published site, I want the Screen to read its new files from its own origin, locally and on the published site, without anything of the timetable going out.

**Source:** the brief of this spec (the new files sit in folders of their own that hold nothing else; the Dev_Server serves them through entries in SERVED and the Pages workflow publishes them through copy lines of its own, as `bus-reach`'s Requirement 14 does for the Trips_File, and no other new path; nothing under `data/timetables/` is ever served or published). `design.md`, "Serving and publishing".

#### Acceptance Criteria

1. THE Dev_Server SHALL hold in SERVED three new prefix entries, `/data/streets/` (root `data/streets`), `/data/buildings/` (root `data/buildings`) and `/data/fonts/` (root `data/fonts`), of the same form as the existing `/data/cache/` entry, and no other new entry.
2. THE Dev_Server SHALL answer as not found a path that climbs out of a folder, an encoded path, the folder path itself and any path under `data/timetables/`.
3. THE Pages_Workflow SHALL copy `data/streets`, `data/buildings` and `data/fonts` into the Site_Folder, each only when the folder exists, so that a clone with a folder absent does not fail the step.
4. THE check of the Site_Folder SHALL fail WHEN a copied folder holds a file whose extension is not of its kind (`.json` for the first two; `.woff2` and `.txt` for the fonts), and WHEN `_site/data/timetables` is present.
5. THE Pages_Workflow SHALL NOT copy `data/` as a whole and SHALL name `data/timetables/` in no copy line.
6. THE existing entries of SERVED and the existing lines of the Pages_Workflow, including those for `data/derived/trips.json`, SHALL stay as they are, and `.gitignore` SHALL NOT be changed by this spec's tasks.
7. THE test suite SHALL test criteria 1 and 2 by importing `SERVED` from `scripts/dev-server.mjs` and resolving made-up request paths: a path inside each folder (served), a path that climbs out, an encoded one, the folder path and a path under `data/timetables/` (none served).
8. THE test suite SHALL test criteria 3 to 5 by reading `.github/workflows/pages.yml` as text and finding the three guarded copy lines, no line that copies `data/` as a whole, no line that names `data/timetables/` and the check of the Site_Folder, and SHALL NOT run the Pages_Workflow.

### Requirement 21: Credit the sources that the Screen uses, and no other

**User Story:** As a reader of the Screen, the README and the data terms, I want the sources named that the app uses, so that the licences are kept and nothing unused is credited.

**Source:** the brief of this spec (the credit lines; the README's part "Sources and credits"; `docs/kiro/data-terms.md` gets a section for the OpenStreetMap files and one for the Barlow fonts, with its list of what is not under the MIT licence and a dated note on the sources weighed and not used). `tech.md`, "Data sources". `design.md`, "Documents and README".

#### Acceptance Criteria

1. THE City_Module SHALL show, word for word, the credit "© OpenStreetMap contributors · Light marks reach; heights not to scale" (`ui-3d.md`, table "What the city changes in ui.md", row "The credit on the picture") and THE Flat_Module SHALL show "© OpenStreetMap contributors" alone; this criterion fixes the credits, and no other part of this document SHALL give them different words.
2. THE README's part "Sources and credits" SHALL add the two OpenStreetMap files with the credit "© OpenStreetMap contributors" and the statement that they stay under the Open Database License, and SHALL add no credit for the font files, which keep their licence beside them.
3. THE README's parts "What it does today", "Not built yet" and "How to run it" SHALL be updated to say what the app does when this spec ends, including the two fetch commands (run outside Kiro) and the new folders.
4. THE README SHALL carry, beside each of these parts of the Screen, a marker of its own that reads "not run" until it has been seen working here on real data: the city, the flat map, the fallback, the Strip and the crosses, the two Maps_Buttons and the Sheet.
5. Data_Terms SHALL gain a section for the OpenStreetMap files (the source, the terms as read with their date, what the terms ask, and the date each file was fetched, written when the files exist) and a section for the Barlow typefaces (the source, SIL Open Font License 1.1 as read with its date, what the terms ask).
6. THE list in Data_Terms of what is not under the MIT licence SHALL name the two kinds of file.
7. Data_Terms SHALL gain a dated note that says that its sections on the aerial photographs, the laser survey, the terrain tiles, the sky photograph, the typefaces Source Serif 4 and Libre Franklin, three.js and laz-perf are of sources weighed for an earlier design and not used, so that none is credited on the Screen or in the README, and the text block that it gives for the README SHALL NOT be copied for those sources.
8. THE test suite SHALL test criteria 1, 2, 4 and 7 by finding the exact credit lines in the built Picture's output and the exact words in the README and in Data_Terms, and by finding no credit for a source named in criterion 7 in the built Screen or the README.
9. THE test suite SHALL test criterion 4 by finding next to each named part a marker of its own that reads "not run" or "run" with a date, and no single blanket statement in its place.

### Requirement 22: Amend the earlier specs, with dated notes

**User Story:** As a maintainer, I want each earlier requirement that this spec changes to be changed first in its own document, so that the specs and the code never disagree.

**Source:** the brief of this spec (this spec amends `bus-reach`'s Requirement 7 and its tests, as `bus-reach` amended `plain-screen`; `plain-screen`'s Requirement 6, `account-terms`' Requirement 7 and `bus-reach`'s Requirement 9 are amended to allow the two addresses). `design.md`, "Amendments to the earlier specs". `.kiro/steering/spec-conventions.md`, "When the plan changes".

#### Acceptance Criteria

1. WHEN the tasks of this spec are carried out, THE System SHALL make each amendment of this Requirement first in the requirements, and in the design and test where the earlier spec names one, with a dated note that names this spec, the date being the day the task is carried out, and a test that an amendment changes SHALL be changed before the code.
2. THE System SHALL amend `bus-reach` Requirement 7, criteria 1 to 3 and its Glossary entries Chosen_Minutes and Mode, so that the chosen minutes are 15, 30 and 45 with 30 chosen first, and the Mode is chosen by the two Way_Buttons "On foot" and "On foot or by bus" with the second chosen first, as visible buttons and not drop-downs.
3. THE System SHALL amend `bus-reach` Requirement 7, criteria 5 and 6, so that a row out of reach by the chosen way and minutes stays in the list, in grey, with its minutes struck through and can be opened, in the state "open and out of reach" of `ui.md`; "offered" means counted in the Headline as within reach, and a row out of reach never is; only a row within reach is counted and lit; and a branch with no trip computed is never counted as within reach and never called out of reach (criterion 12 stands).
4. THE System SHALL amend `bus-reach` Requirement 7, criteria 8, 10 and 11, so that the trip is shown as steps in the Open_Account, the Headline takes the place of the Count_Sentence and of the Smallest_Minutes sentence, those two sentences and their tests are removed with a note that the Headline replaces them, and the No_Trip_Line stays under the Headline whenever it applies, with its test.
5. THE System SHALL amend `bus-reach` Requirement 6, its writer, its reader and their round-trip property, so that each ride in the Trips_File gains `boardingPosition` and `alightingPosition`, each a latitude and a longitude, taken by `npm run trips` from the timetable's own stop records; the reader SHALL require both on every ride and refuse a ride without them as malformed, so that a Trips_File written before the amendment is an Unusable_Trips_File and is treated as absent; the round-trip property SHALL cover the two positions; and no trip SHALL be computed differently.
6. THE System SHALL NOT run `npm run trips` on a real timetable in any task; the saved `data/derived/trips.json` is written again by the maintainer.
7. THE System SHALL amend `bus-reach` Requirement 7, criterion 9, to allow exactly one more computation: the grading of Requirement 10, which only lights the Picture and is never shown as a time, never put in a label and never used to decide which rows are within reach.
8. THE System SHALL amend `bus-reach` Requirement 7, criteria 16 to 21 (its tests), to match: the tests find the new options, the three forms of the Headline, the grey rows and no Count_Sentence.
9. THE System SHALL amend `bus-reach` Requirement 9 to allow, besides the Agency_Link, the two Google Maps addresses that the Maps_Links_Module builds when a Maps_Button is pressed, opened in a new tab from a button, and no other address, and the Agency_Credit SHALL stand with every trip shown, in the Open_Account, the small print and the Sheet.
10. THE System SHALL amend `plain-screen` Requirement 6, criteria 2 and 7, and its test, to the same allowance, and so that the font files named by `@font-face` in `index.html` are loaded from the page's own origin under `data/fonts/`, which criterion 2 already allows.
11. THE System SHALL amend `account-terms` Requirement 7, criteria 1 and 5, and the test named "account-terms Req 7.1, 7.2" in `tests/page-build.test.ts`, so that "no style that loads an address" allows the `@font-face` addresses under `data/fonts/`, relative and of the page's own origin; so that the two Google Maps addresses are allowed only in the Maps_Links_Module and the built page's rendered output holds none; so that the one anchor and the one `href` stay the Agency_Link's; and so that the built page still holds no image element and no logo (an inline SVG is not an image element).
12. THE System SHALL NOT amend `plain-screen` Requirement 1, and its Postcode_Box, Reach_Box, submit button and their tests SHALL stay.
13. THE System SHALL read `tests/page-render-rule.property.test.ts` and SHALL change it only if it searches more than the rule's own element for an anchor or an `href`.
14. THE test suite SHALL test criteria 5 and 11 with the changed tests: a property test of at least 100 cases (the round trip of the writer and reader, covering the two positions), an example test that a ride without them is refused as malformed, and the changed scan of `tests/page-build.test.ts`.
15. THE test suite SHALL test criteria 2 to 4, 7 to 9 and 10 by the changed tests of `bus-reach`, `plain-screen` and `account-terms`, and the changes SHALL weaken, skip or delete no test to pass.

### Requirement 23: Keep the claims the product never makes

**User Story:** As a maintainer, I want every sentence of the Screen to keep the product's limits, so that the app claims nothing it does not compute.

**Source:** `product.md`, "Never claimed"; `working-agreement`, "Honesty"; `tech.md`, "What the app must keep by itself". The brief of this spec (keep every line of the product steering's list of claims that are never made).

#### Acceptance Criteria

1. THE Screen SHALL pass every word and naming test of `plain-screen` and `account-terms` (including the Banned_Words and the naming of "low-cost") for every sentence, label and heading that the Screen itself writes.
2. THE Screen SHALL NOT say "no fee", "free" or "no minimum" unless the bank's page was read and says so, SHALL NOT say "certified", "certified by" or "guaranteed" of an account unless that page says so with its address beside it as text, and SHALL show no logo.
3. THE Screen SHALL NOT say who may open an account except in the page's own words under "Who may open it, as the bank's page says", and SHALL NOT say that a bank will accept a person or advise opening a particular account.
4. THE Screen SHALL NOT say "every account" or "all banks", "door to door", or any bus figure that the app did not compute, and SHALL show no count of listed accounts as a measure of accuracy.
5. THE Screen SHALL NOT state any branch fact that the FDIC register lacks, and SHALL NOT claim that unbanked people asked for it or that any office answered.
6. WHERE banks are named, THE Screen SHALL say once "This app is not endorsed by, sponsored by or affiliated with any bank it names."
7. THE Screen SHALL show the date each source was read on every answer and on the Sheet.
8. THE Screen SHALL hold no fact about one bank in code.
9. THE test suite SHALL test criteria 1 to 8 with a property test of at least 100 cases (Property 20 of `design.md`) over the sentences of the screen model and the Picture's overlays, a scan of `src/` for a bank's name, and example tests of criteria 2, 6 and 7.

### Requirement 24: Serve the Demonstration_Path and put the closed-branches tasks last

**User Story:** As a maintainer, I want the Screen's steps clear and the tasks that need `closed-branches` last, so that the rest can be built and walked without them.

**Source:** the brief of this spec (the screen serves steps 1 to 7 of the demonstration path, steps 1 and 4 only once `closed-branches` is done; the tasks that need that input come last). `.kiro/steering/demo-path.md`. `design.md`, "The closed-branches input and the tasks that come last".

#### Acceptance Criteria

1. THE Screen SHALL serve steps 2, 3, 5, 6 and 7 of the Demonstration_Path, and steps 1 and 4 WHEN `closed-branches` is done and the Closed_Input is present.
2. THE tasks that need the Closed_Input SHALL come last: the closed input module and its tests, the Strip's DOM, the Closed_List that `render` writes, the crosses and the closed layers of both modules, the closed flags, the Closed_Count_Sentence, the Strip's part of the Sheet, and steps 1 and 4 of the Screen_Walk and the Screen_Hand_Check.
3. IF `closed-branches` is not merged when those tasks come, THEN THE tasks SHALL NOT be run, the README SHALL say so beside the Strip and the crosses, and the tasks not run SHALL be listed.
4. UNTIL the Closed_Input exists, THE Picture_Input's `closed` SHALL be absent and the Screen SHALL show no Strip, no cross, no Closed_List and no Closed_Count_Sentence.
5. THE test suite SHALL test criterion 4 with an example test with the Closed_Input absent.

### Requirement 25: Walk the Screen, check it by hand, and set the README markers

**User Story:** As a maintainer, I want the Screen walked and checked before it is called run, so that "run" is said only of what has been seen working here on real data.

**Source:** the brief of this spec (a Walk closes the spec: Kiro walks the screen in a real browser through the playwright MCP server; a Hand_Check is made outside Kiro; the README says "not run" of the screen until both are recorded; a last task then turns that marker to "run", with the date). `working-agreement`, "Done means". `design.md`, "Walk and Hand_Check". The last task of every spec runs `npm run accept` and records the result (`.kiro/steering/spec-conventions.md`).

#### Acceptance Criteria

1. THE Screen_Walk SHALL walk the Screen for each Demonstration_Postcode through each state that the Demonstration_Path shows: the first screen with "This trip" and "All"; each limit and each way; a row opened and another opened by its badge; "Wider area"; a picked year (once the Closed_Input exists); "Directions" and "See the street" (the address each would open, read from the press with the new tab intercepted and not followed); the print preview; and the fallback, forced by taking the Building_File away or by the injected clock.
2. THE Screen_Walk SHALL be recorded as a report and screenshots under `docs/kiro/evidence/` that name no bank, and the report SHALL say which steps of the Demonstration_Path it covered (2, 3, 5, 6 and 7; and 1 and 4 once the Closed_Input exists).
3. THE Screen_Walk SHALL NOT use a mocked step, and a step that cannot work SHALL stop the Screen_Walk with a statement of what blocks it.
4. THE Screen_Hand_Check SHALL be made outside Kiro in a browser, for the Demonstration_Postcodes, and SHALL find that the Screen shows each value as the project's files hold it, the credits, the two buttons' addresses, the printed sheet and, by eye, the stacked layout under 1360 px and the fallback; it SHALL be recorded in `docs/kiro/log.md`.
5. THE README SHALL say "not run" of the Screen until both the Screen_Walk and the Screen_Hand_Check are recorded.
6. WHEN both are recorded, THE task just before the last task, which runs `npm run accept`, SHALL change the README's "not run" marker of each part that the records cover to "run", with the date, and SHALL leave every other marker as it is.
7. THE last task of the tasks SHALL run `npm run accept` and record the result; IF it says `keys file missing`, THEN THE task SHALL report it and change nothing.
8. THE Screen_Walk and the Screen_Hand_Check SHALL NOT be gates of `npm test`.
9. THE test suite SHALL test criterion 5 by reading the README and finding the marker "not run" beside the Screen's parts of Requirement 21, criterion 4, until the records exist.

### Requirement 26: Do the plainest thing where the design pages leave a part undesigned

**User Story:** As a maintainer, I want each part that the pages say is not designed to have a stated plain treatment, so that the Screen is complete and no part is invented.

**Source:** the brief of this spec (where `ui.md` or `ui-3d.md` says that something is not designed, do the plainest thing that keeps the screen complete, and list it). `design.md`, "Not designed, and the plainest thing done".

#### Acceptance Criteria

1. THE Screen SHALL, for the phone beyond the stacking under 1360 px, use the stacked layout and nothing more, with the Band as the whole scene width and no rule for narrower widths.
2. THE Screen SHALL, for the stacked city, use the same functions with the stated scale of 0.6 on the beam and limit measures.
3. THE Screen SHALL, for the fallback state, draw the flat map in the same layout with the same buttons.
4. THE Sheet SHALL, beyond its list, be one column of text in the text tokens with the accounts in list order, the cells of the list, the branch address, the open trip, the sources with their dates, and the sentences about the banks and the agency, and no page-break rule.
5. THE Screen SHALL use no motion.
6. THE Screen SHALL, for a Row_No_Trip, show the row in the list with an en dash in the minutes square, no strike-through, no amber and the second line "no trip computed here", no Mark in the Picture, and no count.
7. THE Screen SHALL, for an open row that is out of reach on a bus trip, show its flag in grey, light nothing by the bus and draw the bus line and the stops as for any open trip.
8. THE Screen SHALL NOT show a place name beside the Postcode_Box, because the saved gazetteer gives none.
9. THE Reach_Box SHALL be a label and one number box with the page's own id, with no unit control and no slider.
10. THE margin of the box of each Street_File and Building_File SHALL be one named constant, and its value SHALL be written in the file's OSM_Note with the box asked for.
11. WHERE no Street_File is read, THE Screen SHALL do as Requirement 7, criterion 5 says.
12. THE test suite SHALL test criteria 1 to 9 with example tests on the made-up document, and criterion 10 with an example test of the fetch script's note.

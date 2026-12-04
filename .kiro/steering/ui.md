---
inclusion: fileMatch
fileMatchPattern: ["src/page/**", "**/*.css", "**/*.tsx", "**/*.html"]
---

# UI: Night Teller

Source: `docs/research/ui.md` and `docs/research/ui-3d.md`. Reference only; no code comes from them. Where the two differ, `ui-3d.md` governs. Ask the maintainer on any NOT DECIDED.
Nothing here has run in this repository. Say "not run" until a screen is seen working here on real data.

## The designed screen
- The designed screen is the 3D night city of `ui-3d.md`: one inline SVG drawn by the app with its own camera. No 3D library, no scene engine, no map library, no tiles.
- The flat street map of `ui.md` is built first. It stays in the app as the fallback, in its night colours, in the same layout and with the same two view buttons.
- The fallback replaces the city when the place has no building-outline file, when that file is empty, or when the first drawing takes longer than 3 seconds. Once on the fallback, the screen stays there until the page is loaded again.
- Layout, dark surfaces, rows and the closed strip's count belong to the screen, with the city and with the fallback alike. Only the picture differs. No data, control or word of the answer changes.

## Where the measures are
Read these parts before drawing or styling. Do not restate their numbers here or in code comments.
- Layout at 1440 by 810, the free band, stacked layout under 1360 px: `ui-3d.md`, "The layout at 1440 by 810".
- Tokens of the dark surfaces and of the city: `ui-3d.md`, "Tokens that change".
- Tokens of the light surfaces (the open account's sheet, the print) and of the fallback map, radii, type: `ui.md`, "Tokens".
- Camera, the two views, the fit: `ui-3d.md`, "The camera".
- Streets, buildings, fading: `ui-3d.md`, "Streets" and "Buildings".
- Beams, flags, badges and their placing: `ui-3d.md`, "Beams, flags and badges".
- Closed branches, their crosses and the count sentence: `ui-3d.md`, "Closed branches".
- Labels and their placing: `ui-3d.md`, "Labels".
- Draw order: `ui-3d.md`, "What is drawn, back to front".
- Every state a component must have: "Components and their states" in both pages.
- The flat map's drawing table: `ui.md`, "The flat street map".

## The rules that decide the rest
- Light means reach. A building or a street is warm only when it is within the chosen limit, on foot from the start or, for an open bus trip in reach, on foot from the stop where it gets off. Nothing else is lit. The rule and its grades are in `ui-3d.md`, "The one rule of the picture" and "Minutes, and what is lit".
- Minutes on screen are the answer's own: the straight line times 1.3, at 4.5 km an hour. The picture grades every street piece and building by the same rule to light it, and shows no minutes of its own.
- Three soft lights are allowed, each with a meaning: the pool at the start, the pool under a branch in reach, the underlay of streets well in reach. No other glow.
- Every control does something. A control, chart or number box with no use is taken out.
- Few words. Labels of one to three words. No paragraph except the small print.
- No camera movement the person did not start. No animation. A change of view may be a cut.
- Use the tokens. Never a raw value.
- Light panels use ink for what can be pressed. Amber is for a branch in reach and, on dark surfaces, for what is chosen. Never amber text on white.

## The words
- The headline has three forms (several, one, none), the line under it, the card, the closed strip and the small print: as written in `ui.md`, "The main part: the answer".
- The headline for none is the one `ui.md` gives for none.
- The closed strip always says how many closed branches are in the picture, so the picture never passes for the whole register.
- A bank's page address is plain text, never a link. The date read sits beside it. A field the page does not state reads "Not stated on the page".
- The small print carries the sources, their dates, the walk rule and the sentence of `tech.md` that the app is not endorsed by, sponsored by or affiliated with any bank or transit agency it names.
- Do not say or suggest that the picture shows real lamps, real building heights or a photograph, or that the crosses are all the closed branches. The credit on the picture says heights are not to scale.

## Print
- The printed sheet is the answer as text: the accounts, each branch's address, the open trip, what each bank's page says with its address and the date read, the sources and their dates. No buttons, no map, no picture.

## Accessibility
- The list and the sheet carry the whole answer without the picture.
- The picture has a name, and each badge is a button with a name. Names are in `ui-3d.md`, "For a screen reader". After a badge is pressed, focus moves to its row.
- Flags of the start, labels of the stops, labels of closed branches and the ring's label are text.

## Not allowed
- A bank's or the transit agency's logo, colours or typeface. The timetable file is never offered for download.
- A drop-down where two or three visible buttons do. Pill shapes. A band of one strong colour. A coloured phrase in a headline. A cream page. Emoji as icons. A printed timetable's form as the screen.
- Blur over the picture, lens effects, decorative fog.
- Any text read from a bank's website by a program.
- Everything in `product.md`, "Never claimed".

## Not designed
- The phone beyond the stacking under 1360 px. The stacked city and the fallback were not drawn in the design step.
- The printed sheet beyond the list above.
- Motion.

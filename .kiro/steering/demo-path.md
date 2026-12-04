---
inclusion: manual
---

# Demo path: Night Teller

Source: `docs/research/demo-path.md`. Reference only. Ask the maintainer on any NOT DECIDED.
Step 2 and part of step 6 were seen working here on real data on 3 December 2026 (plain-screen; docs/kiro/log.md). Part of step 6 also covers the Standards_Cell of account-terms, seen on 3 December 2026. Every other step is "not run" until it is seen working here on real data.

## Rule
The video must show the app as it works. A mocked step counts as not done.
Every number the video or screen states comes from the app's own run on its own data.

## Place
Las Vegas only. First postcode 89169. Second postcode 89115, where accounts lie within 10 km and none within 30 minutes.
Nothing outside the Las Vegas valley is shown. No bus trip has run anywhere else.

## Steps, in order
1. Closed branches near 89169, for the banks in the maintainer's table, each with its FDIC date. The count and its split by year come from the app.
2. Type 89169. The low-cost accounts in reach, nearest first, with the count of accounts reachable in 30 minutes.
3. Open one row. It shows the leaving time, the walk in minutes, the route, the stop, the time off the bus, and the final walk. The walk is a straight line times 1.3 at 4.5 km an hour, and the screen says so.
4. A closed branch's label shows the bank, "closed", and the FDIC date.
5. Type 89115. The headline for "none in reach" is the one `docs/research/ui.md` gives for none. The screen shows the nearest account's minutes by bus, computed by the app.
6. For the chosen account, show what the bank's own page says: monthly fee and how it is waived, opening deposit, overdraft rule, the address of the page as text (never a link), and the date read. Say once what "low-cost" means here, from the maintainer's rule. If the page was not read: "terms not read; see the bank's page".
7. The printed sheet. NOT RUN; see the printed sheet of `docs/research/ui.md`.
8. A closing line with two counts computed by the app on the maintainer's table: accounts within 10 km, and accounts within 30 minutes without a car, over the 30 Nevada postcodes, leaving 10:00 on Tuesday 24 November 2026.
9. "Every line can be checked": the branch in the register, the bus in the timetable, the account on the bank's page, each with its date. State a count of replayed trips only if the app computes it.

## Words
- Say "low-cost account" every time. Fresh readers given no word for the kind of account said only "bank accounts".
- Use "closed" only as what the FDIC register records.
- Never claim "free", "no fee", "no minimum", "certified" or "door to door" beyond `product.md`.
- Where banks are named, say once: "This app is not endorsed by, sponsored by or affiliated with any bank it names."

## Timetable
- The timetable file stays in `data/timetables/` and is never published. Only trips the app computes may be shown.
- Name the transit agency in plain text. No logo. Link as text only. Add a line that the app is not affiliated with it.
- If `data/timetables/` is empty, stop and say so.

## What the film may say about Kiro
- Only what the build left behind, shown in Kiro's own window beside the file that does it.
- What a check caught: only what `docs/kiro/` logs record as refused or failed, with the counterexample.
- Say "proved" only of a Lean proof that Kiro wrote and Lean accepted, and always "for a model". Never that the app or its trip is proved.
- Do not say another model reviewed the code. It is written under Auto, which may use any model.

## Every step needs
- The same real data the deployed app serves.
- A result within a time that is NOT DECIDED, set when the first screen exists.
- No dependence on a service that could be down on the day. Federal files are served from the app's own saved copy, with its date.

## When a task touches a step
State which step. After the task, run that step by hand in the browser and say what was seen.

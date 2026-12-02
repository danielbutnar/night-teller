Design notes made before the build, outside Kiro, with Claude (Anthropic), 18 to 25 November 2026. Reference only: no code from it is in this repository.

# For Kiro: the demo path (the skeleton's `steering/demo-path.md`, rewritten from the design step)

Written 18 November 2026. Rewritten 25 November 2026 so that it can be copied into a public repository. Reference for the steering file Kiro writes. It replaces the skeleton's table, which was filled from the research's first proposal (another town, with the bus trip marked NOT RUN). Since then the trip has run once, in Las Vegas, so the demonstration moves there.

> **What this page leaves out, on purpose.** It holds no bank's name and no figure taken from or measured with the certified list, and no route, stop or time from the transit agency's timetable. Where the research has such a value, the page shows a slot in square brackets. The page as it stood before, with the research's own values, is kept outside the entry and is never copied into it.

The rule, from the event: the project "must function as depicted in the video". A step that is mocked counts as not done. A number the film states about the product comes from the build's own run, not from the research's.

**The accounts (Daniel, 18 November).** The entry does not use the certified list. Each account is a row of a table whose rows hold what he read on the bank's own website, with the page's address, its own figures and the date read. Figures measured with the list are the research's evidence and are not shown in public; none is on this page.

## What can be shown, and whether it has ever run

"Run in the research" means the research's own scripts produced this on real data. "Pictured" means the design step made a private frame of it from that data. Nothing below has run in the entry's repository until its spec is done.

| On screen | The real data behind it | Run in the research? | Pictured in the design step? |
|---|---|---|---|
| Las Vegas at dusk; the pale lights, each a closed branch with its date | The federal register's closings since 2019 within 10 km of the centre of 89169, for the banks in Daniel's table. The count, and its split by year, come from the build | Yes, for an earlier set of banks | Yes, as a still and in a first cut of the film |
| 89169 typed; the low-cost accounts in reach, nearest first: "[n] low-cost accounts at branches you can reach in 30 minutes" | Daniel's table joined to the register, with the one timetable. Which accounts, and their minutes: the build | Yes, with an earlier source for the accounts, and with the banks' own sites as search results gave them | Yes, privately. Daniel's 4 went to that frame |
| One row open: "Leave [time], walk [n] min"; "[route] leaves [time] from [stop], off at [time]"; "Walk [n] min, there by [time]"; the route as a line on its road | The Las Vegas valley agency's timetable, the copy Daniel put in place. One run: Tuesday 24 November 2026, leaving 10:00. Walks are straight lines times 1.3 at 4.5 km an hour. **Daniel's answers of 25 November on the agency's terms:** the timetable file itself is not made public; trips computed from it may be shown; the agency is named in plain text, with no logo, a text-only link and a line that the app is not affiliated with it | **Yes, once.** One agency, one day, one hour, 30 postcodes | Yes, privately. The walks are drawn as straight lines and the screen says so |
| Two links on the chosen row: Directions, See the street | Google's Maps URLs, which need no key (`tech-additions.md`) | The URL forms were read on Google's page. **Never opened on a phone** | Drawn, not exercised |
| A closed branch's label: "[bank], closed [date]" | The federal register | Yes | Yes, privately |
| A second postcode of the same city, 89115: low-cost accounts within 10 km and none within 30 minutes; "The nearest: [n] minutes by bus" | Daniel's table and the timetable | Yes, with an earlier source for the accounts, and with the banks' own sites as search results gave them | Privately, in the first cut of the film. **The headline for "none in reach" is not designed** |
| What the bank's own page says about the chosen account: the monthly fee and how it is waived, the opening deposit, the overdraft rule; the link; the date read. And once, under the rows, what "low-cost" means here | Daniel's table, and the rule by which an account gets into it, which is his to set | **Not yet.** No page has been read | No |
| The printed sheet | The same answer, with the date each source was read | **NOT RUN, not designed** | No |
| "[n] low-cost accounts within 10 km; [n] within 30 minutes without a car" | The build's own count on his table: 30 Nevada postcodes, from each postcode's centre, leaving 10:00 on Tuesday 24 November 2026 | Yes, with the banks' own sites as search results gave them | No |
| "Every line can be checked": the branch in the register, the bus in the timetable, the account on the bank's page, each with its date; "[n] of [n] bus trips replay against the timetable" | The three sources | Yes, in the research's probe | No |
| What an AI model with web search did with a like question | One sentence may be said, in these words and no more general: "On 25 November 2026 we asked an AI model with web search (reading only its search results) for bank branches near 30 Nevada ZIP codes: in 5 of its 30 answers it named a branch that the FDIC's register records as closed (5 of the 113 bank branches it listed across its answers, 95 of them different), while our app lists only branches that register shows as open." Never: "a chatbot" in general; "closed" as a fact, since it is what the register records; that the app never offers a closed branch | Yes, on 25 November, against one set-up. Daniel's own ten questions to a consumer chatbot are prepared and not run | Not made |
| Any place outside the Las Vegas valley | **Not shown.** No bus trip has run anywhere else | The join only | No |
| Everything about Kiro: the requirements beside the screen, the property tests, the reviewer, the hooks | The build's own log | **Not yet:** it is the build | No |

## What a viewer would really see, and what the film does about it

- **In a large city the answer is likely to be banks that anyone could name.** The film uses Las Vegas anyway, because it is the one place where every step has run. What makes the answer worth showing there is not the names: it is that some of the branches need a bus, that the screen says which bus and when, and that the next postcode has accounts within 10 km and none within thirty minutes.
- Where the join names nothing, the screen must still be worth a look: `ui.md`, the states "none in reach" and "none nearby".
- Fee, minimum and what to bring have no source in the join. They come from each bank's page or they are not shown.

## What may be public, and from when

- **An account's name and figures** may be shown once Daniel has read that bank's page and written its row. Each is shown as what the bank's page says, with the link and the date. "Certified" only where that page says it.
- **Nothing from the certified list** is shown, read by a program or kept in the repository. If its owner's consent comes, the list may widen the table; that is Daniel's to decide and it changes no picture.
- **A route, a stop or a time from the timetable** may be shown as part of a trip the app computes (Daniel's answers of 25 November). The timetable file itself is not made public. The agency is named in plain text only: no logo, a text-only link, and a line that the app is not affiliated with it. On this page they stay slots, because which trip is shown depends on his table.
- **The design step's frames are private:** their account names and their note about certification come from the research's earlier answers.
- **Words for the kind of account.** The film and the screen say "low-cost account" every time, and say once what that means here. A test with fresh readers showed why: with no word for the kind of account, three of five readers said only "bank accounts".

## The story, the shots and the words

**The film follows the story Daniel chose on 18 November:** the closed branches appear on their dates, then the product is told rule by rule. It also tells how Kiro was used and which of Kiro's best practices were followed.

**Since 25 November the film's part on Kiro is not scripted in advance.** After a first cut Daniel asked that the pictures show what the words say, and that nothing be said that any entrant could say. So:

- A sentence about Kiro is shown with Kiro's own window. A best practice is shown as Kiro's own line beside this build's file that does it.
- The script is written last, from what the build really left behind. No new cut is made before the prototype exists.
- The order he gave on 25 November, in three parts: how Kiro was used; which of its best practices were followed, shown; then the build itself, with the app and what sets the app apart, the proof among it.

What the build has to have done for the film to be able to say it:

| What the film may say | What the build has to have done, with its number and its file |
|---|---|
| That Kiro's own practice was followed | The set-up exists in the repository and was used: specs written first, steering files before any code, hooks as gates, a reviewing agent whose model is named, and a workflow if one is built. The film does not read this list aloud; it shows each practice in Kiro's window beside the file. "Another model" is not said of the reviewer: the code is written under Auto, which may use any model |
| What a check caught | A property test that failed with its counterexample, or a write that the guard refused, as it happened and as the log records it. A caption names what the log says was refused, nothing else |
| What sets the app apart | The one sentence about an AI model with web search in the first table, word for word, with its date and its counts. Nothing more general |
| What is proved about the app | A proof in Lean of a rule of the app, written by Kiro from the entry's own spec and accepted by Lean, late in the build. It is said with its limit every time: "for a model", and never that the app or its trip is proved. Without a proof by Kiro that checks, nothing in the film says "proved". Whether the research's own proof may be shown in that case waits for Daniel's answer |

That also needs, from the build:

- The requirements as Kiro wrote them, short enough to be read in a film, each one sentence.
- Captures taken while it happens. Daniel takes them himself as he works in Kiro, from his own list. A shot that was not taken cannot be staged later.
- The numbers for the slots: files and tests written by Kiro; rows of the table tied to the register as their keys say; generated cases run against the property "adding a bus never makes an arrival later"; low-cost accounts within 10 km and within thirty minutes on the thirty postcodes; bus trips that replay against the timetable; closed branches of the table's banks near 89169; the nearest account's minutes in 89115. A sentence whose number the build does not produce is cut.

## What every step needs

- Real data, the same that the deployed app serves.
- A result that appears within {{seconds: set when the first screen exists}} of the action, on the deployed app, on an ordinary laptop. *Measured in the design step, on integrated Intel graphics:* the answer as text needs no 3D and can be immediate; the city took 20 seconds to load at 2.5 million points and 46 to 98 seconds at 17.6 million, and redrew at 9.6 and 2.5 frames a second. So the film's shots of the city are rendered frame by frame, and the live scene is a question for the build (`tech-additions.md`).
- No step that depends on a service that could be down on the day; if one does, the app keeps a copy. The laser survey and the aerial photograph are public-domain files: the app keeps its own cut-down copy for the demonstration postcodes.

## When a task touches a step

State which step, and after the task run that step by hand in the browser (or through the browser MCP server) and say what was seen.

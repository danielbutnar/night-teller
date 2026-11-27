Research done before the build, outside Kiro, with Claude (Anthropic), 12 to 20 November 2026. Reference only: no code from it is in this repository.

Public copy. Left out, each place marked "[left out]": figures, counts and names that come from a certified accounts list whose terms do not allow publishing them; and everything read or computed from a transit timetable, left out because the agency's terms had not been read when this copy was made (the agency's name, its file's address and dates, and every route, stop, time and count of the one run on it).

# Kiro surface

> **Decided by Daniel, 18 November 2026 (question D9: "Yes, start now"; recorded at 15:01 Romanian time).** The entry does not use the certified accounts list. It takes each account from the bank's own website, read by Daniel himself, and keeps his own table: the institution, the account, the page's address, the fee and the opening deposit in the page's own figures, and the date read. Where this file speaks of reading the list, of the list's entries or of re-reading it on a schedule, read that table instead. The branch registers, the closed branches and the trip are unchanged. The first eight leads, from search results and not yet read by a person, are in `fallback/accounts-leads.md` (not in this repository); the reasons and the numbers are in `fallback/verdict.md` (not in this repository).

> **The list's terms (found 18 November 2026, recorded here at 13:33 Romanian time).** The certified accounts list at joinbankon.org may not be read by a program, copied, published, shown or built into a database without the prior written consent of its owner, the CFE Fund (`research/2026-11-18-bankon-terms.md`, which quotes the terms). No consent has been given. Until it is, or another allowed source is found, the entry must not read the list, hold a copy of it or show its entries. Where this file speaks of the list, it describes the design and not something that may be shipped.

For card 4F, "The account you can reach". **A proposal, untested: nobody in this lab has run Kiro.** The left column is the list of features that the event's write-up prompts name (`limits.md`); the last column is what last year's three overall winners had (`kiro-use/patterns.md`).

| Kiro feature | The real work it would do in this build | What last year's three overall winners had |
|---|---|---|
| Spec-driven development | Two specs. One for the join: requirements in WHEN ... SHALL form (`acceptance.md` gives eight), a design with its correctness properties, tasks. One for the router over timetables | 2, 1 and "over 21" specs; requirements in WHEN ... SHALL form in the two that could be read (79 of 93, 46 of 46) |
| Property-based testing | The properties in `acceptance.md`: a closed branch is never offered; adding a bus never makes an arrival later; widening the reach never removes an account; the answer does not depend on row order | Design files with a "Correctness Properties" section in the two readable repositories (41 and 5 properties) |
| Steering docs | `product.md`, `tech.md`, `structure.md`, from this folder's files of the same names, and one on what each register's fields mean | The same three files in all three; 5, 15 and 3 steering files |
| Agent hooks | On an edit to a saved register file or the list: re-run the join and its tests. On an edit to the matcher: re-run the check against the key | 3, 9 and 1 hooks; every readable one is triggered by a file edit and asks the agent to act |
| MCP | One server that serves the certified list and the registers to the agent as tools, so that Kiro can look up a real postcode while it builds and tests | 1, 4 and 0 servers |
| Custom agents | None proposed | None in either readable repository; none named on the three pages |
| Kiro IDE, CLI, Web, Crew | The IDE for the build. None proposed for the others | The pages name vibe sessions in the IDE; none names the CLI, Web or Crew |
| Kiro powers | None proposed | None named |
| Vibe coding | The screen: the map with the trip, the printable sheet | Named on all three pages, beside specs |

## The 4,000 Kiro credits

From `build-check/4F/README.md`, as it stands there.

- **The limit, in the event's words:** "a one-time allotment of 4,000 Kiro credits for the duration of their participation throughout the Hackathon submission period. No additional usage benefits will be provided."
- **What uses credits** (kiro.dev/pricing, read 18 November 2026): "Any prompt you ask Kiro to execute, whether in vibe mode or spec mode, as well as spec refinement, task execution, and agent hook execution, will consume credits." "More complex prompts, such as executing a spec task, typically cost more than 1 credit."
- **The rate by model** (kiro.dev/docs/models): "a task that costs 10 credits on Auto would cost 20 credits on Opus 5.5, 22 credits on Opus 5, 0.6 credits at Haiku 5.5's 0.06x rate for a request up to 100K tokens, or 0.5 credits on Qwen3 Coder Next."
- **Someone else's build, the one public report found:** 17.87 credits for 8 files and 799 lines on the free tier's models (a DEV Community post).
- **No figure is given for this build.** Hooks that fire on every save use credits each time they fire, which matters for the hooks proposed above.

## The parts, in the order they would be built

So that the credits the first part costs can be measured and set against the 4,000:

1. The join, with its tests against a separately made key.
2. The answer for a postcode, and a table of trade names.
3. Closed branches struck out, with their dates.
4. What the certification guarantees, and each bank's terms where its page can be read.
5. The timetable reader and the router (the lab's own ran once on one city's timetable; each further agency's terms are Daniel's to read).
6. The screen: the list, the map with the trip, the printable sheet.
7. Credit unions' membership rules and places to pay in cash, if a source is found.
8. A scheduled refresh.

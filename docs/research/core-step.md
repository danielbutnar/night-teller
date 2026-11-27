Research done before the build, outside Kiro, with Claude (Anthropic), 12 to 20 November 2026. Reference only: no code from it is in this repository.

Public copy. Left out, each place marked "[left out]": figures, counts and names that come from a certified accounts list whose terms do not allow publishing them; and everything read or computed from a transit timetable, left out because the agency's terms had not been read when this copy was made (the agency's name, its file's address and dates, and every route, stop, time and count of the one run on it).

# Core step: where the scripts and their outputs are

> **Decided by Daniel, 18 November 2026 (question D9: "Yes, start now"; recorded at 15:01 Romanian time).** The entry does not use the certified accounts list. It takes each account from the bank's own website, read by Daniel himself, and keeps his own table: the institution, the account, the page's address, the fee and the opening deposit in the page's own figures, and the date read. Where this file speaks of reading the list, of the list's entries or of re-reading it on a schedule, read that table instead. The branch registers, the closed branches and the trip are unchanged. The first eight leads, from search results and not yet read by a person, are in `fallback/accounts-leads.md` (not in this repository); the reasons and the numbers are in `fallback/verdict.md` (not in this repository).

> **The list's terms (found 18 November 2026, recorded here at 13:33 Romanian time).** The certified accounts list at joinbankon.org may not be read by a program, copied, published, shown or built into a database without the prior written consent of its owner, the CFE Fund (`research/2026-11-18-bankon-terms.md`, which quotes the terms). No consent has been given. Until it is, or another allowed source is found, the entry must not read the list, hold a copy of it or show its entries. Where this file speaks of the list, it describes the design and not something that may be shipped.

For card 4F. **Reference only: none of this lab's code goes into the entry, and the entry's write-up says the lab existed** (`limits.md`, C1 and C3). Everything is under `research/kiroween-2026/demand/`.

## The core step (stage 3): the join

| What | Scripts | Output | What it needed |
|---|---|---|---|
| The edge test, Illinois | `scripts/e4_lib.mjs`, `e4_fetch.mjs`, `e4_build.mjs`, `e4_score.mjs` | `work/e4/` (not in this repository) (`score_final.txt`, `result.json`, `tool_answers.json`, `matcher.json`, `misses.json`, `analyst_notes.md`); downloads in `raw/e4/` | Node 24, no package. Plain requests to the federal insurer's service, the credit-union regulator's page and the Census file server. No key. The Census count service asked for a key and was left out |
| The deep test, Nevada | `scripts/deep_4_lib.mjs`, `deep_4_draw.mjs`, `deep_4_fetch.mjs`, `deep_4_build.mjs`, `deep_4_score.mjs`, and the recount `deep_4_sens.mjs` | `work/deep_4/` (not in this repository) (`score_final.txt`, `result.json`, `sensitivity_E18.json`, `analyst_notes.md`); `deep/4/` (pack, results, the two rubric judges) | The same. Three new requests |
| The plan and the results | | `tests.md`: "Test E4", "Step 5, test E4", "the deep test of cards 4F, 4C and 4R", "Step 7, the deep test of cards 4F, 4C and 4R" | |

The models' answers and the judges' answers used in the scoring are saved beside the scripts' outputs (`plain_answer_*.json`, `search_answer_*.json`, `key_answer_*.json`, `judge_answer_*.json`).

## The hardest steps (stage 7)

| What | Script | Output | What it needed |
|---|---|---|---|
| Closed branches struck out with their dates | `build-check/4F/closed_branches.mjs` | `build-check/4F/closed_branches_output.txt` | The files already downloaded for the edge test |
| An account's terms read from the bank's own page | `build-check/4F/terms_probe.mjs` | `build-check/4F/terms_probe_output.txt`, pages in `build-check/4F/terms/` | Five plain requests; two were refused (HTTP 403) and left alone |
| The router on a city's timetable | `build-check/4F/trip/run_trip.mjs`, with `zip.mjs` (the archive read in memory), `gtfs.mjs` (the timetable for one service day), `route.mjs` (earliest arrival, a second calculator, the replay check) and `test.mjs` (16 tests on a made-up timetable) | `build-check/4F/trip_output.txt`, `build-check/4F/trip_result.json` | One agency's timetable file, which Daniel downloaded after reading its terms (question D4); the deep test's saved postcodes and answers; the register files already on disk. Node 24 with no package |

`build-check/4F/README.md` is the account of what ran and what did not, with what is known about the 4,000 Kiro credits.

## The attack's own reruns

`work/attack/` (not in this repository) holds the attacker's recounts (`a4_recount.mjs`, `a4_out.txt`), and `attack.md` its record. Its recount of Nevada with off-list accounts counted is the number to keep beside the lab's own.

---
inclusion: fileMatch
fileMatchPattern: ["**/*.test.*", "**/*.spec.*", "**/tests/**"]
---
# Tests
## Two kinds, told apart by name
- Example tests: `<unit>.test.ts`. One concrete case each. The name states the case.
- Property tests: `<unit>.property.test.ts`. One rule each, on generated inputs. The name states the rule.
## Property tests
- Library: fast-check. At least 100 generated cases per property (Kiro's default). 1,000 for the properties listed first in the design.
- Each carries a comment: `Feature: <spec>, Property <n>: <title>`, and the requirements it validates.
- Generators make awkward inputs on purpose: an empty table, one row, two rows of one institution, a branch exactly at the edge of the reach, a closed branch, a row with no page address, names differing only in case, punctuation or a legal tail.
- On failure, keep the shrunk counterexample as an example test named after the fault. Then fix the code. Never loosen the property, the generator or the case count.
## The acceptance tests
- One folder per spec: `tests/acceptance/<spec>/`. `npm run accept` runs every folder and writes one result file.
- A folder is frozen once the maintainer accepts its tests. A rule tells the agent not to write there. The guard hook refuses file-tool writes there. A later spec adds its own folder and never changes a frozen one.
- Cannot reproduce: the research's first result used the certified list. This repository holds neither the list nor its key. Those figures are the research's evidence. No test computes them. No file, test, comment or text here states them.
- Reproduce, with this repository's own code: the research's run on the banks' own pages.
  - Test set: the 30 Nevada postcode areas drawn in proportion to people (the draw is in `docs/research/`).
  - Measure: per postcode, the accounts of the table whose bank has an open full-service office within 10 km of the postcode's centre. At most five, each at a different institution, nearest first.
  - The research's result is provisional (eight banks from search results, pages unread): an account in reach in 23 of 30 postcodes, 107 pairs. Write "provisional" beside it wherever it appears. No test or output here repeats it.
  - The research's trip counts are not written here or in a test. The build computes its own.
  - Trips from the timetable may be shown (the maintainer, 25 Nov 2026). `data/derived/trips.json` is committed from the trip's spec on, when the maintainer lets that one file past `.gitignore`. The timetable is never committed. No test holds rows copied from it, so trip tests run only on his PC.
- Pass lines, fixed by the maintainer on 18 Nov 2026: one hard line, which the gates read, and figures reported and never gated.
  - Hard line: every row of the table that carries a key is tied as its key says. The key is the register's own bank number (CERT), in `data/accounts/keys.csv`: one line per row, with the row's number and the key or `none`.
  - Only the acceptance runner opens that file. The code that ties a row never does. The agent never does. A row marked `none` is reported unchecked, not failed.
  - A run that compared nothing fails. It fails when the keys file is missing (`keys file missing`) or empty; when a row has no line, a line names a missing row, or a row number is not whole or stands twice; and when no row was compared.
  - The result file holds four counts: rows of the table, non-empty lines of the keys file (plain count), rows compared, rows marked `none`.
  - Until the maintainer puts the keys file in, `npm run accept` fails with `keys file missing`. Expected: report it and change nothing.
  - The runner reads the keys at `ACCEPT_KEYS` when set, else at `data/accounts/keys.csv`.
  - The report never shows a key. A row tied wrongly is named by its number and the tie the join made.
  - Each way of failing has a test on made-up tables and made-up keys files, run in `npm test`.
  - The result file is not committed. Its path is in `.gitignore`. Every run makes it anew, here and in the pull request's checks. Nothing it holds is published by a commit, trip counts included.
  - Tests hold no row and open no file. The runner gives them the table's rows and the keys lines. It sits outside every spec's folder (`scripts/accept.mjs`), so locking one folder never stops the next spec.
  - Reported each run, never gated: on the test set, postcodes with an account in reach, the pairs, and, where a timetable is in place, pairs within thirty minutes on foot or by bus. Each is printed with the dates the sources were read. Print nothing the run did not compute. The research's provisional figures stay in `docs/research/`.
  - The maintainer writes each closing run's figures into `docs/kiro/log.md`. The first run on his own table is noted there once beside the research's pair, marked "provisional". A fall from the last logged figures needs a line there naming a dated change in a source. Without one it is a defect.
- The trip has its own tests in its own spec. With no timetable file, the acceptance command says `trip not run: no timetable file` and reports nothing for it.
- Code never changes a pass line.
## Not allowed
- A test that calls a live outside service. Use the saved copies under `data/cache/`.
- A test with no assertion, or one that asserts on output copied from the code.
- Skipped or disabled tests left in the repository without a line in `docs/kiro/log.md` saying why.
- Reading "every listed account is a row of the accounts table" as accuracy. It is true by construction. Test it as a property. Never report it as a score.
- A test that reads a bank's website, or that writes to the accounts table.

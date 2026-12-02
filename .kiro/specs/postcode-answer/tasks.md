# Implementation Plan: postcode-answer

## Overview

The answer is built in TypeScript (the design names TypeScript files under `src/`; Node 24, Vitest, fast-check, all already in `package.json`). The tasks follow the design's "Order of work" and Requirement 13.10:

1. The offices reader, the distance function and the Fetch_Offices come first. Their field names are already read.
2. The Fetch_Gazetteer comes next, with tests that build zips in memory with Node's own `zlib` and no package. Its source address stays unset.
3. Daniel's steps follow (marked "Daniel's step: the agent does not run this"): he allows the Census page to be opened, then runs both fetch scripts and commits the saved copies.
4. Only then are the column names taken from the header line of the saved gazetteer file, and the gazetteer reader, the Answer, the Postcode_Report and everything that depends on them are written.

Each component follows the account-join order: its example tests first, then the code, then its property tests. No task adds a dependency, runs a fetch script, fetches any address, opens `data/accounts/keys.csv`, or writes under `data/accounts/`, `docs/research/`, `tests/acceptance/account-join/`, `scripts/accept.mjs`, `src/accept/key-checker.ts` or `accept-result.json`. The only edits to `package.json` are the two new scripts `fetch:offices` and `fetch:gazetteer` and the `accept` script chained with `&&`. No test holds a bank name: tests use made-up institutions, offices and postcodes.

Every test sub-task is required. A criterion counts as covered only when a named test cites it; each test sub-task below names its file and the requirements and design properties it checks.

Choices the design leaves open, made here:

- Property tests of `computeAnswer` share generators in `tests/answer-generators.ts` (not a `*.test.ts` file, so Vitest does not run it as a test). Each property has its own file so that tasks in one wave never write the same file.
- `tests/acceptance/postcode-answer/run.mjs` exports its pure functions (log reading, fall detection, counts, printing) and a `runReport` function that takes its file paths as parameters. Tests pass made-up paths. A made-up folder reaches the child-process test through an environment variable that only that test sets. `main` runs only when the file is the entry point, as `scripts/fetch-register.mjs` does.
- The unchanged `tests/acceptance/account-join/` folder, `scripts/accept.mjs` and `accept-result.json` are checked with `git status` only (task 20.2). No task runs `git diff`, `git log` or `git show`.
- Tests of this spec never read the real Log_File, `data/accounts/keys.csv` or the real saved copies, except the one integration test (task 19), which reads the committed copies and writes nothing.
- No `tasks.meta.json` is created. The account-join one holds only the Kiro execution history and property-test status, which Kiro writes itself.

## Tasks

- [x] 1. Update `structure.md` for the new layout
  - Edit `.kiro/steering/structure.md` only, as account-join task 1 did. Add under `src/`: `offices/read-offices.ts`, `gazetteer/read-gazetteer.ts`, `distance/great-circle.ts`, `answer/answer.ts`.
  - Add under `scripts/`: `fetch-offices.mjs`, `fetch-gazetteer.mjs` (`fetch-register.mjs` is already there; add it if the file lacks it).
  - Add under `tests/`: `acceptance/postcode-answer/` (the acceptance test of this spec and `run.mjs`, the Postcode_Report), and `answer-generators.ts` (shared generators, not a test).
  - Add `data/cache/` with `fdic-offices.json`, `fdic-offices.note.json`, `census-gazetteer.txt`, `census-gazetteer.note.json`, as saved copies Daniel commits.
  - Add the two npm scripts `fetch:offices` and `fetch:gazetteer` that only Daniel runs.
  - Test: none needed for a steering file. Check by reading the file back.
  - _Requirements: 9.4 (source files are under `src/` and `scripts/`), 16.2_

- [x] 2. Read the offices (`src/offices/read-offices.ts`)
  - [x] 2.1 Write example tests in `tests/read-offices.test.ts`
    - Test "reads CERT, UNINUM, LATITUDE, LONGITUDE, ADDRESS, CITY, ZIP and SERVTYPE of well-formed records, CERT and UNINUM as whole numbers": Requirements 13.1, 4.3.
    - Test "a record lacking a position, a CERT, an Office_Number or a SERVTYPE is left out and counted once in `leftOut`, each alone and all together": 4.5, 4.6, 4.7, 4.10, 4.11, 10.8, 10.12.
    - Test "a CERT or UNINUM that is not a whole number leaves the record out": 4.6, 4.7.
    - Test "a SERVTYPE of 13, 14, 16 or 21 is kept with `openFullService: false`; 11 and 12 give `true`": 4.1, 4.2, 4.11.
    - Test "a field empty or null in every record throws and names the field": 13.2.
    - Test "one Office_Number on two records throws and names the number": 13.9.
    - Test "invalid JSON, or JSON that is not an array of objects, throws naming `data/cache/fdic-offices.json`": 10.4.
    - Test "`parseOfficesNote` returns `requestedAt` and `recordsReceived`; invalid JSON or a missing field throws naming `data/cache/fdic-offices.note.json`": 10.5, 8.2.
    - Made-up text built in the test. Do not read `data/cache/`.
    - _Requirements: 4.1, 4.2, 4.3, 4.5, 4.6, 4.7, 4.9, 4.10, 4.11, 8.2, 10.4, 10.5, 10.8, 10.10, 10.12, 13.1, 13.2, 13.7, 13.9_
  - [x] 2.2 Implement `parseOffices(json)`, `parseOfficesNote(json)`, `COUNTED_SERVTYPES`, and the types `Office`, `OfficesReadResult`, `OfficesNote`
    - Pure: text in, result out. No file access, no network. Field names as the design's table gives them.
    - _Requirements: 4.1, 4.3, 4.4, 4.5, 4.6, 4.7, 4.10, 4.11, 10.8, 10.12, 13.1, 13.2, 13.9_
  - [x] 2.3 Write property test in `tests/read-offices.property.test.ts`
    - **Property 8 (offices half): A left-out office is counted once, never used.** At least 100 cases. Generated records lack any non-empty subset of the required fields; `leftOut` rises by exactly one per such record and none of them is in `offices`. Validates 4.10, 10.12.
    - _Requirements: 4.10, 10.12_

- [x] 3. Measure distance (`src/distance/great-circle.ts`)
  - [x] 3.1 Write example tests in `tests/great-circle.test.ts`
    - Test "`distanceKm` agrees, within 0.001 km, with a second formula written in the test (the spherical law of cosines, same `EARTH_RADIUS_KM`) for coordinate pairs at least one kilometre apart": Requirement 3.1, 3.6.
    - Test "no factor is applied: a pair on the same meridian is the arc length for the radius": 3.2.
    - Test "a position against itself gives zero": 3.4.
    - Test "the module takes positions only and has no address parameter": 3.7.
    - No expected value is typed from memory or copied from the function's output.
    - _Requirements: 3.1, 3.2, 3.4, 3.6, 3.7_
  - [x] 3.2 Implement `distanceKm(a, b)` and `EARTH_RADIUS_KM`
    - Haversine. Pure.
    - _Requirements: 3.1, 3.2, 3.7_
  - [x] 3.3 Write property test in `tests/great-circle.property.test.ts`
    - **Property 6: Distance is symmetric and zero at the same point.** At least 100 cases. Validates 3.3, 3.4.
    - _Requirements: 3.3, 3.4_

- [x] 4. Fetch the offices (`scripts/fetch-offices.mjs`)
  - [x] 4.1 Write example tests in `tests/fetch-offices.test.ts`
    - Follow `tests/fetch-register.test.ts`. A made-up fetch function and a temporary output path passed in; nothing under `data/cache/` is written.
    - Test "`buildUrl` asks for the fields CERT, UNINUM, LATITUDE, LONGITUDE, ADDRESS, CITY, ZIP, SERVTYPE, STNAME, a state filter, `limit` 10000, `offset`, a fixed `sort_by`, and no `api_key`": Requirements 11.2, 11.3, 11.5.
    - Test "an answer with more records than one page is fetched page after page, one request in flight at a time, until `meta.total` is reached": 11.6, 11.7.
    - Test "a status other than 200 stops the download, says which, asks nothing more and saves nothing": 11.8, 11.11.
    - Test "a download that fails before all records are received saves no file": 11.11.
    - Test "`saveCopy` writes the records and a note holding the address asked, the date and time, and the number of records": 11.9.
    - Test "a requested field empty or null in every record fails and names the field": 11.10.
    - Test "`assertStateValue` fails, naming the first row, when a row does not carry the state value": design "Facts read", decision D.
    - Test "output paths are taken as parameters": 11.14.
    - Test "no test of this file imports the script's `main` or runs it against the network": 11.12, 11.13.
    - _Requirements: 11.2, 11.3, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 11.13, 11.14_
  - [x] 4.2 Implement `scripts/fetch-offices.mjs` and add `"fetch:offices": "node scripts/fetch-offices.mjs"` to `package.json` scripts
    - Exports `BASE_URL`, `FIELDS`, `PAGE_LIMIT`, `buildUrl`, `parseAnswer`, `assertNoEmptyField`, `assertStateValue`, `fetchAll`, `saveCopy`; `main` runs only when the file is the entry point. The fetch function is a parameter.
    - Take field names and the state value only from the design's "Facts read". Do not run the script. Do not open any address.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 11.14_
  - [x] 4.3 Write round-trip property test in `tests/fetch-offices.property.test.ts`
    - **Round trip (Requirement 13.6): `parseOffices` reads back the same offices from the file `saveCopy` writes from a made-up answer.** At least 100 cases. Made-up fetch function, temporary path, no writer added for the test.
    - _Requirements: 13.6_

- [x] 5. Fetch the gazetteer (`scripts/fetch-gazetteer.mjs`), without its source address
  - [x] 5.1 Write example tests in `tests/fetch-gazetteer.test.ts`
    - Zips are built in memory in the test with `zlib`. No package, no network, no file under `data/cache/`.
    - Test "`unzipSingleFile` takes the one text file out unchanged, for a deflated entry and for a stored entry": Requirements 12.2, 12.15.
    - Test "a zip with more than one file, a method other than deflate or stored, an encrypted file, or a ZIP64 record each fails, says which, and saves nothing": 12.16.
    - Test "one request in flight at a time": 12.5.
    - Test "a refusal or an error stops the download, says why, asks nothing more, saves nothing": 12.6, 12.9.
    - Test "`saveCopy` writes the text file and a note holding the address asked, the zip's address, the name of the file inside, the date and time, and the number of rows": 12.7.
    - Test "a download that stops before the whole file is received saves nothing": 12.9.
    - Test "output paths are taken as parameters and a test saves only to a temporary path": 12.12, 12.11.
    - Test "while no source address is set, `main` stops and says the address is not set, asking nothing": 12.3, 12.14.
    - Test "the script imports no package, only Node modules": 12.15.
    - _Requirements: 12.2, 12.3, 12.5, 12.6, 12.7, 12.9, 12.11, 12.12, 12.14, 12.15, 12.16_
  - [x] 5.2 Implement `scripts/fetch-gazetteer.mjs` and add `"fetch:gazetteer": "node scripts/fetch-gazetteer.mjs"` to `package.json` scripts
    - Exports `unzipSingleFile`, `parseAnswer`, `fetchAll`, `saveCopy`, `SOURCE_URL`. `SOURCE_URL` is left unset: the design's marked placeholder, never an address from memory. While it is unset `main` stops. Task 7 sets it, after Daniel's step.
    - The zip is read with Node's own `zlib` only (`inflateRaw` for deflate). Do not run the script. Do not open any address.
    - _Requirements: 12.1, 12.2, 12.4, 12.5, 12.6, 12.7, 12.9, 12.10, 12.12, 12.15, 12.16_

**Daniel's step: the agent does not run this.** Allow the Census page to be opened. Tell the agent, in a chat of your own, that it may open `https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html` again (Requirement 12.14). Task 7 starts only after you say so. The agent asks you again before it opens the page. No other address is opened for the script.

- [x] 7. Set the gazetteer's source address
  - Only after Daniel's step above. Ask Daniel before opening the page. Open that one page and the pages it links on `census.gov`. Never fetch by script.
  - Take the address of the ZIP Code Tabulation Areas file from its link on that page, as text. If the page's text does not show the link address, stop and say so. Do not fill it from memory or from search.
  - Set `SOURCE_URL` in `scripts/fetch-gazetteer.mjs` to that address. Do not run the script.
  - Replace the placeholder `ADDRESS_TBD_FROM_CENSUS_PAGE` in `.kiro/specs/postcode-answer/design.md` with the same address, so that the design says what the code does. This edit of `design.md` is done by this task when it runs, and changes nothing else in that file.
  - Add to `tests/fetch-gazetteer.test.ts` a test "`SOURCE_URL` is an `https` address on `census.gov` or `www2.census.gov`, and `main` no longer stops for a missing address": Requirements 12.3, 12.14. The test checks the shape of the value only and asks nothing of the network.
  - Report the address and the date read to Daniel, to enter in `docs/kiro/data-terms.md` himself. The agent does not write that file.
  - _Requirements: 12.3, 12.14_

**Daniel's step: the agent does not run this.** Run `npm run fetch:offices` and `npm run fetch:gazetteer` yourself. Check the first offices download against `assertStateValue` (it fails, naming a row, if the Nevada value is wrong). Commit the saved copies and notes (`data/cache/fdic-offices.json`, `data/cache/fdic-offices.note.json`, `data/cache/census-gazetteer.txt`, `data/cache/census-gazetteer.note.json`). Task 9 starts only after that commit (Requirement 13.10). If a fetch fails or is refused, the agent changes nothing and waits for your decision.

- [x] 9. Take the gazetteer's column names from the saved file
  - Read only the header line (and the first data line) of `data/cache/census-gazetteer.txt`, which Daniel committed. If the file or its note is missing, stop and say so. Do not fetch it, do not recreate it.
  - Report to Daniel the names of the column for the five-digit postcode area, the latitude and the longitude, exactly as the header line spells them, and whether the file has a header and uses the pipe as delimiter. Take no name from memory or from `docs/research/postcodes-nevada.json` (the research's 2010 names are not assumed).
  - This task writes nothing but the three names: it replaces the design's placeholders `COLUMN_NAME_TBD_ZCTA`, `COLUMN_NAME_TBD_LAT` and `COLUMN_NAME_TBD_LON` in `.kiro/specs/postcode-answer/design.md` with the names as the header line spells them. This edit is done when the task runs. No other file or text is changed by this task. The names are taken from the header line of the saved file, never from memory.
  - The names then go into the reader and its tests (task 10) as the header line gives them.
  - _Requirements: 13.3, 13.10_

- [x] 10. Read the gazetteer (`src/gazetteer/read-gazetteer.ts`)
  - [x] 10.1 Write example tests in `tests/read-gazetteer.test.ts`
    - Made-up text with the header names found in task 9 and a pipe delimiter. Do not read `data/cache/`.
    - Test "reads the postcode, latitude and longitude of well-formed rows, the postcode as five-digit text with a leading zero kept": Requirements 13.3, 2.1, 2.6.
    - Test "a row whose postcode is not exactly five digits is left out and counted in `leftOut`": 13.4.
    - Test "a postcode listed on two kept rows throws and names the postcode": 13.5.
    - Test "a column empty in every row throws and names the column": 12.8.
    - Test "a file without the expected header throws naming `data/cache/census-gazetteer.txt`": 10.6.
    - Test "`parseGazetteerNote` returns `requestedAt` and `rowsReceived`; invalid JSON or a missing field throws naming `data/cache/census-gazetteer.note.json`": 10.7, 8.3.
    - _Requirements: 2.1, 2.6, 8.3, 10.6, 10.7, 12.8, 13.3, 13.4, 13.5, 13.7_
  - [x] 10.2 Implement `parseGazetteer(text)`, `parseGazetteerNote(json)` and the types `GazetteerReadResult`, `GazetteerNote`
    - Pure. No file access. Column names as task 9 reported them.
    - _Requirements: 13.3, 13.4, 13.5, 12.8, 2.6_
  - [x] 10.3 Write property test in `tests/read-gazetteer.property.test.ts`
    - **Property 8 (gazetteer half): A left-out row is counted once, never used.** At least 100 cases. Generated rows with a postcode that is not exactly five digits are absent from `centres` and counted once each in `leftOut`. Validates 13.4.
    - _Requirements: 13.4_

- [x] 11. Write the acceptance tests of this spec, then stop for Daniel (`tests/acceptance/postcode-answer/`)
  - [x] 11.1 Write `tests/acceptance/postcode-answer/answer.test.ts`
    - It calls `computeAnswer` through the existing `joinAccounts` on made-up institutions, made-up trade names, made-up offices and a made-up `GazetteerReadResult` built as values. It opens no file and makes no network call.
    - Test "a listed answer: at most five accounts, each a different institution, nearest first, each a Tied_Row, carrying the row's own cells and all three source dates": Requirements 1.1, 1.2, 1.3, 5.6, 5.7, 8.1, 8.2, 8.3, 8.4.
    - Test "none nearby when no account is within the Reach, with the statement that the app holds the branches in Nevada only and the source dates": 7.1, 7.2, 7.3, 8.7.
    - Test "a postcode not in the gazetteer lists no account and the statement carries the gazetteer's date": 2.2, 8.6.
    - Test "an office that is not open full service never counts": 4.1, 4.2.
    - Test "an Untied row and a rejected row are never listed": 5.2, 5.3.
    - Test "the reach and the postcode are checked before any answer": 1.6, 2.5, 2.8.
    - No row, bank name or figure of the real tables is written in the file.
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 2.2, 2.5, 2.8, 4.1, 4.2, 5.2, 5.3, 5.6, 5.7, 7.1, 7.2, 7.3, 8.1, 8.2, 8.3, 8.4, 8.6, 8.7_
  - Tell Daniel when this is written. **He accepts it before any task from 12 on starts**, and after that `answer.test.ts` is locked: no later task writes it. Only that one file is locked at this point, so that task 17 can still write `run.mjs` beside it. Until he accepts, tasks 12 to 19 are not started. The file fails until `computeAnswer` exists (task 13); that is expected.

**Daniel's step: the agent does not run this.** Accept `tests/acceptance/postcode-answer/answer.test.ts` and lock that one file, in your own commit that says why. Do not lock the folder: task 17 writes `run.mjs` there. Tasks 12 and later start only after this step.

- [x] 12. Validate the request (`src/answer/answer.ts`, first part)
  - [x] 12.1 Write example tests in `tests/answer-validate.test.ts`
    - Test "`validateReach` is true only for a finite number greater than zero; NaN, Infinity, 0 and negative numbers are rejected": Requirements 1.5, 1.6.
    - Test "`validatePostcodeText` is true only for exactly five characters, each 0 to 9, with no trimming or normalisation (a leading space, a trailing newline, a nine-digit text and letters are rejected)": 2.5, 2.8.
    - Test "`computeAnswer` returns `invalid-postcode` before `invalid-reach` when both are wrong": design step 1.
    - Test "a rejected request names the exact sentences 'the Reach must be a number greater than zero' and 'a five-digit postcode is needed'": 1.6, 2.5.
    - _Requirements: 1.5, 1.6, 2.5, 2.8_
  - [x] 12.2 Implement `validateReach`, `validatePostcodeText`, `RejectedRequest` and the rejection step of `computeAnswer`
    - Create `src/answer/answer.ts` with the types `Centre`, `Answer`, `ListedAccount`, `SourceDates`, `LeftOutCounts` as the design gives them.
    - _Requirements: 1.5, 1.6, 2.5, 2.8_

- [x] 13. Compute the answer (`src/answer/answer.ts`, rest)
  - [x] 13.1 Write example tests in `tests/answer.test.ts`, and the shared generators in `tests/answer-generators.ts`
    - Made-up institutions, rows, offices and gazetteer values only.
    - Test "a postcode not in the gazetteer: `postcode-not-in-gazetteer`, statement with the gazetteer date, all three source dates and the left-out counts": Requirements 2.2, 2.3, 2.4, 8.6, 8.7.
    - Test "the centre comes from the gazetteer only; a neighbouring postcode is never used": 2.3, 2.4.
    - Test "none nearby when no candidate is in reach, and also when the table holds no Tied_Row": 7.1, 7.6.
    - Test "a straightforward listed answer with the Nearest_Office address, city, zip and position, and the row's `bank_name_on_page`, `account_name`, `page_address`, `date_read`": 5.7, 9.3, 8.4.
    - Test "more than five qualifying institutions: only the five with the smallest ranks are listed": 1.4.
    - Test "two institutions equally near: the smaller CERT first": 6.2, 6.7.
    - Test "two offices of one institution at the same distance: the smaller Office_Number is the Nearest_Office": 6.6, 6.7.
    - Test "two Tied_Rows of one institution: the lowest `row` is listed": 5.4, 5.5.
    - Test "an office at exactly the Reach is in reach": 3.5.
    - Test "an institution with offices but no Tied_Row is not listed": 5.1, 5.2.
    - Test "an office that is not open full service never counts": 4.1, 4.2, 4.9.
    - Test "the Distance is shown as the Bank_Distance in kilometres, with no 'walking' or 'door to door' text": 9.2.
    - Test "no file is written and no network function is called while the answer is computed": 10.1, 10.9, 10.11.
    - _Requirements: 1.4, 2.2, 2.3, 2.4, 3.5, 4.1, 4.2, 4.9, 5.1, 5.2, 5.4, 5.5, 5.7, 5.8, 6.2, 6.6, 6.7, 7.1, 7.6, 8.4, 8.6, 8.7, 9.2, 9.3, 10.1, 10.9, 10.11_
  - [x] 13.2 Implement `computeAnswer(postcodeText, reach, gazetteer, joinResults, offices, rows, sourceDates, leftOut)`
    - Pure: every input is an already-read value, no file path, no keys parameter. Steps as the design lists them. No bank fact in the code. Wording as the design approves it.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 3.1, 3.5, 4.1, 4.2, 4.4, 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 6.1, 6.2, 6.3, 6.6, 7.1, 7.2, 7.3, 7.4, 7.6, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 9.1, 9.2, 9.3, 9.4, 9.6, 10.1, 10.2, 10.3, 10.9_

- [x] 14. Property tests of `computeAnswer`
  - [x] 14.1 Write `tests/answer-reach.property.test.ts`
    - **Property 1: Widening the reach never removes an account.** At least 1,000 cases. Validates 1.8.
    - _Requirements: 1.8_
  - [x] 14.2 Write `tests/answer-bounds.property.test.ts`
    - **Property 2: The cap of five and the distinct-institution rule always hold.** At least 1,000 cases. Validates 1.1, 1.2, 1.7.
    - _Requirements: 1.1, 1.2, 1.7_
  - [x] 14.3 Write `tests/answer-order.property.test.ts`
    - **Property 3: Listed order follows Bank_Distance, then CERT.** At least 1,000 cases. Validates 1.3, 6.1, 6.2.
    - _Requirements: 1.3, 6.1, 6.2_
  - [x] 14.4 Write `tests/answer-confluence.property.test.ts`
    - **Property 4: The order of the rows, the register's institutions and the offices never changes the answer.** At least 1,000 cases. Validates 5.5, 6.4, 6.6.
    - _Requirements: 5.5, 6.4, 6.6_
  - [x] 14.5 Write `tests/answer-idempotent.property.test.ts`
    - **Property 5: Computing the answer twice from the same inputs gives the same answer.** At least 100 cases. Validates 6.5.
    - _Requirements: 6.5_
  - [x] 14.6 Write `tests/answer-offices.property.test.ts`
    - **Property 7: Only open full-service offices count.** At least 100 cases. Adding or removing offices that are not open full service changes no Bank_Distance, Nearest_Office or answer. Validates 4.1, 4.2, 4.8.
    - _Requirements: 4.1, 4.2, 4.8_
  - [x] 14.7 Write `tests/answer-tied-rows.property.test.ts`
    - **Property 9: Every Listed_Account is a Tied_Row of the table, and the lowest-numbered one of its institution.** At least 100 cases. Uses the real `joinAccounts` on generated data; it does not re-implement the Join. Validates 5.1, 5.2, 5.3, 5.4, 5.6.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.6_
  - [x] 14.8 Write `tests/answer-outcomes.property.test.ts`
    - **Property 10: The answer is exactly one of a list, none nearby, or not in the gazetteer.** At least 100 cases. Validates 7.5.
    - _Requirements: 7.5_
  - [x] 14.9 Write `tests/answer-no-keys.property.test.ts`
    - **Property 11: The answer does not depend on any keys file.** At least 100 cases. Runs the computation in three scenarios (a made-up keys file in a temporary folder, none, wrong keys) and asserts only that the three answers equal each other. The signature of `computeAnswer` has no keys-shaped parameter. Opens no real keys file. Validates 10.3.
    - _Requirements: 10.3_
  - [x] 14.10 Write `tests/answer-nearest.property.test.ts`
    - **Property 13: The list is the nearest within the Reach.** At least 100 cases. Every Listed_Account is within the Reach, and every unlisted in-reach Candidate_Account ranks after every listed one. Validates 1.4, 3.5.
    - _Requirements: 1.4, 3.5_

- [x] 15. Wording and speed tests
  - [x] 15.1 Write `tests/answer-wording.test.ts`
    - Test "the sentences the System writes for a list, for none nearby, and for a postcode not in the gazetteer hold none of 'free', 'no fee', 'no minimum', 'certified', 'guaranteed', 'every account', 'all banks'": Requirements 9.1, 7.4, 9.7.
    - Test "a made-up account name that contains one of those words is carried unchanged in a listed answer": 9.6, 9.7.
    - _Requirements: 7.4, 9.1, 9.6, 9.7_
  - [x] 15.2 Write `tests/answer-speed.test.ts`
    - Test "`computeAnswer` over made-up copies of 40,000 gazetteer rows and 5,000 offices, both built in memory and already read, takes under one second": Requirement 13.8. The test times `computeAnswer` itself.
    - _Requirements: 13.8_

- [x] 16. Keep bank names out of the new source files
  - Write `tests/source-hygiene-postcode-answer.test.ts`, a new file. It extends the check of `tests/source-hygiene.test.ts` to the new files without editing that file or any account-join test.
  - Test "no string of the name columns of `accounts.csv` or `trade-names.csv` appears in `src/offices/`, `src/gazetteer/`, `src/distance/`, `src/answer/`, `scripts/fetch-offices.mjs`, `scripts/fetch-gazetteer.mjs` or `tests/acceptance/postcode-answer/run.mjs`": Requirements 9.4, 9.5. Use the same minimum cell length and reasoning as the account-join test, stated in the test. Read the two tables and the named files only; never the keys file, never a recursive search over `data/`.
  - Test "no file of `src/` that this spec adds imports a write or network function (writeFile, appendFile, createWriteStream, fetch, http, https, net)": 10.1, 10.9.
  - Test "no file of `src/` or of `tests/acceptance/postcode-answer/` names the keys file": 10.3, 14.11. Build the pattern from parts so this test file does not name the keys file itself.
  - _Requirements: 9.4, 9.5, 10.1, 10.3, 10.9, 14.11_

- [x] 17. The Postcode_Report (`tests/acceptance/postcode-answer/run.mjs`)
  - [x] 17.1 Write example tests for the log in `tests/postcode-report-log.test.ts`
    - Made-up log text, and made-up log paths that the test passes in. The real `docs/kiro/log.md` is never read.
    - Test "the last Recorded_Run is found, also when it stands inside a row of a table, and only the numbers after `postcodes=` and `pairs=` are read": Requirements 15.1, 15.12.
    - Test "a count below the last run, with no Change_Line, is printed as a defect": 15.3.
    - Test "a count below the last run, with a Change_Line, prints the fall and the line's text and no defect": 15.4.
    - Test "a Change_Line that names only one of two falling counts excuses both": 15.15.
    - Test "a count equal to or above the last run states no defect": 15.5.
    - Test "no Recorded_Run: 'no baseline', no defect": 15.6.
    - Test "a missing or unreadable log: 'baseline could not be read', no defect": 15.10.
    - Test "the printed line for the current run is a valid Recorded_Run that the parser reads back": 15.9.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.9, 15.10, 15.12, 15.13, 15.14, 15.15_
  - [x] 17.2 Implement the log functions in `tests/acceptance/postcode-answer/run.mjs`
    - Exported pure functions: read the last Recorded_Run, compare counts, find Change_Lines, format the Recorded_Run line. The report never writes the log.
    - Writes this file to `tests/acceptance/postcode-answer/`, beside `answer.test.ts`, which is already locked (Daniel's step after task 11). The rest of the folder (`run.mjs` and its tests) is locked after task 18.
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.8, 15.9, 15.10, 15.12, 15.15, 16.2, 16.6_
  - [x] 17.3 Write example tests for the counts in `tests/postcode-report-counts.test.ts`
    - Made-up copies, a made-up Accounts_Table, a made-up Test_Postcodes list passed in as values or temporary paths.
    - Test "the report answers each Test_Postcode with a Reach of 10 and prints both Report_Counts, each equal to a count the test derives from the made-up inputs by a separate calculation, never from the report's own output": Requirements 14.2, 14.3, 14.4, 14.13, 14.14.
    - Test "the output holds the Source_Dates of the run and the number of Test_Postcodes the gazetteer does not list": 14.5, 14.6.
    - Test "the output holds no bank name, no row of the table beyond its number, and no figure of the research": 14.7, 14.8, 14.10.
    - Test "the report reads `docs/research/postcodes-nevada.json` and never writes it": 14.9. (Use a made-up copy of the file's shape at a temporary path.)
    - Test "a missing Offices_Copy, Gazetteer_Copy or note: the report names the missing file, prints no Report_Count": 15.11, 10.4, 10.5, 10.6, 10.7.
    - _Requirements: 10.4, 10.5, 10.6, 10.7, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8, 14.9, 14.10, 14.13, 14.14, 15.11_
  - [x] 17.4 Implement the counting and printing in `tests/acceptance/postcode-answer/run.mjs`
    - `runReport(options)` takes its file paths as parameters. It reads the files, calls `joinAccounts` and `computeAnswer` with a Reach of 10 for each Test_Postcode, and prints. It never opens the keys file and never writes `accept-result.json` or the log.
    - Load `.ts` sources with the same `ts-specifier-hook.mjs` and dynamic `import()` pattern as `scripts/accept.mjs`; do not change that hook.
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.9, 14.10, 14.11, 15.2, 16.3_
  - [x] 17.5 Write property test in `tests/postcode-report.property.test.ts`
    - **Property 12: The Report_Counts do not depend on the order of the Test_Postcodes.** At least 100 cases. Validates 14.12.
    - _Requirements: 14.12_
  - [x] 17.6 Write the exit-code tests in `tests/postcode-report-exit.test.ts`
    - Run `run.mjs` as a child process against a made-up folder of files in a temporary directory, passed through the environment variable of this test only.
    - Test "the exit code is zero when the report states a defect": Requirements 15.7, 16.10, 16.11.
    - Test "the exit code is zero when a copy is missing": 15.11, 16.11.
    - Test "the exit code is zero when an internal rejected promise occurs, and the error's message is printed": 16.12.
    - Test "the report writes no `accept-result.json` and no log": 16.3, 15.8.
    - Test "the exit code of `npm run accept`'s first runner decides: the report's own exit code is never non-zero": 16.5, 16.13.
    - _Requirements: 15.7, 15.8, 15.11, 16.3, 16.5, 16.10, 16.11, 16.12, 16.13_
  - [x] 17.7 Add the top-level guard to `run.mjs`
    - `main` wraps everything in one `try`/`catch` that prints the error's message and always exits with code zero, including for a rejected promise. It runs only when the file is the entry point.
    - _Requirements: 15.7, 16.11, 16.12_

- [x] 18. Chain the report into `npm run accept`
  - [x] 18.1 Write `tests/package-scripts.test.ts`
    - Reads the repository's own `package.json`.
    - Test "the `accept` script is exactly `node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs`": Requirements 16.7, 16.10.
    - Test "the scripts `fetch:offices` and `fetch:gazetteer` exist and run the two fetch scripts": 11.1, 12.1.
    - _Requirements: 11.1, 12.1, 16.7, 16.10_
  - [x] 18.2 Change `package.json`
    - Set `"accept"` to `node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs`. Change no other script apart from the two added in tasks 4.2 and 5.2. Leave `scripts/accept.mjs` unchanged.
    - _Requirements: 16.1, 16.7, 16.8, 16.9_

**Daniel's step: the agent does not run this.** After task 18, lock the whole folder `tests/acceptance/postcode-answer/` (`answer.test.ts` already locked, plus `run.mjs`), in your own commit that says why. No later task writes there.

- [x] 19. Integration test on the real saved copies (`tests/answer.integration.test.ts`)
  - Only after Daniel's commit of the saved copies and task 13.
  - Test "`computeAnswer` over the real saved copies and the real tables completes and returns one of the three answer kinds for a handful of Nevada postcodes": design "Integration test", Requirement 7.5. The postcodes are read at run time from `docs/research/postcodes-nevada.json` (read only, never written). The test asserts no count against a number written anywhere, writes no file and opens no network connection or keys file.
  - _Requirements: 7.5, 10.1, 10.2, 10.3_

- [x] 20. Checkpoint - Ensure all tests pass
  - [x] 20.1 Run `npm run check` and `npm test`
    - Claim a pass only after seeing both pass in this session. Report any failing test and its input; do not weaken, skip or edit a test to make it pass. Ask Daniel if a test fails.
    - _Requirements: 10.10, 16.10_
  - [x] 20.2 Check the locked files with `git status`
    - Run `git status` only (no `git diff`, `git log` or `git show`). Report whether `tests/acceptance/account-join/`, `scripts/accept.mjs`, `src/accept/key-checker.ts`, `accept-result.json`, `docs/research/` and `tests/acceptance/postcode-answer/` show any change from this spec's work. Change nothing.
    - _Requirements: 16.1, 16.8_

- [x] 21. Run `npm run accept` and record the result
  - Run `npm run accept`.
  - If it prints `keys file missing`, report that and change nothing. Do not create, copy or fake a keys file. Do not read it.
  - If it runs, report only what it prints: the account-join result as `accept-result.json` holds it, and the Postcode_Report's two Report_Counts, the Source_Dates, the number of Test_Postcodes not in the gazetteer, and any defect line. Do not open `keys.csv` to explain anything. Do not copy a research figure beside the counts.
  - Give Daniel the one-line record for `docs/kiro/log.md`: what changed and which tests cover it. Give him also the Recorded_Run line the report prints (`postcode-answer run: postcodes=<n> pairs=<m>`) for him to add. The agent writes neither.
  - Claim no pass before it was seen in this session.
  - _Requirements: 14.1, 14.3, 14.4, 14.5, 15.2, 15.9, 16.7, 16.9, 16.13_

## Notes

- Every test sub-task is required. None is optional.
- Tests are written before the code they test (2.1 before 2.2). A property-test task follows the task it checks.
- Daniel makes every commit. No task runs `git commit` or `git push`. No task runs a fetch script. The two Daniel's steps are not tasks.
- Task 8 and task 6 are not numbered tasks: the numbers 6 and 8 are left for Daniel's steps, which stand between tasks 5 and 7 and between 7 and 9.
- Requirements 4.8, 4.9 and 12.11 name test sets covered by the sub-tasks above that cite them.
- Daniel's steps, unnumbered, stand outside the dependency graph: the Census page leave (before task 7), the fetch and commit (before task 9), locking `answer.test.ts` (after task 11, before task 12) and locking the whole `tests/acceptance/postcode-answer/` folder (after task 18, before task 20).
- The design's open point 4 (how `run.mjs` loads the TypeScript hook) is settled in task 17.4 as the dynamic-import pattern of `scripts/accept.mjs`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1", "5.1"] },
    { "id": 2, "tasks": ["2.2", "3.2", "4.2"] },
    { "id": 3, "tasks": ["2.3", "3.3", "4.3", "5.2"] },
    { "id": 4, "tasks": ["7"] },
    { "id": 5, "tasks": ["9"] },
    { "id": 6, "tasks": ["10.1"] },
    { "id": 7, "tasks": ["10.2"] },
    { "id": 8, "tasks": ["10.3", "11.1"] },
    { "id": 9, "tasks": ["12.1"] },
    { "id": 10, "tasks": ["12.2"] },
    { "id": 11, "tasks": ["13.1"] },
    { "id": 12, "tasks": ["13.2"] },
    { "id": 13, "tasks": ["14.1", "14.2", "14.3", "14.4", "14.5", "14.6", "14.7", "14.8", "14.9", "14.10", "15.1", "15.2", "16", "19"] },
    { "id": 14, "tasks": ["17.1"] },
    { "id": 15, "tasks": ["17.2"] },
    { "id": 16, "tasks": ["17.3"] },
    { "id": 17, "tasks": ["17.4"] },
    { "id": 18, "tasks": ["17.5", "17.6", "18.1"] },
    { "id": 19, "tasks": ["17.7"] },
    { "id": 20, "tasks": ["18.2"] },
    { "id": 21, "tasks": ["20.1"] },
    { "id": 22, "tasks": ["20.2"] },
    { "id": 23, "tasks": ["21"] }
  ]
}
```

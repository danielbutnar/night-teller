# Design Document

## Overview

This design covers the join: the code that ties each row of `data/accounts/accounts.csv` to one institution of the federal bank register's saved copy, `data/cache/fdic-institutions.json`. It also covers the acceptance machinery that checks the join against `data/accounts/keys.csv` without ever letting the join itself see a key.

Three parts, kept apart on purpose:

1. **The Join** — a pure function of the accounts table, the register, and the trade-names table. No file access, no network, no knowledge of keys.
2. **The Key_Checker** — a pure function of the join's results and a keys file's already-read lines. No file access.
3. **The Acceptance_Runner** (`scripts/accept.mjs`) — the only code in the repository that opens `data/accounts/keys.csv` (or the file named by `ACCEPT_KEYS`). It reads the accounts table, the register, the trade-names table and the keys file, calls the Join and then the Key_Checker, and writes `accept-result.json`.

This split is what makes Requirement 8 checkable: because the Join's signature has no keys parameter, "the tie never depends on the keys" is partly a structural fact (nothing to read) and partly a behavioral one (checked by a property test running the Join three ways).

Everything here is reference data and glue; no bank's name or fact appears in source code. The register's real field names — read from the saved copy, not invented — are `NAME`, `CERT`, `WEBADDR`, `CITY`, `STALP` (confirmed by inspecting the first records of `data/cache/fdic-institutions.json` and the note file `data/cache/fdic-institutions.note.json`, which gives `requestedAt` and `institutionsReceived`).

## Architecture

```mermaid
flowchart LR
    AT[accounts.csv] -->|read by runner| AR[Acceptance_Runner\nscripts/accept.mjs]
    RG[fdic-institutions.json\n+ .note.json] -->|read by runner| AR
    TN[trade-names.csv] -->|read by runner| AR
    KF[keys.csv\nACCEPT_KEYS or default] -->|read ONLY by runner| AR

    AR -->|rows, institutions, trade-name lines| JOIN[Join\nsrc/join]
    JOIN -->|per-row Tie or Untied| AR
    AR -->|join results, keys lines| KC[Key_Checker\nsrc/accept]
    KC -->|pass/fail, counts, failing rows| AR
    AR -->|writes| RESULT[accept-result.json]
```

The Join never appears on the same arrow as the keys file. The Key_Checker never appears on an arrow to a file; both its inputs are already-parsed values handed to it by the runner.

### Why this shape

- **Requirement 8** (tie without a key) demands that the function tying a row cannot have read a key, not merely that it ignores one it has read. Giving the Join no `keys`-shaped parameter and no file-system access makes "cannot have read a key" true by construction; the property test in Requirement 8 then checks the *behavioral* half (same answer across three scenarios), which is the part construction alone can't guarantee (a bug could still thread a key through a side channel).
- **Requirement 9/10's Key_Checker** must "open no file" (9.10) and must be testable with made-up tables and keys files "without Daniel's keys" (9.11, 10.8) — a pure function taking rows and lines as plain values satisfies both directly.
- **The runner is the only file-touching, key-touching code**: no code but `scripts/accept.mjs` opens `keys.csv`.

## Components and Interfaces

Source goes under `src/` at the top level, per `structure.md`. The exact file layout below is proposed for the tasks phase; updating `structure.md` itself is a task, not done in this design.

```
src/
  accounts/
    read-accounts-table.ts      # Requirement 1: CSV parse, row rejection
    trade-names-table.ts        # Requirement 12: CSV parse of trade-names.csv
  register/
    read-register.ts            # Requirement 2: read fdic-institutions.json + .note.json
  join/
    normalise-name.ts           # Requirement 3: Normaliser + proposed legal-tail list
    domain.ts                   # Requirement 4: Page_Domain / Register_Domain reduction
    join.ts                     # Requirement 5: the three-step Join, pure function
  accept/
    key-checker.ts              # Requirements 9-11: pure Key_Checker
scripts/
  accept.mjs                    # Requirements 9-11: Acceptance_Runner, only reader of keys.csv
```

### `read-accounts-table.ts`

```ts
export interface AccountRow {
  row: number;                 // from the first cell
  bankNameOnPage: string;
  legalNameOnPage: string;
  accountName: string;
  pageAddress: string;
  monthlyFee: string;
  feeWaivedHow: string;
  openingDeposit: string;
  overdraftRule: string;
  pageSaysMeetsStandards: string;
  whoMayOpenOnPage: string;
  dateRead: string;
}

export interface RejectedRow {
  row: number | null;          // null when the first cell is not a whole number (Requirement 1.13)
  lineNumber: number;          // line in the file; the line of column names is line 1
  cellsFound: number;
  cellsExpected: number;
  cells: string[];             // the cells as found, so rows without a number can be compared by their cells and not by lineNumber
}

export interface ReadAccountsTableResult {
  rows: AccountRow[];
  rejected: RejectedRow[];
}

export function parseAccountsTable(csvText: string): ReadAccountsTableResult;
```

`parseAccountsTable` is pure (text in, structured result out); the runner alone reads the file from disk and hands it this string. A row whose cell count doesn't match the header's column count is pushed to `rejected` (Requirement 1.2–1.4) and excluded from `rows`, so no later step can tie it (1.11). A row whose first cell is not a whole number is rejected the same way, with `row: null` and its `lineNumber`; it is named in the result by that line number as a row without a number, is never tied, and makes the acceptance run fail because it cannot be paired with the keys file (Requirement 1.13, Requirement 9.13).

### `trade-names-table.ts`

```ts
export interface TradeNameLine {
  pageName: string;
  registerLegalName: string;
  whereRead: string;
}

export function parseTradeNamesTable(csvText: string): TradeNameLine[];
// Throws (naming the bad line) when the header isn't exactly
// "page_name,register_legal_name,where_read", or any line has the wrong cell count.
// A file holding only the header line returns [].
```

### `read-register.ts`

```ts
export interface Institution {
  name: string;      // NAME
  cert: number;       // CERT
  webAddr: string;    // WEBADDR, may be ""
}

export interface RegisterNote {
  requestedAt: string;   // ISO date-time, from the note file
}

export function parseRegister(json: string): Institution[];
// Throws naming data/cache/fdic-institutions.json when json isn't valid JSON
// or isn't an array of objects carrying NAME, CERT, WEBADDR.
// CITY and STALP are read by fetch-register.mjs but are not part of this type:
// Requirement 2.3 forbids the Join from using them to tie a row, so they are
// dropped at this boundary rather than merely ignored later.

export function parseRegisterNote(json: string): RegisterNote;
// Throws naming data/cache/fdic-institutions.note.json on the same failures.
```

The runner reads both files from disk (catching missing-file and read errors itself, per 2.5/2.6) and passes their text to these two pure parsers.

### `normalise-name.ts`

```ts
export function normaliseName(name: string): string;
```

Lower-cases, strips punctuation, collapses whitespace, and removes the whole closing run of approved legal tails, one after another from the end of the name inward, so a name that ends in two tails loses both. A name that this leaves empty has the empty Normalised_Name, and the Join lets an empty Normalised_Name fit no Institution. **Daniel approved this list at the design review, as it stands.** A tail is removed only at the end of a name, after its punctuation is gone:

> **Approved legal-tail list** (generic legal forms only; no name that distinguishes one institution from another):
> `National Association`, `N.A.`, `N A`, `Incorporated`, `Inc.`, `Inc`, `Corporation`, `Corp.`, `Corp`, `Company`, `Co.`, `Co`, `FSB`, `F.S.B.`, `SSB`, `S.S.B.`
>
> Matching is case- and punctuation-insensitive and anchored to the end of the name only (a closing *run* of words, per Requirement 3's definition of a legal tail). The Normaliser first removes the name's punctuation, then removes a tail only if it closes what remains, and repeats until the closing words are no tail; a tail found anywhere else in the name stays. The list holds no word — such as "Bank" or "Trust" — that tells one institution from another, per Requirement 3.7. **Approved by Daniel; task 3's tests are written against it.**

### `domain.ts`

```ts
export function reduceDomain(address: string): string | null;
// Lower-cases; strips scheme and leading "www."; drops port and path;
// returns null for an empty or unparseable address (Requirement 4.2's
// empty WEBADDR becomes null here, so it can never equal another null
// and so can never cause a false tie).
```

### `join.ts`

```ts
export type JoinResult =
  | { outcome: 'tied'; institution: Institution; addressMissing: boolean }
  | { outcome: 'untied'; fitting: Institution[]; addressMissing: boolean };
  // addressMissing is true when the row has no page address, so the domain step could not run
  // and the row was matched by its names only. The result says so for that row.
  // fitting is [] when no step matched anything. Otherwise it is listed in ascending order of CERT
  // (equal CERTs by NAME, then WEBADDR), so its order does not depend on the register's order.
  // CERT is not assumed unique: fits are counted as Institutions (objects), not as
  // distinct CERTs, so two Institutions sharing a CERT both fit and the row is untied naming both.

export function joinRow(
  row: AccountRow,
  institutions: Institution[],
  tradeNames: TradeNameLine[],
): JoinResult;

export function joinAccounts(
  rows: AccountRow[],
  institutions: Institution[],
  tradeNames: TradeNameLine[],
): Map<number, JoinResult>;   // keyed by AccountRow.row
```

`joinRow` has no `keys` parameter anywhere in its signature or its module's imports — Requirement 8.1/8.2 is enforced by this shape, and the design's testing strategy adds a static check that `src/join/join.ts` imports no file-system module. The three steps (domain, legal name, trade name) run in the fixed order of Requirement 5.7 over a set of Candidates. The Candidates start as the whole register. A step that is skipped (no usable page address, an empty `legal_name_on_page`) leaves them as they were. A step that fits no Institution, while the Candidates are still the whole register, also leaves them as they were. A step that fits exactly one Candidate ties the row and ends it (5.3). A step that fits two or more Candidates makes those, and only those, the Candidates of the next step (4.5, 5.4). A step that fits none of Candidates already narrowed to two or more ends the row as `untied`, naming those Candidates (5.9). If two or more Candidates remain after the last step, the row is `untied` and names them all (5.8). In every `untied` result `fitting` is in ascending order of CERT, then NAME, then WEBADDR, and counts Institutions, not CERTs (5.10). If no step fits any Institution, `fitting` is `[]` (5.5). A row with no page address skips the domain step, is matched by its names only, and carries `addressMissing: true` in its result.

The trade-name step finds the lines whose `page_name` equals the row's `bank_name_on_page`, matches each line's `register_legal_name` against the Candidates only, and so fits only Candidates.

### `key-checker.ts`

```ts
export interface KeyedLine { row: number; key: number | 'none'; }

export type RowCheck =
  | { row: number; status: 'right' }
  | { row: number; status: 'unchecked' }
  | { row: number; status: 'failed'; reason: 'wrong-tie'; tie: number }
  | { row: number; status: 'failed'; reason: 'untied' }
  | { row: number; status: 'failed'; reason: 'rejected'; cellsFound: number };

export interface KeyCheckResult {
  pass: boolean;
  counts: { tableRows: number; keyLines: number; compared: number; unchecked: number };
  failures: RowCheck[];           // only status: 'failed' entries, in row order
  unchecked: number[];            // row numbers
  rowsWithoutNumber: number[];    // line numbers (column names are line 1) of rows whose first cell is not a whole number; any entry fails the run (9.13)
  runFailureReason?: string;      // set when the run fails for a reason not tied to one row
}

export function checkKeys(
  tableRowNumbers: number[],        // every row number the table has, rejected rows included
  rejectedRows: RejectedRow[],      // from Requirement 1, so rejected rows can still be matched to a Key line; those with row: null cannot be, and fail the run (9.13)
  joinResults: Map<number, JoinResult>,
  keyLines: string[],               // every line of the keys file, blank ones included, in the file's order, unparsed; checkKeys skips the blank ones (empty or white space only, a trailing carriage return included), so they are neither checked nor counted, but they still take a line number
): KeyCheckResult;
```

`checkKeys` opens no file (9.10): the runner reads `keys.csv` (or `ACCEPT_KEYS`) into lines and hands them over as plain strings, which `checkKeys` then parses and validates (9.2–9.9), classifies against the join results (10.1–10.7), and rolls up into the four counts and the pass line (11.1, 11.4, 11.7). It never receives and therefore never leaks an actual key value into its output beyond what Requirement 10.2's "name the row by the Tie the Join made" already allows (the Tie, not the Key, so printing a failure never reveals what the key said).

### `scripts/accept.mjs`

Responsibilities, and nothing else: locate and read the accounts table, the register and its note, the trade-names table, and the keys file (path from `ACCEPT_KEYS`, else `data/accounts/keys.csv`); call `parseAccountsTable`, `parseRegister`, `parseTradeNamesTable`, `joinAccounts`, then `checkKeys`; write `accept-result.json` at the project root; set `process.exitCode` per Requirement 11.8/11.9. `scripts/accept.mjs` gives the key checker every line of the keys file, blank ones included, in the file's order, so that a line's number in a report is its line in the file. If the keys file is missing it stops before calling `checkKeys` and reports `keys file missing` (9.1, 13.1) without writing a misleading result. On every run, before anything else, including a run that stops on a missing keys file, the runner prints one line, `keys file: ` followed by the path of the keys file as given (the value of `ACCEPT_KEYS` when set, else `data/accounts/keys.csv`), and never anything from that file.

**How the runner loads the `.ts` sources.** The files under `src/` import each other with `.js` specifiers, and Node's type stripping does not turn a `.js` import into a `.ts` file. A helper that only `scripts/accept.mjs` imports closes that gap: it calls `module.registerHooks` (checked present in the installed Node, v24.19.0) before anything from `src/` is imported, and its resolve hook maps a relative `.js` specifier that is not found to the `.ts` file beside it. Static imports are resolved before a file's body runs, so `scripts/accept.mjs` registers the hook first and then loads every module from `src/` with `await import()`, never with a static import. The helper has its own test. `package.json`, Vitest and `tsc` do not load it. Task 10 builds it. Because Node only strips types, `tsconfig.json` sets `erasableSyntaxOnly` (no enums, namespaces or parameter properties) and `verbatimModuleSyntax` (a type-only import must be `import type`), so `npm run check` reports a source file that Node could not load.

`accept-result.json` shape:

```json
{
  "pass": false,
  "counts": { "tableRows": 8, "keyLines": 8, "compared": 6, "unchecked": 2 },
  "unchecked": [3, 7],
  "rowsWithoutNumber": [],
  "failures": [
    { "row": 2, "status": "failed", "reason": "wrong-tie", "tie": 35 },
    { "row": 5, "status": "failed", "reason": "untied" }
  ],
  "registerReadAt": "2026-11-28T09:46:17.646Z"
}
```

No cell of this file, and nothing the runner prints, carries a Key or names the Institution a Key points to for a failing row (10.6, 11.6).

## Data Models

| Column of `accounts.csv` | Used for |
|---|---|
| `row` | row identity (Requirement 1.5) |
| `legal_name_on_page` | legal-name matching step (1.6, 5.1) |
| `bank_name_on_page` | looked up in trade-names table only (1.8, 5.2) |
| `page_address` | Page_Domain (1.7, 4.*) |
| all other columns | carried through unchanged; not read by the Join |

| Register field (real name) | Used for |
|---|---|
| `NAME` | legal-name and trade-name matching |
| `CERT` | the number a Key names, compared with the Tie's CERT; not assumed unique (see below) |
| `WEBADDR` | Register_Domain |
| `CITY`, `STALP` | read by `fetch-register.mjs`, dropped at `parseRegister`'s boundary; never reach the Join (2.3) |

A fact of the saved copy, not an assumption of the design: `data/cache/fdic-institutions.json` holds 4,204 objects and 4,204 distinct CERTs. The Join does not rely on this. If two Institutions share a CERT, both fit, so the row stays Untied and names both, as for any multiple fit.

A row of `accounts.csv` whose first cell is not a whole number has no `row` value. It is carried as a `RejectedRow` with `row: null` and its `lineNumber` (column names are line 1), so it is named by line number as a row without a number (Requirement 1.13).

`trade-names.csv` columns `page_name`, `register_legal_name`, `where_read` map directly to `TradeNameLine`.

`keys.csv` lines are `row,key` with no header; `key` is either a base-10 whole number (a CERT) or the literal `none`.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

All generators for Properties 2–9 and 14 draw institution names and web addresses from the real saved copy of the register (`data/cache/fdic-institutions.json`), per Requirement 3.4 and the brief. The generators of Properties 3 and 4 also draw from register names that end in two approved legal tails; the test finds such names in the saved copy at run time. Properties 1 and 10–13 use freely generated tables, lines and keys files, since they concern parsing and counting mechanics rather than name-matching.

### Property 1: Malformed rows are rejected, named, and never tied

*For any* accounts table text where zero or more lines have a number of cells different from the header's column count, the Join SHALL reject exactly those lines (naming each by its row number and its cell count; a rejected row without a number is named by its line number), SHALL continue parsing the remaining lines, and SHALL NOT tie a rejected row to any Institution.

**Validates: Requirements 1.2, 1.3, 1.4, 1.9, 1.11**

### Property 2: Parsing does not depend on row order

*For any* accounts table and any permutation of its data lines (header first, line content unchanged), parsing the shuffled text SHALL produce the same set of accepted rows and the same set of rejected rows (by row number and cell count) as parsing the original text. Rejected rows without a number are compared by their cells, in sorted order, and not by their line numbers, which change when the lines are shuffled.

**Validates: Requirements 1.10**

### Property 3: Normalisation collapses case, punctuation and an approved legal tail

*For any* institution name drawn from the register, and any variant of it formed by changing letter case, inserting or removing punctuation, and/or appending or stripping tails from the approved legal-tail list (including names that end in two tails, which lose both), the Normaliser SHALL produce the same Normalised_Name for the name and for the variant; and for any variant formed instead by appending a closing word that is **not** on the approved list, the Normaliser SHALL leave that closing word in place.

**Validates: Requirements 3.1, 3.5, 3.6**

### Property 4: Normalisation is idempotent

*For any* name, applying the Normaliser to its own output SHALL return that same output unchanged.

**Validates: Requirements 3.3**

### Property 5: Distinct institutions normalise to distinct names

*For any* two institution names drawn from the register that differ in more than case, punctuation, and an approved legal tail, the Normaliser SHALL give them different Normalised_Names.

**Validates: Requirements 3.2**

### Property 6: Domain reduction and exact-match tying

*For any* row and any set of institutions drawn from the register, where exactly one institution's `WEBADDR` reduces (ignoring scheme, port, path, a leading `www.`, and case) to the same host as the row's `page_address`, the Join SHALL tie the row to that institution; an institution with an empty `WEBADDR` SHALL never be the one tied; and a row whose reduced host is a strict subdomain of an institution's reduced host (not equal to it) SHALL NOT be tied to that institution by domain.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4**

### Property 7: A step that fits two or more narrows the next step, and the row is tied when exactly one remains

*For any* row whose domain step fits two or more institutions that share a web address and differ in name:
(a) the legal-name step SHALL look only among those institutions, and the trade-name step SHALL look only among those the legal-name step kept (or among those the domain step fitted, when the legal-name step was skipped);
(b) WHEN exactly one institution remains after a step, the Join SHALL tie the row to it, whatever the order of the register;
(c) IF two or more institutions remain after the last step, the Join SHALL leave the row Untied and SHALL name every one of them, in ascending order of CERT whatever the order of the register;
(d) IF a later step fits none of the institutions it looks among, the Join SHALL leave the row Untied and SHALL name the institutions that fit at the step before, and no later step SHALL run.
This holds also when the institutions share a CERT: they are counted as institutions, not as distinct CERTs. It holds in the same way when the first step that fits is the legal-name step or the trade-name step and it fits two or more institutions.

**Validates: Requirements 4.5, 5.3, 5.4, 5.8, 5.9, 5.10**

### Property 8: The three steps run in order, each stopping the row

*For any* row, register and trade-names table, the Join's result SHALL equal the result of trying the domain step, then the legal-name step (skipped when `legal_name_on_page` is empty), then the trade-name step, each over the Candidates the steps before left: the whole register until a step fits at least one institution, then the institutions that fit. The run stops at the first step that leaves exactly one Candidate (tied), or that fits none of Candidates already narrowed to two or more (untied, naming those Candidates). If it ends otherwise, the row is tied when one Candidate remains, untied naming all when two or more remain, and untied naming none when no step fitted any institution.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9**

### Property 9: End-to-end confluence, case/punctuation/tail invariance, valid ties, and idempotence

*For any* accounts table and register:
(a) permuting the accounts rows and permuting the register's institutions SHALL NOT change any row's Tie-or-Untied result, including the order of the Institutions named by an Untied row (confluence);
(b) changing a row's `legal_name_on_page` or `bank_name_on_page` only in case, punctuation, or approved legal tails SHALL NOT change the row's result; a run of this part in which no generated name is tied is not a pass, and the test fails unless some generated names tie;
(c) every row SHALL get exactly one Institution of the register as its Tie, matched by one of the three steps, or else Untied, never a guess; and a name whose Normalised_Name is empty SHALL fit no Institution;
(d) running the Join twice on the same inputs SHALL give the same result both times.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4**

### Property 10: The Join's result does not depend on any keys file

*For any* accounts table and register, the Join's results SHALL be identical whether a keys file exists, is absent, or holds keys that are all wrong — because the Join's inputs never include one.

**Validates: Requirements 8.3**

### Property 11: Reported counts always reconcile

*For any* accounts table (rows, including rejected ones) and any keys file whose lines all pass the per-line checks of Requirement 9 (no missing, duplicate, or malformed lines), the Key_Checker's four counts SHALL satisfy: table-row count equals key-line count, and compared-count plus unchecked-count equals table-row count.

**Validates: Requirements 9.9, 11.4, 11.7**

### Property 12: Every keyed row is classified exactly once, and no Key appears in the output

*For any* table, register, trade-names table, and well-formed keys file, every row with a whole-number Key SHALL be classified as exactly one of right, failed-wrong-tie, failed-untied, or failed-rejected (never more than one, never none), every row marked `none` SHALL be unchecked and never counted as a failure, and no Key value SHALL appear anywhere in the Key_Checker's output.

**Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7**

### Property 13: A passing key check means every row was paired and compared

*For any* accounts table and any keys file, if the Key_Checker passes, then every row of the table has exactly one line in the keys file, every line of the keys file names a row of the table, the rows compared with a Key plus the rows marked `none` add up to all the rows of the table, and at least one row was compared with a Key.

**Validates: Requirements 9.2, 9.3, 9.4, 9.7, 9.8, 9.13, 11.4, 11.7**

### Property 14: A trade-names line ties its own rows and no others

*For any* line added to the Trade_Names_Table whose `register_legal_name` fits exactly one Institution, every row whose `bank_name_on_page` equals the line's `page_name`, and which no earlier step tied or found to fit two or more Institutions, SHALL be tied to that Institution; and adding the line SHALL change the result of no other row.

**Validates: Requirements 5.2, 5.3, 12.1, 12.2**

## Error Handling

| Condition | Handling | Requirement |
|---|---|---|
| Accounts row with wrong cell count | Reject, name (row number + cell count), keep parsing | 1.2–1.4 |
| Accounts row whose first cell is not a whole number | Reject, name by line number in the file (column names are line 1) as a row without a number, never tie; Key_Checker fails the run because the row cannot be paired with the keys file | 1.13, 9.13 |
| Register file missing/unreadable/invalid JSON | Runner fails the run, names `data/cache/fdic-institutions.json` | 2.5 |
| Note file missing/unreadable/invalid JSON | Runner fails the run, names `data/cache/fdic-institutions.note.json` | 2.6 |
| Trade-names line wrong cell count, or wrong header | Join fails the run, names the line | 12.5 |
| Row with no page address | The domain step is skipped; the row is matched by its names only, and its result carries `addressMissing: true` | 4.6 |
| Keys file missing | Runner fails with `keys file missing`, changes nothing else | 9.1, 13.1, 13.2 |
| Keys file empty | Key_Checker fails the run | 9.2 |
| Table row with no keys-file line | Key_Checker fails, names the row | 9.3 |
| Keys-file line naming a row the table lacks | Key_Checker fails, names the line by its line number in the file, prints none of its cells | 9.4 |
| Row number not a whole number | Key_Checker fails | 9.5 |
| Malformed line (bad key token or wrong cell count) | Key_Checker fails, names the line by its line number in the file and "malformed"; prints none of its cells | 9.6 |
| Row number repeated in keys file | Key_Checker fails, names both lines by their line numbers in the file; prints none of their cells | 9.7 |
| Zero rows compared with a Key | Key_Checker fails | 9.8 |
| Rejected row carries a Key | Key_Checker counts it failed, named as rejected with its cell count; not treated as missing | 10.7 |
| Counts don't reconcile (11.7) | Key_Checker fails | 11.7 |

Every failure above is reported through the result object/`accept-result.json` and a non-zero exit code (11.8); none of them causes a thrown, unhandled exception to be the only signal — the runner catches file-level errors (missing/unreadable files) itself and turns them into the named messages above, while `checkKeys` returns a result object rather than throwing for keys-file content problems.

## Testing Strategy

**Unit/example tests** (`tests/*.test.ts`), one behavior at a time:
- CSV parsing of `accounts.csv` and `trade-names.csv`: well-formed rows, header mismatch, wrong cell counts, quoted commas (Requirements 1, 12).
- Register/note reading: missing file, unreadable file, invalid JSON, for both files (Requirement 2.5–2.7) — made-up fixtures, no network.
- Column wiring: each named column feeds the field the design says it does (1.5–1.8).
- `CITY`/`STALP` dropped before reaching the Join (2.3) — a type-level/example check that `Institution` has no such fields and a runtime check that varying them on otherwise-identical institutions never changes a tie.
- `accept-result.json` shape and content: no Key value anywhere in it, failing rows named by Tie/Untied/rejected only (10.6, 11.6).
- `scripts/accept.mjs`: `keys file missing` message and unchanged state when the file is absent (9.1, 13.1); `ACCEPT_KEYS` override (9.12).
- Name test (Requirement 7): scans `src/` and `scripts/` for any string appearing in `accounts.csv` or `trade-names.csv`; part of `npm test`.
- Join examples, each built at test time from Institutions of the register's saved copy (no bank name is written in the test):
  - (a) A row whose page shows only a brand name that the register holds under another, parent legal name: it stays Untied while the Trade_Names_Table lacks that brand, and is tied to the parent once a made-up trade-names line holds it.
  - (b) A row whose page address is no Institution's address: it is tied by its legal name alone.
  - (c) A row on a sub-domain of an Institution's address: it is not tied by that domain.
  - (d) A row whose legal name differs from an Institution's only by "N.A." against "National Association": it ties.
- Key_Checker decision table: one example per branch of Requirement 10.1–10.4, plus the "never no status, never two statuses" check folded into Property 12.

**Property tests** (`tests/*.property.test.ts`), using fast-check, one test per property above (Properties 1 to 14, Property 13 being the key-check property). Properties 2 (row order), 3 (case, punctuation and legal tails) and 9 (which holds the row-order, case/punctuation/tail and valid-tie checks) run at least 1,000 generated cases each; every other property runs at least 100. Each is tagged in a comment with:
`Feature: account-join, Property N: <property statement>`.

**Integration test for Requirement 6.5–6.14** (run once over real cached data, not 100 random iterations — this is explicitly an integration-style check per the requirement's own test-construction rules, not a property test): build a table at run time from the real saved register (`data/cache/fdic-institutions.json`) using a fixed seed, sized between the real accounts-table row count and the register's institution count, with rows exercising all four outcomes (domain tie, legal-name tie, trade-name tie, untied); run the real Join against it and assert only that it completes and every row gets exactly one outcome. No network, no write to any file, no dependency on `data/accounts/keys.csv`.

**Acceptance tests** (`tests/acceptance/account-join/`): given rows and keys-file lines handed to them by `scripts/accept.mjs`, they open neither `accounts.csv` nor `keys.csv` themselves and hold no row of either — they exercise the wiring between the Join, the Key_Checker and the runner's result file, on data the runner passes in.

The acceptance tests never put a key, or anything taken from a line of the keys file, into a test's name, into a value that an assertion prints when it fails, into console output, or into a snapshot. A check that no cell of the result carries a key compares whole cells for equality, and its message names only the row.

**What is explicitly not covered by PBT**: Requirement 7's name scan, Requirement 9–10's enumerable error conditions, and Requirement 6.5's real-data completeness check are example/integration tests by design — each is a discrete condition or a single real-data run, not a universal statement that benefits from 100+ random iterations.

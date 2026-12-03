# Design Document

## Overview

This design covers the one plain page of the demo: a Postcode_Box, a Reach_Box, and below them the Answer of `postcode-answer`, computed by `computeAnswer` of `src/answer/answer.ts` as it stands, except for one wording change at line 165 (the none-nearby statement, which now says "low-cost account"; made with Daniel's leave under Requirement 13.10, decided in this spec's chat). The page adds no rule about which accounts are listed. It reads only saved files from its own origin — the Register, the Offices_Copy, the Gazetteer_Copy and their notes under `data/cache/`, and `accounts.csv`, `trade-names.csv` and `low-cost-rule.txt` under `data/accounts/` — through the existing readers of `src/` and the one new reader of `src/page/rule.ts`.

The page calls every account it lists a low-cost account, and says once, with the list, what "low-cost" means here: it shows the Rule_Text, the text of the Rule_File, under the Rule_Heading, as the file holds it (decided in this spec's chat). The Rule_Text is Daniel's own words, shown unchanged, as a Shown_Cell is the bank's. No file of `src/` or of the tests holds its words; the page reads them from the Rule_File on every load.

**Status: run.** The page was seen working in a browser on real data on 3 December 2026, for the postcodes 89169 and 89115 with the reach 10, and the check is recorded in docs/kiro/log.md (the Hand_Check of Requirement 14). Until then, every text about the page said "not run".

Three parts, kept apart the same way `postcode-answer`'s design keeps the Join apart from the runner that touches files:

1. **The existing `src/` readers, join and `computeAnswer`** — unchanged, except for one wording change at line 165 of `src/answer/answer.ts`: the none-nearby statement of `computeAnswer`, which now says "low-cost account" (decided in this spec's chat). See "Can every needed `src/` file run in a browser?" below; the answer is yes, so no file changes in order to run in a browser.
2. **New, pure page modules** (`src/page/`) — functions of already-read text or already-parsed values, with no DOM and no `fetch`. These compute a DOM-free *view model* from an `Answer`, the rows it names and the Rule_Text, validate and trim the two boxes' text, read the Rule_Text out of the Rule_File's text, and classify which saved file (if any) failed to load. They are exactly as testable with Vitest and a made-up document as the answer module is testable with made-up files.
3. **New DOM glue** (`src/page/dom.ts`, loaded by `index.html`) — the only code that touches `document`, `fetch` (for fetch, tested under Requirement 12.10), `location`, `history`, storage, or any Node-only module. It owns the Dev_Server addresses, reads the nine saved files relative to the page, calls the pure modules, and writes the view model into the page with `textContent`/`createElement` only.

This mirrors `postcode-answer`'s own rationale: giving the rendering function no DOM access and no file access makes "the page shows exactly the Answer's list, nothing computed from a cell" true partly by construction (nothing else is in scope to compute from) and partly behavioral (checked by the property tests below).

### Can every needed `src/` file run in a browser? (Requirement 13.10)

Each file the page needs was read in full. None imports a Node builtin (`node:fs`, `node:path`, `node:url`, …) and none uses a Node-only global (`Buffer`, `process`, `__dirname`, `require`). Every import between them is a relative `.js`-suffixed ES module import (the pattern `verbatimModuleSyntax`/`NodeNext` requires), which the browser's native module loader resolves the same way Node does.

| File | Node-only module/global? | Runs in a browser as it stands? |
|---|---|---|
| `src/accounts/read-accounts-table.ts` | none | yes |
| `src/accounts/trade-names-table.ts` | none | yes |
| `src/register/read-register.ts` | none | yes |
| `src/offices/read-offices.ts` | none | yes |
| `src/gazetteer/read-gazetteer.ts` | none | yes |
| `src/join/join.ts`, `domain.ts`, `normalise-name.ts` | none | yes |
| `src/distance/great-circle.ts` | none | yes |
| `src/answer/answer.ts` | none | yes |

**Conclusion: no file of `src/` needs to change to run in a browser, and one wording change was allowed by Daniel under Requirement 13.10: the none-nearby statement of `computeAnswer`, at line 165 of `src/answer/answer.ts` (decided in this spec's chat), now begins "no low-cost account of the table is at a bank" (3 December 2026).** Every one of them is a pure function of strings/plain objects, with no file access and no network access of its own — file access is done by callers (`scripts/accept.mjs`, `tests/acceptance/postcode-answer/run.mjs`), never by these modules themselves. The page's DOM glue takes over that caller role, using `fetch` in place of `node:fs`. Nothing here is marked "needs Daniel's decision": Requirement 13.10 is satisfied by leaving every file of `src/` untouched except that one wording change.

The only Node-specific code the page's own build touches is the two scripts it adds (`scripts/dev-server.mjs`, a `build` invocation of `tsc`), and neither is under `src/`.

## Architecture

```mermaid
flowchart LR
    IDX[index.html\nat the repository root] -->|loads ./dist/page/dom.js| MAIN[dist/page/dom.js\nbuilt from src/page/dom.ts]

    MAIN -->|fetch, relative to the Page| AT[data/accounts/accounts.csv]
    MAIN -->|fetch, relative to the Page| TN[data/accounts/trade-names.csv]
    MAIN -->|fetch, relative to the Page| RL[data/accounts/low-cost-rule.txt]
    MAIN -->|fetch, relative to the Page| RG[data/cache/fdic-institutions.json + .note.json]
    MAIN -->|fetch, relative to the Page| OF[data/cache/fdic-offices.json + .note.json]
    MAIN -->|fetch, relative to the Page| GZ[data/cache/census-gazetteer.txt + .note.json]

    MAIN -->|parsed text| READERS[src/accounts, src/register,\nsrc/offices, src/gazetteer\nunchanged]
    MAIN -->|Rule_File text| RULE[src/page/rule.ts\npure]
    READERS -->|rows, institutions, trade names| JOIN[joinAccounts\nsrc/join/join.ts\nunchanged]
    JOIN -->|Map row to JoinResult| MAIN
    MAIN -->|JoinResults, Offices, Centre, Reach| ANS[computeAnswer\nsrc/answer/answer.ts\nunchanged but for line 165]
    ANS -->|Answer or RejectedRequest| VM[src/page/view-model.ts\npure, DOM-free]
    RULE -->|Rule_Text| VM
    VM -->|ViewModel| MAIN
    MAIN -->|textContent / createElement only| DOM[the page's own elements]

    DEV[scripts/dev-server.mjs\nnode:http, loopback only] -.->|serves| IDX
    DEV -.->|serves| MAIN
    DEV -.->|serves, whitelist| AT
    DEV -.->|serves, whitelist| TN
    DEV -.->|serves, whitelist| RL
    DEV -.->|serves| RG
    DEV -.->|serves| OF
    DEV -.->|serves| GZ
    DEV -.->|404, never reads| KEYS[data/accounts/keys.csv]
```

`src/page/view-model.ts` and `src/page/rule.ts` never appear on an arrow to `document`, `fetch`, `location` or any storage object; `src/page/dom.ts` never appears on an arrow to `keys.csv`, `data/timetables/` or `data/derived/`.

### Why this shape

- **A pure view-model module** mirrors `computeAnswer`'s own rationale: no DOM parameter and no file access makes "the page shows no number it did not read or compute, and leaks nothing excluded" checkable by property tests that need only a made-up `Answer`, made-up rows and a made-up Rule_Text, not a browser (Requirements 2.6, 3.7, 3.10/3.14, 4.1, 6.1/6.2/6.5, 7.1/7.3, 8.1, 9.1/9.3/9.5/9.6, 11.1, 15.1).
- **A pure rule module** keeps the Rule_File's words out of the code: `rule.ts` holds only the Rule_Heading and the function that takes the file's text, so "no file of `src/` holds the words of the rule" is true by construction (Requirement 15.5).
- **DOM glue kept separate and thin** means the only code that needs a browser (or a made-up `document`/`fetch`/`location`/storage) is a small set of wiring functions, each independently testable by handing it a made-up object instead of the real one (Requirements 1.7, 12.1/12.2/12.3/12.7/12.9, 13.5).
- **No change to any existing `src/` file but the one wording change at line 165 of `src/answer/answer.ts`** keeps `postcode-answer` and `account-join`'s own tests, acceptance folders and properties untouched, per Requirement 13.10 and the working agreement's scope rule.
- **A Node-`http`-only Dev_Server with a fixed whitelist** makes "never serves `keys.csv`" checkable as a property over path-mutation strategies, not just the one literal path (Requirement 13.5).

## Components and Interfaces

Proposed file layout (updating `.kiro/steering/structure.md` is a task, done in the same change that adds these files, per Requirement 13.9):

```
src/
  page/
    view-model.ts        # Requirements 2, 3, 4, 5, 6, 7, 8, 9, 11, 15: Answer + rows + Rule_Text -> ViewModel, pure, DOM-free
    request.ts            # Requirement 1, 9: trim rule, validateReach/validatePostcodeText reuse, submit-value extraction
    loading.ts            # Requirement 10: the fixed nine-file loading order and the "first missing" rule, pure
    rule.ts               # Requirements 10.7, 11.10, 15: the Rule_Heading and the reader of the Rule_File's text, pure; holds none of the rule's words
    dom.ts                 # Requirement 1, 12, 13: the only module that touches document/fetch/location/storage
index.html                 # Requirement 1, 13: the one page; tracked in git; at the root of the repository (decided in this spec's chat)
tsconfig.page.json          # Requirement 13: a second tsconfig for the browser build (see "Build")
scripts/
  dev-server.mjs            # Requirement 13: Node http only, loopback only, whitelist
.gitignore                  # adds dist/
```

No file under the existing `src/accounts/`, `src/register/`, `src/offices/`, `src/gazetteer/`, `src/join/`, `src/distance/`, or `src/accept/` is touched, and under `src/answer/` only line 165 of `answer.ts` (the none-nearby statement, which now says "low-cost account") is changed.

### `rule.ts`

```ts
// The Rule_Heading, exactly (Requirement 15.1). Written here because it is the System's own heading;
// the Rule_Text itself is never written in any file of src/ (Requirement 15.5).
export const RULE_HEADING = 'What "low-cost" means here';

export const RULE_FILE_PATH = 'data/accounts/low-cost-rule.txt';

export type RuleRead =
  | { ok: true; ruleText: string }
  | { ok: false; message: string };  // the file holds no text (empty or only whitespace); names RULE_FILE_PATH

// Pure. Takes the Rule_File's text. If it is empty or only whitespace, returns ok:false with a
// fixed message that names RULE_FILE_PATH and says the file holds no text (Requirement 10.7).
// Otherwise returns the text with ONE line break removed from the very end (\r\n, or else \n) and
// nothing else changed: no trim, no case change, no reflow, no reformat (Requirements 15.2, 11.10).
export function readRuleText(fileText: string): RuleRead;
```

`readRuleText` is the only reader of the Rule_File's text. A missing or refused file is reported by `firstFailure` of `loading.ts`; an existing file with no text is reported by `readRuleText` and surfaced through `firstFailure` (see below), so all three cases of Requirement 10.7 give the same kind of message.

### `view-model.ts`

```ts
import type { Answer, RejectedRequest, ListedAccount, SourceDates } from '../answer/answer.js';
import type { AccountRow } from '../accounts/read-accounts-table.js';
import { RULE_HEADING } from './rule.js';

export const EMPTY_CELL_TEXT = 'not stated on the bank\'s page';
export const DISCLAIMER =
  'This app is not endorsed by, sponsored by or affiliated with any bank it names.';
export const WHO_HEADING = 'Who may open it, as the bank\'s page says';
export const DISTANCE_SENTENCE =
  'Each distance is a straight line from the centre of the postcode in the Census gazetteer to the branch.';

// A Shown_Cell, after the empty/whitespace rule (Requirement 4) is applied. `text` is
// EMPTY_CELL_TEXT exactly when the row's cell was empty or whitespace-only; otherwise it is the
// row's cell, byte for byte (Requirement 3.7).
export interface ShownCell {
  label: string;
  text: string;
}

// One row of the rendered list. Carries only what Requirement 3 allows: never
// legal_name_on_page, or any office fact besides address/zip/city
// and the rounded Bank_Distance (Requirements 3.10, 3.11, 3.14).
// (Changed 3 December 2026 by `account-terms`: the view carries page_says_meets_standards
// since `account-terms`, and never legal_name_on_page.)
export interface ListedAccountView {
  bankName: ShownCell;
  accountName: ShownCell;   // label "the low-cost account's name" (Requirement 11.11)
  branchAddress: { street: string; city: string; zip: string };
  bankDistanceKm: string;   // rounded to one decimal place as text, e.g. "3.2" (Requirement 3.3, 3.9)
  monthlyFee: ShownCell;
  feeWaivedHow: ShownCell;
  openingDeposit: ShownCell;
  overdraftRule: ShownCell;
  whoMayOpen: ShownCell;    // label is always WHO_HEADING (Requirement 5.1)
  pageAddress: ShownCell;   // label "the address of the low-cost account's page" (Requirements 6.6, 11.11); never a link
  dateRead: ShownCell;      // label "the date that page was read"
}

export interface SourceDatesView {
  registerReadAt: string;
  officesReadAt: string;
  gazetteerReadAt: string;
}

// Only the 'listed' kind carries the Rule_Heading and the Rule_Text (Requirement 15.1, 15.3). The
// Rule_Text is Daniel's own words, passed in and copied unchanged, as a Shown_Cell is the bank's;
// it is not a System-authored string (Requirement 11.10).
export type ViewModel =
  | { kind: 'listed'; accounts: ListedAccountView[]; sourceDates: SourceDatesView; showDisclaimer: true;
      ruleHeading: typeof RULE_HEADING; ruleText: string }
  | { kind: 'statement'; statement: string; sourceDates: SourceDatesView; showDisclaimer: false }
  | { kind: 'rejected'; message: string; showDisclaimer: false }  // invalid-postcode / invalid-reach
  | { kind: 'load-error'; message: string; showDisclaimer: false };

// Pure. Looks up each Listed_Account's row by `row` number to read the Shown_Cells (the Answer
// itself carries row, cert, bankDistanceKm and the office fields, but not every accounts-table
// cell, so the row lookup is required). Never reads a file; `rows` is already-parsed.
// `ruleText` is the Rule_Text already read by readRuleText; this module never holds its words and
// puts it only into a 'listed' ViewModel, unchanged.
export function buildViewModel(
  outcome: Answer | RejectedRequest,
  rows: AccountRow[],
  ruleText: string,
  invalidPostcodeMessage: string,  // caller passes answer.ts's INVALID_POSTCODE_MESSAGE (Requirement 9's reuse rule)
  invalidReachMessage: string,     // caller passes answer.ts's INVALID_REACH_MESSAGE
): ViewModel;

// Pure. Shown_Cell rule: empty string or all-whitespace becomes EMPTY_CELL_TEXT; anything else is
// returned unchanged, character for character (Requirements 3.7, 4.1, 4.2, 4.3, 4.6).
export function shownCell(label: string, rawValue: string): ShownCell;
```

`buildViewModel` is the single place Requirements 2, 3, 4, 5, 6 (content, not markup-escaping — that is `dom.ts`'s job via `textContent`), 7, 8, 9 (content, not which native-validation-is-absent — that is `dom.ts`'s job) and 15.1/15.3 (which kind carries the Rule_Text) are decided. It never imports `document`.

### `request.ts`

```ts
import { validatePostcodeText, validateReach, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE } from '../answer/answer.js';

// Removes spaces, tabs and line breaks from the two ends only (Requirement 9.6); nothing else is
// changed. Re-exported so dom.ts and tests share one trim rule.
export function trimPostcodeText(raw: string): string;

// Parses the Reach_Box's raw string value the same way a browser's <input type="number"> does:
// '' -> NaN (so validateReach fails on an empty box, Requirement 9.4), otherwise Number(raw).
export function parseReachInput(raw: string): number;

export { validatePostcodeText, validateReach, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE };
```

Re-exporting rather than re-implementing `validatePostcodeText`/`validateReach`/the two message constants satisfies Requirement 9's reuse rule by construction: there is only one copy of the validation logic and the wording in the whole repository.

### `loading.ts`

```ts
export interface LoadedFile<T> {
  path: string;      // the relative address requested, used as the "which file" name in a message
  text: string;
}

// The fixed order Requirement 10.3 and 10.7 ask for: accounts, trade names, register, register note,
// offices, offices note, gazetteer, gazetteer note, with the Rule_File right after the trade names,
// as the third of nine saved files (Requirement 10.7, decided in this spec's chat), so that it is named only
// when neither of the two files before it fails. (The order the Introduction and Requirement 2.1
// name the sources matters only for "which failing file is named first", not for computeAnswer.)
export const FILE_ORDER: readonly string[] = [
  'data/accounts/accounts.csv',
  'data/accounts/trade-names.csv',
  'data/accounts/low-cost-rule.txt',
  'data/cache/fdic-institutions.json',
  'data/cache/fdic-institutions.note.json',
  'data/cache/fdic-offices.json',
  'data/cache/fdic-offices.note.json',
  'data/cache/census-gazetteer.txt',
  'data/cache/census-gazetteer.note.json',
];

// Pure given an already-attempted load of each file: `attempts` maps a FILE_ORDER path to either
// its text or an Error. Returns the text of every file, in FILE_ORDER, OR the first (in FILE_ORDER)
// path that failed, paired with a fixed message naming it (Requirements 10.1, 10.3, 10.5, 10.7).
// For the Rule_File, a text that readRuleText reports as holding no text (empty or only
// whitespace) counts as a failure of that file, with a message saying it is missing, unreadable
// or holds no text.
export function firstFailure(
  attempts: Map<string, string | Error>,
): { ok: true; byPath: Map<string, string> } | { ok: false; path: string; message: string };
```

`dom.ts` does the actual `fetch`; `firstFailure` decides, from the results, which single message (if any) to show, with no DOM and no network call of its own — so this decision is unit-testable with a made-up `Map`.

### `dom.ts`

**How `dom.ts` passes `npm run check`.** `npm run check` runs `tsc` on `tsconfig.json`, whose `include` takes in `src/page/dom.ts` and whose `lib` has no DOM. Decided in this spec's chat: `dom.ts` starts with the line `/// <reference lib="dom" />`, so `tsconfig.json` and the scripts stay as they are and the checks on GitHub pass. No other module of `src/page/` touches a DOM type.

The only module that imports nothing from `src/page/` as pure logic and everything as glue. Responsibilities, each kept to the smallest function that needs the real browser objects so a made-up substitute can be handed in instead during tests:

```ts
// index.html stands at the root of the repository (decided in this spec's chat), so the files on
// disk stand as the Dev_Server serves them and as the publishing spec will copy them. The Page asks
// for each saved file by its FILE_ORDER path as it is (e.g. 'data/cache/fdic-institutions.json'),
// with no leading slash, no '../' and no join with import.meta.url; the browser resolves it against
// the Page's own address, so the page also works under a sub-path such as /night-teller/
// (Requirements 13.14, 13.15). Never built from location.origin or a hard-coded absolute path.
export function resolveFileUrl(relativePath: string): string;  // returns relativePath unchanged, e.g. 'data/cache/...'
export function resolveModuleUrl(relativePath: string): string;  // e.g. './dist/page/dom.js'

// Loads every FILE_ORDER path (all nine, the Rule_File included) with `fetchFn` (the real `fetch`,
// or a made-up stand-in in tests), never varying the request by postcode/reach (Requirements 12.3,
// 12.7, 12.9), and returns the Map firstFailure expects. Called once on page load and again is NOT
// required on submit — the same nine files' text is reused for every submit, since none of it
// depends on the Postcode or Reach the user chose (Requirement 12.9's "identical on every occasion").
export async function loadAllFiles(fetchFn: typeof fetch): Promise<Map<string, string | Error>>;

// Reads the two boxes' current values from the real document, or a made-up document in tests
// shaped as { getElementById(id): { value: string } }. Applies trimPostcodeText only to the
// postcode text (Requirement 9.6); passes the Reach box's raw string through parseReachInput.
export function readBoxes(doc: Pick<Document, 'getElementById'>): { postcodeText: string; reachRaw: string };

// Writes a ViewModel into the page. Every Shown_Cell, the Rule_Text and every System-authored
// sentence is set with `el.textContent = ...` or by appending text nodes created with
// `document.createTextNode`; `innerHTML` is never assigned anywhere in this module (Requirements
// 6.5, 15.4). No <a> element and no element carrying an `href` is ever created (Requirement 6.1,
// 6.2, 15.4). For a 'listed' ViewModel it writes the Rule_Heading and the Rule_Text once, with the
// list; for no other kind (Requirement 15.1, 15.3).
export function render(doc: Document, root: HTMLElement, vm: ViewModel): void;

// Wires the submit event (the form's 'submit' event, which Enter-in-either-box already triggers;
// a plain <button type="submit"> inside the form covers the "button beside them" requirement) to:
// preventDefault (no navigation, no address change, Requirement 1.8, 12.6) -> readBoxes -> the
// already-loaded nine files' text (never re-fetched, never including the typed text in a fetch
// call, Requirement 12.2) -> parse+join+computeAnswer -> buildViewModel (with the Rule_Text read
// once on load) -> render. Nothing here writes to cookies, localStorage, sessionStorage, IndexedDB
// or a file (Requirement 12.1). A submit made before the nine files are loaded waits for that one
// load and then answers; it never starts a second load, and the Page shows no error for it.
export function wireSubmit(doc: Document, form: HTMLFormElement, state: PageState): void;

// Opened from disk, Chrome, Edge and Firefox refuse to load a module script, so dom.ts never runs
// then and could show nothing. The sentence of Requirement 13.11 therefore stands in index.html
// itself, in an element with id 'disk-notice'. When dom.ts does run, location.protocol is 'http:'
// and this function removes that element; if the protocol is 'file:' it leaves the element. It
// performs no fetch either way.
export function removeDiskNotice(doc: Pick<Document, 'getElementById'>, loc: Pick<Location, 'protocol'>): void;
```

`PageState` holds the nine files' already-loaded text (set once after `loadAllFiles` succeeds) plus the already-parsed `rows`, `institutions`, `tradeNames`, `joinResults`, `offices`, `gazetteer`, `sourceDates`, `leftOut`, and the `ruleText` that `readRuleText` returned — computed once on load, reused by every submit, so a submit never re-reads a file (Requirement 12.9; a submit made before the load has finished waits for that one load) and the typed text never reaches `loadAllFiles`'s arguments (Requirement 12.2).

### `index.html`

A static, tracked file at the root of the repository (decided in this spec's chat), served by `scripts/dev-server.mjs` and copied as it stands by the publishing spec. It holds:

- One `<form>` with the Postcode_Box (`<input type="text" id="postcode">` with a `<label for="postcode">Postcode (five digits)</label>`), the Reach_Box (`<input type="number" id="reach" value="10">` with a `<label for="reach">Reach (kilometres)</label>`), and a `<button type="submit">` labelled in plain words (e.g. "Show low-cost accounts").
- No `required`, `pattern`, `min` or other native-validation attribute on either input, so the browser's own validation never intercepts a submit before `wireSubmit`'s handler runs (Requirement 9.10).
- A `<script type="module" src="./dist/page/dom.js">` (relative; no leading slash, Requirement 13.14/13.15) that calls `removeDiskNotice`, then starts `loadAllFiles` once, then `wireSubmit`.
- The sentence of Requirement 13.11, in an element `id="disk-notice"`, which `dom.ts` removes when it runs from `http:`.
- No `<link>`, `<script>`, `<img>` or anything else from outside its own origin (Requirement 1.5, 6.2, 6.3).
- None of the words of the Rule_Text (Requirement 15.5).

### Build

`tsconfig.page.json` (new, sibling to `tsconfig.json`) is a `tsc`-only build for the browser-bound subset of `src/` (`src/page/`, plus whatever of `src/answer/`, `src/join/`, `src/accounts/`, `src/register/`, `src/offices/`, `src/gazetteer/`, `src/distance/` the page imports):

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "Bundler",
    "noEmit": false,
    "outDir": "dist",
    "rootDir": "src",
    "lib": ["ES2024", "DOM"],
    "types": []
  },
  "include": ["src/page/**/*.ts", "src/answer/**/*.ts", "src/join/**/*.ts", "src/accounts/**/*.ts", "src/register/**/*.ts", "src/offices/**/*.ts", "src/gazetteer/**/*.ts", "src/distance/**/*.ts"]
}
```

`"module": "ES2022"`/`"moduleResolution": "Bundler"` is needed only so the emitted `.js` files keep the same relative `./foo.js` specifiers the source already writes (the existing `tsconfig.json` uses `NodeNext`, which is for `node --test`/Vitest, not a browser `<script type="module">`); no bundler and no new package is used — this is a second `tsc` invocation, using the `typescript` already in `package.json` (7.0.2), emitting plain files instead of type-checking only. `"rootDir": "src"` makes the module come out as `dist/page/dom.js`, where `index.html` asks for it, whatever this version of TypeScript takes as the default root. `package.json` gains:

```json
"build": "tsc -p tsconfig.page.json",
"dev": "node scripts/dev-server.mjs"
```

`dist/` is added to `.gitignore` (joining `data/timetables/`, `data/derived/`, `node_modules/`, `accept-result.json`).

### `scripts/dev-server.mjs`

Node's built-in `http` module only, following the same "every path/function is a parameter, no network call outside the function under test" shape as `scripts/accept.mjs`'s own helpers:

```ts
// The whitelist. Anything not matching one of these, after normalisation (decode percent-escapes,
// convert backslashes to forward slashes, resolve "." and ".." segments, lower-case for comparison
// only — never for the actual read), is 404 without opening any file. This is the one place
// data/accounts/ is reachable at all, and only these three names are.
const SERVED = [
  { urlPath: '/', filePath: 'index.html' },
  { urlPath: '/index.html', filePath: 'index.html' },
  { prefix: '/dist/', root: 'dist' },
  { prefix: '/data/cache/', root: 'data/cache' },
  { urlPath: '/data/accounts/accounts.csv', filePath: 'data/accounts/accounts.csv' },
  { urlPath: '/data/accounts/trade-names.csv', filePath: 'data/accounts/trade-names.csv' },
  { urlPath: '/data/accounts/low-cost-rule.txt', filePath: 'data/accounts/low-cost-rule.txt' },
];

export function resolveServedPath(requestUrl: string, root: string): string | null;
// Normalises requestUrl (decodeURIComponent, backslash->slash, resolve ../ segments) and checks it
// against SERVED by exact match or prefix, after normalisation and only within its own root
// (a resolved path that leaves `root` after ".." resolution is rejected, Requirement 13.5). Returns
// the absolute file path to serve, or null (-> 404). Never returns a path under data/accounts/
// other than the three named files, for any input, including a path naming keys.csv, a traversal
// (../, ..\\, %2e%2e), an encoded path, or a different letter case.

export function createServer(root: string): http.Server;
// Binds to '127.0.0.1' only (Requirement 13.6). For each request, calls resolveServedPath; on
// null, responds 404 without any fs call; otherwise reads and serves the file with a guessed
// content type.

export function main(): void;  // uses the fixed port 5173 unless PORT is set (the Walk may open one address only); stops with a plain message if that port is taken; prints the address it binds, http://127.0.0.1:5173; calls createServer
```

Tests give `createServer` a made-up temporary root (holding a made-up `keys.csv`, made-up `accounts.csv`/`trade-names.csv` and a made-up `low-cost-rule.txt`) and a real loopback socket on a free port, so the test exercises the real `http` server and the real path-normalisation logic without touching the repository's own `data/`.

## Data Models

No new persisted data model: the page reads the same `Office`, `Institution`, `AccountRow`, `TradeNameLine`, `JoinResult`, `GazetteerReadResult`, `Answer`/`RejectedRequest` shapes `postcode-answer` and `account-join` already define, plus the Rule_File's plain text. The only new shapes are the `ViewModel` of `view-model.ts` and the `RuleRead` of `rule.ts` above, which are rendering-only projections: every field in the ViewModel traces to a field of `Answer`, `AccountRow`, the Rule_Text, or a fixed System-authored string (`EMPTY_CELL_TEXT`, `DISCLAIMER`, `WHO_HEADING`, `DISTANCE_SENTENCE`, `RULE_HEADING`, `INVALID_POSTCODE_MESSAGE`, `INVALID_REACH_MESSAGE`, the none-nearby/not-in-gazetteer statements already inside `Answer`), so "no number/claim outside what the app computed or the Never-claimed list allows" (Requirement 11) is a closed, enumerable set, not an open-ended one.

**Banned_Words** (Requirement 11.1, glossary): "free", "no fee", "no minimum", "certified", "guaranteed", "every account", "all banks", "door to door". The test scans every string `view-model.ts` and `rule.ts` can produce for an Answer's `statement`, the two validation messages, `DISCLAIMER`, `WHO_HEADING`, `DISTANCE_SENTENCE`, `RULE_HEADING` and the System's own labels and load-error messages — never a `ShownCell`'s `text` and never the Rule_Text, both of which are excluded from this scan by design (Requirement 11.2: a bank's own cell may legitimately contain one of these words and must be shown unchanged; Requirement 11.10: the Rule_Text is Daniel's own words, shown unchanged, as a Shown_Cell is the bank's; decided in this spec's chat).

**Low-cost naming** (Requirement 11.11, decided in this spec's chat): every sentence, label or heading the System itself writes that names the accounts the Page lists says "low-cost accounts" (one: "low-cost account"), never "account(s)" alone. This covers the labels of the Shown_Cells `account_name` and `page_address` and the button label. It does cover the two statements of `postcode-answer` (none nearby, postcode not in the gazetteer), as the Answer gives them: the none-nearby statement says "low-cost account" and the not-in-gazetteer statement names no account (decided in this spec's chat). It does not cover the two `INVALID_*` messages, which stay exactly as that spec gives them; nor the Shown_Cells and the Rule_Text; nor file paths such as `data/accounts/accounts.csv` in a load-error message, which name files and not the accounts the Page lists.

**Rounding** (Requirement 3.3, 3.9): `bankDistanceKm` is formatted with `toFixed(1)` from the *unrounded* `ListedAccount.bankDistanceKm` the Answer carries; the sort order the Answer already computed (unrounded) is never re-derived from the rounded text.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties for the rules that must never break come first, per `spec-conventions.md`'s ordering. This spec adds no account-join or postcode-answer property (those are proven once, in their own specs, and `buildViewModel` is called unchanged and `computeAnswer` is called unchanged except for the one wording change of its none-nearby statement, allowed by Daniel under Requirement 13.10); the properties below are new because a rendering layer sits in front of the Answer.

### Property 1: The page shows exactly the Answer's listed accounts, in its order (round trip / kept order)

*For any* `Answer` of kind `listed` and any `AccountRow[]` whose rows include every row the Answer's `ListedAccount`s name, `buildViewModel` SHALL produce exactly one `ListedAccountView` per `ListedAccount`, in the same order, and no other entry.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 5.2**

### Property 2: Every Shown_Cell is copied character for character, or replaced exactly when empty (invariant)

*For any* `AccountRow` and any Shown_Cell of it, `shownCell` SHALL return the cell's text unchanged, with no trimming, case change, rounding, reformatting or translation, UNLESS the cell is empty or made only of whitespace, in which case it SHALL return `EMPTY_CELL_TEXT` exactly, and never for a cell that holds non-whitespace content (even content that itself contains the text of `EMPTY_CELL_TEXT`).

**Validates: Requirements 3.1, 3.4, 3.5, 3.7, 4.1, 4.2, 4.3, 4.6, 5.4**

### Property 3: Excluded data never reaches the view model (invariant)

*For any* `Answer` and `AccountRow[]`, the `ViewModel` `buildViewModel` produces SHALL contain, nowhere in any string of it, the value of any row's `legalNameOnPage` cell (changed 3 December 2026 by `account-terms`: `pageSaysMeetsStandards` is no longer among the values the view must not hold), the Answer's `leftOut` counts, or any row that is not the row of a `ListedAccount` the Answer lists (in particular, no row the Join left Untied or rejected).

**Validates: Requirements 3.10, 3.11, 3.14**

### Property 4: The Bank_Distance shown is the Answer's own distance, rounded only for display (invariant)

*For any* `ListedAccount`, the `bankDistanceKm` text `buildViewModel` produces SHALL equal that `ListedAccount`'s `bankDistanceKm` rounded to one decimal place, and the order of the produced `ListedAccountView[]` SHALL still match Property 1's order (derived from the unrounded value, never re-sorted from the rounded text).

**Validates: Requirements 3.3, 3.9**

### Property 5: No Shown_Cell, statement or label is ever rendered as a link or as markup (invariant)

*For any* string value placed into any Shown_Cell, including one shaped like a URL, one containing `<`, `>` or `&`, and one shaped like a `<script>` tag, rendering that `ViewModel` with `render` SHALL produce a DOM in which that exact string appears only as text content, is contained in no element with an `href` attribute or an anchor tag, and is parsed as markup by no element.

**Validates: Requirements 6.1, 6.2, 6.4, 6.5**

### Property 6: The Disclaimer appears exactly once when, and only when, the page lists accounts (exhaustiveness)

*For any* `ViewModel`, the rendered page SHALL contain exactly one occurrence of `DISCLAIMER` when the `ViewModel`'s kind is `listed`, and exactly zero occurrences for every other kind.

**Validates: Requirements 7.1, 7.3, 9.8**

### Property 7: Every source date is shown, labelled, and taken only from the Answer (invariant)

*For any* `Answer` of kind `listed`, `none-nearby` or `postcode-not-in-gazetteer`, carrying any `SourceDates` of three distinct made-up strings, the rendered page SHALL contain all three strings, each beside a fixed label naming its source (the Register, the Offices_Copy, the Gazetteer_Copy), unchanged and with no date typed, computed or reformatted by the page.

**Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**

### Property 8: Exactly one of four outcomes is ever shown, and each carries its one fixed or reused message (exhaustiveness)

*For any* postcode text and any reach value, `buildViewModel`'s result is exactly one of: a `listed` view, a `statement` view carrying the Answer's own none-nearby or not-in-gazetteer sentence verbatim, or a `rejected` view carrying `INVALID_POSTCODE_MESSAGE` (when the trimmed postcode text is invalid) or `INVALID_REACH_MESSAGE` (when the reach is invalid and the postcode is valid) verbatim and unduplicated — and when both are invalid, the postcode message is the one shown, never the reach message.

**Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5**

### Property 9: Only the two ends of the postcode text are ever trimmed (invariant)

*For any* postcode text that neither begins nor ends with a space, a tab or a line break, with any run of spaces, tabs or line breaks added at its start, its end, or both, `trimPostcodeText` SHALL return the original text with exactly those two runs removed and every other character — including any whitespace run in the middle — unchanged.

**Validates: Requirements 9.6**

### Property 10: The first file to fail, in the fixed loading order, is the one named (exhaustiveness / invariant)

*For any* non-empty subset of `FILE_ORDER`'s nine paths made to fail (missing, refused, or unreadable, in any combination; for the Rule_File also a text that is empty or only whitespace), `firstFailure` SHALL report failure naming the path that occurs earliest in `FILE_ORDER` among the failing subset (so the Rule_File, the third of nine, is named only when neither the accounts table nor the trade-names table fails), with a message saying that file is missing or unreadable (for the Rule_File: missing, unreadable or holds no text), and SHALL report success, with every file's text, only when no file failed.

**Validates: Requirements 10.1, 10.2, 10.3, 10.5, 10.7**

### Property 11: No Banned_Word, and no forbidden claim, appears in any System-authored string (invariant)

*For any* `ViewModel` `buildViewModel` can produce from any `Answer`/`RejectedRequest`, any `AccountRow[]` and any Rule_Text, none of the Banned_Words appears in `DISCLAIMER`, `WHO_HEADING`, `DISTANCE_SENTENCE`, `RULE_HEADING`, the System's labels, the `rejected`/`load-error` messages, or the `statement` text — while a `ShownCell`'s `text` containing a Banned_Word, and a Rule_Text containing a Banned_Word, SHALL still appear in the `ViewModel` unchanged (Property 2 already guarantees this for cells, Property 16 for the Rule_Text; this property asserts the sets of strings are checked separately and the authored set, from which the Rule_Text is excluded, is always clean).

**Validates: Requirements 5.3, 9.7, 11.1, 11.2, 11.10**

### Property 12: The typed postcode and reach never reach a storage call, a request, or the address bar (invariant)

*For any* postcode text and reach value a user can type, running `wireSubmit`'s handler with a made-up storage object, a made-up `fetch`/loader and a made-up `location`/`history` object that each record every call they receive SHALL result in none of those recorded calls containing the typed postcode text or the typed reach text as a substring of any argument.

**Validates: Requirements 12.1, 12.2, 12.6**

### Property 13: The set of requested files never grows beyond the fixed list, and never varies with the boxes (invariant)

*For any* sequence of submits with different valid, invalid, or empty Postcode_Box/Reach_Box values, the set of paths `loadAllFiles` requests is exactly `FILE_ORDER` (nine paths, the Rule_File among them; never `keys.csv`, never a file under `data/timetables/` or `data/derived/`, never any other file of `data/accounts/`), requested with byte-identical request details every time, and is requested unconditionally once on page load regardless of the boxes' initial state.

**Validates: Requirements 12.3, 12.4, 12.5, 12.7, 12.9**

### Property 14: The Dev_Server never serves a file outside its whitelist, for any way of writing a forbidden path (invariant)

*For any* request path built from a traversal sequence (`../`, `..\\`), a percent-encoding of one, a backslash form of a whitelisted path's directory separators, or a letter-case variant of `keys.csv` or of any other non-whitelisted file under `data/accounts/` (including a near-miss of the Rule_File's name), `resolveServedPath` SHALL return `null`, and `createServer` SHALL respond 404 without opening that file; and for the exact path `/data/accounts/low-cost-rule.txt` (like the exact paths of `accounts.csv` and `trade-names.csv`) it SHALL return that file's path inside the root.

**Validates: Requirements 13.3, 13.5**

### Property 15: Every address the page or its build asks for is relative (invariant)

*For any* address that `index.html` or `dist/page/dom.js` asks for (the script source `./dist/page/dom.js`, and each of the nine saved-file paths of `FILE_ORDER`, the Rule_File's among them, as `resolveFileUrl` returns it), resolved against a Page at `http://127.0.0.1:5173/night-teller/index.html`, the resolved address SHALL stay under `/night-teller/` and, with that prefix taken off, SHALL be an entry of the Dev_Server's list (`SERVED`); no such address SHALL contain `../` or begin with a slash, a scheme or a host name.

**Validates: Requirements 13.14, 13.15**

### Property 16: The Rule_Text and its heading appear once with a list, and nowhere else, as text only (invariant)

*For any* made-up Rule_Text (including one that holds a Banned_Word, markup, a web address, spaces, doubled spaces or a line break inside) and any `ViewModel`, the rendered page SHALL contain exactly one occurrence of the Rule_Heading and exactly one occurrence of the Rule_Text, unchanged, when the `ViewModel`'s kind is `listed`, and none of either when its kind is `statement`, `rejected` or `load-error`; and the Rule_Text SHALL appear only as text content, in no element with an `href` and no anchor, and parsed as markup by no element. And *for any* Rule_File text that ends in a line break (`\n` or `\r\n`), `readRuleText` SHALL return it with that one final line break removed and every other character unchanged, and for any text that is empty or only whitespace it SHALL report that the file holds no text.

**Validates: Requirements 15.1, 15.2, 15.3, 15.4, 11.10, 10.7**

### Property 17: No System-written sentence, label or heading says "account" without "low-cost" before it (invariant)

*For any* sentence, label or heading the System itself writes (the labels of every Shown_Cell, `WHO_HEADING`, `DISCLAIMER`, `DISTANCE_SENTENCE`, `RULE_HEADING`, the button label of `index.html`, the `load-error` messages and every other string `view-model.ts`, `rule.ts` and `loading.ts` can produce), every occurrence of the word "account" or "accounts" SHALL have "low-cost " immediately before it. The two statements of `postcode-answer` (none nearby, postcode not in the gazetteer), as the Answer gives them, are scanned too (decided in this spec's chat). The strings excluded from this scan are the Shown_Cells, the Rule_Text, the two `INVALID_*` messages that `postcode-answer` writes, and file paths.

**Validates: Requirements 11.11**

## Error Handling

| Condition | Handling | Requirement |
|---|---|---|
| Page opened with `file:` | the browser refuses the module script, so `dom.ts` never runs; the plain sentence stands in `index.html` itself; no fetch is made | Introduction, 1 |
| Submit before the nine files are loaded | waits for the one load, then answers; no second load, no error shown | 12.9 |
| One or more of the nine named files missing/refused/unreadable | `firstFailure` names the first in `FILE_ORDER`; `buildViewModel`'s caller shows a `load-error` ViewModel, no account listed, no none-nearby statement | 10.1–10.5 |
| The Rule_File (`data/accounts/low-cost-rule.txt`) missing, refused, unreadable, or holds no text (empty or only whitespace) | `firstFailure` names it like any other file, in `FILE_ORDER` (third of nine, so only when neither the accounts table nor the trade-names table fails), saying it is missing, unreadable or holds no text; the Page lists nothing and shows no none-nearby statement; neither the Rule_Heading nor the Rule_Text is shown | 10.7, 15.3 |
| Accounts/trade-names/register/offices/gazetteer reader throws while parsing an otherwise-fetched file | Caught by `dom.ts`'s load step exactly like a fetch failure, reusing the thrown message (which already names the file per each reader's own design) | 10.1, 10.4 |
| Postcode text, after trimming, not exactly five digits | `computeAnswer` returns `{ kind: 'invalid-postcode' }`; `buildViewModel` returns `rejected` with `INVALID_POSTCODE_MESSAGE`; no Rule_Heading, no Rule_Text | 9.3, 15.3 |
| Reach value not a finite number > 0 (including an empty box, which `parseReachInput` turns into `NaN`) | `computeAnswer` returns `{ kind: 'invalid-reach' }`; `buildViewModel` returns `rejected` with `INVALID_REACH_MESSAGE`, only when the postcode is valid; no Rule_Heading, no Rule_Text | 9.4, 9.5, 15.3 |
| Both postcode and reach invalid | Postcode checked first (matches `computeAnswer`'s own order); only `INVALID_POSTCODE_MESSAGE` is shown | 9.5 |
| Postcode valid, not in the Gazetteer_Copy | `Answer.kind === 'postcode-not-in-gazetteer'`; `buildViewModel` returns `statement` with the Answer's own sentence; no Rule_Heading, no Rule_Text | 9.2, 15.3 |
| No Candidate_Account within Reach | `Answer.kind === 'none-nearby'`; `buildViewModel` returns `statement` with the Answer's own sentence; no Rule_Heading, no Rule_Text | 9.1, 15.3 |
| A `ListedAccount`'s row number is not found in `rows` (should not happen if the caller passes the same `rows` it joined, but guarded) | `buildViewModel` throws, naming the row number — a programming-wiring fault, not a user-facing message | — |

## Testing Strategy

**Unit/example tests** (`tests/*.test.ts`, each named with the Requirement and criterion it checks, per Requirement 14.8):

- `view-model.ts`: one example per `ViewModel` kind; the fixed labels (`WHO_HEADING`, "the address of the low-cost account's page", "the low-cost account's name", "the date that page was read", "the bank's own website", `RULE_HEADING`); the distance sentence shown once with a list and never with a statement; `shownCell` on leading/trailing spaces, doubled spaces, case, `$`, and `"$5 or $0"` (Requirement 3.13's awkward strings), unchanged.
- Rule text (Requirement 15, 11.10, 10.7): a made-up Rule_Text found in the rendered output exactly once, under the Rule_Heading, with a list, and not at all with a statement, a rejected message or a load-error message (15.6); a made-up Rule_Text that holds a Banned_Word and appears unchanged, and is not scanned by the Banned_Words test (11.10, 11.12); a made-up Rule_Text that holds markup and a web address, which appears as text and holds no link (15.6); a made-up Rule_File text with a final line break and with spaces, doubled spaces, a line break inside and upper and lower case, shown without the final break only and otherwise unchanged (15.7), for both `\n` and `\r\n` endings.
- `request.ts`: `trimPostcodeText` and `parseReachInput` on the awkward cases Requirement 9.9 names (five digits with surrounding whitespace, four/six digits, letters, nothing, a digit with an internal space, digits of another script; reach of zero, a negative number, `"abc"`, empty).
- `loading.ts`: all nine files present; one missing; several missing (first in `FILE_ORDER` named); an entry that is an `Error` from a refusal versus one from invalid content — same message shape either way; the Rule_File missing, the Rule_File with no character, the Rule_File with only whitespace, and the Rule_File failing together with an earlier file (the accounts table or the trade-names table) and the Rule_File failing together with a later file — each naming the failing file first in `FILE_ORDER` (the earlier file in the first case, the Rule_File in the second), listing nothing and carrying no none-nearby statement (10.8).
- `dom.ts`: `resolveFileUrl` returns each `FILE_ORDER` path as it is, and neither it nor `resolveModuleUrl` returns an address that starts with `/` or holds `../`; `readBoxes` against a made-up `document` object; `render` never calls `innerHTML` (checked by a made-up `document`/element shim that throws if `innerHTML` is assigned, Requirements 6.5, 15.4); the submit handler is called with a made-up event that records `preventDefault`, which is called, and `location`/`history` are untouched (Requirement 1.8, 12.6); the Enter key in a box is the browser's own behaviour of a form with a submit button, which the Walk and the Hand_Check see; `removeDiskNotice` removes the notice on `'http:'` and leaves it on `'file:'`; a submit made before the load has finished waits for that one load and then answers, with one load recorded and no error shown.
- Low-cost naming (Requirement 11.11, 11.12): every sentence, label and heading the System writes, for every kind of Answer and for every message of Requirements 9 and 10 that the System writes, and the button label read from `index.html`, is checked for the word "account" or "accounts" with no "low-cost " before it; the test fails on each such occurrence. The two statements of `postcode-answer` (none nearby, postcode not in the gazetteer), as the Answer gives them, are scanned. The two `INVALID_*` messages, the Shown_Cells, the Rule_Text and file paths are not scanned.
- `scripts/dev-server.mjs`: served paths list (`/`, `/index.html`, a `dist/` file, a `data/cache/` file, the three named `data/accounts/` files); `.gitignore` contains `dist/`; `package.json`'s `devDependencies` are unchanged from before this spec and its `build`/`dev` scripts are added under those exact names with the other scripts untouched (Requirement 13.2, 13.7, 13.8); no `jsdom` or other new package appears in `package.json` (see "Packages" below).
- Name test: the existing name-hygiene test (account-join Requirement 7/9.5) is extended to also scan `src/page/*.ts` (so `src/page/rule.ts` is covered), `scripts/dev-server.mjs` and `index.html` (Requirement 11.8).
- No rule words in code (Requirement 15.5, 15.8, 14.6): one test reads `data/accounts/low-cost-rule.txt` by that path alone (no listing, no pattern of `data/accounts/`, no other file there); this is the one read of `data/accounts/` that Requirement 14.6 allows a test. It compares each line of the Rule_File with every file of `src/`, `tests/` and `scripts/` and with `index.html` (the same four sets of files as Requirement 15.5). When a file holds a line, the failure message names that file and does not print the line. The test writes the Rule_Text into no output.
- Build: one test runs `tsc -p tsconfig.page.json` with an `outDir` set to a temporary folder (never the repository's `dist/`), and asserts it succeeds, that `dist/page/dom.js` exists in that temporary folder, and that the emitted module specifiers stay relative (Requirement 13.1, 13.12, 13.13). The test runs `tsc` as a child process and has a test timeout of 90,000 ms, as the other child-process tests have.
- Dev_Server integration: one test starts `createServer` on a free loopback port against a temporary root holding a made-up `keys.csv`, `accounts.csv`, `trade-names.csv`, a made-up `low-cost-rule.txt` and a made-up `dist/index.html`-equivalent, and makes real HTTP requests to it for the allowed paths, including the made-up `low-cost-rule.txt`, which it serves, and for path-mutation attempts and the made-up `keys.csv`, which it still answers as not found (Requirement 13.11, 13.18). It reads neither the real Rule_File nor the real Keys_File.

**Property tests** (`tests/*.property.test.ts`, fast-check, ≥100 iterations; Properties 1–3 (the rules closest to "never disagree with the Answer" and "never leaks excluded data") run at ≥1,000, matching `postcode-answer`'s own choice for its first properties):

Each test is tagged `Feature: plain-screen, Property N: <title>` and the requirements it validates.

- Properties 1–9, 11: generated `Answer`/`RejectedRequest` values, `AccountRow[]` and Rule_Texts (reusing or extending `tests/answer-generators.ts` where shapes already exist), run against `buildViewModel`, `shownCell` and `trimPostcodeText` directly — no document, no network. For Property 3, the values searched for (the `legalNameOnPage` cells (changed 3 December 2026 by `account-terms`: no marker for the `pageSaysMeetsStandards` cell as a value to look for and not find), the `leftOut` counts as text, the texts of Untied or rejected rows) are generated to carry a marker that no fixed string of the ViewModel holds, as Requirement 3.12 does with its made-up texts, so that a short value (a `leftOut` count of 3 in "3.3") is never found by chance.
- Property 5 (no link/markup): generated strings including URL-shaped, angle-bracket/ampersand, and script-tag-shaped text, planted into a generated `AccountRow`'s cells; checked against a made-up minimal DOM (see "Packages" below) built by `render`.
- Property 10: generated subsets of `FILE_ORDER` (nine paths) with generated failure reasons (missing vs. refusal vs. bad content, and for the Rule_File also empty and whitespace-only text), checked against `firstFailure` directly.
- Property 12, 13: generated postcode/reach pairs (valid, invalid, empty) and generated submit sequences, checked against `wireSubmit`/`loadAllFiles` with made-up `fetch`, storage and `location`/`history` objects that record their own calls. For Property 12, the typed postcode and reach texts are generated to carry a marker that no fixed address or argument holds (a typed "a" would be found in "data/cache/"), and the test looks for that marker.
- Property 14: generated path-mutation strings (traversal depth, encoding, backslash runs, case variants) targeting `keys.csv`, near-misses of `low-cost-rule.txt` and other non-whitelisted `data/accounts/` names, checked against `resolveServedPath` directly (no real socket needed for the property test; the one Dev_Server integration example test above covers the real socket); the three exact whitelisted `data/accounts/` paths are checked to resolve.
- Property 15: the script source of `index.html` and the `resolveFileUrl` result for every `FILE_ORDER` path, each resolved with `new URL(address, 'http://127.0.0.1:5173/night-teller/index.html')`, checked to stay under `/night-teller/` and, with that prefix taken off, to be an entry of the Dev_Server's list; the build's emitted module specifiers are checked for the absence of a leading slash, scheme, or host.
- Property 16: generated Rule_Texts (with the awkward cases above, markup and URL shapes) and generated `ViewModel`s of every kind, rendered into the made-up document; the occurrences of the Rule_Heading and the Rule_Text are counted (the generated Rule_Text carries a marker no fixed string holds) and the made-up document is searched for anchors and `href`s; generated Rule_File texts with and without a final `\n`/`\r\n` are fed to `readRuleText`.
- Property 17: every System-written string listed under Property 17 is gathered from the modules' exported constants, the labels `view-model.ts` produces for generated `Answer`s, the messages `loading.ts` produces for generated failure subsets, the two statements of `postcode-answer` as the Answer gives them, and the button label read from `index.html`; each is searched for "account" not preceded by "low-cost ".

**What is not property-tested**: the manual Hand_Check and Walk (Requirement 14, below); the Dev_Server's real socket behavior (one integration example, not a property, since "a real TCP accept loop behaves correctly" doesn't vary meaningfully with input beyond the path); the build's real `tsc` invocation (one integration example).

### A minimal made-up `document`, without `jsdom`

`package.json`'s current `devDependencies` are `@types/node`, `fast-check`, `typescript`, `vitest` — **no DOM-testing package is present.** Per `tech.md`'s "no new dependency without asking," this design does not add `jsdom` (or any other DOM-testing package). Instead:

- `render`, `readBoxes` and the anchor/`innerHTML`-absence checks (Properties 5 and 16, and the `innerHTML`-throws shim) are tested against a small hand-built object, written in the test file itself, that implements only the subset of the DOM `dom.ts` uses: `createElement`, `createTextNode`, `getElementById`, and element objects with `.textContent`, `.children`/`.childNodes`, `.setAttribute`/`.getAttribute`, and a `.innerHTML` setter that throws (so any accidental use fails the test loudly). This is plain TypeScript/JavaScript, not a package, and needs no approval.
- This made-up document is large enough to exercise every property above (presence/absence of `href`, text-node-only content, no parsed markup) without emulating a full DOM, layout, or events — exactly the "DOM-free as far as the test is concerned" approach Requirement 1.7/14.5/14.6 call for.
- Decided in this spec's chat: no DOM package. The made-up document stays, written in the tests, and grows only as far as `dom.ts` needs. The Enter key in a box is the browser's own behaviour of a form with a submit button: the Walk and the Hand_Check see it, and the tests call the submit handler with a made-up event that records `preventDefault`.

## Not run until Hand_Check (Requirement 14)

Every description of this page outside its tests says "not run" until the following has happened and been recorded:

1. **The Walk**, made first: Kiro walks the page in a real browser through the playwright MCP server, against the Dev_Server, and saves its report and screenshot under `docs/kiro/evidence/`.
2. **The Hand_Check**, made after the Walk, in a browser, outside Kiro, through the Dev_Server, on the real saved files, for Postcode 89169 with Reach 10 and Postcode 89115 with Reach 10. For each, the Hand_Check records what the page showed (the Listed_Accounts or the statement, the three source dates, the Disclaimer exactly once if listed, the Rule_Heading and the Rule_Text once if listed and absent for a statement, and the absence of any link to a bank) and names the step of `.kiro/steering/demo-path.md` it covers (step 2, and part of step 6).

The last task of this spec stops at this point and records "not run" for the page until the Hand_Check is recorded; no earlier task may claim the page works. No test suite runs a browser or a headless browser, and no browser-test package is added (Requirement 14.5); the Walk and Hand_Check sit entirely outside `npm test`.

## Packages

No package is added. `typescript` (7.0.2, already pinned), `vitest` and `fast-check` (already present) are the only dependencies this design uses; `scripts/dev-server.mjs` uses only `node:http`, `node:fs`, `node:path` and `node:url`, all Node builtins. No DOM-emulation package is added either (decided in this spec's chat; see "A minimal made-up `document`" above).

## Decisions of this spec's chat

1. **DOM-testing package.** Decided in this spec's chat: no DOM package. The made-up document stays, written in the tests, and grows only as far as `dom.ts` needs. The Enter key in a box is the browser's own behaviour of a form with a submit button: the Walk and the Hand_Check see it, and the tests call the submit handler with a made-up event that records `preventDefault`.
2. **Where `index.html` lives.** Decided in this spec's chat: at the root of the repository, so the files on disk stand as the Dev_Server serves them and as the publishing spec will copy them.
3. **Low-cost naming and the rule.** Decided in this spec's chat: the page calls every account it lists a low-cost account and says once, with the list, what "low-cost" means here, by showing the Rule_Text of the Rule_File, unchanged, under the Rule_Heading; the Rule_Text is Daniel's own words and is not scanned for the Banned_Words.
4. Everything else in Requirement 13.10's "ask before changing an existing file" is resolved as "no existing `src/` file changes, except line 165 of `src/answer/answer.ts`, the none-nearby statement, which now says "low-cost account" (decided in this spec's chat)" (see "Can every needed `src/` file run in a browser?" above) — no further decision is needed there.

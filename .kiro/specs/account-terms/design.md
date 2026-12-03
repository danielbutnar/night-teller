# Design Document

## Overview

This design adds one cell, `page_says_meets_standards` (the Standards_Cell), to the plain page `plain-screen` already renders, and one new fixed text, the Terms_Not_Read_Text, for a row whose `page_address` or `date_read` the table does not record. Both sit inside the existing rendering pipeline: `src/page/view-model.ts` (`buildViewModel`, `ListedAccountView`) and `src/page/dom.ts` (`render`). No new module, no new mechanism, no new file-reading step. The nine files `plain-screen`'s `loading.ts` already loads are unchanged; this spec adds no tenth file and no new fetch.

The first task of this spec (Requirement 9) edits `plain-screen`'s own `requirements.md` and `design.md` to the exact wording Requirement 9 gives, before any test or code of this spec is written. That edit is out of scope for this design document, which describes the state of the system *after* that first task has run — i.e., the state in which `plain-screen` Requirement 3.4 already names `page_says_meets_standards` as a Shown_Cell. This design does not re-decide or restate those wording changes; it builds on them.

**Status: not run.** The Standards_Cell and the Terms_Not_Read_Text have not been seen in a browser. Every text this spec causes the System to write about them, outside the tests, says "not run" until the Walk and the Hand_Check of Requirement 10 are both recorded in `docs/kiro/log.md`.

### Why no new component

`plain-screen`'s own design gives the rationale this spec continues: a pure view-model module decides *what* is shown (Requirements 1–9 of this spec extend `ViewModel`/`buildViewModel`/`shownCell`), and the DOM glue module decides *how* it is written to the page (Requirement 7 of this spec extends `render`, unchanged in shape). Every property this spec needs — "every cell is copied unchanged or replaced", "excluded data never reaches the view model", "no link or markup", "the Disclaimer appears exactly once", "no Banned_Word, no bare 'account'" — already exists in `plain-screen`'s design as Properties 1, 2, 3, 5, 6 and 11/17. Adding a second Standards_Cell-specific mechanism (a second shownCell-like function, a second render path, a second word-scanner) would let the new cell drift out of step with the rule the existing properties already enforce. Instead, this design **extends the existing generators, the existing `CELLS`/`SOURCE` lists in the tests, and the existing properties' scope** to include the Standards_Cell and the two new fixed strings, and adds exactly two new pieces of behavior that have no existing counterpart:

1. **The Unread_Row substitution** (Requirement 3): a *conditional* replacement of six cells (the five Terms_Cells plus the Standards_Cell) and their labels with one fixed text, decided once per row from two other cells (`page_address`, `date_read`) of that same row. Nothing in the existing `shownCell`/`ViewModel` shape expresses "replace six fields and three headings with one string when a *different pair* of cells is empty", so this is new logic inside `buildViewModel`, not a new module.
2. **The Standards_Phrase naming exception** (Requirement 5.3–5.4): a narrow carve-out of the existing bare-"account" scan (`plain-screen` Property 17), needed because `national account standards` is a fixed phrase that must stand even though it contains the bare word "account".

## Architecture

No change to the flowchart of `plain-screen`'s design: the Standards_Cell and the Terms_Not_Read_Text flow through the same path as every other Shown_Cell.

```mermaid
flowchart LR
    AT[data/accounts/accounts.csv\nnow read as carrying page_says_meets_standards] -->|parseAccountsTable, unchanged| READERS[src/accounts/read-accounts-table.ts]
    READERS -->|AccountRow incl. pageSaysMeetsStandards| VM[buildViewModel\nsrc/page/view-model.ts\nextended]
    ANS[computeAnswer\nunchanged] -->|Answer| VM
    VM -->|ViewModel: ListedAccountView now carries\nstandardsCell OR termsNotRead| DOM[render\nsrc/page/dom.ts\nextended]
    DOM -->|textContent / createElement only| OUT[the page's own elements]
```

`AccountRow.pageSaysMeetsStandards` and `AccountRow.legalNameOnPage` already exist on the type (`src/accounts/read-accounts-table.ts`); `read-accounts-table.ts` is untouched by this spec. The only new data path is `AccountRow.pageSaysMeetsStandards` → `ListedAccountView` (previously dropped before reaching the view; see Property 3 below, whose scope narrows from "both cells" to "`legalNameOnPage` only").

## Components and Interfaces

No new file. Changes are confined to:

```
src/page/
  view-model.ts   # extended: ListedAccountView, buildViewModel, a new isUnreadRow/termsCellsFor helper
  dom.ts           # extended: render's per-account rendering of the new shape
```

`plain-screen`'s `rule.ts`, `request.ts`, `loading.ts` and `scripts/dev-server.mjs` are untouched: this spec adds no file, no load order entry and no server route.

### `view-model.ts` — extended shapes

```ts
// New fixed strings (Requirements 1.2, 3.4; both are System-authored, both scanned by the
// Banned_Words and naming checks, same as WHO_HEADING and RULE_HEADING already are).
export const STANDARDS_HEADING =
  'Does the bank\'s page say this low-cost account meets the national account standards?';
export const TERMS_NOT_READ_TEXT = 'terms not read; see the bank\'s page';

// The six cells an Unread_Row's one fixed text replaces, so "which cells" is declared once,
// not re-typed at each call site (Requirement 3.1).
// monthlyFee, feeWaivedHow, openingDeposit, overdraftRule, whoMayOpen, standards

export interface ListedAccountView {
  bankName: ShownCell;
  accountName: ShownCell;
  branchAddress: { street: string; city: string; zip: string };
  bankDistanceKm: string;
  pageAddress: ShownCell;
  dateRead: ShownCell;
  // Exactly one of the two is present; see "Unread_Row shape" below (Requirement 3.1).
  terms:
    | { unread: false; monthlyFee: ShownCell; feeWaivedHow: ShownCell; openingDeposit: ShownCell;
        overdraftRule: ShownCell; whoMayOpen: ShownCell; standards: ShownCell }
    | { unread: true; termsNotReadText: string };
}
```

**Decision point — the `terms` union vs. flat optional fields.** The requirements (3.1: "in the place of the Terms_Cells and of their labels") describe mutual exclusion: an Unread_Row shows the Terms_Not_Read_Text *instead of*, not *alongside*, the five Terms_Cells, the Standards_Cell, the Who_Heading and the Standards_Heading. A discriminated union (`unread: true | false`) makes "normal row and Unread_Row are never both shown" true by construction — the same reasoning `plain-screen`'s own `ViewModel` union already uses for its four kinds — rather than relying on every call site remembering to check a boolean before reading six optional fields. `render` switches on `terms.unread` exactly once per account, mirroring how it already switches once on `vm.kind`.

This is a shape change to `ListedAccountView`, used only inside `src/page/`; `plain-screen`'s existing tests that read `vm.accounts[i].monthlyFee` etc. directly will need their field access updated to `vm.accounts[i].terms.monthlyFee` (only reachable after the `unread: false` branch) — this is why Requirement 9.18 requires the existing `plain-screen` tests that look for `page_says_meets_standards` and must-not-find-it to be rewritten before the code, and why this spec's own task list (not written here) must account for every existing test that touches `ListedAccountView`'s terms cells.

```ts
// Requirement 3: a row counts as Unread exactly when the table does not record that its page was
// read, i.e. page_address or date_read is empty or whitespace-only — the same emptiness test
// shownCell already applies to every other cell (Requirement 3's Unread_Row glossary entry).
function isUnreadRow(row: AccountRow): boolean {
  return /^\s*$/.test(row.pageAddress) || /^\s*$/.test(row.dateRead);
}

export function buildViewModel(/* unchanged signature */): ViewModel {
  // ...unchanged outer shape (rejected / statement / load-error branches)...
  // Inside the 'listed' branch, per account:
  //   if (isUnreadRow(r)) terms = { unread: true, termsNotReadText: TERMS_NOT_READ_TEXT }
  //   else terms = { unread: false, monthlyFee: shownCell(...), ..., standards: shownCell(StandardsHeading, r.pageSaysMeetsStandards) }
  // pageAddress and dateRead themselves are unaffected by isUnreadRow: Requirement 3.2 says they
  // still go through shownCell as plain-screen already has it (an empty one still becomes
  // EMPTY_CELL_TEXT; that is what makes the row Unread in the first place, so the page shows
  // "not stated on the bank's page" for whichever of the two was empty, and the real value, if any,
  // for the other).
}
```

**Why `isUnreadRow` is not part of `ShownCell`/`shownCell`.** `shownCell` is a per-cell, label-agnostic function (`(label, rawValue) => ShownCell`); "is this row Unread" is a per-row decision over two *other* cells (`page_address`, `date_read`), not the cell being rendered. Keeping it as a separate pure predicate, called once per row inside `buildViewModel`, keeps `shownCell` exactly as `plain-screen` left it (Requirement 9.17: every criterion of `plain-screen` not named by Requirement 9 stays as it is) and keeps the new decision in one place, testable on its own with the four made-up-row shapes Requirement 3.6 names (page_address empty, date_read empty, both empty, one whitespace-only).

### `dom.ts` — extended rendering

`accountItem` (the per-account renderer) changes its tail: instead of unconditionally appending the five Terms_Cells' `cellLine`s, it switches once on `a.terms.unread`:

```ts
function accountItem(doc: Document, a: ListedAccountView): HTMLElement {
  const li = make(doc, 'li', undefined, 'account');
  li.appendChild(cellLine(doc, a.bankName));
  li.appendChild(cellLine(doc, a.accountName));
  li.appendChild(make(doc, 'div', `Branch: ${a.branchAddress.street}, ${a.branchAddress.city} ${a.branchAddress.zip}`, 'cell'));
  li.appendChild(make(doc, 'div', `Distance (km): ${a.bankDistanceKm}`, 'cell'));
  if (a.terms.unread) {
    li.appendChild(make(doc, 'div', a.terms.termsNotReadText, 'terms-not-read'));
  } else {
    li.appendChild(cellLine(doc, a.terms.monthlyFee));
    li.appendChild(cellLine(doc, a.terms.feeWaivedHow));
    li.appendChild(cellLine(doc, a.terms.openingDeposit));
    li.appendChild(cellLine(doc, a.terms.overdraftRule));
    li.appendChild(cellLine(doc, a.terms.whoMayOpen));
    li.appendChild(cellLine(doc, a.terms.standards));
  }
  li.appendChild(cellLine(doc, a.pageAddress));
  li.appendChild(cellLine(doc, a.dateRead));
  return li;
}
```

`cellLine` itself (label + value, both `textContent`, never `innerHTML`) is unchanged and reused as-is for the Standards_Cell — it is already generic over any `ShownCell`, so Requirement 4.3 (insert as text, never markup) and Requirement 7.3 (never a link) hold for the new cell by the same code path that already holds them for every other cell, with no new "is this a link" logic to write or to miss.

## Data Models

No new persisted shape. `AccountRow.pageSaysMeetsStandards` (already a field of the type `src/accounts/read-accounts-table.ts` defines) is read by `buildViewModel` for the first time; `AccountRow.legalNameOnPage` continues to be read by nothing in `src/page/` (Requirement 1.5, unchanged from `plain-screen`).

**Standards_Phrase exception to the naming rule** (Requirement 5.3–5.4): `plain-screen`'s Property 17 scans every System-written string for a bare "account"/"accounts" (no "low-cost " immediately before it). `STANDARDS_HEADING` contains the fixed phrase "national account standards", which must stand unexamined *only for that phrase's own occurrence of the word*. The exception is implemented as a one-time textual carve-out at the point the scan is run — the Standards_Phrase's own four words are stripped out of the string once before the bare-word scan, nowhere else — so that:

- `STANDARDS_HEADING` itself passes (the only bare "account" in it is inside the Standards_Phrase).
- A made-up string holding the Standards_Phrase *and*, elsewhere, an unrelated bare "account", still fails (the carve-out removes one occurrence of the phrase; the separate bare word is untouched).
- A made-up string holding only a fragment ("national account" or "account standards", not the whole four-word phrase) still fails (the carve-out looks for the whole phrase, not the word "account" in any context near "national" or "standards").

This mirrors, rather than duplicates, `plain-screen`'s own `bare()` helper (`tests/page-naming.property.test.ts`): the design does not add a second regex-based scanner, it adds one phrase to strip before the existing scanner runs, per Requirement 5.5 ("SHALL NOT write a second list of banned words or a second naming rule").

**The one new Banned-ish word, "safe"** (Requirement 6.2, 6.3): added to the existing `FORBIDDEN_CLAIMS` list in `tests/page-view-model-banned.property.test.ts` (the test file the requirement names by line), not to a new list. "guaranteed" is already a Banned_Word (`plain-screen` Requirement 11, unchanged); "safe" is the one word this spec's Requirement 6.3 adds, and nowhere else.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties for the rules that must never break come first. This spec's properties are, almost entirely, **extensions of `plain-screen`'s existing properties to a wider input space** (the Standards_Cell added to the cell set; the Unread_Row added to the row shapes the generators produce), plus two properties for behavior `plain-screen` has no counterpart for (Unread_Row substitution; the Standards_Phrase exception). Properties are numbered continuing from `plain-screen`'s own list (1–17) so that a reader of both designs sees one series, not two competing ones; `plain-screen`'s Properties 1–17 are not restated here except where their scope changes.

### Property 18: The Standards_Cell is copied character for character, or replaced exactly when empty, for any non-Unread row (invariant; extends Property 2)

*For any* `AccountRow` that is not an Unread_Row and any text of its `page_says_meets_standards` cell, `buildViewModel` SHALL place that text, unchanged, under `STANDARDS_HEADING` in that account's `terms.standards`, UNLESS the cell is empty or made only of whitespace, in which case it SHALL place `EMPTY_CELL_TEXT` there instead — the same rule `shownCell` already applies to every other Shown_Cell, applied here to the Standards_Cell specifically, including when the cell holds "yes", "no", or a text with leading/trailing spaces, doubled spaces, or mixed case.

**Validates: Requirements 1.3, 2.1, 2.2, 2.3**

### Property 19: An Unread_Row shows the Terms_Not_Read_Text exactly once, in place of all six terms cells and their headings; every other row shows its six terms cells; neither row is dropped, reordered, or shows both (invariant / exhaustiveness)

*For any* set of listed rows, each independently made Unread (by blanking `page_address`, by blanking `date_read`, by blanking both, or by setting one to whitespace only) or left normal, `buildViewModel` SHALL produce exactly one `ListedAccountView` per listed row, in the Answer's order, in which: an Unread_Row's `terms` is `{ unread: true, termsNotReadText: TERMS_NOT_READ_TEXT }` and carries none of `monthlyFee`, `feeWaivedHow`, `openingDeposit`, `overdraftRule`, `whoMayOpen` or `standards`; a non-Unread row's `terms` is `{ unread: false, ... }` carrying all six, each following Property 18 (for `standards`) or Property 2 (for the other five) exactly as for a table with no Unread_Row; and every other field of the view (`bankName`, `accountName`, `branchAddress`, `bankDistanceKm`, `pageAddress`, `dateRead`) is unaffected by whether the row is Unread.

**Validates: Requirements 3.1, 3.2, 3.3, 3.5**

### Property 20: Excluded data never reaches the view model (invariant; Property 3's scope narrows to `legalNameOnPage` only)

*For any* `Answer` and `AccountRow[]`, the `ViewModel` `buildViewModel` produces SHALL contain, nowhere in any string of it, the value of any row's `legalNameOnPage` cell, the Answer's `leftOut` counts, or any row that is not the row of a `ListedAccount` the Answer lists — restated from `plain-screen`'s Property 3 with `pageSaysMeetsStandards` removed from the excluded set, since Requirement 1.1 now requires that cell to reach the view for every non-Unread row.

**Validates: Requirements 1.5**

### Property 21: No Shown_Cell, statement, or label — including the Standards_Cell and the Terms_Not_Read_Text — is ever rendered as a link or as markup (invariant; extends Property 5)

*For any* string value placed into the Standards_Cell or used as the Terms_Not_Read_Text, including one shaped like a URL, one containing `<`, `>` or `&`, and one shaped like a `<script>` tag, rendering that `ViewModel` with `render` SHALL produce a DOM in which that exact string appears only as text content, is contained in no element with an `href` attribute or an anchor tag, and is parsed as markup by no element — the same guarantee `plain-screen`'s Property 5 already gives every other Shown_Cell, extended to the two new strings.

**Validates: Requirements 4.3, 7.1, 7.3**

### Property 22: The Disclaimer still appears exactly once when, and only when, the page lists accounts (exhaustiveness; Property 6, unchanged, re-verified over the extended `ViewModel` shape)

*For any* `ViewModel` built from rows that mix Unread_Rows and normal rows, the rendered page SHALL contain exactly one occurrence of `DISCLAIMER` when the `ViewModel`'s kind is `listed`, and exactly zero occurrences for every other kind — confirming that the `terms` union added to `ListedAccountView` introduces no second place `DISCLAIMER` could be written.

**Validates: Requirements 7.4**

### Property 23: No System-written string — including `STANDARDS_HEADING` and `TERMS_NOT_READ_TEXT` — contains a Banned_Word or a forbidden claim, including "safe"; a Shown_Cell or the Rule_Text containing one still appears unchanged (invariant; extends Property 11)

*For any* `ViewModel` `buildViewModel` can produce from any `Answer`, `AccountRow[]` and Rule_Text (including rows that are Unread and rows whose Standards_Cell holds a Banned_Word), none of the Banned_Words and none of the forbidden-claim patterns — now including a pattern for "safe" — appears in `DISCLAIMER`, `WHO_HEADING`, `DISTANCE_SENTENCE`, `RULE_HEADING`, `STANDARDS_HEADING`, `TERMS_NOT_READ_TEXT`, the System's labels, or the `rejected`/`load-error`/`statement` text, while a `terms.standards` `ShownCell` or any other cell containing a Banned_Word still appears in the `ViewModel` unchanged.

**Validates: Requirements 2.4, 5.1, 6.1, 6.2**

### Property 24: No System-written sentence, label or heading says "account" without "low-cost" before it, except the Standards_Phrase's own occurrence; the exception covers nothing else (invariant / boundary; extends Property 17)

*For any* sentence, label or heading the System itself writes (as Property 17 already enumerates, now including `STANDARDS_HEADING` and `TERMS_NOT_READ_TEXT`), stripping one occurrence of the exact phrase `"national account standards"` and then scanning for "account"/"accounts" with no "low-cost " immediately before it SHALL find none; and the same scan, run on a made-up string holding the Standards_Phrase plus a separate bare "account" elsewhere, or on a made-up string holding only a fragment of the phrase ("national account" or "account standards" alone, without the whole four words), SHALL still find a violation.

**Validates: Requirements 5.3, 5.4**

### Property 25: Every check already made on the fake-DOM render also holds on the Built_Page (exhaustiveness; new harness over existing properties)

*For any* made-up `Answer` listing a normal row and an Unread_Row, with the Standards_Cell and other cells holding hostile text (a web address, angle brackets with an ampersand, a script-shaped text), rendering it through the Built_Page produced by `plain-screen`'s own build test (Requirement 13.13) and the same made-up document SHALL satisfy Properties 21, 22, 23 and 24 exactly as the fake-DOM render does, and SHALL contain `STANDARDS_HEADING` and `TERMS_NOT_READ_TEXT` where Property 19 says they belong.

**Validates: Requirements 8.2**

## Error Handling

No new error path. The Unread_Row decision (`isUnreadRow`) is a pure function of two already-present cells and cannot throw; an Unread_Row is not an error condition — Requirement 3.5 is explicit that it is shown, in order, like any other row, never dropped. The existing error table in `plain-screen`'s design (missing/unreadable saved files, invalid postcode/reach, no file found) is unchanged: this spec adds no new way for `buildViewModel`'s caller to fail, since `page_says_meets_standards` is a plain CSV cell `read-accounts-table.ts` already parses (an absent column would be a parsing-level concern of `account-join`, outside this spec's scope).

| Condition | Handling | Requirement |
|---|---|---|
| A listed row's `page_address` or `date_read` is empty or whitespace-only | `isUnreadRow` is true; the account's `terms` carries `TERMS_NOT_READ_TEXT` only; the five Terms_Cells, `WHO_HEADING` and `STANDARDS_HEADING` are not shown for that row; `pageAddress`/`dateRead` themselves still render via `shownCell` (so the empty one shows `EMPTY_CELL_TEXT`) | 3.1, 3.2, 3.3 |
| A listed row's Standards_Cell is empty or whitespace-only, row not Unread | `shownCell` gives `EMPTY_CELL_TEXT` under `STANDARDS_HEADING`, exactly as for any other empty cell | 2.1 |
| A listed row's Standards_Cell holds "no" | Shown as "no", under `STANDARDS_HEADING`, unchanged; no System sentence states a meets/fails judgment | 2.3, 2.4 |
| A System-written string legitimately contains "national account standards" | The naming scan strips that one phrase before checking for a bare "account"; every other bare "account" in the same string still fails the scan | 5.3, 5.4 |

## Testing Strategy

This feature is almost entirely **pure data transformation** (`buildViewModel`) plus a **thin, already-tested rendering switch** (`render`), so property-based testing applies throughout, continuing the approach `plain-screen` already took. No new testing *mechanism* is introduced: this spec extends existing generators and existing property-test files rather than adding a parallel set.

**Unit/example tests** (`tests/*.test.ts`, each named with the Requirement and criterion it checks, per `plain-screen` Requirement 14.8, which this spec continues to follow):

- `view-model.ts`: `STANDARDS_HEADING` and `TERMS_NOT_READ_TEXT` equal their fixed wording exactly (Requirements 1.2, 3.4); an Unread_Row example for each of the four shapes Requirement 3.6 names (empty `page_address`, empty `date_read`, both empty, one whitespace-only), each beside a normal row, checking that the normal row's distinct Terms_Cell texts are found and the Unread_Row's are not (and vice versa for `TERMS_NOT_READ_TEXT`); a Standards_Cell holding "yes", "no", leading/trailing spaces, doubled spaces, mixed case (Requirement 1.6); `legalNameOnPage` still excluded, `pageSaysMeetsStandards` now included (Requirement 1.6, extending `plain-screen`'s existing "excluded cells" example test).
- Naming exception (Requirement 5.3, 5.4): `STANDARDS_HEADING` passes the extended scan; a made-up string with the phrase plus a separate bare "account" fails; a made-up string with only "national account" or "account standards" fails — added as example cases inside `tests/page-naming.property.test.ts`'s existing test suite, not a new file.
- Banned words (Requirement 6.2, 6.3): a made-up string containing "safe" fails the extended `FORBIDDEN_CLAIMS` scan — added as an example case inside `tests/page-view-model-banned.property.test.ts`.
- `dom.ts` / render (Requirement 4.3, 7.1, 7.2, 7.3): the Standards_Cell with hostile text renders as plain text with no link, extending the existing hostile-text example in `tests/page-render.test.ts`; the Built_Page holds no `<img>`, no icon `<link>`, no image-file reference (Requirement 7.2), checked once as a static fact of `index.html`/the compiled output, alongside `plain-screen`'s existing `page-build.test.ts` checks.
- Built_Page (Requirement 8.1, 8.2, 8.4, 8.5): extends `plain-screen`'s build test to read `index.html` and the compiled modules from the same temporary `tsc` output already produced for Requirement 13.13, render a made-up Answer with a normal row and an Unread_Row through them, and assert `STANDARDS_HEADING`/`TERMS_NOT_READ_TEXT` appear where Property 19 says; no second `tsc` invocation, no write to the repository's `dist/`.
- Source hygiene (`tests/source-hygiene-plain-screen.test.ts`): unchanged in mechanism; continues to scan `src/page/*.ts` for bank/account names, now also covering the Standards_Cell's label constant and the Terms_Not_Read_Text constant (both are fixed System strings, already within scope, holding no bank fact).

**Property tests** (`tests/*.property.test.ts`, fast-check, ≥100 iterations per `.kiro/steering/testing.md`; Properties 18–20, the ones closest to "never disagree with the table" and "never leaks excluded data", run at ≥1,000, matching `plain-screen`'s own choice for its first properties):

Each test is tagged `Feature: account-terms, Property N: <title>` and the requirements it validates, continuing `plain-screen`'s numbering so the two specs' properties read as one series.

- **Property 18** extends `tests/page-view-model-cells.property.test.ts`'s existing `SOURCE`/cell-pair list with `['standards', 'pageSaysMeetsStandards']`, and extends `tests/page-generators.ts`'s `rowArb`/`makeRow` to generate a `pageSaysMeetsStandards` cell from the same `anyCellArb` (empty, whitespace-only, or ordinary/awkward text) every other cell already uses, including the literal strings `"yes"` and `"no"` as explicit generator cases per the testing steering's "awkward inputs on purpose" guidance.
- **Property 19** is new (`tests/page-view-model-unread.property.test.ts` or appended to an existing view-model property file): the generator produces, per row, one of four shapes (normal; `page_address` blank; `date_read` blank; both blank; one whitespace-only — Requirement 3.6's four cases, generalized to "any subset of rows, each independently normal or Unread in one of four ways"), and asserts the `terms.unread` discriminant and field presence/absence described in the property, plus that non-terms fields are identical to what `plain-screen`'s existing Property 1/2/4 would produce for the same row ignoring Unread status.
- **Property 20** extends `tests/page-view-model-excluded.property.test.ts`'s existing marker-based search, removing `pageSaysMeetsStandards` from the list of marker-bearing cells that must NOT be found (replacing it with an assertion that it IS found, under Property 18) and keeping `legalNameOnPage` in the must-not-find list.
- **Property 21** extends `tests/page-render-markup.property.test.ts`'s hostile-text generator and row-builder to also plant hostile text into the Standards_Cell and into a generated Terms_Not_Read scenario, reusing the same `assertNoLinkOrMarkup` fake-DOM assertion.
- **Property 22** re-runs `plain-screen`'s existing Property 6 test (Disclaimer-count) unmodified against `listedCaseArb` once that generator is extended to include Unread_Rows (Property 19's generator), confirming no regression; no new test file, just the shared generator's wider range exercising the existing assertion.
- **Property 23** extends `tests/page-view-model-banned.property.test.ts`'s `system` string collection to include `STANDARDS_HEADING` and `TERMS_NOT_READ_TEXT`, and its `FORBIDDEN_CLAIMS`-style pattern list to include `/\bsafe\b/i`.
- **Property 24** extends `tests/page-naming.property.test.ts`'s `bare()` helper with the one-time Standards_Phrase strip described in "Data Models" above, and adds the two boundary generator cases (phrase + separate bare "account"; phrase fragment only) as explicit non-property example assertions inside that same property file, per the testing steering's "keep the shrunk counterexample as an example test" practice applied proactively to a known boundary.
- **Property 25** is new (`tests/account-terms-build.test.ts` or appended to `tests/page-build.test.ts`): reuses the temporary `tsc` output directory `page-build.test.ts` already produces in its `beforeAll`, reads `dom.js`/`view-model.js` as text, and re-runs Properties 21/23/24's assertions (adapted to read from the built module rather than `src/`) plus a presence check for `STANDARDS_HEADING`/`TERMS_NOT_READ_TEXT`, against a made-up document built the same way `tests/page-fake-dom.ts` already does. No new build invocation; no browser.

**What is not property-tested**: the manual Walk and Hand_Check (Requirement 10) — excluded from `npm test` by this spec's own text and by `plain-screen` Requirement 14.5; the exact fixed wording of `STANDARDS_HEADING` and `TERMS_NOT_READ_TEXT` (example tests, since there is exactly one correct string, not a space of inputs); the build's real `tsc` invocation (already one integration example in `plain-screen`'s `page-build.test.ts`, reused, not re-run).

## Open questions

The requirements and the existing code answer every design decision needed to implement this spec, with four exceptions that this design does not decide and flags for Daniel:

1. **Where the Unread_Row's `terms` union lives.** This design proposes a discriminated union on `ListedAccountView.terms` (see "Decision point" above) so a normal row and an Unread_Row can never both be represented. An alternative — six optional fields plus a separate `termsNotReadText?: string` — was not chosen because it allows an invalid state (both present, or neither). If Daniel prefers the flatter, non-union shape for some reason (e.g. to minimize the diff against `plain-screen`'s existing field names), that is a one-line change to this section, not a behavior change, and should be confirmed before the tasks are written, since every test that reads a Terms_Cell field will otherwise need the union's access pattern (`vm.accounts[i].terms.monthlyFee`, gated on `!terms.unread`).
2. **Whether `WHO_HEADING` moves inside the `terms` union too.** Requirement 3.1 lists "the Who_Heading and the Standards_Heading" together as headings the Terms_Not_Read_Text stands in place of. This design puts `whoMayOpen` inside the same `terms.unread: false` branch as the other five cells (so its heading disappears together with the rest when `unread: true`), which seems to be what the requirement asks for — but it is worth Daniel's explicit confirmation, since `WHO_HEADING` is otherwise a `plain-screen`-owned constant this spec does not otherwise touch.
3. **The exact code location of the Standards_Phrase strip (Property 24).** This design describes the behavior (strip one occurrence of the four-word phrase before scanning) but not which file owns the helper — `tests/page-naming.property.test.ts` directly, or a small exported helper in `view-model.ts` the test imports. Since Requirement 9's later criteria (11.9, 11.12 as changed) describe the *test's* behavior rather than a new production constant, this design leans toward keeping the strip inside the test file, matching how `bare()` itself already lives only in the test — but if a later spec needs the same exception (e.g. a second fixed phrase), a shared helper would be worth promoting at that time, not now.
4. **Whether `isUnreadRow` is exported from `view-model.ts`.** The design above treats it as an internal helper. If the Walk/Hand_Check tooling, or a future spec, needs to classify a row as Unread outside `buildViewModel` (e.g. for the log line Requirement 10.4 asks for, counting "terms not read" occurrences), exporting it would avoid recomputing the same emptiness check a second time. This is a small decision best made when that later task is written, not now, since nothing in this spec's own requirements calls for it outside `buildViewModel` itself.

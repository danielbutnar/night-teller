// Spec: account-terms, task 3.3. The Standards_Cell on a normal row. Made-up tables only.
// Not run: the Standards_Cell and the Standards_Heading have not been seen in a browser.
import { describe, it, expect } from 'vitest';
import { buildViewModel, EMPTY_CELL_TEXT, STANDARDS_HEADING } from '../src/page/view-model.js';
import type { ViewModel } from '../src/page/view-model.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { makeRow, makeListed, makeListedAnswer, normalTerms } from './page-generators.js';

const HEADING_LITERAL = "Does the bank's page say this low-cost account meets the national account standards?";
const RULE = 'made-up rule text';

const listedOf = (vm: ViewModel) => {
  if (vm.kind !== 'listed') throw new Error('expected a listed view, got ' + vm.kind);
  return vm;
};

// Build a view over rows, listing them in the given order with distinct distances.
function viewOf(rows: AccountRow[], order: number[] = rows.map((_, i) => i)) {
  const answer = makeListedAnswer(order.map((i, k) => makeListed(rows[i], 1 + k)));
  return listedOf(buildViewModel(answer, rows, RULE, 'bad postcode', 'bad reach'));
}

// Every string held anywhere in a value.
function allStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => allStrings(x, out));
  else if (v !== null && typeof v === 'object') Object.values(v).forEach((x) => allStrings(x, out));
  return out;
}

// Separate calculation of the Shown_Cell rule, from the raw cell alone.
const expectCell = (raw: string): string => (raw.trim().length === 0 ? EMPTY_CELL_TEXT : raw);

// The Standards_Cell texts of the task: yes, no, end spaces, doubled spaces, mixed case.
const AWKWARD = ['yes', 'no', '  yes  ', ' no ', 'Yes,  but  NO', 'mIxEd   CaSe  text '];

const rowsWithStandards = (cells: string[]): AccountRow[] =>
  cells.map((c, i) => makeRow(i + 1, { pageSaysMeetsStandards: c }));

describe('account-terms: the Standards_Cell', () => {
  it("account-terms Req 1.1, 1.2: the Standards_Heading stands exactly once under each normal account, with the page address and the date read, and is exactly `Does the bank's page say this low-cost account meets the national account standards?`", () => {
    expect(STANDARDS_HEADING).toBe(HEADING_LITERAL);
    const rows = rowsWithStandards(AWKWARD);
    const vm = viewOf(rows);
    expect(vm.accounts).toHaveLength(rows.length);
    vm.accounts.forEach((a, i) => {
      const t = normalTerms(a);
      expect(t).toBeDefined();
      // Exactly one label of the entry is the heading, and it labels the Standards_Cell.
      const labels = allStrings(a).filter((s) => s === HEADING_LITERAL);
      expect(labels).toHaveLength(1);
      expect(t!.standards.label).toBe(HEADING_LITERAL);
      // The same entry holds the page address and the date read of its own row.
      expect(a.pageAddress.text).toBe(expectCell(rows[i].pageAddress));
      expect(a.dateRead.text).toBe(expectCell(rows[i].dateRead));
    });
  });

  it('account-terms Req 1.3, 1.6: a Standards_Cell of yes, no, end spaces, doubled spaces and mixed case is shown character for character', () => {
    const rows = rowsWithStandards(AWKWARD);
    const vm = viewOf(rows);
    vm.accounts.forEach((a, i) => {
      const t = normalTerms(a);
      expect(t).toBeDefined();
      expect(t!.standards.text).toBe(AWKWARD[i]);
      expect(t!.standards.text).toBe(expectCell(rows[i].pageSaysMeetsStandards));
    });
  });

  it('account-terms Req 1.4: yes and no change no order and no count, and add no symbol, colour, badge or filter', () => {
    const n = 5;
    const order = [3, 0, 4, 1, 2];
    const mk = (cell: (i: number) => string) => viewOf(rowsWithStandards(Array.from({ length: n }, (_, i) => cell(i))), order);
    const allYes = mk(() => 'yes');
    const allNo = mk(() => 'no');
    const mixed = mk((i) => (i % 2 === 0 ? 'yes' : 'no'));
    for (const vm of [allYes, allNo, mixed]) {
      expect(vm.accounts).toHaveLength(n);
      // Order of the Answer is kept: bank names follow the listed order.
      expect(vm.accounts.map((a) => a.bankName.text)).toEqual(order.map((i) => `Madeup Bank ${i + 1}`));
    }
    // Replace the Standards_Cell text by one fixed text: the rest of each view must be identical,
    // so no other field (symbol, colour, badge, sort key, filter) depends on yes or no.
    const blank = (vm: ReturnType<typeof viewOf>) =>
      JSON.parse(JSON.stringify(vm), (k, v) => (k === 'standards' ? { label: v.label, text: 'X' } : v));
    expect(blank(allYes)).toEqual(blank(allNo));
    expect(blank(allYes)).toEqual(blank(mixed));
    // The Standards_Cell carries a label and a text and nothing else.
    for (const a of mixed.accounts) {
      expect(Object.keys(normalTerms(a)!.standards).sort()).toEqual(['label', 'text']);
    }
  });

  it('account-terms Req 1.5, 1.6: a made-up `legal_name_on_page` is looked for in the view and not found', () => {
    const rows = [1, 2, 3].map((n) => makeRow(n, { legalNameOnPage: `QX-LEGAL-NAME-ONLY-${n}`, pageSaysMeetsStandards: AWKWARD[n] }));
    const vm = viewOf(rows);
    const all = allStrings(vm).join('\n');
    for (const r of rows) expect(all).not.toContain(r.legalNameOnPage);
    // The Standards_Cell of the same rows is found.
    for (const r of rows) expect(all).toContain(r.pageSaysMeetsStandards);
  });

  it('account-terms Req 2.1, 2.2, 2.5: an empty cell and a whitespace-only cell show the Empty_Cell_Text, and a cell holding it inside a longer text is unchanged', () => {
    const longer = `see: ${EMPTY_CELL_TEXT} (page 2)`;
    const cells = ['', ' \t\n ', 'yes', longer];
    const rows = rowsWithStandards(cells);
    const vm = viewOf(rows);
    const shown = vm.accounts.map((a) => normalTerms(a)!.standards.text);
    expect(shown[0]).toBe(EMPTY_CELL_TEXT);
    expect(shown[1]).toBe(EMPTY_CELL_TEXT);
    expect(shown[2]).toBe('yes');
    expect(shown[3]).toBe(longer);
    // The Empty_Cell_Text is shown for no cell that is not empty.
    shown.forEach((s, i) => {
      if (cells[i].trim() !== '') expect(s).toBe(cells[i]);
    });
  });

  it('account-terms Req 2.3, 2.4, 2.5: a cell of no is shown as no and no System sentence says the account does or does not meet the standards', () => {
    const rows = rowsWithStandards(['no', 'yes', '']);
    const vm = viewOf(rows);
    expect(normalTerms(vm.accounts[0])!.standards.text).toBe('no');
    // System sentences: every string of the view that is not a raw table cell shown as is.
    const raw = new Set(rows.flatMap((r) => [r.bankNameOnPage, r.accountName, r.pageAddress, r.monthlyFee, r.feeWaivedHow,
      r.openingDeposit, r.overdraftRule, r.pageSaysMeetsStandards, r.whoMayOpenOnPage, r.dateRead]));
    const system = allStrings(vm).filter((s) => !raw.has(s) && s !== RULE);
    // Only the heading speaks of the standards; no other system string says meets, fails or qualifies.
    const others = system.filter((s) => s !== HEADING_LITERAL);
    for (const s of others) expect(s).not.toMatch(/\b(meets?|meeting|fails?|qualif\w*|does not meet|do(es)? not)\b/i);
    // The heading is a question and no verdict: it ends in a question mark and holds neither yes nor no.
    expect(HEADING_LITERAL.endsWith('?')).toBe(true);
    // The system sentences do not depend on the cell: a table of all yes gives the same system strings.
    const yesRows = rowsWithStandards(['yes', 'yes', 'yes']);
    const yesVm = viewOf(yesRows);
    const yesRaw = new Set(yesRows.flatMap((r) => [r.bankNameOnPage, r.accountName, r.pageAddress, r.monthlyFee, r.feeWaivedHow,
      r.openingDeposit, r.overdraftRule, r.pageSaysMeetsStandards, r.whoMayOpenOnPage, r.dateRead]));
    const yesSystem = allStrings(yesVm).filter((s) => !yesRaw.has(s) && s !== RULE && !/^\d/.test(s));
    const noSystem = system.filter((s) => !/^\d/.test(s));
    expect(noSystem.filter((s) => s !== EMPTY_CELL_TEXT).sort()).toEqual(yesSystem.filter((s) => s !== EMPTY_CELL_TEXT).sort());
  });
});

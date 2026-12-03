// Example tests of the Unread_Row (spec: account-terms, task 4.2).
// Written before task 4.3: they fail until view-model.ts exports TERMS_NOT_READ_TEXT and shows an Unread_Row as "terms not read".
// Made-up rows only; each unread row stands beside a normal row. The terms cells hold distinct made-up texts
// that the tests look for in the output. No file under data/accounts/ is read.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import * as vmModule from '../src/page/view-model.js';
import { buildViewModel, EMPTY_CELL_TEXT, STANDARDS_HEADING, WHO_HEADING, type ViewModel } from '../src/page/view-model.js';
import { makeRow, makeListed, makeListedAnswer } from './page-generators.js';
import { allElements, countOccurrences, makePage, FakeElement } from './page-fake-dom.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';

// The words of the Glossary, written out here so the test does not take them from the code under test.
const NOT_READ = "terms not read; see the bank's page";

function renderRows(rows: AccountRow[]): { vm: ViewModel; root: FakeElement; text: string; entries: FakeElement[] } {
  const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i)));
  const vm = buildViewModel(answer, rows, 'made-up rule text', 'made-up postcode message', 'made-up reach message');
  const { doc, root } = makePage();
  render(doc as never, root as never, vm);
  const entries = allElements(root).filter((e) => e.className === 'account');
  return { vm, root, text: root.textContent, entries };
}

function termsTexts(r: AccountRow): string[] {
  return [r.monthlyFee, r.feeWaivedHow, r.openingDeposit, r.overdraftRule, r.whoMayOpenOnPage, r.pageSaysMeetsStandards];
}

// Unread row (row 1) beside a normal row (row 2): Req 3.1, 3.6.
function checkBesideNormal(unreadOverrides: Partial<AccountRow>): void {
  const unread = makeRow(1, unreadOverrides);
  const normal = makeRow(2);
  const { entries, text } = renderRows([unread, normal]);
  expect(entries.length).toBe(2);
  const [u, n] = entries as [FakeElement, FakeElement];

  // The unread row: the fixed text once, none of its terms cells or headings.
  expect(countOccurrences(u.textContent, NOT_READ)).toBe(1);
  for (const t of termsTexts(unread)) expect(u.textContent).not.toContain(t);
  expect(u.textContent).not.toContain(WHO_HEADING);
  expect(u.textContent).not.toContain(STANDARDS_HEADING);

  // The normal row beside it: all six cells and both headings, and no fixed text.
  for (const t of termsTexts(normal)) expect(n.textContent).toContain(t);
  expect(n.textContent).toContain(WHO_HEADING);
  expect(n.textContent).toContain(STANDARDS_HEADING);
  expect(n.textContent).not.toContain(NOT_READ);

  // On the whole page the unread row's terms texts are nowhere, and the fixed text stands once.
  for (const t of termsTexts(unread)) expect(text).not.toContain(t);
  expect(countOccurrences(text, NOT_READ)).toBe(1);
}

describe('account-terms: an Unread_Row shows "terms not read" in place of its terms', () => {
  it('account-terms Req 3.1, 3.6: a row with an empty `page_address` shows the Terms_Not_Read_Text once, and none of its terms cells, Who_Heading or Standards_Heading; the normal row beside it shows all', () => {
    checkBesideNormal({ pageAddress: '' });
  });
  it('account-terms Req 3.1, 3.6: a row with an empty `date_read` shows the Terms_Not_Read_Text once, and none of its terms cells, Who_Heading or Standards_Heading; the normal row beside it shows all', () => {
    checkBesideNormal({ dateRead: '' });
  });
  it('account-terms Req 3.1, 3.6: a row with both `page_address` and `date_read` empty shows the Terms_Not_Read_Text once, and none of its terms cells, Who_Heading or Standards_Heading; the normal row beside it shows all', () => {
    checkBesideNormal({ pageAddress: '', dateRead: '' });
  });
  it('account-terms Req 3.1, 3.6: a row with a whitespace-only `page_address` shows the Terms_Not_Read_Text once, and none of its terms cells, Who_Heading or Standards_Heading; the normal row beside it shows all', () => {
    checkBesideNormal({ pageAddress: ' \t ' });
  });
  it('account-terms Req 3.1, 3.6: a row with a whitespace-only `date_read` shows the Terms_Not_Read_Text once, and none of its terms cells, Who_Heading or Standards_Heading; the normal row beside it shows all', () => {
    checkBesideNormal({ dateRead: '  \n' });
  });

  it('account-terms Req 3.2: the unread row still shows its bank, account, branch, distance, and an empty `page_address` or `date_read` as the Empty_Cell_Text', () => {
    const cases: Array<[Partial<AccountRow>, 'pageAddress' | 'dateRead' | 'both']> = [
      [{ pageAddress: '' }, 'pageAddress'],
      [{ dateRead: '' }, 'dateRead'],
      [{ pageAddress: '', dateRead: '' }, 'both'],
    ];
    for (const [over, which] of cases) {
      const unread = makeRow(1, over);
      const { entries } = renderRows([unread, makeRow(2)]);
      const u = (entries[0] as FakeElement).textContent;
      expect(u).toContain(unread.bankNameOnPage);
      expect(u).toContain(unread.accountName);
      expect(u).toContain('1 Madeup Street');
      expect(u).toContain('Madeup City 1');
      expect(u).toContain('1.5');
      const expectedEmpty = which === 'both' ? 2 : 1;
      expect(countOccurrences(u, EMPTY_CELL_TEXT)).toBe(expectedEmpty);
      // The cell that is not empty is shown as the table holds it.
      if (which === 'pageAddress') expect(u).toContain(unread.dateRead);
      if (which === 'dateRead') expect(u).toContain(unread.pageAddress);
    }
  });

  it("account-terms Req 3.3, 3.4: no normal row shows the Terms_Not_Read_Text, and the text is exactly `terms not read; see the bank's page`, with no link", () => {
    const exported = (vmModule as Record<string, unknown>)['TERMS_NOT_READ_TEXT'];
    expect(exported).toBe(NOT_READ);

    const { root, text, entries } = renderRows([makeRow(1), makeRow(2), makeRow(3, { pageAddress: '' }), makeRow(4)]);
    expect(entries.length).toBe(4);
    for (const i of [0, 1, 3]) expect((entries[i] as FakeElement).textContent).not.toContain(NOT_READ);
    expect(countOccurrences(text, NOT_READ)).toBe(1);

    // The element that holds the text holds exactly the text, and no ancestor or descendant is a link.
    const holders = allElements(root).filter((e) => e.textContent === NOT_READ);
    expect(holders.length).toBeGreaterThan(0);
    for (const h of holders) {
      for (let p: FakeElement | null = h; p; p = p.parentNode) expect(p.tagName).not.toBe('a');
    }
    for (const el of allElements(root)) {
      expect(['a', 'img', 'link']).not.toContain(el.tagName);
      for (const name of Object.keys(el.attributes)) expect(['href', 'src', 'action']).not.toContain(name);
    }
  });

  it('account-terms Req 3.5: the unread row is neither dropped nor reordered, and no sentence says its fee, deposit or rule does not exist', () => {
    const rows = [makeRow(1), makeRow(2, { dateRead: '' }), makeRow(3), makeRow(4, { pageAddress: ' ', dateRead: '' })];
    const { vm, text, entries } = renderRows(rows);
    if (vm.kind !== 'listed') throw new Error('expected a listed view');
    expect(vm.accounts.map((a) => a.bankName.text)).toEqual(rows.map((r) => r.bankNameOnPage));
    expect(entries.length).toBe(4);
    entries.forEach((e, i) => expect(e.textContent).toContain((rows[i] as AccountRow).bankNameOnPage));
    expect(countOccurrences(text, NOT_READ)).toBe(2);

    // Nothing the System writes for an unread row says that a fee, deposit or rule does not exist.
    for (const i of [1, 3]) {
      const u = (entries[i] as FakeElement).textContent;
      expect(u).not.toMatch(/\b(free|no fee|no minimum|no deposit|no overdraft|does not exist|doesn't exist|none)\b/i);
      expect(u).not.toMatch(/\b(no|without)\s+(fee|deposit|overdraft|rule)\b/i);
    }
  });

  it('account-terms Req 3.7: no test of this file reads a file under `data/accounts/`', () => {
    const self = readFileSync(fileURLToPath(import.meta.url), 'utf8');
    // The only file this test file reads is itself, and it names no path under data/accounts.
    expect(self.match(/readFileSync\(/g)?.length).toBe(1);
    expect(self).not.toMatch(/readFileSync\([^)]*accounts/);
    expect(self).not.toMatch(/readFile\(|create[R]eadStream|\bfetch\(/);
  });
});

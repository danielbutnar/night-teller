// Feature: plain-screen, Property 2: every Shown_Cell is copied character for character, or replaced exactly by the Empty_Cell_Text
// Validates: Requirements 3.7, 4.1, 4.2, 4.3, 4.6, 5.4
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel, shownCell, EMPTY_CELL_TEXT, WHO_HEADING } from '../src/page/view-model.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { anyCellArb, listedCaseArb, normalTerms } from './page-generators.js';

const RUNS = { numRuns: 1000 };
// The wording is fixed by the requirements, so it is written here, not read from the code under test.
const EMPTY_TEXT = "not stated on the bank's page";

// Expected text, derived from the raw cell alone.
const expectedText = (raw: string): string => (raw.trim() === '' ? EMPTY_TEXT : raw);

type CellKey = 'bankName' | 'accountName' | 'monthlyFee' | 'feeWaivedHow' | 'openingDeposit' | 'overdraftRule' | 'standards' | 'whoMayOpen' | 'pageAddress' | 'dateRead';
const SOURCE: Array<[CellKey, keyof AccountRow]> = [
  ['bankName', 'bankNameOnPage'],
  ['accountName', 'accountName'],
  ['monthlyFee', 'monthlyFee'],
  ['feeWaivedHow', 'feeWaivedHow'],
  ['openingDeposit', 'openingDeposit'],
  ['overdraftRule', 'overdraftRule'],
  ['standards', 'pageSaysMeetsStandards'],
  ['whoMayOpen', 'whoMayOpenOnPage'],
  ['pageAddress', 'pageAddress'],
  ['dateRead', 'dateRead'],
];

describe('page view model cells (property)', () => {
  it('Req 4.1, 4.2, 4.3, 4.6: the Empty_Cell_Text constant is the required wording', () => {
    expect(EMPTY_CELL_TEXT).toBe(EMPTY_TEXT);
  });

  it('Req 3.7, 4.1, 4.2, 4.3: shownCell copies a cell unchanged, or gives exactly the Empty_Cell_Text when empty or whitespace-only', () => {
    fc.assert(
      fc.property(anyCellArb, fc.string(), (raw, label) => {
        const cell = shownCell(label, raw);
        expect(cell.text).toBe(expectedText(raw));
        expect(cell.label).toBe(label);
      }),
      RUNS,
    );
  });

  it('Req 3.7, 4.1, 4.6, 5.4: every Shown_Cell of every listed account is its row cell unchanged or the Empty_Cell_Text', () => {
    fc.assert(
      fc.property(listedCaseArb, ({ rows, answer }) => {
        const vm = buildViewModel(answer, rows, 'RULE', 'bad postcode', 'bad reach');
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        expect(vm.accounts.length).toBe(rows.length);
        const top: CellKey[] = ['bankName', 'accountName', 'pageAddress', 'dateRead'];
        type Cell = { label: string; text: string };
        vm.accounts.forEach((acc, i) => {
          const r = rows[i];
          // Only normal rows here; Unread_Rows (page_address or date_read blank) are covered by Property 19 (task 4.1).
          if (r.pageAddress.trim() === '' || r.dateRead.trim() === '') return;
          const terms = normalTerms(acc) as unknown as Record<string, Cell> | undefined;
          expect(terms).toBeDefined();
          for (const [viewKey, rowKey] of SOURCE) {
            const cell = top.includes(viewKey) ? (acc as unknown as Record<string, Cell>)[viewKey] : terms![viewKey];
            expect(cell.text).toBe(expectedText(r[rowKey] as string));
          }
          expect(terms!.whoMayOpen.label).toBe(WHO_HEADING);
        });
      }),
      RUNS,
    );
  });
});

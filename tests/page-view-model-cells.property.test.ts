// Feature: plain-screen, Property 2: every Shown_Cell is copied character for character, or replaced exactly by the Empty_Cell_Text
// Validates: Requirements 3.7, 4.1, 4.2, 4.3, 4.6, 5.4
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel, shownCell, EMPTY_CELL_TEXT, WHO_HEADING } from '../src/page/view-model.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { anyCellArb, listedCaseArb, normalTerms } from './page-generators.js';
import type { NormalTerms } from './page-generators.js';

const RUNS = { numRuns: 1000 };
// The wording is fixed by the requirements, so it is written here, not read from the code under test.
const EMPTY_TEXT = "not stated on the bank's page";

// Expected text, derived from the raw cell alone.
const expectedText = (raw: string): string => (raw.trim() === '' ? EMPTY_TEXT : raw);

type CellKey = 'bankName' | 'accountName' | 'monthlyFee' | 'feeWaivedHow' | 'openingDeposit' | 'overdraftRule' | 'whoMayOpen' | 'standards' | 'pageAddress' | 'dateRead';
const SOURCE: Array<[CellKey, keyof AccountRow]> = [
  ['bankName', 'bankNameOnPage'],
  ['accountName', 'accountName'],
  ['monthlyFee', 'monthlyFee'],
  ['feeWaivedHow', 'feeWaivedHow'],
  ['openingDeposit', 'openingDeposit'],
  ['overdraftRule', 'overdraftRule'],
  ['whoMayOpen', 'whoMayOpenOnPage'],
  ['standards', 'pageSaysMeetsStandards'],
  ['pageAddress', 'pageAddress'],
  ['dateRead', 'dateRead'],
];
const TERMS_KEYS: readonly CellKey[] = ['monthlyFee', 'feeWaivedHow', 'openingDeposit', 'overdraftRule', 'whoMayOpen', 'standards'];
// A normal row (not an Unread_Row): page_address and date_read both non-blank. Unread_Rows come in task 4.1.
const isNormal = (r: AccountRow): boolean => r.pageAddress.trim() !== '' && r.dateRead.trim() !== '';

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
        vm.accounts.forEach((acc, i) => {
          if (!isNormal(rows[i])) return;
          const terms = normalTerms(acc);
          expect(terms).toBeDefined();
          for (const [viewKey, rowKey] of SOURCE) {
            const cell = TERMS_KEYS.includes(viewKey)
              ? terms![viewKey as keyof NormalTerms]
              : (acc as unknown as Record<string, { text: string }>)[viewKey];
            expect(cell.text).toBe(expectedText(rows[i][rowKey] as string));
          }
          expect(terms!.whoMayOpen.label).toBe(WHO_HEADING);
        });
      }),
      RUNS,
    );
  });
});

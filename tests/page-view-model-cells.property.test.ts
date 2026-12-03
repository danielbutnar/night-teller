// Feature: plain-screen, Property 2: every Shown_Cell is copied character for character, or replaced exactly by the Empty_Cell_Text
// Validates: Requirements 3.7, 4.1, 4.2, 4.3, 4.6, 5.4
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel, shownCell, EMPTY_CELL_TEXT, WHO_HEADING } from '../src/page/view-model.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { anyCellArb, listedCaseArb, normalTerms, normalRowArb, unreadRowArb, makeListed, makeListedAnswer } from './page-generators.js';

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
const TERMS_KEYS = new Set<string>(['monthlyFee', 'feeWaivedHow', 'openingDeposit', 'overdraftRule', 'whoMayOpen', 'standards']);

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
          // Only normal rows here; an Unread_Row (blank page address or date read) is covered by Property 19.
          if (rows[i].pageAddress.trim() === '' || rows[i].dateRead.trim() === '') return;
          expect(acc.terms.unread).toBe(false);
          const terms = normalTerms(acc);
          expect(terms).toBeDefined();
          for (const [viewKey, rowKey] of SOURCE) {
            const cell = TERMS_KEYS.has(viewKey)
              ? (terms as unknown as Record<string, { text: string }>)[viewKey]
              : (acc as unknown as Record<string, { text: string }>)[viewKey];
            expect(cell.text).toBe(expectedText(rows[i][rowKey] as string));
          }
          expect(terms!.whoMayOpen.label).toBe(WHO_HEADING);
        });
      }),
      RUNS,
    );
  });

  it('Req 2.1, 3.2, 9.7, 9.8: in a mix of normal rows and Unread_Rows, a normal row has terms.unread false and its cells as the row holds them; an Unread_Row is skipped here (Property 19) but still shows its page address and date read', () => {
    const mixArb = fc.integer({ min: 1, max: 5 }).chain((count) =>
      fc.tuple(
        ...Array.from({ length: count }, (_, i) =>
          fc.oneof(
            normalRowArb(i + 1).map((r) => ({ r, unread: false })),
            unreadRowArb(i + 1).map((r) => ({ r, unread: true })),
          ),
        ),
      ),
    );
    fc.assert(
      fc.property(mixArb, (items) => {
        const rows = items.map((x) => x.r);
        const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, i + 1)));
        const vm = buildViewModel(answer, rows, 'RULE', 'bad postcode', 'bad reach');
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        vm.accounts.forEach((acc, i) => {
          expect(acc.pageAddress.text).toBe(expectedText(rows[i].pageAddress));
          expect(acc.dateRead.text).toBe(expectedText(rows[i].dateRead));
          if (items[i].unread) return;
          expect(acc.terms.unread).toBe(false);
          const terms = normalTerms(acc);
          expect(terms).toBeDefined();
          expect(terms!.standards.text).toBe(expectedText(rows[i].pageSaysMeetsStandards));
          expect(terms!.monthlyFee.text).toBe(expectedText(rows[i].monthlyFee));
        });
      }),
      RUNS,
    );
  });
});

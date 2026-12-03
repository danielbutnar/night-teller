// Feature: account-terms, Property 19: an Unread_Row shows the Terms_Not_Read_Text once, in place of all six terms cells and their headings;
// every other row shows its six; no row is dropped, reordered or shown both ways.
// Validates: Requirements 3.1, 3.2, 3.3, 3.5
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { render } from '../src/page/dom.js';
import { buildViewModel, DISCLAIMER, STANDARDS_HEADING, WHO_HEADING, type ViewModel } from '../src/page/view-model.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { PAGE_DATES, makeListed, makeListedAnswer, normalRowArb, unreadRowArb } from './page-generators.js';
import { allElements, countOccurrences, makePage, FakeElement } from './page-fake-dom.js';

const RUNS = { numRuns: 1000 };
// Wording fixed by the Glossary, written here and not taken from the code under test.
const NOT_READ = "terms not read; see the bank's page";
const EMPTY_TEXT = "not stated on the bank's page";
const expectedText = (raw: string): string => (raw.trim() === '' ? EMPTY_TEXT : raw);

interface Item {
  row: AccountRow;
  unread: boolean;
  km: number;
}

// Any subset (length 0 to 6), any order (distinct row numbers drawn in any order), each row unread or normal.
const itemsArb: fc.Arbitrary<Item[]> = fc
  .uniqueArray(fc.integer({ min: 1, max: 40 }), { minLength: 0, maxLength: 6 })
  .chain((nums) =>
    fc.tuple(
      ...nums.map((n) =>
        fc.tuple(fc.boolean(), fc.double({ min: 0, max: 50, noNaN: true })).chain(([unread, km]) =>
          (unread ? unreadRowArb(n) : normalRowArb(n)).map((row) => ({ row, unread, km })),
        ),
      ),
    ),
  );

describe('account-terms Unread_Row (property)', () => {
  it('account-terms Req 3.1, 3.2, 3.3, 3.5: an Unread_Row carries only the Terms_Not_Read_Text, every other row its six cells, in order, and the other fields do not depend on it', () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        const rows = items.map((x) => x.row);
        const answer = makeListedAnswer(items.map((x) => makeListed(x.row, x.km)));
        const vm = buildViewModel(answer, rows, 'RULE', 'bad postcode', 'bad reach');
        if (items.length === 0) return; // an empty listed Answer is not this property's concern
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;

        // No row dropped or reordered.
        expect(vm.accounts.length).toBe(items.length);
        expect(vm.accounts.map((a) => a.bankName.text)).toEqual(rows.map((r) => expectedText(r.bankNameOnPage)));

        vm.accounts.forEach((a, i) => {
          const { row, unread } = items[i];
          // Other fields are unaffected by the row being Unread.
          expect(a.accountName.text).toBe(expectedText(row.accountName));
          expect(a.pageAddress.text).toBe(expectedText(row.pageAddress));
          expect(a.dateRead.text).toBe(expectedText(row.dateRead));
          expect(a.branchAddress).toEqual({ street: `${row.row} Madeup Street`, city: `Madeup City ${row.row}`, zip: `0000${row.row % 10}` });

          const terms = a.terms as unknown as Record<string, unknown> & { unread: boolean };
          if (unread) {
            expect(terms.unread).toBe(true);
            expect(terms['termsNotReadText']).toBe(NOT_READ);
            for (const k of ['monthlyFee', 'feeWaivedHow', 'openingDeposit', 'overdraftRule', 'whoMayOpen', 'standards']) {
              expect(k in terms).toBe(false);
            }
          } else {
            expect(terms.unread).toBe(false);
            expect('termsNotReadText' in terms).toBe(false);
            const cell = (k: string) => terms[k] as { label: string; text: string };
            expect(cell('monthlyFee').text).toBe(expectedText(row.monthlyFee));
            expect(cell('feeWaivedHow').text).toBe(expectedText(row.feeWaivedHow));
            expect(cell('openingDeposit').text).toBe(expectedText(row.openingDeposit));
            expect(cell('overdraftRule').text).toBe(expectedText(row.overdraftRule));
            expect(cell('whoMayOpen').text).toBe(expectedText(row.whoMayOpenOnPage));
            expect(cell('standards').text).toBe(expectedText(row.pageSaysMeetsStandards));
            expect(cell('whoMayOpen').label).toBe(WHO_HEADING);
            expect(cell('standards').label).toBe(STANDARDS_HEADING);
          }
        });
      }),
      RUNS,
    );
  });

  it('account-terms Req 3.1, 3.3, 3.5: rendered, an Unread_Row shows the fixed text once and no terms heading, a normal row shows both headings and never the fixed text, and no row is dropped', () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        if (items.length === 0) return;
        const rows = items.map((x) => x.row);
        const answer = makeListedAnswer(items.map((x) => makeListed(x.row, x.km)));
        const vm = buildViewModel(answer, rows, 'RULE', 'bad postcode', 'bad reach');
        const { doc, root } = makePage();
        render(doc as never, root as never, vm);
        const entries = allElements(root).filter((e) => e.className === 'account') as FakeElement[];
        expect(entries.length).toBe(items.length);
        items.forEach((x, i) => {
          const t = entries[i].textContent;
          if (x.unread) {
            expect(countOccurrences(t, NOT_READ)).toBe(1);
            expect(t).not.toContain(WHO_HEADING);
            expect(t).not.toContain(STANDARDS_HEADING);
          } else {
            expect(t).not.toContain(NOT_READ);
            expect(countOccurrences(t, WHO_HEADING)).toBe(1);
            expect(countOccurrences(t, STANDARDS_HEADING)).toBe(1);
          }
        });
        expect(countOccurrences(root.textContent, NOT_READ)).toBe(items.filter((x) => x.unread).length);
      }),
      RUNS,
    );
  });
});

// Feature: account-terms, Property 22: The Disclaimer appears exactly once with a list and not otherwise, for tables that mix Unread_Rows and normal rows.
// Validates: Requirements 7.4
describe('account-terms Disclaimer with Unread_Rows (property)', () => {
  const textArb = fc.string({ maxLength: 40 });
  const renderedText = (vm: ViewModel): string => {
    const { doc, root } = makePage();
    render(doc as never, root as never, vm);
    return root.textContent;
  };

  it('account-terms Req 7.4: a listed view over any mix of Unread_Rows and normal rows (one to six) holds the Disclaimer exactly once', () => {
    fc.assert(
      fc.property(itemsArb.filter((items) => items.length > 0), textArb, (items, rule) => {
        const rows = items.map((x) => x.row);
        const answer = makeListedAnswer(items.map((x) => makeListed(x.row, x.km)));
        const vm = buildViewModel(answer, rows, rule, 'postcode message', 'reach message');
        expect(vm.kind).toBe('listed');
        expect(countOccurrences(renderedText(vm), DISCLAIMER)).toBe(1);
      }),
      { numRuns: 100 },
    );
  });

  it('account-terms Req 7.4: a statement, a rejected message and a load-error message render with no Disclaimer', () => {
    const noListArb: fc.Arbitrary<ViewModel> = fc.oneof(
      textArb.map((statement): ViewModel => ({ kind: 'statement', statement, sourceDates: { ...PAGE_DATES }, showDisclaimer: false })),
      textArb.map((message): ViewModel => ({ kind: 'rejected', message, showDisclaimer: false })),
      textArb.map((message): ViewModel => ({ kind: 'load-error', message, showDisclaimer: false })),
    );
    fc.assert(
      fc.property(noListArb, (vm) => {
        expect(countOccurrences(renderedText(vm), DISCLAIMER)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});

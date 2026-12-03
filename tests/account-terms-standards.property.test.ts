// Feature: account-terms, Property 18: The Standards_Cell is copied character for character, or replaced exactly when empty, for any non-Unread row
// Validates: Requirements 1.3, 2.1, 2.2, 2.3
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel } from '../src/page/view-model.js';
import { makeListed, makeListedAnswer, normalRowArb, normalTerms } from './page-generators.js';

const RUNS = { numRuns: 1000 };
// Fixed by the requirements, so written here and not imported.
const EMPTY_CELL_TEXT = "not stated on the bank's page";

// Expected text, derived from the raw cell alone.
const expectedText = (raw: string): string => (raw.trim() === '' ? EMPTY_CELL_TEXT : raw);

// One to four normal rows, numbered from 1.
const rowsArb = fc
  .integer({ min: 1, max: 4 })
  .chain((count) => fc.tuple(...Array.from({ length: count }, (_, i) => normalRowArb(i + 1))));

describe('account-terms Standards_Cell (property)', () => {
  it('account-terms Req 1.3, 2.1, 2.2, 2.3: the Standards_Cell is copied character for character, or replaced exactly when empty, for any non-Unread row', () => {
    fc.assert(
      fc.property(rowsArb, (rows) => {
        const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1 + i)));
        const vm = buildViewModel(answer, rows, 'RULE', 'bad postcode', 'bad reach');
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        expect(vm.accounts.length).toBe(rows.length);
        vm.accounts.forEach((acc, i) => {
          const terms = normalTerms(acc);
          expect(terms, 'a normal row carries terms with unread false').toBeDefined();
          expect(terms!.standards.text).toBe(expectedText(rows[i].pageSaysMeetsStandards));
        });
      }),
      RUNS,
    );
  });
});

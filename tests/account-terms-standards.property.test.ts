// Feature: account-terms, Property 18: The Standards_Cell is copied character for character, or replaced exactly when empty, for any non-Unread row
// Validates: Requirements 1.3, 2.1, 2.2, 2.3
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel } from '../src/page/view-model.js';
import { makeListed, makeListedAnswer, normalRowArb, normalTerms } from './page-generators.js';

const RUNS = { numRuns: 1000 };
// The wording is fixed by the requirements, so it is written here, not read from the code under test.
const EMPTY_TEXT = "not stated on the bank's page";
const STANDARDS_HEADING = "Does the bank's page say this low-cost account meets the national account standards?";

// Expected text, derived from the raw cell alone.
const expectedText = (raw: string): string => (raw.trim() === '' ? EMPTY_TEXT : raw);

const normalCaseArb = fc
  .integer({ min: 1, max: 5 })
  .chain((count) =>
    fc.tuple(
      fc.tuple(...Array.from({ length: count }, (_, i) => normalRowArb(i + 1))),
      fc.array(fc.double({ min: 0, max: 50, noNaN: true }), { minLength: count, maxLength: count }),
    ),
  );

describe('account-terms Standards_Cell (property)', () => {
  it('account-terms Req 1.3, 2.1, 2.2, 2.3: the Standards_Cell of a non-Unread row is copied unchanged, or is exactly the Empty_Cell_Text when empty or whitespace only', () => {
    fc.assert(
      fc.property(normalCaseArb, ([rows, kms]) => {
        const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, kms[i])));
        const vm = buildViewModel(answer, rows, 'RULE', 'bad postcode', 'bad reach');
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        expect(vm.accounts.length).toBe(rows.length);
        vm.accounts.forEach((acc, i) => {
          const terms = normalTerms(acc);
          expect(terms).toBeDefined();
          const raw = rows[i].pageSaysMeetsStandards;
          expect(terms!.standards.text).toBe(expectedText(raw));
          expect(terms!.standards.label).toBe(STANDARDS_HEADING);
          // The Empty_Cell_Text appears for an empty cell and for no other.
          expect(terms!.standards.text === EMPTY_TEXT).toBe(raw.trim() === '' || raw === EMPTY_TEXT);
        });
      }),
      RUNS,
    );
  });
});

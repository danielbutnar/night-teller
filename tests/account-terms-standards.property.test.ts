// Feature: account-terms, Property 18: The Standards_Cell is copied character for character, or replaced exactly when empty, for any non-Unread row.
// Validates: Requirements 1.3, 2.1, 2.2, 2.3
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel } from '../src/page/view-model.js';
import { makeListed, makeListedAnswer, normalRowArb, normalTerms } from './page-generators.js';

const RUNS = { numRuns: 1000 };
// The wording is fixed by the requirements, so it is written here, not read from the code under test.
const EMPTY_TEXT = "not stated on the bank's page";
const HEADING = "Does the bank's page say this low-cost account meets the national account standards?";

// Expected text, derived from the raw cell alone.
const expectedText = (raw: string): string => (raw.trim() === '' ? EMPTY_TEXT : raw);

// Built once, at module top: one to five normal rows (row numbers 1..5) and a distance for each.
const MAX_ROWS = 5;
const caseArb = fc.record({
  count: fc.integer({ min: 1, max: MAX_ROWS }),
  rows: fc.tuple(...Array.from({ length: MAX_ROWS }, (_, i) => normalRowArb(i + 1))),
  kms: fc.array(fc.double({ min: 0, max: 50, noNaN: true }), { minLength: MAX_ROWS, maxLength: MAX_ROWS }),
});

describe('account-terms standards cell (property)', () => {
  it('account-terms Req 1.3, 2.1, 2.2, 2.3: the Standards_Cell of a non-Unread row is copied unchanged, or is the Empty_Cell_Text exactly when empty or whitespace-only', () => {
    fc.assert(
      fc.property(caseArb, ({ count, rows, kms }) => {
        const used = rows.slice(0, count);
        const answer = makeListedAnswer(used.map((r, i) => makeListed(r, kms[i])));
        const vm = buildViewModel(answer, used, 'RULE', 'bad postcode', 'bad reach');
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        expect(vm.accounts.length).toBe(used.length);
        vm.accounts.forEach((acc, i) => {
          const terms = normalTerms(acc);
          expect(terms).toBeDefined();
          expect(terms!.standards.label).toBe(HEADING);
          expect(terms!.standards.text).toBe(expectedText(used[i].pageSaysMeetsStandards));
        });
      }),
      RUNS,
    );
  });
});

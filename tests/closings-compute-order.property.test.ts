import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { closingWorldArb, runClosed, shuffleBy } from './closings-generators.js';

// Feature: closed-branches, Property 3: The closed branches do not depend on the order of any input's rows
// Validates: Requirements 3.7, 5.2, 12.3

const keysArb = fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 1, maxLength: 20 });

describe('closed branches and input order', () => {
  it('Requirement 12.3 (Property 3): any order of the table, trade names, register and closings records gives the same list and summary', () => {
    fc.assert(
      fc.property(
        closingWorldArb,
        fc.constantFrom(0, 1, 2, 3),
        keysArb,
        keysArb,
        keysArb,
        keysArb,
        (w, which, k1, k2, k3, k4) => {
          const reach = w.reaches[which % w.reaches.length] as number;
          const base = runClosed(w, reach, w.records).closed;
          const shuffled = {
            rows: shuffleBy(w.rows, k1),
            tradeNames: shuffleBy(w.tradeNames, k2),
            institutions: shuffleBy(w.institutions, k3),
          };
          // The Offices_Copy is no input of the computation; shuffling it changes nothing by construction.
          const again = runClosed(shuffled, reach, shuffleBy(w.records, k4)).closed;
          expect(again.list).toEqual(base.list);
          expect(again.summary).toEqual(base.summary);
          expect(again.unplacedCount).toBe(base.unplacedCount);
        },
      ),
      { numRuns: 1000 },
    );
  });
});

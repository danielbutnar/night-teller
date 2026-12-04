import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { closingWorldArb, runClosed } from './closings-generators.js';

// Feature: closed-branches, Property 2: Widening the Reach never removes a closed branch
// Validates: Requirements 12.2

describe('closed branches and the Reach', () => {
  it('Requirement 12.2 (Property 2): every closed branch of a smaller Reach is in the list of a larger one', () => {
    fc.assert(
      fc.property(
        closingWorldArb,
        fc.double({ min: 0.001, max: 80, noNaN: true }),
        fc.double({ min: 0, max: 40, noNaN: true }),
        (w, r1, extra) => {
          const r2 = r1 + extra;
          const small = runClosed(w, r1, w.records).closed;
          const large = runClosed(w, r2, w.records).closed;
          const inLarge = new Set(large.list.map((b) => `${b.closing.uninum}@${b.closing.closingDate}`));
          for (const b of small.list) expect(inLarge.has(`${b.closing.uninum}@${b.closing.closingDate}`)).toBe(true);
          expect(small.summary.closedTotal).toBeLessThanOrEqual(large.summary.closedTotal);
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('Requirement 12.2 (Property 2): from a Reach exactly at one closing, a larger Reach never holds fewer', () => {
    fc.assert(
      fc.property(closingWorldArb, (w) => {
        const edge = w.reaches[3];
        if (edge === undefined) return;
        const atEdge = runClosed(w, edge, w.records).closed;
        const wider = runClosed(w, edge + 5, w.records).closed;
        expect(wider.summary.closedTotal).toBeGreaterThanOrEqual(atEdge.summary.closedTotal);
      }),
      { numRuns: 1000 },
    );
  });
});

// Feature: postcode-answer, Property 10: The answer is exactly one of a list, none nearby, or not in the gazetteer.
// Validates: Requirement 7.5 (exhaustiveness).
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { compute, inst, row, office, POSTCODE } from './answer-generators.js';
import type { Answer } from '../src/answer/answer.js';

const ABSENT_POSTCODE = '00002';

// Awkward on purpose: empty tables, rows of one institution twice, rows of an
// institution not in the register, closed or limited-service offices, offices
// at distance zero, and reaches from tiny to huge.
const certArb = fc.integer({ min: 1, max: 6 });
const rowsArb = fc.array(fc.integer({ min: 1, max: 8 }), { maxLength: 8 }); // cert per row; 7 and 8 are not in the register
const officesArb = fc.array(
  fc.record({
    cert: fc.integer({ min: 1, max: 8 }),
    degrees: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 3, noNaN: true })),
    open: fc.boolean(),
  }),
  { maxLength: 12 },
);
const reachArb = fc.oneof(
  fc.constant(Number.MIN_VALUE),
  fc.double({ min: 0.001, max: 500, noNaN: true }),
  fc.constant(1e9),
);

describe('Property 10: exactly one of three outcomes for a valid request', () => {
  it('gives a list of 1 to 5, or none nearby, or not in the gazetteer, and nothing else', () => {
    fc.assert(
      fc.property(rowsArb, officesArb, reachArb, fc.boolean(), (certs, offs, reach, inGazetteer) => {
        const rows = certs.map((c, i) => row(i + 1, c));
        const institutions = [1, 2, 3, 4, 5, 6].map(inst);
        const offices = offs.map((o, i) => office(o.cert, i + 1, o.degrees, o.open));
        const postcode = inGazetteer ? POSTCODE : ABSENT_POSTCODE;

        const answer = compute(rows, institutions, offices, reach, postcode);

        expect(['listed', 'none-nearby', 'postcode-not-in-gazetteer']).toContain(answer.kind);
        if (answer.kind === 'listed') {
          expect(inGazetteer).toBe(true);
          expect(answer.listed.length).toBeGreaterThanOrEqual(1);
          expect(answer.listed.length).toBeLessThanOrEqual(5);
          expect('statement' in answer).toBe(false);
        } else if (answer.kind === 'none-nearby') {
          expect(inGazetteer).toBe(true);
          expect('listed' in answer).toBe(false);
          expect(answer.statement.length).toBeGreaterThan(0);
        } else {
          expect(inGazetteer).toBe(false);
          expect('listed' in answer).toBe(false);
          expect((answer as Extract<Answer, { kind: 'postcode-not-in-gazetteer' }>).statement.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 200 },
    );
  });
});

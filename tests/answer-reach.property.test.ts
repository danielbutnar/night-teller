// Feature: postcode-answer, Property 1: Widening the reach never removes an account
// Validates: Requirements 1.8
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { inst, row, office, compute } from './answer-generators.js';
import type { Answer } from '../src/answer/answer.js';

// Up to eight institutions (certs 1..8), so the cap of five is reached often.
// Rows: zero or more per institution, so an empty table and two rows of one institution both occur.
// Offices: zero or more per institution, some not full service, at 0 to 0.5 degrees of latitude (about 0 to 55 km).
const scenario = fc.record({
  rowCerts: fc.array(fc.integer({ min: 1, max: 8 }), { minLength: 0, maxLength: 14 }),
  officeSpecs: fc.array(
    fc.record({
      cert: fc.integer({ min: 1, max: 8 }),
      degrees: fc.integer({ min: 0, max: 500 }).map((n) => n / 1000),
      openFullService: fc.boolean(),
    }),
    { minLength: 0, maxLength: 24 },
  ),
  reachA: fc.double({ min: 0.01, max: 70, noNaN: true }),
  reachB: fc.double({ min: 0.01, max: 70, noNaN: true }),
  sameReach: fc.boolean(),
});

function listedRows(answer: Answer | { kind: string }): number[] {
  return answer.kind === 'listed' ? (answer as Extract<Answer, { kind: 'listed' }>).listed.map((l) => l.row) : [];
}

describe('answer reach (property)', () => {
  it('widening the reach never removes a listed account', () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const r1 = Math.min(s.reachA, s.reachB);
        const r2 = s.sameReach ? r1 : Math.max(s.reachA, s.reachB);
        const rows = s.rowCerts.map((cert, i) => row(i + 1, cert));
        const institutions = Array.from({ length: 8 }, (_, i) => inst(i + 1));
        const offices = s.officeSpecs.map((o, i) => office(o.cert, i + 1, o.degrees, o.openFullService));

        const narrow = compute(rows, institutions, offices, r1);
        const wide = compute(rows, institutions, offices, r2);

        const wideRows = new Set(listedRows(wide));
        for (const r of listedRows(narrow)) {
          expect(wideRows.has(r)).toBe(true);
        }
      }),
      { numRuns: 1000 },
    );
  });
});

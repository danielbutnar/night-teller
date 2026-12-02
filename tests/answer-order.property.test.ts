// Feature: postcode-answer, Property 3: Listed order follows Bank_Distance, then CERT
// Validates: Requirements 1.3, 6.1, 6.2
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { compute, inst, office, row } from './answer-generators.js';

// Offsets from a small grid, so that different institutions often sit at exactly the same distance
// (the CERT tie-break is then exercised on purpose). Some offices are also not open full-service.
const degreesArb = fc.constantFrom(0, 0.01, 0.02, 0.05, 0.1, 0.2);

const scenarioArb = fc
  .uniqueArray(fc.integer({ min: 1, max: 99999 }), { minLength: 0, maxLength: 12 })
  .chain((certs) =>
    fc.record({
      certs: fc.constant(certs),
      // per institution: 0 to 3 offices, and 0 to 2 rows
      offices: fc.array(
        fc.record({
          certIndex: fc.integer({ min: 0, max: Math.max(0, certs.length - 1) }),
          officeNumber: fc.integer({ min: 1, max: 1_000_000 }),
          degrees: degreesArb,
          open: fc.boolean(),
        }),
        { maxLength: 30 },
      ),
      rowCerts: fc.array(fc.integer({ min: 0, max: Math.max(0, certs.length - 1) }), { maxLength: 20 }),
      reach: fc.constantFrom(5, 10, 30, 1000),
    }),
  );

describe('Property 3: listed order follows Bank_Distance, then CERT', () => {
  it('the list is ascending by Bank_Distance, and equal distances put the smaller CERT first', () => {
    fc.assert(
      fc.property(scenarioArb, ({ certs, offices, rowCerts, reach }) => {
        if (certs.length === 0) return true;
        const seenOffice = new Set<number>();
        const offs = offices
          .filter((o) => (seenOffice.has(o.officeNumber) ? false : (seenOffice.add(o.officeNumber), true)))
          .map((o) => office(certs[o.certIndex], o.officeNumber, o.degrees, o.open));
        const rows = rowCerts.map((ci, i) => row(i + 1, certs[ci]));
        const answer = compute(rows, certs.map(inst), offs, reach);
        if (answer.kind !== 'listed') return true;
        const list = answer.listed;
        for (let i = 1; i < list.length; i++) {
          const a = list[i - 1];
          const b = list[i];
          expect(a.bankDistanceKm).toBeLessThanOrEqual(b.bankDistanceKm);
          if (a.bankDistanceKm === b.bankDistanceKm) expect(a.cert).toBeLessThan(b.cert);
        }
        return true;
      }),
      { numRuns: 1000 },
    );
  });

  it('two institutions at the very same distance are listed smaller CERT first, whatever the input order', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 99999 }), { minLength: 2, maxLength: 2 }),
        fc.boolean(),
        degreesArb,
        (certs, reversed, degrees) => {
          const ordered = reversed ? [...certs].reverse() : certs;
          const answer = compute(
            ordered.map((c, i) => row(i + 1, c)),
            ordered.map(inst),
            ordered.map((c, i) => office(c, i + 1, degrees)),
            1000,
          );
          expect(answer.kind).toBe('listed');
          if (answer.kind !== 'listed') return false;
          expect(answer.listed.map((l) => l.cert)).toEqual([...certs].sort((a, b) => a - b));
          return true;
        },
      ),
      { numRuns: 1000 },
    );
  });
});

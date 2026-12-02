// Feature: postcode-answer, Property 2: The cap of five and the distinct-institution rule always hold.
// Validates: Requirements 1.1, 1.2, 1.7 (ascending order, 1.3, is checked on the way).
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { compute, inst, row, office } from './answer-generators.js';
import type { Office } from '../src/offices/read-offices.js';

const CERTS = Array.from({ length: 12 }, (_, i) => i + 1);

const rowCertsArb = fc.array(fc.constantFrom(...CERTS), { minLength: 0, maxLength: 24 });

const officeSpecArb = fc.record({
  cert: fc.constantFrom(...CERTS),
  degrees: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 0.4, noNaN: true })),
  openFullService: fc.boolean(),
});

const reachArb = fc.oneof(
  fc.double({ min: 1e-6, max: 60, noNaN: true }),
  fc.constantFrom(1, 5, 10, 50, 1000),
);

describe('answer bounds (property)', () => {
  it('lists at most five accounts, never two at one institution, nearest first', () => {
    fc.assert(
      fc.property(rowCertsArb, fc.array(officeSpecArb, { maxLength: 40 }), reachArb, (rowCerts, officeSpecs, reach) => {
        const rows = rowCerts.map((cert, i) => row(i + 1, cert));
        const institutions = CERTS.map(inst);
        const offices: Office[] = officeSpecs.map((s, i) => office(s.cert, i + 1, s.degrees, s.openFullService));
        const answer = compute(rows, institutions, offices, reach);

        expect(answer.kind === 'invalid-reach' || answer.kind === 'invalid-postcode').toBe(false);
        if (answer.kind !== 'listed') return;

        expect(answer.listed.length).toBeGreaterThanOrEqual(1);
        expect(answer.listed.length).toBeLessThanOrEqual(5);
        const certs = answer.listed.map((l) => l.cert);
        expect(new Set(certs).size).toBe(certs.length);
        for (let i = 1; i < answer.listed.length; i++) {
          expect(answer.listed[i].bankDistanceKm).toBeGreaterThanOrEqual(answer.listed[i - 1].bankDistanceKm);
        }
      }),
      { numRuns: 1000 },
    );
  });
});

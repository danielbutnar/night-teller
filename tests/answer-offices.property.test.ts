// Feature: postcode-answer, Property 7: Only open full-service offices count.
// Validates: Requirements 4.1, 4.2, 4.8.
// Adding or removing offices that are not open full-service offices changes no
// Bank_Distance, no Nearest_Office and no Answer.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { compute, inst, row, office } from './answer-generators.js';
import type { Office } from '../src/offices/read-offices.js';

const CERTS = [1, 2, 3, 4];

// A spec for one office: which institution, how far north of the centre (degrees; 0.3 is about 33 km).
const officeSpec = fc.record({
  cert: fc.constantFrom(...CERTS),
  degrees: fc.double({ min: 0, max: 0.3, noNaN: true }),
});

// Service types that are not 11 or 12, as the register documents them.
const otherServType = fc.constantFrom(13, 14, 15, 16, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 99);

// Rows: zero to three per institution, so an empty table and two rows of one institution both occur.
const rowCerts = fc.array(fc.constantFrom(...CERTS), { minLength: 0, maxLength: 8 });

// Non-open offices are Offices whose openFullService is false. Their SERVTYPE code is drawn only to
// make the generated case read like the register's data; the Office type carries the boolean.
const extraSpec = fc.record({ spec: officeSpec, servType: otherServType });

function build(specs: Array<{ cert: number; degrees: number }>, start: number, open: boolean): Office[] {
  return specs.map((s, i) => office(s.cert, start + i, s.degrees, open));
}

describe('Property 7: only open full-service offices count', () => {
  it('adding offices that are not open full service changes no answer', () => {
    fc.assert(
      fc.property(
        rowCerts,
        fc.array(officeSpec, { maxLength: 8 }),
        fc.array(extraSpec, { maxLength: 8 }),
        fc.double({ min: 0.5, max: 40, noNaN: true }),
        (certsOfRows, baseSpecs, extras, reach) => {
          const rows = certsOfRows.map((c, i) => row(i + 1, c));
          const institutions = CERTS.map(inst);
          const base = build(baseSpecs, 1, true);
          const added = build(extras.map((e) => e.spec), 1000, false);
          const without = compute(rows, institutions, base, reach);
          const withExtras = compute(rows, institutions, [...base, ...added], reach);
          expect(withExtras).toEqual(without);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('removing offices that are not open full service changes no answer', () => {
    fc.assert(
      fc.property(
        rowCerts,
        fc.array(officeSpec, { maxLength: 8 }),
        fc.array(officeSpec, { maxLength: 8 }),
        fc.double({ min: 0.5, max: 40, noNaN: true }),
        fc.boolean(),
        (certsOfRows, openSpecs, closedSpecs, reach, closedFirst) => {
          const rows = certsOfRows.map((c, i) => row(i + 1, c));
          const institutions = CERTS.map(inst);
          const open = build(openSpecs, 1, true);
          const closed = build(closedSpecs, 1000, false);
          const all = closedFirst ? [...closed, ...open] : [...open, ...closed];
          expect(compute(rows, institutions, open, reach)).toEqual(compute(rows, institutions, all, reach));
        },
      ),
      { numRuns: 200 },
    );
  });

  it('a non-open office nearer than every open one of its bank is never the Nearest_Office', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...CERTS),
        fc.double({ min: 0.01, max: 0.3, noNaN: true }),
        (cert, farDegrees) => {
          const rows = [row(1, cert)];
          const institutions = CERTS.map(inst);
          const openFar = office(cert, 1, farDegrees, true);
          const closedAtCentre = office(cert, 2, 0, false);
          const answer = compute(rows, institutions, [openFar, closedAtCentre], 40);
          expect(answer).toMatchObject({ kind: 'listed' });
          if ('listed' in answer) {
            expect(answer.listed[0].nearestOffice.officeNumber).toBe(1);
            expect(answer.listed[0].bankDistanceKm).toBeGreaterThan(0);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

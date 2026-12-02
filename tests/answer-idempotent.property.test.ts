// Feature: postcode-answer, Property 5: Computing the answer twice from the same inputs gives the same answer.
// Validates: Requirements 6.5
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { computeAnswer } from '../src/answer/answer.js';
import { joinAccounts } from '../src/join/join.js';
import { CENTRE, LEFT_OUT, POSTCODE, SOURCE_DATES, inst, makeGazetteer, office, row } from './answer-generators.js';

const certArb = fc.integer({ min: 1, max: 7 });

const scenarioArb = fc.record({
  certs: fc.uniqueArray(certArb, { maxLength: 7 }),
  rowCerts: fc.array(certArb, { maxLength: 10 }),
  offices: fc.array(
    fc.record({
      cert: certArb,
      officeNumber: fc.integer({ min: 1, max: 12 }),
      degrees: fc.integer({ min: 0, max: 40 }).map((n) => n / 10),
      openFullService: fc.boolean(),
    }),
    { maxLength: 14 },
  ),
  // reach in km; 111.19 km is about one degree of latitude, so edges are exercised too
  reach: fc.oneof(fc.double({ min: 0.001, max: 600, noNaN: true }), fc.constantFrom(1, 10, 111.19, 0.5)),
  postcode: fc.oneof(fc.constant(POSTCODE), fc.constant('99999'), fc.constant('abc'), fc.string({ maxLength: 6 })),
  badReach: fc.constantFrom(undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY),
});

describe('answer idempotence (property)', () => {
  it('computing the answer twice from the same inputs gives the same answer', () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        const rows = s.rowCerts.map((c, i) => row(i + 1, c));
        const institutions = s.certs.map(inst);
        const seen = new Set<number>();
        const offices = s.offices
          .filter((o) => (seen.has(o.officeNumber) ? false : (seen.add(o.officeNumber), true)))
          .map((o) => office(o.cert, o.officeNumber, o.degrees, o.openFullService));
        const gazetteer = makeGazetteer([[POSTCODE, CENTRE]]);
        const joinResults = joinAccounts(rows, institutions, []);
        const reach = s.badReach === undefined ? s.reach : (s.badReach as number);

        const first = computeAnswer(s.postcode, reach, gazetteer, joinResults, offices, rows, SOURCE_DATES, LEFT_OUT);
        const second = computeAnswer(s.postcode, reach, gazetteer, joinResults, offices, rows, SOURCE_DATES, LEFT_OUT);
        expect(second).toEqual(first);

        // and a fresh join of the same inputs gives the same answer too
        const again = computeAnswer(
          s.postcode, reach, gazetteer, joinAccounts(rows, institutions, []), offices, rows, SOURCE_DATES, LEFT_OUT,
        );
        expect(again).toEqual(first);
      }),
      { numRuns: 200 },
    );
  });
});

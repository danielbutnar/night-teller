import fc from 'fast-check';
import { describe, it } from 'vitest';
import { gradeOf, minutesTo, type BusLight } from '../src/picture/grade.js';

// Feature: designed-screen, Property 2: Widening the limit never makes a point colder, and the bus light never makes a
// point's minutes larger. Validates Requirements 10.7 and 10.9.

const rank = { out: 0, last5: 1, well: 2 } as const;

const busArb: fc.Arbitrary<BusLight | null> = fc.oneof(
  fc.constant(null),
  fc.record({
    stop: fc.record({ east: fc.integer({ min: -6000, max: 6000 }), north: fc.integer({ min: -6000, max: 6000 }) }),
    arriveMinutesFromStart: fc.integer({ min: 1, max: 60 }),
  }),
);
const pointArb = fc.record({ east: fc.integer({ min: -6000, max: 6000 }), north: fc.integer({ min: -6000, max: 6000 }) });

describe('widening the limit', () => {
  it('Req 10.7: a wider limit never gives a colder grade', () => {
    fc.assert(
      fc.property(pointArb, busArb, fc.double({ min: 1, max: 60, noNaN: true }), fc.double({ min: 0, max: 30, noNaN: true }), (p, bus, small, extra) => {
        const m = minutesTo(p, bus);
        return rank[gradeOf(m, small + extra)] >= rank[gradeOf(m, small)];
      }),
      { numRuns: 300 },
    );
  });

  it('Req 10.7: the bus light never makes the minutes of any point larger', () => {
    fc.assert(
      fc.property(pointArb, busArb, (p, bus) => minutesTo(p, bus) <= minutesTo(p, null)),
      { numRuns: 300 },
    );
  });
});

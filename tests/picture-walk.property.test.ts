import fc from 'fast-check';
import { describe, it } from 'vitest';
import { walkMinutes } from '../src/picture/geo.js';
import { walkSeconds } from '../src/timetable/search.js';

// Feature: designed-screen, Property 3: The picture's walking minutes agree with the answer's.
// Validates Requirements 10.1 and 10.8. The page build never imports src/timetable/; this test does.

// The answer rounds up to a whole second with a tolerance of a millionth of a second (walkSeconds).
const WHOLE_SECOND_TOLERANCE = 1e-6;
const wholeSeconds = (minutes: number): number => Math.max(0, Math.ceil(minutes * 60 - WHOLE_SECOND_TOLERANCE));

describe('picture walking minutes', () => {
  it('Req 10.8: for any distance of at least 0 m, the picture’s minutes rounded up to whole seconds equal walkSeconds', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 100_000, noNaN: true }), (d) => wholeSeconds(walkMinutes(d)) === walkSeconds(d)),
      { numRuns: 1000 },
    );
  });

  it('Req 10.8: the same holds at whole metres and at exact whole seconds', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100_000 }), (d) => wholeSeconds(walkMinutes(d)) === walkSeconds(d)),
      { numRuns: 1000 },
    );
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 5000 }), (k) => {
        const d = k * 25; // 25 m of straight line is exactly 26 s
        return wholeSeconds(walkMinutes(d)) === walkSeconds(d);
      }),
      { numRuns: 200 },
    );
  });
});

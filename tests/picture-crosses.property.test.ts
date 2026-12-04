// Feature: designed-screen, Property 16 (picture half): The closed count.
// Validates Requirements 15.5, 16.8, 16.10.
// For any closed input, state and picture output: m of the count sentence equals `crossesDrawn`, equals the number of crosses in
// the SVG, is at most n, and n equals the count of the chosen button; the sentence is present for the city and the flat map alike.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { countOfPick, stripModel, type ClosedInput } from '../src/page/closed.js';
import { composeCity } from '../src/picture/city.js';
import { composeFlat } from '../src/picture/flat.js';
import type { YearPick } from '../src/picture/picture-types.js';
import { inputArb, positionNear } from './picture-city-generators.js';

const branchArb = (i: number) =>
  fc.record({ north: fc.integer({ min: -9000, max: 9000 }), east: fc.integer({ min: -9000, max: 9000 }), year: fc.integer({ min: 2008, max: 2025 }) }).map((b) => ({
    id: `b${i}`,
    bankName: `Made Up Closed Bank ${i}`,
    position: positionNear(b.north, b.east),
    closedDate: `${b.year}-06-07`,
    year: b.year,
  }));

const closedArb: fc.Arbitrary<ClosedInput> = fc
  .integer({ min: 0, max: 8 })
  .chain((n) => fc.tuple(...Array.from({ length: n }, (_, i) => branchArb(i))))
  .map((branches) => ({ branches, years: [2019, 2020, 2021, 2022, 2023, 2024, 2025] }));

const pickArb: fc.Arbitrary<YearPick> = fc.oneof(fc.constant<YearPick>('all'), fc.constant<YearPick>('before-2019'), fc.integer({ min: 2018, max: 2025 }));

describe('the closed count', () => {
  it('Property 16 (picture half): m equals crossesDrawn equals the crosses in the SVG, is at most n, n is the chosen button\'s count, in both modules', () => {
    fc.assert(
      fc.property(inputArb, closedArb, pickArb, (base, closed, pick) => {
        const n = countOfPick(closed, pick);
        const input = { ...base, yearPick: pick, view: pick === 'all' ? base.view : ('wider-area' as const), closed: { branches: closed.branches, countOfPick: n } };
        for (const out of [composeCity(input), composeFlat(input)]) {
          const inSvg = out.svg.split('data-layer="cross"').length - 1;
          expect(out.crossesDrawn).toBe(inSvg);
          expect(out.crossesDrawn).toBeLessThanOrEqual(n);
          const strip = stripModel(closed, 10, pick, out.crossesDrawn)!;
          expect(strip.countSentence).toMatch(new RegExp(`^${out.crossesDrawn} of ${n} `));
          // a flag only when a year is picked, one for each cross at most
          const flags = out.overlays.filter((o) => o.kind === 'closed-flag').length;
          if (pick === 'all') expect(flags).toBe(0);
          else expect(flags).toBeLessThanOrEqual(out.crossesDrawn);
        }
      }),
      { numRuns: 150 },
    );
  });
});

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { afterFirstFrame, FIRST_DRAW_LIMIT_MS, moduleFor, startLatch, type Latch } from '../src/picture/fallback.js';
import type { BuildingArea } from '../src/picture/picture-types.js';
import { buildingArea, streetArea } from './picture-city-generators.js';

// A building file that is absent, empty, or holds buildings.
const buildingsArb: fc.Arbitrary<BuildingArea | null> = fc.constantFrom(null, { ...buildingArea(), buildings: [] }, buildingArea());
const elapsedArb = fc.oneof(fc.constantFrom(0, 2999, 3000, 3001, 3002), fc.integer({ min: 0, max: 10_000 }));

describe('the fallback decision, properties', () => {
  // Feature: designed-screen, Property 8: The fallback decision.
  // Validates: Requirements 7.2, 7.3, 7.7
  it('the module is `flat` exactly when the building file is absent or empty or t is more than 3,000 ms', () => {
    fc.assert(
      fc.property(buildingsArb, elapsedArb, (b, t) => {
        const latch = afterFirstFrame(startLatch(streetArea(), b), t);
        const absentOrEmpty = b === null || b.buildings.length === 0;
        expect(moduleFor(latch, streetArea()) === 'flat').toBe(absentOrEmpty || t > FIRST_DRAW_LIMIT_MS);
        expect(moduleFor(latch, streetArea()) === 'city').toBe(!absentOrEmpty && t <= FIRST_DRAW_LIMIT_MS);
      }),
      { numRuns: 1000 },
    );
  });

  // Feature: designed-screen, Property 8: The fallback decision (a flat latch stays flat).
  // Validates: Requirements 7.4, 7.7
  it('for any later sequence of frames and redraws a `flat` latch stays `flat`', () => {
    fc.assert(
      fc.property(buildingsArb, elapsedArb, fc.array(elapsedArb, { maxLength: 20 }), (b, t, later) => {
        const first = afterFirstFrame(startLatch(streetArea(), b), t);
        let latch: Latch = first;
        for (const x of later) latch = afterFirstFrame(latch, x);
        expect(latch).toEqual(first);
        if (first.state === 'flat') expect(moduleFor(latch, streetArea())).toBe('flat');
      }),
      { numRuns: 1000 },
    );
  });
});

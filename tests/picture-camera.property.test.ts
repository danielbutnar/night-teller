import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { allInside, fitCamera, mustSeePoints, viewThisTrip, viewWider, type V3 } from '../src/picture/camera.js';
import { FIT_BACKOFF, FIT_STEPS_THIS_TRIP, FIT_STEPS_WIDER } from '../src/picture/measures.js';
import { pictureInputArb } from './picture-generators.js';

// Feature: designed-screen, Property 10: The fit keeps the angle and is bounded.
// Validates Requirements 9.1 to 9.4, 9.7 and 9.10.
// The generators produce no rows, one row, a stop at the near clip and the stacked size on purpose.

const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

describe('the fit', () => {
  it('Req 9.7: the fitted camera’s vector to the target is a positive multiple of the first one’s, at most the step cap of back-offs is made, and below the cap every must-see point is inside the margins', () => {
    fc.assert(
      fc.property(pictureInputArb, fc.boolean(), (input, withNearStop) => {
        const must = mustSeePoints(input);
        const first = input.view === 'this-trip' ? viewThisTrip(input, must) : viewWider(input, must);
        const cap = input.view === 'this-trip' ? FIT_STEPS_THIS_TRIP : FIT_STEPS_WIDER;
        // a stop exactly at the near clip in front of the first camera, or 24 m in front of it
        const extra: V3[] = withNearStop
          ? [
              { x: first.pos.x + first.forward.x * 25, y: first.pos.y + first.forward.y * 25, z: first.pos.z + first.forward.z * 25 },
              { x: first.pos.x + first.forward.x * 24, y: first.pos.y + first.forward.y * 24, z: first.pos.z + first.forward.z * 24 },
            ]
          : [];
        const points = [...must, ...extra];
        const fitted = fitCamera(first, points, input.band, input.scene, cap);
        const v0 = sub(first.pos, first.target);
        const v1 = sub(fitted.pos, fitted.target);
        const k = v1.z / v0.z;
        expect(k).toBeGreaterThanOrEqual(1 - 1e-12);
        expect(Math.abs(v1.x - v0.x * k)).toBeLessThan(1e-6 * (1 + Math.abs(v1.x)));
        expect(Math.abs(v1.y - v0.y * k)).toBeLessThan(1e-6 * (1 + Math.abs(v1.y)));
        const steps = Math.round(Math.log(k) / Math.log(FIT_BACKOFF));
        expect(Math.abs(k - Math.pow(FIT_BACKOFF, steps))).toBeLessThan(1e-9 * k);
        expect(steps).toBeLessThanOrEqual(cap);
        if (steps < cap) expect(allInside(fitted, points, input.band, input.scene)).toBe(true);
        // the point looked at does not move
        expect(fitted.target).toEqual(first.target);
        return true;
      }),
      { numRuns: 300 },
    );
  });
});

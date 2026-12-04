import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { frameCamera } from '../src/picture/camera.js';
import { busLightOf } from '../src/picture/grade.js';
import type { PictureInput, StreetArea } from '../src/picture/picture-types.js';
import { buildStreetLayers } from '../src/picture/streets.js';
import { pictureInputArb, START } from './picture-generators.js';

// Feature: designed-screen, Property 12 (streets half): the street paths appear in the stated order, and their number is at
// most the number of groups. Validates Requirements 11.1, 11.2 and 11.9.
// The generators put street pieces behind the camera, at the near clip and beyond the depth limit on purpose (random
// positions over a 12 km square, with the camera stacked and unstacked).

const unit = fc.integer({ min: -5400, max: 5400 });
const streetArb = fc.record({
  c: fc.constantFrom<1 | 2 | 3>(1, 2, 3),
  p: fc.array(fc.tuple(unit, unit), { minLength: 2, maxLength: 5 }).map((pts) => pts.flat()),
});

const areaArb: fc.Arbitrary<StreetArea> = fc.array(streetArb, { maxLength: 14 }).map((streets) => ({
  postcode: '89169',
  originE5: Math.round(START.lon * 1e5),
  originN5: Math.round(START.lat * 1e5),
  boxE5: { west: -6000, south: -6000, east: 6000, north: 6000 },
  streets,
  parks: [],
}));

const KIND_RANK = { out: 0, last5: 1, underlay: 2, well: 3 } as const;
const MAX_GROUPS = 3 * 3 * 5 + 3 * 5; // three grades and the underlay, three classes, five bands

describe('street layers in order', () => {
  it('Req 11.9: the paths are in the stated order, one for each group, and no more than the groups', () => {
    fc.assert(
      fc.property(pictureInputArb, areaArb, (base, area) => {
        const input: PictureInput = { ...base, streets: area };
        const cam = frameCamera(input);
        const layers = buildStreetLayers(input, cam, busLightOf(input));
        expect(layers.paths.length).toBeLessThanOrEqual(MAX_GROUPS);
        for (let i = 1; i < layers.paths.length; i++) {
          const a = layers.paths[i - 1];
          const b = layers.paths[i];
          const key = (p: typeof a) => [KIND_RANK[p.kind], -p.cls, -p.band];
          const ka = key(a);
          const kb = key(b);
          // strictly increasing: one path for each group
          const less = ka[0] < kb[0] || (ka[0] === kb[0] && (ka[1] < kb[1] || (ka[1] === kb[1] && ka[2] < kb[2])));
          expect(less, `${a.id} before ${b.id}`).toBe(true);
        }
        const ids = [...layers.svg.matchAll(/data-layer="([^"]+)"/g)].map((m) => m[1]);
        expect(ids).toEqual(layers.paths.map((p) => p.id));
        for (const p of layers.paths) {
          expect(p.segments).toBeGreaterThan(0);
          expect(p.width).toBeGreaterThanOrEqual(0.6);
        }
        // every piece drawn is counted once by grade, and the underlay repeats the pieces well in reach
        const drawn = layers.paths.filter((p) => p.kind !== 'underlay').reduce((n, p) => n + p.segments, 0);
        expect(drawn).toBe(layers.pieces.well + layers.pieces.last5 + layers.pieces.out);
        const under = layers.paths.filter((p) => p.kind === 'underlay').reduce((n, p) => n + p.segments, 0);
        expect(under).toBe(layers.pieces.well);
        return true;
      }),
      { numRuns: 200 },
    );
  });
});

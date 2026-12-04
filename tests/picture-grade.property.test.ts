import fc from 'fast-check';
import { describe, it } from 'vitest';
import { busLightOf, gradeBuilding, gradeOf, gradeStreetPiece, minutesTo, type BusLight } from '../src/picture/grade.js';
import type { PictureInput } from '../src/picture/picture-types.js';
import { pictureInputArb } from './picture-generators.js';

// Feature: designed-screen, Property 1: Light means reach.
// Validates Requirements 10.1 to 10.5 and 10.9.
// The reference minutes are written again here from the rule: straight line times 1.3, over 75 m a minute.

const refFoot = (east: number, north: number): number => (Math.hypot(east, north) * 1.3) / 75;
const refMinutes = (east: number, north: number, bus: BusLight | null): number => {
  const foot = refFoot(east, north);
  if (bus === null) return foot;
  return Math.min(foot, bus.arriveMinutesFromStart + refFoot(east - bus.stop.east, north - bus.stop.north));
};

const limitArb = fc.constantFrom(15, 30, 45);
const busArb: fc.Arbitrary<BusLight | null> = fc.oneof(
  fc.constant(null),
  fc.record({
    stop: fc.record({ east: fc.integer({ min: -6000, max: 6000 }), north: fc.integer({ min: -6000, max: 6000 }) }),
    arriveMinutesFromStart: fc.integer({ min: 1, max: 60 }),
  }),
);

// A point at a random place, exactly at the limit, or exactly at the limit less five minutes.
const pointArb = fc.oneof(
  fc.record({ east: fc.integer({ min: -6000, max: 6000 }), north: fc.integer({ min: -6000, max: 6000 }) }),
  limitArb.map((l) => ({ east: 0, north: (l * 75) / 1.3 })),
  limitArb.map((l) => ({ east: ((l - 5) * 75) / 1.3, north: 0 })),
);

describe('light means reach', () => {
  it('Req 10.9: a point is `well` or `last5` exactly when its minutes are at most the limit, and `well` exactly when five or more under', () => {
    fc.assert(
      fc.property(pointArb, limitArb, busArb, (p, limit, bus) => {
        const m = refMinutes(p.east, p.north, bus);
        const g = gradeOf(minutesTo(p, bus), limit);
        const lit = g === 'well' || g === 'last5';
        return lit === m <= limit && (g === 'well') === m <= limit - 5;
      }),
      { numRuns: 1000 },
    );
  });

  it('Req 10.1: a street piece takes the grade of its midpoint and a building that of the mean of its corners', () => {
    fc.assert(
      fc.property(pointArb, pointArb, limitArb, busArb, (a, b, limit, bus) => {
        const mid = { east: (a.east + b.east) / 2, north: (a.north + b.north) / 2 };
        const want = gradeOf(refMinutes(mid.east, mid.north, bus), limit);
        return gradeStreetPiece(a, b, limit, bus) === want && gradeBuilding([a, b], limit, bus) === want;
      }),
      { numRuns: 1000 },
    );
  });

  it('Req 10.4: the other rows, the closed branches, the view, the year, the camera and the scene size change no bus light, so no grade', () => {
    fc.assert(
      fc.property(pictureInputArb, pictureInputArb, (a, b) => {
        const variant: PictureInput = {
          ...a,
          view: b.view,
          scene: b.scene,
          layout: b.layout,
          band: b.band,
          yearPick: 2021,
          closed: { branches: [], countOfPick: 3 },
          rows: [...a.rows, ...b.rows.map((r, i) => ({ ...r, rowKey: 100 + i }))],
        };
        const x = busLightOf(a);
        const y = busLightOf(variant);
        return JSON.stringify(x) === JSON.stringify(y);
      }),
      { numRuns: 1000 },
    );
  });

  it('Req 10.5: the bus light is null unless the way is bus, the open row is a bus trip in reach and its trip is known', () => {
    fc.assert(
      fc.property(pictureInputArb, (a) => {
        const row = a.rows.find((r) => r.rowKey === a.openRowKey);
        const eligible = a.way === 'bus' && !!row && row.reach === 'in' && row.isBusTrip && a.open !== null;
        return eligible || busLightOf(a) === null;
      }),
      { numRuns: 1000 },
    );
  });
});

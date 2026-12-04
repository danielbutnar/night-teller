import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildBuildingLayers, geomsOf, selectBuildings } from '../src/picture/buildings.js';
import { frameCamera } from '../src/picture/camera.js';
import { busLightOf } from '../src/picture/grade.js';
import type { BuildingArea, PictureInput, PictureRow } from '../src/picture/picture-types.js';
import { pictureInputArb, positionNear, START } from './picture-generators.js';

// Feature: designed-screen, Property 13: Buildings and walls. Property 12 (buildings half): buildings appear farthest first
// and far roofs before every other building. Validates Requirements 11.5 to 11.9.
// The generators put branches on buildings, two rows in one building and a closed branch in a building on purpose.

const EAST_UNIT_M = 111_320 * Math.cos((START.lat * Math.PI) / 180) * 1e-5;
const NORTH_UNIT_M = 1.1095;

const rectArb = fc.record({
  east: fc.integer({ min: -6000, max: 6000 }),
  north: fc.integer({ min: -6000, max: 6000 }),
  w: fc.integer({ min: 10, max: 60 }),
  l: fc.integer({ min: 10, max: 60 }),
  turn: fc.integer({ min: 0, max: 89 }),
  kind: fc.constantFrom('yes', 'house', 'apartments', 'hotel', 'retail'),
  h: fc.oneof(fc.constant(null), fc.integer({ min: 3, max: 40 })),
});

type Rect = typeof rectArb extends fc.Arbitrary<infer T> ? T : never;

function toBuilding(r: Rect): BuildingArea['buildings'][number] {
  const a = (r.turn * Math.PI) / 180;
  const pts = [[-r.w / 2, -r.l / 2], [r.w / 2, -r.l / 2], [r.w / 2, r.l / 2], [-r.w / 2, r.l / 2]].map(([x, y]) => [
    r.east + x * Math.cos(a) - y * Math.sin(a),
    r.north + x * Math.sin(a) + y * Math.cos(a),
  ]);
  return { k: r.kind, h: r.h, p: pts.flatMap(([e, n]) => [Math.round(e / EAST_UNIT_M), Math.round(n / NORTH_UNIT_M)]) };
}

const areaArb = fc.array(rectArb, { maxLength: 25 }).map((rects): BuildingArea => ({
  postcode: '89169',
  originE5: Math.round(START.lon * 1e5),
  originN5: Math.round(START.lat * 1e5),
  boxE5: { west: -7000, south: -7000, east: 7000, north: 7000 },
  buildings: rects.map(toBuilding),
}));

// Rows and a closed branch put on buildings of the file; two rows may pick the same building.
const casesArb = fc.record({
  base: pictureInputArb,
  area: areaArb,
  picks: fc.array(fc.tuple(fc.nat({ max: 40 }), fc.constantFrom<PictureRow['reach']>('in', 'out', 'no-trip')), { maxLength: 5 }),
  closedPick: fc.option(fc.nat({ max: 40 }), { nil: undefined }),
});

function build(c: { base: PictureInput; area: BuildingArea; picks: Array<[number, PictureRow['reach']]>; closedPick?: number }): PictureInput {
  const geoms = geomsOf(c.area, START);
  const rows: PictureRow[] = [...c.base.rows];
  if (geoms.length > 0) {
    c.picks.forEach(([i, reach], k) => {
      const g = geoms[i % geoms.length];
      rows.push({
        rowKey: 200 + k,
        bankName: 'Made Up Bank',
        position: positionNear(g.centre.north, g.centre.east),
        reach,
        minutes: reach === 'no-trip' ? null : 12,
        isBusTrip: false,
      });
    });
  }
  const closed =
    c.closedPick !== undefined && geoms.length > 0
      ? {
          branches: [{ id: 'c', bankName: 'Closed', position: positionNear(geoms[c.closedPick % geoms.length].centre.north, geoms[c.closedPick % geoms.length].centre.east), closedDate: '2024-02-01', year: 2024 }],
          countOfPick: 1,
        }
      : null;
  return { ...c.base, rows, closed, buildings: c.area };
}

describe('buildings and walls', () => {
  it('Req 11.9: buildings appear farthest first (ties by id) and far roofs before every other building', () => {
    fc.assert(
      fc.property(casesArb, (c) => {
        const input = build(c as never);
        const cam = frameCamera(input);
        const drawn = selectBuildings(input, cam, busLightOf(input));
        const layers = buildBuildingLayers(drawn, cam);
        const depth = new Map(drawn.map((d) => [d.id, d.depth]));
        for (let i = 1; i < layers.emitted.length; i++) {
          const a = layers.emitted[i - 1].id;
          const b = layers.emitted[i].id;
          expect(depth.get(a)! > depth.get(b)! || (depth.get(a) === depth.get(b) && a < b), `${a} before ${b}`).toBe(true);
        }
        const firstBuilding = layers.svg.indexOf('data-building=');
        const lastFar = layers.svg.lastIndexOf('data-layer="roofs-far');
        if (lastFar >= 0 && firstBuilding >= 0) expect(lastFar).toBeLessThan(firstBuilding);
        expect(layers.farRoofPaths).toBeLessThanOrEqual(3);
        return true;
      }),
      { numRuns: 200 },
    );
  });

  it('Req 11.5: no wall that faces away from the camera is emitted', () => {
    fc.assert(
      fc.property(casesArb, (c) => {
        const input = build(c as never);
        const cam = frameCamera(input);
        const drawn = selectBuildings(input, cam, busLightOf(input));
        const layers = buildBuildingLayers(drawn, cam);
        const geoms = new Map(geomsOf(input.buildings, START).map((g) => [g.id, g]));
        for (const e of layers.emitted) {
          const g = geoms.get(e.id)!;
          const d = drawn.find((x) => x.id === e.id)!;
          // a wall faces the camera when the camera and the building's middle lie on opposite sides of the edge's line
          let facing = 0;
          for (let i = 0; i < g.outline.length; i++) {
            const p = g.outline[i];
            const q = g.outline[(i + 1) % g.outline.length];
            const side = (x: number, y: number) => (q.east - p.east) * (y - p.north) - (q.north - p.north) * (x - p.east);
            if (side(cam.pos.x, cam.pos.y) * side(g.centre.east, g.centre.north) < 0) facing++;
          }
          expect(e.walls).toBeLessThanOrEqual(facing);
          if (d.depth > 300) expect(e.walls).toBe(facing);
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });

  it('Req 11.6, 11.7: a row’s building and a closed branch’s building are never faded or merged, and a shared building is emitted once', () => {
    fc.assert(
      fc.property(casesArb, (c) => {
        const input = build(c as never);
        const cam = frameCamera(input);
        const drawn = selectBuildings(input, cam, busLightOf(input));
        const layers = buildBuildingLayers(drawn, cam);
        const ids = layers.emitted.map((e) => e.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(new Set(drawn.map((d) => d.id)).size).toBe(drawn.length);
        for (const d of drawn) {
          if (d.role === 'plain') continue;
          const e = layers.emitted.find((x) => x.id === d.id);
          expect(e, `building ${d.id} of role ${d.role} is emitted one by one`).toBeDefined();
          expect(e!.fade).toBe(0);
        }
        // the roles agree with the rows: a building holding a row in reach is a branch in reach
        const geoms = geomsOf(input.buildings, START);
        for (const r of input.rows) {
          if (r.reach !== 'in') continue;
          const rp = { east: (r.position.lon - START.lon) * 111_320 * Math.cos((START.lat * Math.PI) / 180), north: (r.position.lat - START.lat) * 110_950 };
          let best = -1;
          let bestD = Infinity;
          for (const g of geoms) {
            const dd = Math.hypot(g.centre.east - rp.east, g.centre.north - rp.north);
            if (dd <= 70 && dd < bestD) { best = g.id; bestD = dd; }
          }
          const d = drawn.find((x) => x.id === best);
          if (d) expect(d.role).toBe('branch-in');
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });

  it('Req 11.8: an empty building area gives no city', () => {
    fc.assert(
      fc.property(pictureInputArb, (base) => {
        const empty: BuildingArea = { postcode: '89169', originE5: 0, originN5: 0, boxE5: { west: 0, south: 0, east: 0, north: 0 }, buildings: [] };
        for (const b of [null, empty]) {
          const input = { ...base, buildings: b };
          const cam = frameCamera(input);
          const layers = buildBuildingLayers(selectBuildings(input, cam, busLightOf(input)), cam);
          expect(layers.svg).toBe('');
        }
        return true;
      }),
      { numRuns: 100 },
    );
  });
});

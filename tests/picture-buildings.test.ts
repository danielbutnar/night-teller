import { describe, expect, it } from 'vitest';
import {
  branchBuilding,
  buildBuildingLayers,
  fadeShare,
  geomsOf,
  heightOf,
  selectBuildings,
} from '../src/picture/buildings.js';
import { deriveCamera } from '../src/picture/camera.js';
import { cityPossible } from '../src/picture/files.js';
import type { BuildingArea, PictureInput, PictureRow } from '../src/picture/picture-types.js';

// The camera is level and looks due north from the start, so a point's depth is its distance north. The point looked at is
// 1,000 m north, so d is three quarters of that: 750 m, and a roof alone is drawn from 2,250 m of depth.
// At a limit of 30 minutes on foot: up to 1,442 m of straight line is `well`, up to 1,731 m `last5`, beyond that `out`.

const START = { lat: 36, lon: -115 };
const CAMERA = deriveCamera({ x: 0, y: 0, z: 100 }, { x: 0, y: 1000, z: 100 }, 850.5, { x: 706, y: 356.4 });
const unitsNorth = (metres: number) => Math.round(metres / 1.1095);
const at = (north: number, east = 0) => ({ lat: START.lat + north / 110_950, lon: START.lon + east / (111_320 * Math.cos((START.lat * Math.PI) / 180)) });

// A square of about 20 m by 20 m centred `north` metres north of the start.
function square(north: number, k = 'yes', h: number | null = null): BuildingArea['buildings'][number] {
  const y = unitsNorth(north);
  return { k, h, p: [-11, y - 9, 11, y - 9, 11, y + 9, -11, y + 9] };
}

function area(buildings: BuildingArea['buildings']): BuildingArea {
  return {
    postcode: '89169',
    originE5: Math.round(START.lon * 1e5),
    originN5: Math.round(START.lat * 1e5),
    boxE5: { west: -1000, south: -1000, east: 1000, north: 1000 },
    buildings,
  };
}

const row = (rowKey: number, north: number, reach: PictureRow['reach']): PictureRow => ({
  rowKey, bankName: 'A Bank', position: at(north), reach, minutes: 10, isBusTrip: false,
});

function input(buildings: BuildingArea | null, rows: PictureRow[] = [], patch: Partial<PictureInput> = {}): PictureInput {
  return {
    start: { postcode: '89169', ...START },
    scene: { width: 1440, height: 810 },
    layout: 'overlay',
    band: { left: 424, right: 988 },
    limitMinutes: 30,
    way: 'foot',
    view: 'this-trip',
    rows,
    openRowKey: null,
    open: null,
    closed: null,
    yearPick: 'all',
    streets: null,
    buildings,
    ...patch,
  };
}

const orderOf = (svg: string): string[] => [...svg.matchAll(/data-(?:layer|building)="([^"]+)"/g)].map((m) => m[1]);

describe('building height', () => {
  it('Req 11.5: the height of a building with no height follows the table and the area rule, times the exaggeration', () => {
    const x = 1.7;
    expect(heightOf('house', null, 40)).toBeCloseTo(5 * x, 9);
    expect(heightOf('detached', null, 40)).toBeCloseTo(5 * x, 9);
    expect(heightOf('residential', null, 5000)).toBeCloseTo(6 * x, 9);
    expect(heightOf('apartments', null, 100)).toBeCloseTo(11 * x, 9);
    expect(heightOf('retail', null, 100)).toBeCloseTo(7 * x, 9);
    expect(heightOf('commercial', null, 100)).toBeCloseTo(8 * x, 9);
    expect(heightOf('office', null, 100)).toBeCloseTo(14 * x, 9);
    expect(heightOf('school', null, 100)).toBeCloseTo(8 * x, 9);
    expect(heightOf('university', null, 100)).toBeCloseTo(12 * x, 9);
    expect(heightOf('hospital', null, 100)).toBeCloseTo(16 * x, 9);
    expect(heightOf('hotel', null, 100)).toBeCloseTo(28 * x, 9);
    // every other value, "yes" among them, goes by the area of the outline
    expect(heightOf('yes', null, 2501)).toBeCloseTo(9 * x, 9);
    expect(heightOf('yes', null, 2500)).toBeCloseTo(7 * x, 9);
    expect(heightOf('yes', null, 601)).toBeCloseTo(7 * x, 9);
    expect(heightOf('yes', null, 600)).toBeCloseTo(5 * x, 9);
    expect(heightOf('warehouse', null, 100)).toBeCloseTo(5 * x, 9);
    // the file's own height wins
    expect(heightOf('hotel', 10, 100)).toBeCloseTo(10 * x, 9);
  });
});

describe('building order and walls', () => {
  it('Req 11.5: far roofs are at most one path for each grade and come before every other building; the rest are farthest first with ties by id', () => {
    const a = area([square(3000), square(3200), square(500), square(300), square(500), square(1500)]);
    const inp = input(a);
    const drawn = selectBuildings(inp, CAMERA, null);
    const layers = buildBuildingLayers(drawn, CAMERA);
    expect(orderOf(layers.svg)).toEqual(['roofs-far-out', '5', '2', '4', '3']);
    expect(layers.farRoofPaths).toBe(1);
    expect(layers.emitted.map((e) => e.id)).toEqual([5, 2, 4, 3]);
  });

  it('Req 11.5: a wall that faces away from the camera is not emitted', () => {
    const inp = input(area([square(500)]));
    const layers = buildBuildingLayers(selectBuildings(inp, CAMERA, null), CAMERA);
    expect(layers.emitted).toHaveLength(1);
    // seen from the south, only the south wall faces the camera; the roof is drawn after it
    expect(layers.emitted[0].walls).toBe(1);
    expect(layers.svg.match(/data-wall="/g)).toHaveLength(1);
    const wallAt = layers.svg.indexOf('data-wall=');
    const roofAt = layers.svg.indexOf('data-roof=');
    expect(wallAt).toBeGreaterThanOrEqual(0);
    expect(roofAt).toBeGreaterThan(wallAt);
  });

  it('Req 11.5: fading starts beyond three quarters of the distance to the point looked at, by 5,200 m, at most 1, times 0.8 out of reach and 0.4 in reach', () => {
    expect(fadeShare(700, 750, 'out')).toBe(0);
    expect(fadeShare(750, 750, 'well')).toBe(0);
    expect(fadeShare(3000, 750, 'out')).toBeCloseTo((2250 / 5200) * 0.8, 9);
    expect(fadeShare(3000, 750, 'well')).toBeCloseTo((2250 / 5200) * 0.4, 9);
    expect(fadeShare(3000, 750, 'last5')).toBeCloseTo((2250 / 5200) * 0.4, 9);
    expect(fadeShare(60000, 750, 'out')).toBeCloseTo(0.8, 9);
    expect(fadeShare(60000, 750, 'well')).toBeCloseTo(0.4, 9);
  });
});

describe('the building of a branch', () => {
  it('Req 11.6: the building of a row of the list is never faded and never merged into the far roofs', () => {
    // 3,000 m north is beyond d + 1,500 m, so a plain building there is a far roof; a row's building is not
    const a = area([square(3000), square(3100)]);
    const inp = input(a, [row(1, 3000, 'out')]);
    const layers = buildBuildingLayers(selectBuildings(inp, CAMERA, null), CAMERA);
    const own = layers.emitted.find((e) => e.id === 0)!;
    expect(own.role).toBe('branch-out');
    expect(own.fade).toBe(0);
    expect(layers.farRoofPaths).toBe(1);
    expect(orderOf(layers.svg)).toEqual(['roofs-far-out', '0']);
    // the far roof holds the other building only
    expect(layers.emitted.find((e) => e.id === 1)).toBeUndefined();
  });

  it('Req 11.6: the building of a closed branch is never faded and never merged either', () => {
    const a = area([square(3000)]);
    const inp = input(a, [], {
      closed: { branches: [{ id: 'c1', bankName: 'Closed Bank', position: at(3000), closedDate: '2024-01-05', year: 2024 }], countOfPick: 1 },
    });
    const layers = buildBuildingLayers(selectBuildings(inp, CAMERA, null), CAMERA);
    expect(layers.emitted).toHaveLength(1);
    expect(layers.emitted[0].role).toBe('closed');
    expect(layers.emitted[0].fade).toBe(0);
    expect(layers.farRoofPaths).toBe(0);
  });

  it('Req 11.7: two rows in one building give it once, and it is a branch in reach when either row is', () => {
    const a = area([square(500)]);
    const one = selectBuildings(input(a, [row(1, 500, 'out'), row(2, 520, 'in')]), CAMERA, null);
    expect(one).toHaveLength(1);
    expect(one[0].role).toBe('branch-in');
    const both = selectBuildings(input(a, [row(1, 500, 'out'), row(2, 520, 'out')]), CAMERA, null);
    expect(both).toHaveLength(1);
    expect(both[0].role).toBe('branch-out');
    const layers = buildBuildingLayers(one, CAMERA);
    expect(layers.emitted).toHaveLength(1);
  });

  it('Req 11.7: when a closed branch shares a building with a row of the list, the building is the list’s', () => {
    const a = area([square(500)]);
    const inp = input(a, [row(1, 500, 'in')], {
      closed: { branches: [{ id: 'c1', bankName: 'Closed Bank', position: at(505), closedDate: '2024-01-05', year: 2024 }], countOfPick: 1 },
    });
    const drawn = selectBuildings(inp, CAMERA, null);
    expect(drawn).toHaveLength(1);
    expect(drawn[0].role).toBe('branch-in');
  });

  it('Req 11.7: the branch’s building is the nearest centre within 70 m, and none beyond', () => {
    const geoms = geomsOf(area([square(500), square(540), square(700)]), START);
    expect(branchBuilding({ east: 0, north: 520 }, geoms)?.id).toBeDefined();
    expect(branchBuilding({ east: 0, north: 530 }, geoms)?.id).toBe(1);
    expect(branchBuilding({ east: 0, north: 10 }, geoms)).toBeNull();
    expect(branchBuilding({ east: 0, north: 570 }, geoms)?.id).toBe(1);
    expect(branchBuilding({ east: 0, north: 620 }, [geoms[0]])).toBeNull();
  });
});

describe('no city without buildings', () => {
  it('Req 11.8: an absent or empty building area gives no city', () => {
    for (const b of [null, area([])]) {
      const inp = input(b);
      const drawn = selectBuildings(inp, CAMERA, null);
      expect(drawn).toEqual([]);
      const layers = buildBuildingLayers(drawn, CAMERA);
      expect(layers.svg).toBe('');
      expect(layers.emitted).toEqual([]);
      expect(cityPossible({ postcode: '89169', originE5: 0, originN5: 0, boxE5: { west: 0, south: 0, east: 0, north: 0 }, streets: [{ c: 3, p: [0, 0, 1, 1] }], parks: [] }, b)).toBe(false);
    }
  });

  it('Req 11.5: a building whose centre is under the near clip or whose ground pixel is far off the scene is not selected', () => {
    // 20 m north: under the near clip; 800 m to the east at 500 m depth is far to the right of the scene
    const near = { k: 'yes', h: null, p: [-11, unitsNorth(20) - 9, 11, unitsNorth(20) - 9, 11, unitsNorth(20) + 9, -11, unitsNorth(20) + 9] };
    const side = { k: 'yes', h: null, p: [900, unitsNorth(500) - 9, 922, unitsNorth(500) - 9, 922, unitsNorth(500) + 9, 900, unitsNorth(500) + 9] };
    const kept = square(500);
    const drawn = selectBuildings(input(area([near, side, kept])), CAMERA, null);
    expect(drawn.map((d) => d.id)).toEqual([2]);
  });
});

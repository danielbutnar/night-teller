// Shared generators and made-up inputs of the city, flat map, marks, fallback and module tests (not a test).
// Kept apart from picture-generators.ts, which is extended only by new files.
import fc from 'fast-check';
import type { Foot } from '../src/picture/marks.js';
import type { BuildingArea, OpenTripGeometry, PictureInput, PictureRow, StreetArea } from '../src/picture/picture-types.js';

export const START = { lat: 36, lon: -115 };
export const SCENE = { width: 1440, height: 810 };
export const BAND = { left: 424, right: 988 };

export function baseInput(patch: Partial<PictureInput> = {}): PictureInput {
  return {
    start: { postcode: '89169', ...START },
    scene: SCENE,
    layout: 'overlay',
    band: BAND,
    limitMinutes: 30,
    way: 'foot',
    view: 'this-trip',
    rows: [],
    openRowKey: null,
    open: null,
    closed: null,
    yearPick: 'all',
    streets: null,
    buildings: null,
    ...patch,
  };
}

export function row(rowKey: number, patch: Partial<PictureRow> = {}): PictureRow {
  return {
    rowKey,
    bankName: `Made Up Bank ${rowKey}`,
    position: { lat: START.lat + 0.004 * rowKey, lon: START.lon + 0.002 * rowKey },
    reach: 'in',
    minutes: 10 + rowKey,
    isBusTrip: false,
    ...patch,
  };
}

// A street area around the start; 1 unit is 1e-5 degrees.
export function streetArea(): StreetArea {
  return {
    postcode: '89169',
    originE5: Math.round(START.lon * 1e5),
    originN5: Math.round(START.lat * 1e5),
    boxE5: { west: -2000, south: -2000, east: 2000, north: 2000 },
    streets: [
      { c: 1, n: 'Made Up Avenue', p: [-1500, 0, 1500, 0] },
      { c: 2, p: [0, -1500, 0, 1500] },
      { c: 3, p: [100, 100, 600, 700, 900, 900] },
      { c: 3, p: [-400, 300, -400, 1200] },
    ],
    parks: [{ p: [200, -300, 500, -300, 500, -600, 200, -600] }],
  };
}

// A building area: a few square buildings, one near each made-up branch.
export function buildingArea(): BuildingArea {
  const square = (e: number, n: number, s = 30): number[] => [e, n, e + s, n, e + s, n + s, e, n + s];
  return {
    postcode: '89169',
    originE5: Math.round(START.lon * 1e5),
    originN5: Math.round(START.lat * 1e5),
    boxE5: { west: -2000, south: -2000, east: 2000, north: 2000 },
    buildings: [
      { k: 'retail', h: null, p: square(150, 350) },
      { k: 'office', h: 20, p: square(300, 700) },
      { k: 'yes', h: null, p: square(-200, 500) },
      { k: 'house', h: null, p: square(500, 100) },
      { k: 'apartments', h: null, p: square(-600, -200, 50) },
    ],
  };
}

export function openTrip(): OpenTripGeometry {
  const a = { lat: START.lat + 0.0005, lon: START.lon + 0.0005 };
  const b = { lat: START.lat + 0.006, lon: START.lon + 0.003 };
  const c = { lat: START.lat + 0.0065, lon: START.lon + 0.0035 };
  return {
    legs: [
      { kind: 'walk', from: START, to: a },
      { kind: 'ride', from: a, to: b, boardingLabel: 'Made Up Stop', alightingLabel: 'Other Stop', departClock: '9:05 AM', arriveClock: '9:20 AM', arriveMinutesFromStart: 20 },
      { kind: 'walk', from: b, to: c },
    ],
  };
}

// ---- generators ----

// A position a number of metres north and east of the start.
export function positionNear(northM: number, eastM: number): { lat: number; lon: number } {
  return {
    lat: START.lat + northM / 110_950,
    lon: START.lon + eastM / (111_320 * Math.cos((START.lat * Math.PI) / 180)),
  };
}

const metresArb = fc.integer({ min: -6000, max: 6000 });
const spotArb = fc.record({ north: metresArb, east: metresArb }).map((p) => positionNear(p.north, p.east));

export const rowArb = (rowKey: number): fc.Arbitrary<PictureRow> =>
  fc
    .record({
      dLat: fc.double({ min: -0.012, max: 0.012, noNaN: true }),
      dLon: fc.double({ min: -0.012, max: 0.012, noNaN: true }),
      reach: fc.constantFrom<'in' | 'out' | 'no-trip'>('in', 'out', 'no-trip'),
      minutes: fc.integer({ min: 1, max: 60 }),
      isBusTrip: fc.boolean(),
    })
    .map((r) => ({
      rowKey,
      bankName: `Made Up Bank ${rowKey}`,
      position: { lat: START.lat + r.dLat, lon: START.lon + r.dLon },
      reach: r.reach,
      minutes: r.reach === 'no-trip' ? null : r.minutes,
      isBusTrip: r.reach === 'no-trip' ? false : r.isBusTrip,
    }));

// The inputs of the picture's property tests: no rows, one row and several; both views, ways and layouts (the stacked size
// among them); an open trip with a ride or none; and no building area or an empty one.
export const pictureInputArb: fc.Arbitrary<PictureInput> = fc
  .record({
    n: fc.constantFrom(0, 1, 1, 2, 3, 4),
    view: fc.constantFrom<'this-trip' | 'wider-area'>('this-trip', 'wider-area'),
    way: fc.constantFrom<'foot' | 'bus'>('foot', 'bus'),
    limit: fc.constantFrom(15, 30, 45),
    stackedLayout: fc.boolean(),
    openIndex: fc.nat(10),
    stopsFrom: spotArb,
    stopsTo: spotArb,
    arrive: fc.integer({ min: 1, max: 60 }),
    withTrip: fc.boolean(),
    emptyBuildings: fc.boolean(),
  })
  .chain((c) =>
    fc
      .tuple(...Array.from({ length: c.n }, (_, i) => rowArb(i + 1).map((r) => ({ ...r, position: positionNear((r.position.lat - START.lat) * 110_950 * 4.5, (r.position.lon - START.lon) * 111_320 * 4.5) }))))
      .map((rows) => {
        const openRowKey = c.n > 0 && c.openIndex % (c.n + 1) !== 0 ? (c.openIndex % c.n) + 1 : null;
        const stacked = c.stackedLayout;
        const open: OpenTripGeometry | null =
          c.withTrip && openRowKey !== null
            ? {
                legs: [
                  { kind: 'walk', from: START, to: c.stopsFrom },
                  { kind: 'ride', from: c.stopsFrom, to: c.stopsTo, boardingLabel: 'Made Up Stop', alightingLabel: 'Other Stop', departClock: '9:05 AM', arriveClock: '9:20 AM', arriveMinutesFromStart: c.arrive },
                  { kind: 'walk', from: c.stopsTo, to: rows[openRowKey - 1].position },
                ],
              }
            : null;
        return baseInput({
          scene: stacked ? { width: 1000, height: 440 } : SCENE,
          band: stacked ? { left: 0, right: 1000 } : BAND,
          layout: stacked ? 'stacked' : 'overlay',
          view: c.view,
          way: c.way,
          limitMinutes: c.limit,
          rows,
          openRowKey,
          open,
          buildings: c.emptyBuildings ? { ...buildingArea(), buildings: [] } : null,
        });
      }),
  );

// Inputs with no rows, one row and many rows; both views, both ways, both layouts; the streets and buildings or neither.
export const inputArb: fc.Arbitrary<PictureInput> = fc
  .record({
    n: fc.constantFrom(0, 1, 1, 2, 3, 5, 8),
    view: fc.constantFrom<'this-trip' | 'wider-area'>('this-trip', 'wider-area'),
    way: fc.constantFrom<'foot' | 'bus'>('foot', 'bus'),
    limit: fc.constantFrom(15, 30, 45),
    stackedLayout: fc.boolean(),
    withFiles: fc.boolean(),
    withTrip: fc.boolean(),
    openIndex: fc.nat(10),
  })
  .chain((c) =>
    fc.tuple(...Array.from({ length: c.n }, (_, i) => rowArb(i + 1))).map((rows) => {
      const openRowKey = c.n === 0 ? null : (c.openIndex % (c.n + 1)) + 0 === 0 ? null : (c.openIndex % c.n) + 1;
      const stacked = c.stackedLayout;
      return baseInput({
        scene: stacked ? { width: 1000, height: 440 } : SCENE,
        band: stacked ? { left: 0, right: 1000 } : BAND,
        layout: stacked ? 'stacked' : 'overlay',
        view: c.view,
        way: c.way,
        limitMinutes: c.limit,
        rows,
        openRowKey,
        open: c.withTrip && openRowKey !== null ? openTrip() : null,
        streets: c.withFiles ? streetArea() : null,
        buildings: c.withFiles ? buildingArea() : null,
      });
    }),
  );

// A foot on or near the edges of the band and the scene's bottom.
export function footArb(input: { band: { left: number; right: number }; scene: { height: number } }): fc.Arbitrary<Foot> {
  const xs = fc.oneof(
    fc.constantFrom(input.band.left + 24, input.band.right - 24, input.band.left + 23, input.band.right - 23),
    fc.integer({ min: input.band.left - 10, max: input.band.right + 10 }),
  );
  const ys = fc.oneof(fc.constantFrom(input.scene.height - 20, input.scene.height - 19, 110, 200), fc.integer({ min: 0, max: input.scene.height + 20 }));
  return fc.record({ x: xs, y: ys });
}

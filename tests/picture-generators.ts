// Shared generators for the picture's property tests (not a test). Extended only by new files after this one.
import fc from 'fast-check';
import type { PictureInput, PictureRow } from '../src/picture/picture-types.js';

export const START = { lat: 36.1, lon: -115.2 };
const NORTH_M = 110_950;
const EAST_M = 111_320 * Math.cos((START.lat * Math.PI) / 180);

export const positionNear = (northMetres: number, eastMetres: number) => ({
  lat: START.lat + northMetres / NORTH_M,
  lon: START.lon + eastMetres / EAST_M,
});

const metres = fc.integer({ min: -6000, max: 6000 });

export const rowArb = (rowKey: number): fc.Arbitrary<PictureRow> =>
  fc
    .record({
      north: metres,
      east: metres,
      reach: fc.constantFrom<PictureRow['reach']>('in', 'out', 'no-trip'),
      minutes: fc.integer({ min: 1, max: 60 }),
      isBusTrip: fc.boolean(),
    })
    .map(({ north, east, reach, minutes, isBusTrip }) => ({
      rowKey,
      bankName: `Made Up Bank ${rowKey}`,
      position: positionNear(north, east),
      reach,
      minutes: reach === 'no-trip' ? null : minutes,
      isBusTrip: reach === 'no-trip' ? false : isBusTrip,
    }));

// Rows: none, one, or several (up to 8), with row keys 1..n.
export const rowsArb: fc.Arbitrary<PictureRow[]> = fc
  .integer({ min: 0, max: 8 })
  .chain((n) => (n === 0 ? fc.constant([] as PictureRow[]) : fc.tuple(...Array.from({ length: n }, (_, i) => rowArb(i + 1)))));

// The overlay scene of 1440 by 810, or the stacked scene (a lower scene with the band across the whole width).
export const sceneArb = fc.constantFrom(
  { layout: 'overlay' as const, scene: { width: 1440, height: 810 }, band: { left: 424, right: 988 } },
  { layout: 'stacked' as const, scene: { width: 900, height: 440 }, band: { left: 0, right: 900 } },
  { layout: 'overlay' as const, scene: { width: 1920, height: 1080 }, band: { left: 424, right: 1468 } },
);

// A Picture_Input without street or building files. The open row is one of the rows or none.
export const pictureInputArb: fc.Arbitrary<PictureInput> = fc
  .record({
    rows: rowsArb,
    sceneChoice: sceneArb,
    view: fc.constantFrom<PictureInput['view']>('this-trip', 'wider-area'),
    way: fc.constantFrom<PictureInput['way']>('foot', 'bus'),
    limit: fc.constantFrom(15, 30, 45),
    openPick: fc.nat({ max: 8 }),
    openRowOrNone: fc.boolean(),
    ride: fc.record({ fromN: metres, fromE: metres, toN: metres, toE: metres, arrive: fc.integer({ min: 1, max: 60 }) }),
  })
  .map(({ rows, sceneChoice, view, way, limit, openPick, openRowOrNone, ride }) => {
    const openRowKey = rows.length > 0 && openRowOrNone ? rows[openPick % rows.length].rowKey : null;
    const openRow = rows.find((r) => r.rowKey === openRowKey);
    return {
    start: { postcode: '89169', lat: START.lat, lon: START.lon },
    scene: sceneChoice.scene,
    layout: sceneChoice.layout,
    band: sceneChoice.band,
    limitMinutes: limit,
    way,
    view,
    rows,
    openRowKey,
    open: openRow && openRow.isBusTrip
      ? {
          legs: [
            {
              kind: 'ride' as const,
              from: positionNear(ride.fromN, ride.fromE),
              to: positionNear(ride.toN, ride.toE),
              boardingLabel: 'Stop A',
              alightingLabel: 'Stop B',
              departClock: '10:00',
              arriveClock: '10:30',
              arriveMinutesFromStart: ride.arrive,
            },
          ],
        }
      : null,
    closed: null,
    yearPick: 'all' as const,
    streets: null,
    buildings: null,
    };
  });

import { describe, expect, it } from 'vitest';
import { busLightOf, gradeBuilding, gradeOf, gradeStreetPiece, minutesTo } from '../src/picture/grade.js';
import type { PictureInput, PictureRow } from '../src/picture/picture-types.js';

// Expected minutes are worked out by hand: straight line times 1.3, over 75 m a minute (4.5 km an hour).

const START = { lat: 36, lon: -115 };
const NORTH_M = 110_950;
const at = (north: number) => ({ lat: START.lat + north / NORTH_M, lon: START.lon });
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 3);

function row(rowKey: number, reach: PictureRow['reach'], isBusTrip: boolean): PictureRow {
  return { rowKey, bankName: 'A Bank', position: at(4200), reach, minutes: 25, isBusTrip };
}

const RIDE = {
  kind: 'ride' as const,
  from: at(1000),
  to: at(4000),
  boardingLabel: 'A',
  alightingLabel: 'B',
  departClock: '10:00',
  arriveClock: '10:20',
  arriveMinutesFromStart: 20,
};

function input(patch: Partial<PictureInput> = {}): PictureInput {
  return {
    start: { postcode: '89169', ...START },
    scene: { width: 1440, height: 810 },
    layout: 'overlay',
    band: { left: 424, right: 988 },
    limitMinutes: 30,
    way: 'bus',
    view: 'this-trip',
    rows: [row(1, 'in', true)],
    openRowKey: 1,
    open: { legs: [{ kind: 'walk', from: START, to: at(1000) }, RIDE, { kind: 'walk', from: at(4000), to: at(4200) }] },
    closed: null,
    yearPick: 'all',
    streets: null,
    buildings: null,
    ...patch,
  };
}

describe('grading', () => {
  it('Req 10.3: a point at exactly the limit is `last5`, at the limit less the margin is `well`, and one second over is `out`', () => {
    expect(gradeOf(30, 30)).toBe('last5');
    expect(gradeOf(25, 30)).toBe('well');
    expect(gradeOf(25 + 1 / 3600, 30)).toBe('last5');
    expect(gradeOf(0, 30)).toBe('well');
    expect(gradeOf(30 + 1 / 60, 30)).toBe('out');
    // the same at another limit
    expect(gradeOf(10, 15)).toBe('well');
    expect(gradeOf(10.5, 15)).toBe('last5');
  });

  it('Req 10.2: `busLightOf` is null for the foot way, for a foot trip, for a row out of reach, and present only for a bus trip in reach', () => {
    expect(busLightOf(input({ way: 'foot' }))).toBeNull();
    expect(busLightOf(input({ rows: [row(1, 'in', false)] }))).toBeNull();
    expect(busLightOf(input({ rows: [row(1, 'out', true)] }))).toBeNull();
    expect(busLightOf(input({ rows: [row(1, 'no-trip', false)] }))).toBeNull();
    expect(busLightOf(input({ openRowKey: null }))).toBeNull();
    expect(busLightOf(input({ open: null }))).toBeNull();
    const light = busLightOf(input());
    expect(light).not.toBeNull();
    near(light!.stop.north, 4000);
    near(light!.stop.east, 0);
    expect(light!.arriveMinutesFromStart).toBe(20);
  });

  it('Req 10.2: with a bus light a point near the last alighting stop takes the smaller minutes', () => {
    const light = busLightOf(input());
    const p = { east: 0, north: 4100 };
    // on foot: 4,100 m * 1.3 / 75 = 71.07 min; by bus: 20 min + 100 m * 1.3 / 75 = 21.73 min
    near(minutesTo(p, null), (4100 * 1.3) / 75);
    near(minutesTo(p, light), 20 + (100 * 1.3) / 75);
    // at the start, on foot is smaller than getting there by bus
    near(minutesTo({ east: 0, north: 0 }, light), 0);
  });

  it('Req 10.2: a street piece and a building are graded by their midpoint and by the mean of their corners', () => {
    const light = busLightOf(input());
    // piece from 3,950 m to 4,050 m north: midpoint at the stop, 20 min by bus: well in reach at a limit of 30
    expect(gradeStreetPiece({ east: 0, north: 3950 }, { east: 0, north: 4050 }, 30, light)).toBe('well');
    expect(gradeStreetPiece({ east: 0, north: 3950 }, { east: 0, north: 4050 }, 30, null)).toBe('out');
    // building whose corners average 4,000 m north
    const square = [
      { east: -10, north: 3990 }, { east: 10, north: 3990 }, { east: 10, north: 4010 }, { east: -10, north: 4010 },
    ];
    expect(gradeBuilding(square, 30, light)).toBe('well');
    expect(gradeBuilding(square, 30, null)).toBe('out');
  });

  it('Req 10.5: a street along a bus line far from the stop is not lit', () => {
    const light = busLightOf(input());
    // 2,000 m to 2,100 m north lies along the bus line (1,000 m to 4,000 m north) but 1,950 m from the stop.
    // On foot: 2,050 m * 1.3 / 75 = 35.5 min. By bus: 20 + 1,950 m * 1.3 / 75 = 53.8 min. Both are over 30.
    const grade = gradeStreetPiece({ east: 0, north: 2000 }, { east: 0, north: 2100 }, 30, light);
    expect(grade).toBe('out');
    // the grade is a name, never a minutes figure
    expect(['well', 'last5', 'out']).toContain(grade);
  });

  it('Req 10.4: the grade does not depend on the other rows, the view or the scene', () => {
    const a = busLightOf(input());
    const b = busLightOf(input({ view: 'wider-area', scene: { width: 900, height: 440 }, rows: [row(1, 'in', true), row(2, 'out', false)] }));
    expect(b).toEqual(a);
  });
});

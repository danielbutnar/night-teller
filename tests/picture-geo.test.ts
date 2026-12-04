import { describe, expect, it } from 'vitest';
import { toMetres, walkMinutes, WALK_FACTOR, WALK_METRES_PER_MINUTE } from '../src/picture/geo.js';
import { insideBand, overlaps, type Rect } from '../src/picture/rects.js';

const START = { lat: 36.1, lon: -115.2 };

describe('picture geometry', () => {
  it('Req 10.1: `toMetres` of the start is the origin and of a point one degree north is about 111 km north', () => {
    const origin = toMetres(START, START);
    expect(origin.east).toBe(0);
    expect(origin.north).toBe(0);
    const north = toMetres({ lat: START.lat + 1, lon: START.lon }, START);
    expect(north.east).toBeCloseTo(0, 6);
    expect(north.north).toBeGreaterThan(110_500);
    expect(north.north).toBeLessThan(111_500);
  });

  it('Req 10.1: `toMetres` turns a degree of longitude into 111,320 m times the cosine of the start latitude', () => {
    const east = toMetres({ lat: START.lat, lon: START.lon + 1 }, START);
    expect(east.east).toBeCloseTo(111_320 * Math.cos((START.lat * Math.PI) / 180), 3);
    expect(east.north).toBeCloseTo(0, 6);
  });

  it('Req 10.1: `walkMinutes` is the straight line times 1.3 at 4.5 km an hour, for 0 m, 1,000 m and 2,500 m', () => {
    expect(WALK_FACTOR).toBe(1.3);
    expect(WALK_METRES_PER_MINUTE).toBeCloseTo(75, 9);
    expect(walkMinutes(0)).toBe(0);
    // worked out here: metres times 1.3, over 4,500 m an hour, times 60
    expect(walkMinutes(1000)).toBeCloseTo((1000 * 1.3 * 60) / 4500, 9);
    expect(walkMinutes(2500)).toBeCloseTo((2500 * 1.3 * 60) / 4500, 9);
  });

  it('Req 12.3: `overlaps` is false at exactly the clearance and true one pixel inside it', () => {
    const a: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const side = (gap: number): Rect => ({ x: 10 + gap, y: 0, w: 10, h: 10 });
    expect(overlaps(a, side(6), 6, 5)).toBe(false);
    expect(overlaps(a, side(5), 6, 5)).toBe(true);
    const below = (gap: number): Rect => ({ x: 0, y: 10 + gap, w: 10, h: 10 });
    expect(overlaps(a, below(5), 6, 5)).toBe(false);
    expect(overlaps(a, below(4), 6, 5)).toBe(true);
    // a clear gap on one axis is enough
    expect(overlaps(a, { x: 50, y: 0, w: 10, h: 10 }, 6, 5)).toBe(false);
  });

  it('Req 13.2: `insideBand` is true at exactly the inset and false one pixel outside', () => {
    const band = { left: 100, right: 300 };
    expect(insideBand({ x: 108, y: 0, w: 50, h: 10 }, band, 8)).toBe(true);
    expect(insideBand({ x: 107, y: 0, w: 50, h: 10 }, band, 8)).toBe(false);
    expect(insideBand({ x: 242, y: 0, w: 50, h: 10 }, band, 8)).toBe(true);
    expect(insideBand({ x: 243, y: 0, w: 50, h: 10 }, band, 8)).toBe(false);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EARTH_RADIUS_KM, distanceKm } from '../src/distance/great-circle.js';

// Spec postcode-answer, task 3.1. Made-up coordinates only.
// Expected values come from formulas written in this test, never from distanceKm.

type Pos = { lat: number; lon: number };

const rad = (deg: number) => (deg * Math.PI) / 180;

// Second formula: spherical law of cosines, same radius as the module's constant.
function lawOfCosinesKm(a: Pos, b: Pos): number {
  const cosAngle =
    Math.sin(rad(a.lat)) * Math.sin(rad(b.lat)) +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return Math.acos(Math.min(1, Math.max(-1, cosAngle))) * EARTH_RADIUS_KM;
}

describe('distanceKm', () => {
  // Requirements 3.1, 3.6
  it('agrees within 0.001 km with the law of cosines for pairs at least one kilometre apart', () => {
    const pairs: Array<[Pos, Pos]> = [
      [{ lat: 10, lon: 20 }, { lat: 10.02, lon: 20.02 }],
      [{ lat: 36, lon: -115 }, { lat: 36.3, lon: -115.2 }],
      [{ lat: -33.5, lon: 150 }, { lat: -34.1, lon: 151.2 }],
      [{ lat: 60, lon: 10 }, { lat: 45, lon: -80 }],
      [{ lat: 0, lon: 0 }, { lat: 0, lon: 90 }],
      [{ lat: 89, lon: 0 }, { lat: 89, lon: 180 }],
      [{ lat: -20, lon: 170 }, { lat: -20, lon: -170 }],
    ];
    for (const [a, b] of pairs) {
      const expected = lawOfCosinesKm(a, b);
      expect(expected).toBeGreaterThanOrEqual(1);
      expect(Math.abs(distanceKm(a, b) - expected)).toBeLessThan(0.001);
    }
  });

  // Requirement 3.2
  it('applies no factor: a pair on one meridian is the arc length for the radius', () => {
    const a = { lat: 10, lon: 5 };
    const b = { lat: 40, lon: 5 };
    const arc = EARTH_RADIUS_KM * rad(40 - 10);
    expect(Math.abs(distanceKm(a, b) - arc)).toBeLessThan(0.001);
  });

  // Requirement 3.4
  it('gives zero for a position against itself', () => {
    const p = { lat: 36.17, lon: -115.14 };
    expect(distanceKm(p, { ...p })).toBe(0);
  });

  // Requirement 3.7
  it('takes positions only and has no address parameter', () => {
    expect(distanceKm.length).toBe(2);
    const source = readFileSync('src/distance/great-circle.ts', 'utf8');
    expect(source).not.toMatch(/address/i);
  });
});

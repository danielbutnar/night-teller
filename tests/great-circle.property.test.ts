import fc from 'fast-check';
import { describe, it } from 'vitest';
import { distanceKm } from '../src/distance/great-circle.js';

// Feature: postcode-answer, Property 6: Distance is symmetric and zero at the same point.
// Validates: Requirements 3.3, 3.4.

const position = fc.record({
  lat: fc.double({ min: -90, max: 90, noNaN: true }),
  lon: fc.double({ min: -180, max: 180, noNaN: true }),
});

describe('distanceKm properties', () => {
  it('distance from a to b equals distance from b to a', () => {
    fc.assert(
      fc.property(position, position, (a, b) => distanceKm(a, b) === distanceKm(b, a)),
      { numRuns: 1000 },
    );
  });

  it('distance from a position to itself is zero', () => {
    fc.assert(
      fc.property(position, (a) => distanceKm(a, { ...a }) === 0),
      { numRuns: 1000 },
    );
  });
});

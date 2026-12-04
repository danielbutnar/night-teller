import fc from 'fast-check';
import { describe, it } from 'vitest';
import { directionsUrl, streetUrl } from '../src/page/maps-links.js';

// Feature: designed-screen, Property 18: Links round-trip.
// Validates Requirements 5.4, 5.5 and 5.8.

const legKind = fc.constantFrom('walk', 'ride');
const trip = fc.record({ legs: fc.array(fc.record({ kind: legKind }), { maxLength: 6 }) });
const address = fc.oneof(fc.string({ unit: 'binary' }), fc.string({ unit: 'grapheme' }));

describe('links', () => {
  it('Req 5.4, 5.8: the destination decodes to the address, only the named parameters are present, and travelmode is walking exactly when the trip holds no ride', () => {
    fc.assert(
      fc.property(address, trip, (a, t) => {
        const u = new URL(directionsUrl(a, t as never));
        const names = [...u.searchParams.keys()].sort().join(',');
        const hasRide = t.legs.some((l) => l.kind === 'ride');
        return (
          u.searchParams.get('destination') === a &&
          names === 'api,destination,travelmode' &&
          (u.searchParams.get('travelmode') === 'walking') === !hasRide &&
          (u.searchParams.get('travelmode') === 'transit') === hasRide
        );
      }),
      { numRuns: 300 },
    );
  });

  it('Req 5.5, 5.8: `streetUrl` holds the position and only the named parameters', () => {
    fc.assert(
      fc.property(fc.double({ min: -90, max: 90, noNaN: true }), fc.double({ min: -180, max: 180, noNaN: true }), (lat, lon) => {
        const u = new URL(streetUrl({ lat, lon }));
        const names = [...u.searchParams.keys()].sort().join(',');
        const [la, lo] = (u.searchParams.get('viewpoint') ?? '').split(',').map(Number);
        return names === 'api,map_action,viewpoint' && Math.abs(la - lat) <= 5e-7 && Math.abs(lo - lon) <= 5e-7;
      }),
      { numRuns: 300 },
    );
  });
});

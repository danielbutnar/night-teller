import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { distanceKm } from '../src/distance/great-circle.js';
import { closingWorldArb, runClosed, CENTRE, gazetteerWithZips } from './closings-generators.js';

// Feature: closed-branches, Property 4: Every closed branch is a tied code-721 closing within reach
// Validates: Requirements 2.1, 2.2, 3.1, 3.2, 3.3, 3.4, 12.4

describe('closed branch membership', () => {
  it('Requirement 12.4 (Property 4): every closed branch is a tied code-721 record within the Reach', () => {
    fc.assert(
      fc.property(closingWorldArb, fc.constantFrom(0, 1, 2, 3), (w, which) => {
        const reach = w.reaches[which % w.reaches.length] as number;
        const { joined, closed } = runClosed(w, reach, w.records);
        const tied = new Set<number>();
        for (const r of joined.values()) if (r.outcome === 'tied') tied.add(r.institution.cert);
        const gaz = gazetteerWithZips();
        for (const b of closed.list) {
          const raw = w.records.find((r) => r.UNINUM === b.closing.uninum && r.TRANSNUM === b.closing.transNum);
          expect(raw).toBeDefined();
          expect(raw?.CHANGECODE).toBe(721);
          expect(tied.has(raw?.CERT as number)).toBe(true);
          const lat = raw?.OFF_LATITUDE;
          const lon = raw?.OFF_LONGITUDE;
          const pos =
            typeof lat === 'number' && typeof lon === 'number'
              ? { lat, lon }
              : gaz.centres.get(raw?.OFF_PZIP5 as string);
          expect(pos).toBeDefined();
          expect(distanceKm(CENTRE, pos as { lat: number; lon: number })).toBeLessThanOrEqual(reach * (1 + 1e-12));
        }
      }),
      { numRuns: 300 },
    );
  });
});

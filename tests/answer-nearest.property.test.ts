// Feature: postcode-answer, Property 13: The list is the nearest within the Reach.
// Validates: Requirements 1.4, 3.5
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { distanceKm } from '../src/distance/great-circle.js';
import type { ListedAccount } from '../src/answer/answer.js';
import { CENTRE, compute, inst, office, row } from './answer-generators.js';

// Local generator: 1 to 14 institutions, each with 1 to 3 offices at offsets on a 0.1-degree grid
// (so equal distances happen), some offices not full service, a Reach that often covers more than five.
const scenario = fc.record({
  institutions: fc.array(
    fc.record({
      offsets: fc.array(fc.integer({ min: 0, max: 100 }), { minLength: 1, maxLength: 3 }),
      closedFlags: fc.array(fc.boolean(), { minLength: 3, maxLength: 3 }),
      extraRows: fc.integer({ min: 0, max: 2 }),
    }),
    { minLength: 1, maxLength: 14 },
  ),
  reachTenthsDeg: fc.integer({ min: 1, max: 100 }),
  atEdge: fc.boolean(),
});

let sawUnlistedInReach = 0;
let sawMoreThanFive = 0;

describe('Property 13: the list is the nearest within the Reach', () => {
  it('every listed account is within the Reach, and every unlisted in-reach candidate ranks after every listed one', () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const certs = s.institutions.map((_, i) => 100 + i * 7);
        const offices = [] as ReturnType<typeof office>[];
        const rows = [] as ReturnType<typeof row>[];
        let officeNo = 1;
        let rowNo = 1;
        s.institutions.forEach((ins, i) => {
          ins.offsets.forEach((o, k) => {
            offices.push(office(certs[i], officeNo++, o / 10, !ins.closedFlags[k]));
          });
          for (let e = 0; e <= ins.extraRows; e++) rows.push(row(rowNo++, certs[i]));
        });

        // Nearest open full-service distance per institution, computed here.
        const best = new Map<number, number>();
        for (const o of offices) {
          if (!o.openFullService) continue;
          const km = distanceKm(CENTRE, o);
          const b = best.get(o.cert);
          if (b === undefined || km < b) best.set(o.cert, km);
        }
        let reach = distanceKm(CENTRE, { lat: CENTRE.lat + s.reachTenthsDeg / 10, lon: CENTRE.lon });
        // Exactly at one office's distance. A Reach must be greater than zero (requirements 1.5, 1.6),
        // so an office at the Centre (distance 0) keeps the tenth-degree reach instead.
        if (s.atEdge && best.size > 0) {
          const edge = [...best.values()][0];
          if (edge > 0) reach = edge;
        }

        const answer = compute(rows, certs.map(inst), offices, reach);
        const listed: ListedAccount[] = answer.kind === 'listed' ? answer.listed : [];
        if (answer.kind !== 'listed' && answer.kind !== 'none-nearby') throw new Error('unexpected kind ' + answer.kind);

        const inReach = [...best.entries()].filter(([, km]) => km <= reach);
        if (inReach.length > 5) sawMoreThanFive++;
        const listedCerts = new Set(listed.map((l) => l.cert));
        expect(listed.length).toBe(Math.min(5, inReach.length));

        for (const l of listed) expect(l.bankDistanceKm).toBeLessThanOrEqual(reach);

        for (const [cert, km] of inReach) {
          if (listedCerts.has(cert)) continue;
          sawUnlistedInReach++;
          for (const l of listed) {
            const after = km > l.bankDistanceKm || (km === l.bankDistanceKm && cert > l.cert);
            expect(after).toBe(true);
          }
        }
      }),
      { numRuns: 300 },
    );
    // The generator must reach the interesting case.
    expect(sawMoreThanFive).toBeGreaterThan(0);
    expect(sawUnlistedInReach).toBeGreaterThan(0);
  });
});

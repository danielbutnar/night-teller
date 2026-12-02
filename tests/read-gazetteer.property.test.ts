import { describe, it } from 'vitest';
import fc from 'fast-check';
import { parseGazetteer } from '../src/gazetteer/read-gazetteer.js';

// Feature: postcode-answer, Property 8 (gazetteer half): A left-out row is counted once, never used.
// **Validates: Requirements 13.4**

const HEADER = 'GEOID|GEOIDFQ|ALAND|AWATER|ALAND_SQMI|AWATER_SQMI|INTPTLAT|INTPTLONG';

const codeArb = fc.integer({ min: 0, max: 99999 }).map((n) => String(n).padStart(5, '0'));

// A postcode text that is not exactly five digits once trimmed (the reader trims cells), with no
// delimiter or line break inside it.
const badPostcodeArb = fc
  .string({ maxLength: 9 })
  .filter((s) => !/[|\r\n]/.test(s) && !/^\d{5}$/.test(s.trim()));

const badCoordArb = fc.constantFrom('', 'abc', 'NaN', 'Infinity', '-Infinity');
const coordArb = fc.double({ min: -179, max: 179, noNaN: true });

function row(geoid: string, lat: string, lon: string): string {
  return `${geoid}|${geoid}|1|1|1|1|${lat}|${lon}`;
}

describe('parseGazetteer property: a left-out row is counted once, never used', () => {
  it('leftOut rises by one per bad row, and none of them is in centres', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(codeArb, { minLength: 1, maxLength: 12 }),
        fc.array(fc.boolean(), { minLength: 12, maxLength: 12 }),
        fc.array(
          fc.record({ geoid: badPostcodeArb, lat: coordArb, lon: coordArb }),
          { minLength: 0, maxLength: 8 },
        ),
        fc.array(badCoordArb, { minLength: 12, maxLength: 12 }),
        fc.array(fc.boolean(), { minLength: 12, maxLength: 12 }),
        fc.array(coordArb, { minLength: 12, maxLength: 12 }),
        fc.array(coordArb, { minLength: 12, maxLength: 12 }),
        (codes, spoil, badPostcodes, badCoords, spoilLat, lats, lons) => {
          const lines: string[] = [];
          const goodCodes: string[] = [];
          let expectedLeftOut = 0;
          const badCodes: string[] = [];

          codes.forEach((code, i) => {
            // The first code is always well-formed, so no column is empty throughout.
            if (i > 0 && spoil[i]) {
              const lat = spoilLat[i] ? badCoords[i] : String(lats[i]);
              const lon = spoilLat[i] ? String(lons[i]) : badCoords[i];
              lines.push(row(code, lat, lon));
              badCodes.push(code);
              expectedLeftOut += 1;
            } else {
              lines.push(row(code, String(lats[i]), String(lons[i])));
              goodCodes.push(code);
            }
          });
          for (const b of badPostcodes) {
            lines.push(row(b.geoid, String(b.lat), String(b.lon)));
            expectedLeftOut += 1;
          }

          const result = parseGazetteer([HEADER, ...lines].join('\n'));

          if (result.leftOut !== expectedLeftOut) return false;
          if (result.centres.size !== goodCodes.length) return false;
          for (const g of goodCodes) if (!result.centres.has(g)) return false;
          for (const b of badCodes) if (result.centres.has(b)) return false;
          for (const key of result.centres.keys()) if (!/^\d{5}$/.test(key)) return false;
          return true;
        },
      ),
      { numRuns: 200 },
    );
  }, 60000);
});

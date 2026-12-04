import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseClosings, type ClosingEvent } from '../src/closings/read-closings.js';

// Feature: closed-branches, Property 7: The reader round-trips the closings
// Validates: Requirements 1.1, 1.8, 1.9

const dateArb = fc
  .tuple(fc.integer({ min: 1990, max: 2030 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 28 }))
  .map(([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
const timeArb = fc.constantFrom('00:00:00', '23:59:59', '12:00:00', '00:00:01');
const posArb = fc.option(
  fc.double({ min: -170, max: 170, noNaN: true, noDefaultInfinity: true }).map((x) => x + 0), // no negative zero: JSON writes it as 0
  { nil: undefined },
);

// One made-up closing. transNum is made unique below by the writer's position.
const closingArb = fc.record({
  cert: fc.integer({ min: 1, max: 99999 }),
  instName: fc.string({ maxLength: 12 }),
  uninum: fc.integer({ min: 1, max: 6 }), // few values: duplicates by UNINUM and date are likely
  date: fc.constantFrom('2019-01-01', '2018-12-31', '2020-06-15'),
  time: timeArb,
  offAddr: fc.string({ maxLength: 12 }),
  offCity: fc.string({ maxLength: 8 }),
  offZip: fc.stringMatching(/^[0-9]{5}$/),
  offLat: posArb,
  offLon: posArb,
});

describe('closings reader round trip', () => {
  it('Requirement 1.9 (Property 7): writing made-up closings and reading them gives the same closings, once each', () => {
    fc.assert(
      fc.property(fc.array(closingArb, { maxLength: 25 }), (made) => {
        // The test's own writer: the saved file's shape, with a time of day on EFFDATE.
        const records = made.map((c, i) => ({
          TRANSNUM: i + 1,
          CERT: c.cert,
          INSTNAME: c.instName,
          CHANGECODE: 721,
          EFFDATE: `${c.date}T${c.time}`,
          UNINUM: c.uninum,
          OFF_PADDR: c.offAddr,
          OFF_PCITY: c.offCity,
          OFF_PZIP5: c.offZip,
          OFF_LATITUDE: c.offLat ?? null,
          OFF_LONGITUDE: c.offLon ?? null,
          FRM_CERT: null,
        }));
        // Expected, by a separate calculation: per (UNINUM, date) the made closing of the smallest TRANSNUM.
        const expected = new Map<string, ClosingEvent>();
        made.forEach((c, i) => {
          const key = `${c.uninum}@${c.date}`;
          if (expected.has(key)) return; // later index has a larger TRANSNUM
          expected.set(key, {
            cert: c.cert,
            instName: c.instName,
            transNum: i + 1,
            uninum: c.uninum,
            closingDate: c.date,
            closingYear: Number(c.date.slice(0, 4)),
            offAddr: c.offAddr,
            offCity: c.offCity,
            offZip: c.offZip,
            offLat: c.offLat,
            offLon: c.offLon,
          });
        });
        const sortKey = (e: ClosingEvent) => `${e.uninum}@${e.closingDate}`;
        const got = parseClosings(JSON.stringify(records)).events.sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
        const want = [...expected.values()].sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : 1));
        expect(got).toEqual(want);
      }),
      { numRuns: 200 },
    );
  });
});

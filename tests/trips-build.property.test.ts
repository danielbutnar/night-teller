import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseAccountsTable } from '../src/accounts/read-accounts-table.js';
import { parseTradeNamesTable } from '../src/accounts/trade-names-table.js';
import { parseRegister } from '../src/register/read-register.js';
import { parseOffices } from '../src/offices/read-offices.js';
import { parseGazetteer } from '../src/gazetteer/read-gazetteer.js';
import { joinAccounts } from '../src/join/join.js';
import { computeAnswer } from '../src/answer/answer.js';
import type { Timetable } from '../src/timetable/read-timetable.js';
import { findServedPostcodes, tripsForAnswer } from '../src/timetable/trips-build.js';
import { makeTimetable } from './timetable-writer.js';

// Feature: bus-reach, Property 9: The command computes a Trip and a Walking_Journey for exactly the
// Served_Postcode and listed-Branch pairs, and no other.
// Validates: Requirements 6.2, 6.3, 6.4
// Everything is made up. Expected pairs come from the test's own haversine, not from the code's output.

const DAY = '2026-11-24';
const START = 36000;
const BASE = { lat: 36.17, lon: -115.14 };
const SOURCE_DATES = {
  registerReadAt: '2001-01-01T01:01:01Z',
  officesReadAt: '2002-02-02T02:02:02Z',
  gazetteerReadAt: '2003-03-03T03:03:03Z',
};

type P = { lat: number; lon: number };
const at = (dLat: number, dLon: number): P => ({ lat: BASE.lat + dLat, lon: BASE.lon + dLon });

function haversineKm(a: P, b: P): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
}

const offset = (max: number) => fc.double({ min: -max, max, noNaN: true, noDefaultInfinity: true });
const spot = (max: number) => fc.tuple(offset(max), offset(max)).map(([a, b]) => at(a, b));

const scenario = fc.record({
  postcodes: fc.array(spot(0.3), { minLength: 0, maxLength: 5 }), // an empty gazetteer is allowed
  stops: fc.tuple(spot(0.3), spot(0.3)),
  offices: fc.tuple(spot(0.2), spot(0.2), spot(0.2), spot(0.2)),
  reach: fc.double({ min: 1, max: 30, noNaN: true, noDefaultInfinity: true }),
});

const COLUMNS = 'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';
const accountsText = [COLUMNS]
  .concat([1, 2, 3, 4].map((n) => `${n},Page Name ${n},,Made-up Account ${n},https://inst${n}.example/a${n},fee words,,deposit words,,,,2004-04-10`))
  .join('\n');
const registerText = JSON.stringify(
  [1, 2, 3, 4].map((c) => ({ NAME: `Madeup Institution ${c}`, CERT: c, WEBADDR: `https://inst${c}.example` })),
);
const rows = parseAccountsTable(accountsText).rows;
const joinResults = joinAccounts(rows, parseRegister(registerText), parseTradeNamesTable('page_name,register_legal_name,where_read'));

describe('trips-build property', () => {
  it('bus-reach Property 9: Trips and Walking_Journeys exist for exactly the Served_Postcode and listed-Branch pairs', () => {
    fc.assert(
      fc.property(scenario, ({ postcodes, stops, offices: officePoints, reach }) => {
        const ids = postcodes.map((_, i) => String(i + 1).padStart(5, '0'));
        const gazetteer = parseGazetteer(
          ['GEOID|INTPTLAT|INTPTLONG', ...postcodes.map((p, i) => `${ids[i]}|${p.lat}|${p.lon}`)].join('\n'),
        );
        const offices = parseOffices(
          JSON.stringify(
            officePoints.map((p, i) => ({
              CERT: i + 1, UNINUM: 100 + i, LATITUDE: p.lat, LONGITUDE: p.lon,
              ADDRESS: `${i} Made-up Street`, CITY: 'Testville', ZIP: '00001', SERVTYPE: 11,
            })),
          ),
        ).offices;
        const timetable: Timetable = makeTimetable({
          stops: new Map([
            ['A', { id: 'A', name: 'Made-up Stop A', lat: stops[0].lat, lon: stops[0].lon }],
            ['B', { id: 'B', name: 'Made-up Stop B', lat: stops[1].lat, lon: stops[1].lon }],
          ]),
          stopTimesByTrip: new Map([
            ['T1', [
              { tripId: 'T1', stopId: 'A', sequence: 1, arrivalSeconds: 36900, departureSeconds: 36900 },
              { tripId: 'T1', stopId: 'B', sequence: 2, arrivalSeconds: 37500, departureSeconds: 37500 },
            ]],
          ]),
        });

        // Expected, by the test's own calculation.
        const expected = new Set<string>();
        postcodes.forEach((centre, i) => {
          if (!stops.some((s) => haversineKm(centre, s) <= reach)) return;
          officePoints.forEach((o, k) => {
            if (haversineKm(centre, o) <= reach) expected.add(`${ids[i]}:${k + 1}`);
          });
        });
        const expectedServed = ids.filter((_, i) => stops.some((s) => haversineKm(postcodes[i]!, s) <= reach));

        // The command's loop.
        const served = findServedPostcodes(gazetteer, timetable, reach);
        expect([...served].sort()).toEqual(expectedServed);
        const actual = new Set<string>();
        for (const postcode of served) {
          const centre = gazetteer.centres.get(postcode)!;
          const answer = computeAnswer(postcode, reach, gazetteer, joinResults, offices, rows, SOURCE_DATES, { offices: 0, gazetteerRows: 0 });
          const trips = tripsForAnswer(postcode, answer, centre, timetable, DAY, START);
          for (const t of trips) {
            expect(t.postcode).toBe(postcode);
            expect(t.walkingJourney.legs).toHaveLength(1);
            expect(t.walkingJourney.legs[0]!.kind).toBe('walk');
            const key = `${postcode}:${t.cert}`;
            expect(actual.has(key)).toBe(false); // no pair twice
            actual.add(key);
          }
        }
        expect([...actual].sort()).toEqual([...expected].sort());
      }),
      { numRuns: 100 },
    );
  });
});

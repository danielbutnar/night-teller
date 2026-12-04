import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { readTripsFile } from '../src/page/trips.js';
import type { BranchTrips, LegView, TripView, TripsRecord } from '../src/page/trips.js';

// Made-up values only. Expected values come from the generated input.
const text = fc.string({ minLength: 1, maxLength: 12 });
const iso = fc.integer({ min: 0, max: 4_000_000_000_000 }).map((ms) => new Date(ms).toISOString());
const num = fc.double({ min: 0, max: 100_000, noNaN: true }).map((x) => x + 0);

const walkLeg: fc.Arbitrary<LegView> = fc.record({ kind: fc.constant('walk' as const), startIso: iso, endIso: iso });
const position = fc.record({
  lat: fc.double({ min: -90, max: 90, noNaN: true }).map((x) => x + 0),
  lon: fc.double({ min: -180, max: 180, noNaN: true }).map((x) => x + 0),
});
const rideLeg: fc.Arbitrary<LegView> = fc.record({
  kind: fc.constant('ride' as const),
  boardingStopName: text,
  alightingStopName: text,
  boardingPosition: position,
  alightingPosition: position,
  departureIso: iso,
  arrivalIso: iso,
  routeLabel: text,
  headsign: fc.option(text, { nil: null }),
});
const tripView: fc.Arbitrary<TripView> = fc.record({
  legs: fc.array(fc.oneof(walkLeg, rideLeg), { maxLength: 4 }),
  tripMinutes: num,
  firstDeparture: fc.option(iso, { nil: null }),
});
const postcode = fc.constantFrom('89169', '89115', '89101', '00000');
const entry: fc.Arbitrary<{ postcode: string } & BranchTrips> = fc.record({
  postcode,
  cert: fc.integer({ min: 1, max: 99_999 }),
  trip: tripView,
  walkingJourney: tripView,
});
const record: fc.Arbitrary<TripsRecord> = fc.record({
  serviceDay: text,
  startTime: text,
  reachKm: num,
  feedVersion: fc.option(text, { nil: null }),
});

describe('Trips_File round trip', () => {
  it('bus-reach Property 10: writing the Trips_File and reading it back gives an equivalent set of Trips and Trips_Record', () => {
    // Feature: bus-reach, Property 10: Trips_File round trip
    // Validates: Requirements 6.8, 13.1, 13.2, 13.3, 13.4, and designed-screen 22.5 (the two positions of every ride)
    fc.assert(
      fc.property(record, fc.array(entry, { maxLength: 8 }), (rec, entries) => {
        const read = readTripsFile(writeTripsFileText(rec, entries));
        expect(read.ok).toBe(true);
        if (!read.ok) return;
        expect(read.record).toEqual(rec);
        const expected = new Map<string, BranchTrips[]>();
        for (const e of entries) {
          const list = expected.get(e.postcode) ?? [];
          list.push({ cert: e.cert, trip: e.trip, walkingJourney: e.walkingJourney });
          expected.set(e.postcode, list);
        }
        expect(read.byPostcode).toEqual(expected);
      }),
      { numRuns: 200 },
    );
  });
});

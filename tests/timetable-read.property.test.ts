// Feature: bus-reach, Property 17: Writing a Timetable as GTFS files and reading it back gives an equivalent Timetable (round trip).
// Validates: Requirements 1.5, 1.7, 1.8.
// Made-up Timetables only. Stop times run past 24:00:00; the calendar is calendar.txt only, calendar_dates.txt only, or both.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { readTimetable } from '../src/timetable/read-timetable.js';
import type { Timetable, Stop, Route, GtfsTrip, StopTime } from '../src/timetable/read-timetable.js';
import { readZipEntries } from '../src/timetable/zip.js';
import { writeGtfsEntries, writeZip } from './timetable-writer.js';

const id = fc.stringMatching(/^[A-Za-z0-9]{1,6}$/);
// Names and labels may hold a comma, a quote or a non-ASCII letter, but never start or end with a space (the reader trims cells).
const text = fc
  .stringMatching(/^[A-Za-z0-9é][A-Za-z0-9é ,".'-]{0,10}[A-Za-z0-9é]$|^[A-Za-z0-9é]$/)
  .filter((s) => s === s.trim());
const coord = (min: number, max: number) => fc.integer({ min: min * 100000, max: max * 100000 }).map((n) => n / 100000);
const day = fc
  .record({ y: fc.integer({ min: 2020, max: 2030 }), m: fc.integer({ min: 1, max: 12 }), d: fc.integer({ min: 1, max: 28 }) })
  .map(({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
// Up to 100 hours: 0 to 359999 seconds, so times past 24:00:00 are common.
const seconds = fc.oneof(fc.integer({ min: 0, max: 359999 }), fc.integer({ min: 86400, max: 100000 }));

const calendarShape = fc.constantFrom('weekly-only', 'dates-only', 'both');

const timetable: fc.Arbitrary<Timetable> = fc
  .record({
    stopIds: fc.uniqueArray(id, { minLength: 0, maxLength: 4 }),
    routeIds: fc.uniqueArray(id, { minLength: 0, maxLength: 3 }),
    tripIds: fc.uniqueArray(id, { minLength: 0, maxLength: 4 }),
    serviceIds: fc.uniqueArray(id, { minLength: 1, maxLength: 3 }),
    shape: calendarShape,
    feedVersion: fc.option(text, { nil: null }),
  })
  .chain(({ stopIds, routeIds, tripIds, serviceIds, shape, feedVersion }) => {
    const stops = fc.tuple(...stopIds.map((sid) => fc.record({ id: fc.constant(sid), name: text, lat: coord(-90, 90), lon: coord(-180, 180) })));
    const routes = fc.tuple(...routeIds.map((rid) => fc.record({ id: fc.constant(rid), label: text })));
    const trips = fc.tuple(
      ...tripIds.map((tid) =>
        fc.record({
          id: fc.constant(tid),
          routeId: id,
          serviceId: fc.constantFrom(...serviceIds),
          headsign: fc.option(text, { nil: null }),
          times: fc.uniqueArray(fc.integer({ min: 1, max: 60 }), { minLength: 1, maxLength: 4 }),
          stopRefs: fc.array(id, { minLength: 4, maxLength: 4 }),
          secs: fc.array(fc.tuple(seconds, seconds), { minLength: 4, maxLength: 4 }),
        }),
      ),
    );
    const weekly = fc.tuple(
      ...serviceIds.map((sid) =>
        fc.record({
          sid: fc.constant(sid),
          weekdays: fc.array(fc.boolean(), { minLength: 7, maxLength: 7 }),
          startDate: day,
          endDate: day,
        }),
      ),
    );
    const exceptions = fc.array(fc.tuple(fc.constantFrom(...serviceIds), day, fc.boolean()), { minLength: shape === 'weekly-only' ? 0 : 1, maxLength: 5 });
    return fc.tuple(stops, routes, trips, weekly, exceptions).map(([s, r, t, w, ex]): Timetable => {
      const calendar: Timetable['calendar'] = { weekly: new Map(), added: new Map(), removed: new Map() };
      if (shape !== 'dates-only') for (const rule of w) calendar.weekly.set(rule.sid, { weekdays: rule.weekdays, startDate: rule.startDate, endDate: rule.endDate });
      if (shape !== 'weekly-only') {
        for (const [sid, date, isAdd] of ex) {
          const target = isAdd ? calendar.added : calendar.removed;
          const set = target.get(sid);
          if (set === undefined) target.set(sid, new Set([date]));
          else set.add(date);
        }
      }
      const stopTimesByTrip = new Map<string, StopTime[]>();
      for (const trip of t) {
        const list: StopTime[] = trip.times
          .slice()
          .sort((a, b) => a - b)
          .map((sequence, i) => ({
            tripId: trip.id,
            stopId: trip.stopRefs[i],
            sequence,
            arrivalSeconds: trip.secs[i][0],
            departureSeconds: trip.secs[i][1],
          }));
        stopTimesByTrip.set(trip.id, list);
      }
      return {
        stops: new Map<string, Stop>(s.map((x) => [x.id, x])),
        routes: new Map<string, Route>(r.map((x) => [x.id, x])),
        trips: new Map<string, GtfsTrip>(t.map((x) => [x.id, { id: x.id, routeId: x.routeId, serviceId: x.serviceId, headsign: x.headsign }])),
        stopTimesByTrip,
        calendar,
        feedVersion,
      };
    });
  });

describe('bus-reach Property 17: GTFS round trip', () => {
  it('bus-reach Property 17: writeGtfsEntries then readTimetable gives an equivalent Timetable', () => {
    fc.assert(
      fc.property(timetable, (tt) => {
        expect(readTimetable(writeGtfsEntries(tt))).toEqual(tt);
      }),
      { numRuns: 200 },
    );
  });

  it('bus-reach Property 17: through writeZip and readZipEntries, stored and deflated, the Timetable is equivalent', () => {
    fc.assert(
      fc.property(timetable, fc.constantFrom('stored', 'deflate'), (tt, method) => {
        const zip = writeZip(writeGtfsEntries(tt), { method });
        expect(readTimetable(readZipEntries(zip))).toEqual(tt);
      }),
      { numRuns: 200 },
    );
  });
});

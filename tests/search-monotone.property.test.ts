// Feature: bus-reach, Property 1: Adding a bus never makes any arrival later (monotonicity)
// Validates: Requirements 5.1, 5.7
// Made-up timetables only. A bus (one more trip, over old and new stops, at any times) is added to a generated scenario;
// the Earliest_Arrival at the scenario's Destination, and at the position of every stop, must be no later than before.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { findEarliestArrival } from '../src/timetable/search.js';
import type { Timetable, Stop, StopTime } from '../src/timetable/read-timetable.js';
import type { Position } from '../src/distance/great-circle.js';
import { arbScenario, east, type Scenario } from './timetable-generators.js';

interface AddedBus {
  scenario: Scenario;
  withBus: Timetable;
}

const arbAddedBus: fc.Arbitrary<AddedBus> = arbScenario.chain((sc) =>
  fc
    .tuple(
      // up to three new stops, east of the start or east of the destination
      fc.array(
        fc.oneof(
          fc.integer({ min: 0, max: 6000 }).map((m) => east(sc.start, m)),
          fc.integer({ min: 0, max: 1200 }).map((m) => east(sc.destination, m)),
        ),
        { minLength: 0, maxLength: 3 },
      ),
      fc.integer({ min: 0, max: 5000 }), // first departure, seconds after the Start_Time
      fc.array(fc.integer({ min: 0, max: 1500 }), { minLength: 4, maxLength: 4 }), // ride times between calls
      fc.array(fc.integer({ min: 0, max: 120 }), { minLength: 4, maxLength: 4 }), // dwell at each call
      fc.integer({ min: 2, max: 4 }),
      fc.boolean(), // starts before the Start_Time (a bus already running)
    )
    .chain(([newPoints, offset, hops, dwells, callCount, early]) => {
      const existing = [...sc.timetable.stops.values()];
      const added: Stop[] = newPoints.map((p: Position, i) => ({ id: `X${i}`, name: `Made-up New Stop ${i}`, lat: p.lat, lon: p.lon }));
      const all = [...existing, ...added];
      return fc
        .uniqueArray(fc.integer({ min: 0, max: Math.max(0, all.length - 1) }), { minLength: Math.min(2, all.length), maxLength: Math.min(callCount, all.length) })
        .map((picks): AddedBus => {
          const stops = new Map(sc.timetable.stops);
          for (const s of added) stops.set(s.id, s);
          const trips = new Map(sc.timetable.trips);
          const stopTimesByTrip = new Map(sc.timetable.stopTimesByTrip);
          if (all.length >= 2 && picks.length >= 2) {
            let t = sc.startSeconds + (early ? -offset % 600 : offset);
            const times: StopTime[] = picks.map((idx, i) => {
              t += hops[i % hops.length]!;
              const arr = t;
              t += dwells[i % dwells.length]!;
              return { tripId: 'ADDED', stopId: all[idx]!.id, sequence: i + 1, arrivalSeconds: arr, departureSeconds: t };
            });
            trips.set('ADDED', { id: 'ADDED', routeId: 'R1', serviceId: 'SV1', headsign: null });
            stopTimesByTrip.set('ADDED', times);
          }
          return { scenario: sc, withBus: { ...sc.timetable, stops, trips, stopTimesByTrip } };
        });
    }),
);

describe('bus-reach Property 1: adding a bus never makes any arrival later', () => {
  it('the arrival at the Destination and at every stop position is no later with the bus added', () => {
    fc.assert(
      fc.property(arbAddedBus, ({ scenario: sc, withBus }) => {
        const targets: Position[] = [sc.destination, ...[...sc.timetable.stops.values()].map((s) => ({ lat: s.lat, lon: s.lon }))];
        for (const target of targets) {
          const before = findEarliestArrival(sc.timetable, sc.start, target, sc.day, sc.startSeconds);
          const after = findEarliestArrival(withBus, sc.start, target, sc.day, sc.startSeconds);
          expect(after.arrivalSeconds).toBeLessThanOrEqual(before.arrivalSeconds);
        }
      }),
      { numRuns: 1000 },
    );
  });
});

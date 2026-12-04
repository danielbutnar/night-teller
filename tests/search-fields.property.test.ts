// Feature: bus-reach, Property 7: Every Trip's fields come only from the Timetable, in the stated shape.
// Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6.
// Made-up Timetables only. The expected values are read from the generated Timetable and worked out here
// with arithmetic of the test's own, not taken from the search's output.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { findEarliestArrival, firstDepartureSeconds, tripMinutesSeconds, type Leg } from '../src/timetable/search.js';
import { arbScenario, metresBetween, type Scenario } from './timetable-generators.js';

// Walk_Time of Requirement 3.2, written again here: the Straight_Distance rounded to the millimetre,
// times 1.3, at 1.25 metres a second, rounded up, a millionth of a second over a whole second not counted.
function expectedWalkSeconds(metres: number): number {
  const mm = Math.round(metres * 1000) / 1000;
  return Math.max(0, Math.ceil((mm * 1.3) / 1.25 - 1e-6));
}

function problems(sc: Scenario): string[] {
  const t = sc.timetable;
  const journey = findEarliestArrival(t, sc.start, sc.destination, sc.day, sc.startSeconds);
  const out: string[] = [];
  const position = (id: string | null, fallback: { lat: number; lon: number }) => (id === null ? fallback : t.stops.get(id)!);

  let clock = sc.startSeconds; // the end of the Leg before, or the Start_Time for the first Leg
  for (const [i, leg] of journey.legs.entries() as IterableIterator<[number, Leg]>) {
    if (leg.kind === 'walk') {
      // 4.5: a walk starts where the Leg before ended, with no gap, and lasts its Walk_Time.
      if (leg.startSeconds !== clock) out.push(`leg ${i}: walk starts at ${leg.startSeconds}, expected ${clock}`);
      const from = position(leg.fromStopId, sc.start);
      const to = position(leg.toStopId, sc.destination);
      const want = leg.startSeconds + expectedWalkSeconds(metresBetween(from, to));
      if (leg.endSeconds !== want) out.push(`leg ${i}: walk ends at ${leg.endSeconds}, expected ${want}`);
    } else {
      const trip = t.trips.get(leg.tripId);
      const times = t.stopTimesByTrip.get(leg.tripId) ?? [];
      if (trip === undefined) {
        out.push(`leg ${i}: trip ${leg.tripId} is not in the Timetable`);
        continue;
      }
      const boardAt = times.findIndex((st) => st.stopId === leg.boardingStopId && st.departureSeconds === leg.departureSeconds);
      const alightAt = times.findIndex((st, k) => k > boardAt && st.stopId === leg.alightingStopId && st.arrivalSeconds === leg.arrivalSeconds);
      // 4.1, 4.5: a Ride's times are the Timetable's, and the boarding comes before the alighting.
      if (boardAt < 0) out.push(`leg ${i}: no stop time of the trip departs ${leg.boardingStopId} at ${leg.departureSeconds}`);
      if (boardAt >= 0 && alightAt < 0) out.push(`leg ${i}: no later stop time of the trip arrives ${leg.alightingStopId} at ${leg.arrivalSeconds}`);
      // 4.4: stops are given by the Timetable's own names.
      if (leg.boardingStopName !== t.stops.get(leg.boardingStopId)?.name) out.push(`leg ${i}: boarding stop name`);
      if (leg.alightingStopName !== t.stops.get(leg.alightingStopId)?.name) out.push(`leg ${i}: alighting stop name`);
      // 4.1: the Route_Label is the Timetable's.
      if (leg.routeLabel !== t.routes.get(trip.routeId)?.label) out.push(`leg ${i}: route label ${leg.routeLabel}`);
      // 4.6: the Headsign is the trip's, null where it gives none.
      if (leg.headsign !== trip.headsign) out.push(`leg ${i}: headsign ${String(leg.headsign)}`);
      // 4.5: a wait occurs only before the boarding of a Ride, never negative.
      if (leg.departureSeconds < clock) out.push(`leg ${i}: ride departs at ${leg.departureSeconds}, before ${clock}`);
    }
    clock = leg.kind === 'walk' ? leg.endSeconds : leg.arrivalSeconds;
  }

  // 4.5: the Arrival is the end of the last Leg.
  if (journey.legs.length === 0) out.push('no legs');
  else if (journey.arrivalSeconds !== clock) out.push(`arrival ${journey.arrivalSeconds}, last leg ends ${clock}`);

  // 4.2, 4.3: the First_Departure is the first Ride's departure, and none for a Journey without a Ride.
  const firstRide = journey.legs.find((l) => l.kind === 'ride');
  const expectedFirst = firstRide?.kind === 'ride' ? firstRide.departureSeconds : null;
  if (firstDepartureSeconds(journey) !== expectedFirst) out.push(`first departure ${String(firstDepartureSeconds(journey))}, expected ${String(expectedFirst)}`);
  return out;
}

describe('bus-reach Property 7: every Trip field comes only from the Timetable, in the stated shape', () => {
  it('bus-reach Property 7: legs, names, times, route labels, headsigns and the First_Departure agree with the Timetable', () => {
    fc.assert(
      fc.property(arbScenario, (sc) => {
        expect(problems(sc)).toEqual([]);
      }),
      { numRuns: 300 },
    );
  });
});

// Feature: bus-reach, Property 8: Trip_Minutes is the time from the Start_Time to the Arrival, in whole seconds.
// Validates: Requirements 4.7.
// The expected value is the end of the last Leg minus the Start_Time, read from the Legs and not from the Journey's own Arrival.
describe('bus-reach Property 8: Trip_Minutes is the time from the Start_Time to the Arrival, in whole seconds', () => {
  it('bus-reach Property 8: tripMinutesSeconds is the last Leg end minus the Start_Time, a whole number of seconds, never negative', () => {
    fc.assert(
      fc.property(arbScenario, (sc) => {
        const journey = findEarliestArrival(sc.timetable, sc.start, sc.destination, sc.day, sc.startSeconds);
        const last = journey.legs[journey.legs.length - 1]!;
        const lastEnd = last.kind === 'walk' ? last.endSeconds : last.arrivalSeconds;
        const got = tripMinutesSeconds(journey, sc.startSeconds);
        expect(got).toBe(lastEnd - sc.startSeconds);
        expect(Number.isInteger(got)).toBe(true);
        expect(got).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 300 },
    );
  });
});

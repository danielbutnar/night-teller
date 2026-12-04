// Made-up timetables only. The search's public result is a Journey to one Destination, so "the earliest arrival at
// every stop" is compared by making each stop in turn the Destination, as well as the scenario's own Destination.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { findEarliestArrival } from '../src/timetable/search.js';
import { referenceEarliestArrivals } from './reference-calculator.js';
import { arbScenario, arbExactWorkedCase, arbWorkedCaseShape, arbStopAtStartLimit, arbStopAtChangeLimit, arbDestinationAtLastWalkLimit, arbRiderAtDeparture, arbPastMidnight, arbCalendarShape, type Scenario } from './timetable-generators.js';

function mismatch(sc: Scenario): string | null {
  const targets = [{ label: 'destination', pos: sc.destination }, ...[...sc.timetable.stops.values()].map((s) => ({ label: `stop ${s.id}`, pos: { lat: s.lat, lon: s.lon } }))];
  for (const t of targets) {
    const ref = referenceEarliestArrivals(sc.timetable, sc.day, sc.start, sc.startSeconds, t.pos);
    const got = findEarliestArrival(sc.timetable, sc.start, t.pos, sc.day, sc.startSeconds);
    if (got.arrivalSeconds !== ref.atDestination) return `${t.label}: search ${got.arrivalSeconds}, reference ${ref.atDestination}`;
  }
  return null;
}

describe('bus-reach Property 3: the Reference_Calculator gives the same earliest arrival at every stop as the search', () => {
  // Feature: bus-reach, Property 3: A second calculator gives the same earliest arrival at every stop (model)
  // **Validates: Requirements 3.11, 5.3, 5.7, 3.1, 3.2, 3.3, 3.4, 3.5, 3.8**
  it('bus-reach Property 3: any made-up scenario, 1,000 cases', () => {
    fc.assert(fc.property(arbScenario, (sc) => { expect(mismatch(sc)).toBeNull(); }), { numRuns: 1000 });
  });

  it('bus-reach Property 3: the Worked_Case shape and each boundary shape, 1,000 cases each group', () => {
    const shapes = fc.oneof(arbExactWorkedCase, arbWorkedCaseShape, arbStopAtStartLimit, arbStopAtChangeLimit, arbDestinationAtLastWalkLimit, arbRiderAtDeparture, arbPastMidnight, arbCalendarShape);
    fc.assert(fc.property(shapes, (sc) => { expect(mismatch(sc)).toBeNull(); }), { numRuns: 1000 });
  });
});

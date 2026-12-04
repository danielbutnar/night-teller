// Feature: bus-reach, Property 4: A walk is never slower than the answer.
// Validates: Requirements 5.4, 5.5, 3.7 (and 5.7: at least 1,000 cases from the generators of task 6.1).
// The Arrival is no later than the Walking_Journey's. When the Walking_Journey is no later than every other Journey
// the search finds, the Walking_Journey is what is returned. Made-up Timetables only.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { findEarliestArrival } from '../src/timetable/search.js';
import { arbScenario, metresBetween, walkSecondsOf } from './timetable-generators.js';

describe('findEarliestArrival: a walk is never slower than the answer', () => {
  it('bus-reach Property 4: the Arrival is no later than the Walking_Journey, and a Walking_Journey that no Ride beats is the Journey returned', () => {
    fc.assert(
      fc.property(arbScenario, (sc) => {
        const { timetable, start, destination, day, startSeconds } = sc;
        // The Walking_Journey: the same search over the same stops with no trip, so no Ride can board.
        const walking = findEarliestArrival(
          { ...timetable, trips: new Map(), stopTimesByTrip: new Map() },
          start,
          destination,
          day,
          startSeconds,
        );
        const journey = findEarliestArrival(timetable, start, destination, day, startSeconds);

        // Requirement 3.7: the Walking_Journey is one walk from the start to the Destination.
        expect(walking.legs).toHaveLength(1);
        expect(walking.legs[0]!.kind).toBe('walk');
        // Its time is the walk's, within a second of the plain arithmetic (the search rounds distance to the millimetre).
        expect(Math.abs(walking.arrivalSeconds - (startSeconds + walkSecondsOf(start, destination)))).toBeLessThanOrEqual(1);
        expect(metresBetween(start, destination)).toBeGreaterThanOrEqual(0);

        // Requirement 5.4: never later than walking.
        expect(journey.arrivalSeconds).toBeLessThanOrEqual(walking.arrivalSeconds);

        const hasRide = journey.legs.some((leg) => leg.kind === 'ride');
        if (hasRide) {
          // Requirement 5.5: a Journey with a Ride is returned only when it is strictly earlier than walking.
          expect(journey.arrivalSeconds).toBeLessThan(walking.arrivalSeconds);
        } else {
          // Requirement 5.5: otherwise the Walking_Journey is returned.
          expect(journey).toEqual(walking);
        }
      }),
      { numRuns: 1000 },
    );
  });
});

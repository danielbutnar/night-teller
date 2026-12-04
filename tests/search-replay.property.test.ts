// Feature: bus-reach, Property 2: Every journey the search returns replays against the timetable.
// Validates: Requirements 5.2, 3.6, 3.9, 3.10 (and 5.7: 1,000 cases from the generators of task 6.1).
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { findEarliestArrival, type Journey } from '../src/timetable/search.js';
import { arbScenario, arbExactWorkedCase } from './timetable-generators.js';
import { replay } from './replay.js';

describe('bus-reach Property 2: every journey the search returns replays against the timetable', () => {
  it('replays every journey, and refuses a made-up journey that does not replay', () => {
    fc.assert(
      fc.property(arbScenario, (sc) => {
        const journey = findEarliestArrival(sc.timetable, sc.start, sc.destination, sc.day, sc.startSeconds);
        expect(replay(sc.timetable, sc.day, journey)).toEqual([]);

        // Made-up journey that fails: the first ride, if any, is given an arrival one second off its trip's time.
        const i = journey.legs.findIndex((l) => l.kind === 'ride');
        if (i >= 0) {
          const bad: Journey = {
            ...journey,
            legs: journey.legs.map((l, k) => (k === i && l.kind === 'ride' ? { ...l, arrivalSeconds: l.arrivalSeconds + 1 } : l)),
          };
          expect(replay(sc.timetable, sc.day, bad).length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 1000 },
    );
  });

  it('bus-reach Property 2: a made-up journey on a trip that is not in the timetable, and one that boards before the leg before ends, are refused', () => {
    const sc = fc.sample(arbExactWorkedCase, 1)[0]!;
    const good = findEarliestArrival(sc.timetable, sc.start, sc.destination, sc.day, sc.startSeconds);
    expect(replay(sc.timetable, sc.day, good)).toEqual([]);
    expect(good.legs.some((l) => l.kind === 'ride')).toBe(true);

    const unknownTrip: Journey = {
      ...good,
      legs: good.legs.map((l) => (l.kind === 'ride' ? { ...l, tripId: 'NO-SUCH-TRIP' } : l)),
    };
    expect(replay(sc.timetable, sc.day, unknownTrip).length).toBeGreaterThan(0);

    const early: Journey = {
      ...good,
      legs: good.legs.map((l, k) => (k === 1 && l.kind === 'ride' ? { ...l, departureSeconds: 0 } : l)),
    };
    expect(replay(sc.timetable, sc.day, early).length).toBeGreaterThan(0);

    const wrongDay = replay(sc.timetable, '2025-01-01', good);
    expect(wrongDay.length).toBeGreaterThan(0);
  });
});

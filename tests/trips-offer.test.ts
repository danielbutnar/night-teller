// Example tests of the offer rules of the Page (bus-reach Requirements 7.5 to 7.12, 7.16 to 7.18). Made-up values only.
// Written to fail first: Mode, CHOSEN_MINUTES_OPTIONS and offerBranches are not in src/page/trips.ts
// until task 9.2. Changed 4 December 2026 by the spec designed-screen (Requirement 22): the minutes are 15, 30 and 45, and
// `smallestMinutes` and its test are removed with the Smallest_Minutes sentence, which the Headline replaces.
// Unit of tripMinutes: the Glossary says Trip_Minutes is "held in seconds and shown in minutes rounded up", and
// Requirement 7.5 compares "in seconds". So a TripView's tripMinutes holds whole seconds here, whatever its name.
// Expected values below are worked out by hand from the made-up seconds, never taken from the code's output.
import { describe, expect, it } from 'vitest';
import {
  CHOSEN_MINUTES_OPTIONS,
  offerBranches,
  type BranchTrips,
  type TripView,
} from '../src/page/trips.js';

function rideTrip(seconds: number): TripView {
  return {
    legs: [
      {
        kind: 'ride',
        boardingStopName: 'Made Up Stop One',
        alightingStopName: 'Made Up Stop Two',
        boardingPosition: { lat: 36.1, lon: -115.2 },
        alightingPosition: { lat: 36.12, lon: -115.18 },
        departureIso: '10:05:00',
        arrivalIso: '10:20:00',
        routeLabel: '9 Made Up Line',
        headsign: null,
      },
    ],
    tripMinutes: seconds,
    firstDeparture: '10:05:00',
  };
}

function walkTrip(seconds: number): TripView {
  return { legs: [{ kind: 'walk', startIso: '10:00:00', endIso: '10:15:00' }], tripMinutes: seconds, firstDeparture: null };
}

// Exactly 15, 30 and 45 minutes, and one second more than each (changed 4 December 2026 by the spec designed-screen).
const BUS_SECONDS = [900, 901, 1800, 1801, 2700, 2701];
// Reversed, so that the two Modes give different answers for the same cert.
const WALK_SECONDS = [...BUS_SECONDS].reverse();

// Certs 1 to 6: a bus Trip and a Walking_Journey each. Cert 9: the Trip is the Walking_Journey (900 s).
// Cert 10: a bus Trip of 900 s, not in reach in the tests that name the reach.
const BRANCHES: BranchTrips[] = [
  ...BUS_SECONDS.map((s, i) => ({ cert: i + 1, trip: rideTrip(s), walkingJourney: walkTrip(WALK_SECONDS[i]) })),
  { cert: 9, trip: walkTrip(900), walkingJourney: walkTrip(900) },
  { cert: 10, trip: rideTrip(900), walkingJourney: walkTrip(3000) },
];

const ALL_SIX = [1, 2, 3, 4, 5, 6];

// Worked out by hand: the certs whose seconds are no more than minutes * 60.
const BUS_EXPECTED: Record<number, number[]> = { 15: [1], 30: [1, 2, 3], 45: [1, 2, 3, 4, 5] };
const FOOT_EXPECTED: Record<number, number[]> = { 15: [6], 30: [4, 5, 6], 45: [2, 3, 4, 5, 6] };

function certsOf(result: { offered: { cert: number }[] }): number[] {
  return result.offered.map((o) => o.cert).sort((a, b) => a - b);
}

describe('the offer rules of the Page', () => {
  it('bus-reach Req 7.5, 7.16: by bus offers only Branches within the Chosen_Minutes, compared in seconds', () => {
    expect([...CHOSEN_MINUTES_OPTIONS]).toEqual([15, 30, 45]);
    for (const minutes of CHOSEN_MINUTES_OPTIONS) {
      const result = offerBranches(BRANCHES, ALL_SIX, 'bus', minutes);
      expect(certsOf(result)).toEqual(BUS_EXPECTED[minutes]);
    }
  });

  it('bus-reach Req 7.6, 7.16: on foot offers only Branches whose Walking_Journey is within the Chosen_Minutes', () => {
    for (const minutes of CHOSEN_MINUTES_OPTIONS) {
      const result = offerBranches(BRANCHES, ALL_SIX, 'foot', minutes);
      expect(certsOf(result)).toEqual(FOOT_EXPECTED[minutes]);
    }
  });

  it('bus-reach Req 7.7: a Branch whose Trip is the Walking_Journey is offered as a walk, with no First_Departure, by bus', () => {
    const result = offerBranches(BRANCHES, [9, 10], 'bus', 30);
    expect(certsOf(result)).toEqual([9, 10]);
    const walk = result.offered.find((o) => o.cert === 9)!;
    const ride = result.offered.find((o) => o.cert === 10)!;
    expect(walk.isWalkOffer).toBe(true);
    expect(walk.trip.firstDeparture).toBeNull();
    expect(ride.isWalkOffer).toBe(false);
    expect(ride.trip.firstDeparture).toBe('10:05:00');
  });

  it('bus-reach Req 7.10, 7.12, 7.17, 7.18: counts of accounts in reach, within the minutes and with no Trip; a Branch with no Trip is never counted within the minutes; a Reach_Box value above the Reach of the Trips_Record counts the accounts beyond it only as having no Trip; one at or below it counts none', () => {
    // Reach_Box at or below the Reach of the Trips_Record: every account in reach has its Trip. Cert 10 is not in reach.
    const atOrBelow = [1, 2, 3, 4, 5, 6, 9];
    // Reach_Box above it: certs 11 and 12 are beyond the Trips_Record's Reach and have no entry in the file.
    const above = [...atOrBelow, 11, 12];

    // By bus, 30 minutes: certs 1 to 3 (hand-derived above) and cert 9 (900 s) are within.
    const busBelow = offerBranches(BRANCHES, atOrBelow, 'bus', 30);
    expect(busBelow.accountsInReach).toBe(7);
    expect(busBelow.withinMinutes).toBe(4);
    expect(busBelow.noTripComputed).toBe(0);
    expect(busBelow.offered).toHaveLength(4);
    expect(certsOf(busBelow)).not.toContain(10);

    const busAbove = offerBranches(BRANCHES, above, 'bus', 30);
    expect(busAbove.accountsInReach).toBe(9);
    expect(busAbove.withinMinutes).toBe(4);
    expect(busAbove.noTripComputed).toBe(2);
    expect(certsOf(busAbove)).toEqual([1, 2, 3, 9]);

    // On foot, 30 minutes: certs 4 to 6 (hand-derived above) and cert 9 (900 s).
    const footAbove = offerBranches(BRANCHES, above, 'foot', 30);
    expect(footAbove.accountsInReach).toBe(9);
    expect(footAbove.withinMinutes).toBe(4);
    expect(footAbove.noTripComputed).toBe(2);
    expect(certsOf(footAbove)).toEqual([4, 5, 6, 9]);

    // Nothing within the minutes: a Branch with no Trip is not counted within, and is counted as having no Trip.
    const none = offerBranches(BRANCHES, [11], 'bus', 45);
    expect(none.accountsInReach).toBe(1);
    expect(none.withinMinutes).toBe(0);
    expect(none.noTripComputed).toBe(1);
    expect(none.offered).toEqual([]);

    // A Trip of the file for a cert that is not in reach is not offered and not counted.
    const empty = offerBranches(BRANCHES, [], 'bus', 45);
    expect(empty).toEqual({ offered: [], accountsInReach: 0, withinMinutes: 0, noTripComputed: 0 });
  });
});

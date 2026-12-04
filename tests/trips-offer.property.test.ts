// Feature: bus-reach, Property 11: The Page offers exactly the branches whose chosen-Mode Trip fits the chosen minutes,
// correctly counted.
// Validates: Requirements 7.4, 7.5, 7.6, 7.7, 7.10, 7.12, 7.18 (7.11 removed with the Smallest_Minutes sentence, 4 December 2026,
// designed-screen Requirement 22).
// Expected values are worked out in this file from the generated input, never by calling offerBranches.
// tripMinutes holds whole seconds (Glossary). certsInReach is generated unique.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  CHOSEN_MINUTES_OPTIONS,
  offerBranches,
  type BranchTrips,
  type LegView,
  type Mode,
  type TripView,
} from '../src/page/trips.js';

const walkLeg: LegView = { kind: 'walk', startIso: '10:00:00', endIso: '10:10:00' };
const rideLeg: LegView = {
  kind: 'ride',
  boardingStopName: 'Made Up Stop One',
  alightingStopName: 'Made Up Stop Two',
  boardingPosition: { lat: 36.1, lon: -115.2 },
  alightingPosition: { lat: 36.12, lon: -115.18 },
  departureIso: '10:05:00',
  arrivalIso: '10:20:00',
  routeLabel: '9 Made Up Line',
  headsign: null,
};

// Seconds clustered on the 15/30/45-minute boundaries (exactly on, one under, one over), or anywhere up to an hour.
const secondsArb = fc.oneof(
  fc
    .tuple(fc.constantFrom(...CHOSEN_MINUTES_OPTIONS), fc.constantFrom(-60, -1, 0, 1, 2, 59, 60))
    .map(([m, d]) => m * 60 + d),
  fc.integer({ min: 1, max: 3600 }),
);

const tripArb: fc.Arbitrary<TripView> = fc
  .tuple(
    secondsArb,
    fc.constantFrom<LegView[]>([walkLeg], [rideLeg], [walkLeg, rideLeg, walkLeg], [rideLeg, walkLeg]),
  )
  .map(([seconds, legs]) => ({ legs, tripMinutes: seconds, firstDeparture: legs.some((l) => l.kind === 'ride') ? '10:05:00' : null }));

const caseArb = fc
  .tuple(
    fc.uniqueArray(fc.integer({ min: 1, max: 14 }), { maxLength: 14 }), // certs with an entry (some not in reach)
    fc.uniqueArray(fc.integer({ min: 1, max: 14 }), { maxLength: 14 }), // certs in reach, some without an entry
  )
  .chain(([entryCerts, certsInReach]) =>
    fc
      .tuple(
        fc.array(fc.tuple(tripArb, tripArb), { minLength: entryCerts.length, maxLength: entryCerts.length }),
        fc.constantFrom<Mode>('bus', 'foot'),
        fc.constantFrom(...CHOSEN_MINUTES_OPTIONS),
      )
      .map(([trips, mode, minutes]) => ({
        branchTrips: entryCerts.map((cert, i): BranchTrips => ({ cert, trip: trips[i][0], walkingJourney: trips[i][1] })),
        certsInReach,
        mode,
        minutes,
      })),
  );

describe('the offer rules of the Page, on generated input', () => {
  it('bus-reach Property 11: offers exactly the branches whose chosen-Mode Trip fits the chosen minutes, correctly counted', () => {
    fc.assert(
      fc.property(caseArb, ({ branchTrips, certsInReach, mode, minutes }) => {
        const chosen = (e: BranchTrips): TripView => (mode === 'foot' ? e.walkingJourney : e.trip);
        const expectedOffered: { cert: number; isWalkOffer: boolean }[] = [];
        let noTrip = 0;
        const secondsInReach: number[] = [];
        for (const cert of certsInReach) {
          const entry = branchTrips.find((e) => e.cert === cert);
          if (entry === undefined) {
            noTrip += 1;
            continue;
          }
          const t = chosen(entry);
          secondsInReach.push(t.tripMinutes);
          if (t.tripMinutes <= minutes * 60) {
            expectedOffered.push({ cert, isWalkOffer: mode === 'bus' && !t.legs.some((l) => l.kind === 'ride') });
          }
        }

        const result = offerBranches(branchTrips, certsInReach, mode, minutes);
        const byCert = (a: { cert: number }, b: { cert: number }) => a.cert - b.cert;
        expect(result.offered.map((o) => ({ cert: o.cert, isWalkOffer: o.isWalkOffer })).sort(byCert)).toEqual(
          expectedOffered.sort(byCert),
        );
        for (const o of result.offered) {
          const entry = branchTrips.find((e) => e.cert === o.cert)!;
          expect(o.trip).toBe(chosen(entry));
        }
        expect(result.accountsInReach).toBe(certsInReach.length);
        expect(result.withinMinutes).toBe(expectedOffered.length);
        expect(result.noTripComputed).toBe(noTrip);
        expect(result.withinMinutes + result.noTripComputed).toBeLessThanOrEqual(result.accountsInReach);
      }),
      { numRuns: 300 },
    );
  });
});

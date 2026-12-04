// Example tests of the screen model's rows, Headline and No_Trip_Line (designed-screen Requirements 3 and 4.8).
// Made-up accounts and made-up BranchTrips. Every expected value is worked out here, never read from the code's output.
import { describe, expect, it } from 'vitest';
import type { BranchTrips, TripView } from '../src/page/trips.js';
import { classifyRows, headline, noTripLine, reachCounts, type RowRef } from '../src/page/screen-model.js';

const POS = { lat: 36.1, lon: -115.2 };

// A trip of the given whole seconds. With a ride it holds one ride leg; without, one walk leg.
function trip(seconds: number, withRide: boolean): TripView {
  return withRide
    ? {
        legs: [
          { kind: 'walk', startIso: '10:00:00', endIso: '10:05:00' },
          {
            kind: 'ride',
            boardingStopName: 'Made Up Stop One',
            alightingStopName: 'Made Up Stop Two',
            boardingPosition: POS,
            alightingPosition: POS,
            departureIso: '10:10:00',
            arrivalIso: '10:20:00',
            routeLabel: '9 Made Up Line',
            headsign: null,
          },
        ],
        tripMinutes: seconds,
        firstDeparture: '10:10:00',
      }
    : { legs: [{ kind: 'walk', startIso: '10:00:00', endIso: '10:30:00' }], tripMinutes: seconds, firstDeparture: null };
}

const entry = (cert: number, busSeconds: number, walkSeconds: number, busHasRide = true): BranchTrips => ({
  cert,
  trip: trip(busSeconds, busHasRide),
  walkingJourney: trip(walkSeconds, false),
});

const row = (rowKey: number, cert: number): RowRef => ({ rowKey, cert });

describe('the Headline and the No_Trip_Line', () => {
  it('Req 3.1: the three forms of the Headline, with the count and the chosen limit filled in', () => {
    expect(headline(3, 30)).toBe('3 low-cost accounts at branches you can reach in 30 minutes');
    expect(headline(2, 15)).toBe('2 low-cost accounts at branches you can reach in 15 minutes');
    expect(headline(1, 45)).toBe('1 low-cost account at a branch you can reach in 45 minutes');
    expect(headline(0, 15)).toBe('No low-cost account at a branch you can reach in 15 minutes');
  });

  it('Req 3.2: the No_Trip_Line says `1 has no trip computed here.` for one and `2 have no trip computed here.` for two, and is absent for none', () => {
    expect(noTripLine(1)).toBe('1 has no trip computed here.');
    expect(noTripLine(2)).toBe('2 have no trip computed here.');
    expect(noTripLine(5)).toBe('5 have no trip computed here.');
    expect(noTripLine(0)).toBeNull();
  });
});

describe('classifyRows', () => {
  it('Req 3.3: a trip of exactly the limit in seconds is in reach, and one second more is out', () => {
    for (const limit of [15, 30, 45] as const) {
      const rows = [row(1, 101), row(2, 102), row(3, 103)];
      const trips = [entry(101, limit * 60 - 1, 99999), entry(102, limit * 60, 99999), entry(103, limit * 60 + 1, 99999)];
      const classes = classifyRows(rows, trips, 'bus', limit);
      expect(classes.map((c) => c.reach)).toEqual(['in', 'in', 'out']);
    }
    // On foot the Walking_Journey decides, not the bus trip.
    const trips = [entry(101, 60, 1800), entry(102, 60, 1801)];
    expect(classifyRows([row(1, 101), row(2, 102)], trips, 'foot', 30).map((c) => c.reach)).toEqual(['in', 'out']);
    expect(classifyRows([row(1, 101), row(2, 102)], trips, 'bus', 30).map((c) => c.reach)).toEqual(['in', 'in']);
  });

  it('Req 3.4: a row out of reach is in the list, grey, with its minutes struck through, and is not counted', () => {
    const classes = classifyRows([row(1, 101), row(2, 102)], [entry(101, 600, 9000), entry(102, 1801, 9000)], 'bus', 30);
    expect(classes).toHaveLength(2);
    expect(classes[1]).toMatchObject({ rowKey: 2, reach: 'out', minutes: 31, struckThrough: true, grey: true });
    expect(classes[0]).toMatchObject({ rowKey: 1, reach: 'in', minutes: 10, struckThrough: false, grey: false });
    expect(reachCounts(classes)).toEqual({ in: 1, out: 1, noTrip: 0 });
  });

  it('Req 3.5, 26.6: a row with no trip is neither in reach nor out of reach, shows an en dash and `no trip computed here`, and has no mark', () => {
    const classes = classifyRows([row(1, 101), row(2, 999)], [entry(101, 600, 9000)], 'bus', 30);
    expect(classes[1]).toMatchObject({
      rowKey: 2,
      reach: 'no-trip',
      minutes: null,
      minutesText: '\u2013',
      noTripText: 'no trip computed here',
      wayText: null,
      hasMark: false,
      struckThrough: false,
      grey: false,
    });
    expect(classes[0]!.hasMark).toBe(true);
    expect(reachCounts(classes)).toEqual({ in: 1, out: 0, noTrip: 1 });
  });

  it('Req 3.6: the minutes are whole minutes rounded up and the way is `on foot` or `by bus`', () => {
    const rows = [row(1, 101), row(2, 102), row(3, 103)];
    const trips = [entry(101, 1740, 9000), entry(102, 1741, 9000), entry(103, 61, 9000)];
    const classes = classifyRows(rows, trips, 'bus', 45);
    expect(classes.map((c) => c.minutes)).toEqual([29, 30, 2]);
    expect(classes.map((c) => c.minutesText)).toEqual(['29', '30', '2']);
    expect(classes.map((c) => c.wayText)).toEqual(['by bus', 'by bus', 'by bus']);
    const foot = classifyRows(rows, [entry(101, 1, 1740), entry(102, 1, 1741), entry(103, 1, 61)], 'foot', 45);
    expect(foot.map((c) => c.minutes)).toEqual([29, 30, 2]);
    expect(foot.map((c) => c.wayText)).toEqual(['on foot', 'on foot', 'on foot']);
  });

  it('Req 3.9: a row whose bus trip is the Walking_Journey shows `on foot`', () => {
    const classes = classifyRows([row(1, 101)], [entry(101, 900, 900, false)], 'bus', 30);
    expect(classes[0]).toMatchObject({ reach: 'in', wayText: 'on foot', isBusTrip: false });
    const withBus = classifyRows([row(1, 101)], [entry(101, 900, 2000, true)], 'bus', 30);
    expect(withBus[0]).toMatchObject({ wayText: 'by bus', isBusTrip: true });
    // In the foot way nothing is a bus trip.
    expect(classifyRows([row(1, 101)], [entry(101, 900, 900, true)], 'foot', 30)[0]!.isBusTrip).toBe(false);
  });

  it('Req 4.8, 4.10: with the Trips_File absent every row is a no-trip row and nothing is lit by a bus', () => {
    const classes = classifyRows([row(1, 101), row(2, 102)], null, 'bus', 30);
    expect(classes.map((c) => c.reach)).toEqual(['no-trip', 'no-trip']);
    expect(classes.every((c) => c.isBusTrip === false && c.hasMark === false && c.trip === null)).toBe(true);
    expect(reachCounts(classes)).toEqual({ in: 0, out: 0, noTrip: 2 });
  });

  it('Req 3.7: the rows keep the order they are given and each appears once, even when a cert repeats', () => {
    const classes = classifyRows([row(7, 101), row(3, 102), row(9, 101)], [entry(101, 600, 9000), entry(102, 600, 9000)], 'bus', 30);
    expect(classes.map((c) => c.rowKey)).toEqual([7, 3, 9]);
  });
});

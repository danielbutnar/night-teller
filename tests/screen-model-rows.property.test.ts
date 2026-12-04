// Feature: designed-screen, Property 15: Rows are conserved and keep their order.
// Validates: Requirements 3.3, 3.5, 3.7, 3.11, 3.14.
// The rows are the listed accounts in the Answer's order, each once; the counts in, out and no-trip add up to the number of
// rows; the Headline's number equals the count in (and the count `offerBranches` of bus-reach makes); a no-trip row is in
// neither of the first two; and the Headline's number does not change with the open row. Made-up values only.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { offerBranches, type BranchTrips, type TripView } from '../src/page/trips.js';
import { classifyRows, headline, noTripLine, reachCounts, type RowRef } from '../src/page/screen-model.js';
import { reduce, firstState } from '../src/page/screen-state.js';

const POS = { lat: 36.1, lon: -115.2 };
const tripOf = (seconds: number, ride: boolean): TripView => ({
  legs: ride
    ? [
        {
          kind: 'ride',
          boardingStopName: 'A',
          alightingStopName: 'B',
          boardingPosition: POS,
          alightingPosition: POS,
          departureIso: '10:00:00',
          arrivalIso: '10:10:00',
          routeLabel: '1',
          headsign: null,
        },
      ]
    : [{ kind: 'walk', startIso: '10:00:00', endIso: '10:10:00' }],
  tripMinutes: seconds,
  firstDeparture: ride ? '10:00:00' : null,
});

// Seconds exactly on and one over each limit, and any other.
const secondsArb = fc.oneof(
  fc.constantFrom(0, 1, 899, 900, 901, 1799, 1800, 1801, 2699, 2700, 2701),
  fc.integer({ min: 0, max: 6000 }),
);

// Awkward on purpose: no rows, one row, rows that repeat a cert, rows with no trip, a Trips_File that is absent.
const caseArb = fc.record({
  certs: fc.array(fc.integer({ min: 1, max: 6 }), { maxLength: 9 }),
  entries: fc.uniqueArray(
    fc.record({ cert: fc.integer({ min: 1, max: 6 }), bus: secondsArb, walk: secondsArb, ride: fc.boolean() }),
    { selector: (e) => e.cert, maxLength: 6 },
  ),
  absent: fc.boolean(),
  way: fc.constantFrom('foot' as const, 'bus' as const),
  limit: fc.constantFrom(15 as const, 30 as const, 45 as const),
});

function build(c: { certs: number[]; entries: Array<{ cert: number; bus: number; walk: number; ride: boolean }>; absent: boolean }) {
  const rows: RowRef[] = c.certs.map((cert, i) => ({ rowKey: 100 + i * 3, cert }));
  const trips: BranchTrips[] | null = c.absent
    ? null
    : c.entries.map((e) => ({ cert: e.cert, trip: tripOf(e.bus, e.ride), walkingJourney: tripOf(e.walk, false) }));
  return { rows, trips };
}

describe('Property 15: rows are conserved and keep their order', () => {
  it('Req 3.3, 3.5, 3.7, 3.11: the rows are the listed accounts in order, each once; the three counts add up; the Headline number is the count in; a no-trip row is in neither of the first two', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { rows, trips } = build(c);
        const classes = classifyRows(rows, trips, c.way, c.limit);
        expect(classes.map((x) => x.rowKey)).toEqual(rows.map((r) => r.rowKey));
        expect(classes.map((x) => x.cert)).toEqual(rows.map((r) => r.cert));
        const counts = reachCounts(classes);
        expect(counts.in + counts.out + counts.noTrip).toBe(rows.length);
        // The same count, made a second way: the offer rule of bus-reach over the certs that the rows hold.
        const certsInReach = rows.map((r) => r.cert);
        const offer = offerBranches(trips ?? [], certsInReach, c.way, c.limit);
        // `offerBranches` counts each cert once; the rows may repeat a cert, so compare by cert, not by row.
        const inCerts = new Set(classes.filter((x) => x.reach === 'in').map((x) => x.cert));
        expect(inCerts).toEqual(new Set(offer.offered.map((o) => o.cert)));
        // A row with no entry of its cert is no-trip, and only such a row.
        const known = new Set((trips ?? []).map((t) => t.cert));
        for (const x of classes) expect(x.reach === 'no-trip').toBe(!known.has(x.cert));
        // The Headline is written from the count in.
        const text = headline(counts.in, c.limit);
        expect(text.startsWith(counts.in === 0 ? 'No ' : String(counts.in))).toBe(true);
        expect(text.endsWith(`in ${c.limit} minutes`)).toBe(true);
        // The No_Trip_Line is present exactly when some row has no trip.
        expect(noTripLine(counts.noTrip) === null).toBe(counts.noTrip === 0);
      }),
      { numRuns: 300 },
    );
  });

  it("Req 3.14: the Headline's number is the same whichever row is open, and for any way and limit the state holds", () => {
    fc.assert(
      fc.property(caseArb, fc.nat(20), (c, pick) => {
        const { rows, trips } = build(c);
        let state = reduce(firstState(10), { type: 'new-answer', postcode: '89169', reachRaw: '10', rowKeys: rows.map((r) => r.rowKey) });
        state = reduce(reduce(state, { type: 'set-way', way: c.way }), { type: 'set-limit', minutes: c.limit });
        const before = reachCounts(classifyRows(rows, trips, state.way, state.limitMinutes)).in;
        if (rows.length > 0) state = reduce(state, { type: 'open-row', rowKey: rows[pick % rows.length]!.rowKey });
        const after = reachCounts(classifyRows(rows, trips, state.way, state.limitMinutes)).in;
        expect(after).toBe(before);
        expect(headline(after, state.limitMinutes)).toBe(headline(before, state.limitMinutes));
      }),
      { numRuns: 200 },
    );
  });

  it('Req 3.3: a trip in reach by the chosen way never has more seconds than the limit, and one out of reach always has more', () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { rows, trips } = build(c);
        for (const x of classifyRows(rows, trips, c.way, c.limit)) {
          if (x.reach === 'in') expect(x.seconds!).toBeLessThanOrEqual(c.limit * 60);
          if (x.reach === 'out') expect(x.seconds!).toBeGreaterThan(c.limit * 60);
          if (x.reach === 'no-trip') expect(x.seconds).toBeNull();
        }
      }),
      { numRuns: 200 },
    );
  });
});

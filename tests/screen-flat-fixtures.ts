// Made-up answers for the flat-map whole-answer test and the independence property (not a test).
// Kept apart from the existing helper files, which are never overwritten.
import type { ListedAccountView, SourceDatesView } from '../src/page/view-model.js';
import type { BranchTrips, TripView, TripsRecord } from '../src/page/trips.js';
import type { ScreenAnswer, ScreenRow } from '../src/page/screen-model.js';

export const RECORD: TripsRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null };
export const DATES: SourceDatesView = { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' };
export const ORIGIN = { lat: 36, lon: -115 };
export const FRAME = { scene: { width: 1440, height: 810 }, layout: 'overlay' as const, band: { left: 424, right: 988 } };

export function accountOf(n: number, read: boolean): ListedAccountView {
  const base: ListedAccountView = {
    bankName: { label: "the bank's name, from the bank's own website", text: `Made Up Bank ${n}` },
    accountName: { label: "the low-cost account's name", text: `Made Up Account ${n}` },
    branchAddress: { street: `${n} Made Up Street`, city: 'Madeupville', zip: '00001' },
    bankDistanceKm: `${n}.5`,
    terms: { unread: true, termsNotReadText: "terms not read; see the bank's page" },
    pageAddress: { label: "the address of the low-cost account's page", text: `made-up.example/${n}` },
    dateRead: { label: 'the date that page was read', text: '2026-11-20' },
  };
  if (!read) return base;
  return {
    ...base,
    terms: {
      unread: false,
      monthlyFee: { label: "monthly fee, as the bank's own website says", text: `fee ${n}` },
      feeWaivedHow: { label: "how the fee is waived, as the bank's own website says", text: `waived ${n}` },
      openingDeposit: { label: "opening deposit, as the bank's own website says", text: `deposit ${n}` },
      overdraftRule: { label: "overdraft rule, as the bank's own website says", text: `overdraft ${n}` },
      whoMayOpen: { label: "Who may open it, as the bank's page says", text: `who ${n}` },
      standards: { label: "Does the bank's page say this low-cost account meets the national account standards?", text: `standards ${n}` },
    },
  };
}

// Branches lie close to the start so that every row's foot is inside the picture.
export function screenRow(n: number, read: boolean): ScreenRow {
  return {
    rowKey: n,
    cert: 100 + n,
    account: accountOf(n, read),
    position: { lat: ORIGIN.lat + 0.003 * n, lon: ORIGIN.lon + 0.0015 * n },
  };
}

export function answerOf(rows: ScreenRow[]): ScreenAnswer {
  return { postcode: '89169', start: ORIGIN, rows, sourceDates: DATES, ruleText: 'made-up rule words' };
}

const stopA = { lat: 36.002, lon: -115.002 };
const stopB = { lat: 36.01, lon: -115.004 };

export const tripOf = (seconds: number): TripView => ({
  legs: [
    { kind: 'walk', startIso: '09:15:00', endIso: '09:20:00' },
    {
      kind: 'ride', boardingStopName: 'Stop A', alightingStopName: 'Stop B', boardingPosition: stopA, alightingPosition: stopB,
      departureIso: '09:30:00', arrivalIso: '09:52:00', routeLabel: '77 Made Up Line', headsign: null,
    },
    { kind: 'walk', startIso: '09:52:00', endIso: '09:54:00' },
  ],
  tripMinutes: seconds,
  firstDeparture: '09:30:00',
});

export const walkingOf = (seconds: number): TripView => ({
  legs: [{ kind: 'walk', startIso: '09:15:00', endIso: '10:05:20' }],
  tripMinutes: seconds,
  firstDeparture: null,
});

export const branchTrips = (rows: ScreenRow[], seconds: number[]): BranchTrips[] =>
  rows.flatMap((r, i) => (seconds[i] === undefined ? [] : [{ cert: r.cert, trip: tripOf(seconds[i]!), walkingJourney: walkingOf(90000) }]));

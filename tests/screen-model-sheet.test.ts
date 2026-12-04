// Example tests of the sheet model and the picture's input (designed-screen Requirements 4.5, 10.2, 12.2, 17, 26.6).
// Made-up values only. Expected values are worked out here, never read from the code's output.
import { describe, expect, it } from 'vitest';
import type { ListedAccountView, SourceDatesView } from '../src/page/view-model.js';
import type { BranchTrips, TripView, TripsRecord } from '../src/page/trips.js';
import {
  classifyRows,
  pictureInputFor,
  sheetModel,
  type ScreenAnswer,
  type ScreenRow,
} from '../src/page/screen-model.js';
import { firstState, reduce } from '../src/page/screen-state.js';

const NOT_ENDORSED = 'This app is not endorsed by, sponsored by or affiliated with any bank it names.';
const NOT_READ = "terms not read; see the bank's page";
const RECORD: TripsRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null };
const DATES: SourceDatesView = { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' };
const START = { lat: 36.0, lon: -115.0 };

const unreadAccount = (n: number): ListedAccountView => ({
  bankName: { label: "the bank's name, from the bank's own website", text: `Made Up Bank ${n}` },
  accountName: { label: "the low-cost account's name", text: `Made Up Account ${n}` },
  branchAddress: { street: `${n} Made Up Street`, city: 'Madeupville', zip: '00001' },
  bankDistanceKm: `${n}.5`,
  terms: { unread: true, termsNotReadText: NOT_READ },
  pageAddress: { label: "the address of the low-cost account's page", text: `made-up.example/${n}` },
  dateRead: { label: 'the date that page was read', text: '2026-11-20' },
});

const readAccount = (n: number): ListedAccountView => ({
  ...unreadAccount(n),
  terms: {
    unread: false,
    monthlyFee: { label: "monthly fee, as the bank's own website says", text: `fee ${n}` },
    feeWaivedHow: { label: "how the fee is waived, as the bank's own website says", text: `waived ${n}` },
    openingDeposit: { label: "opening deposit, as the bank's own website says", text: `deposit ${n}` },
    overdraftRule: { label: "overdraft rule, as the bank's own website says", text: `overdraft ${n}` },
    whoMayOpen: { label: "Who may open it, as the bank's page says", text: `who ${n}` },
    standards: { label: 'Does the bank\'s page say this low-cost account meets the national account standards?', text: `standards ${n}` },
  },
});

const A = { lat: 36.01, lon: -115.01 };
const B = { lat: 36.05, lon: -115.04 };
const C = { lat: 36.051, lon: -115.041 };
const D = { lat: 36.08, lon: -115.06 };

const BUS_TRIP: TripView = {
  legs: [
    { kind: 'walk', startIso: '09:15:00', endIso: '09:20:00' },
    {
      kind: 'ride', boardingStopName: 'Stop A', alightingStopName: 'Stop B', boardingPosition: A, alightingPosition: B,
      departureIso: '09:30:00', arrivalIso: '09:52:00', routeLabel: '77 Made Up Line', headsign: 'Toward Nowhere',
    },
    { kind: 'walk', startIso: '09:52:00', endIso: '09:54:00' },
    {
      kind: 'ride', boardingStopName: 'Stop C', alightingStopName: 'Stop D', boardingPosition: C, alightingPosition: D,
      departureIso: '09:58:00', arrivalIso: '10:10:00', routeLabel: '5', headsign: null,
    },
    { kind: 'walk', startIso: '10:10:00', endIso: '10:14:00' },
  ],
  tripMinutes: 59 * 60 + 30, // 3,570 s: 60 minutes rounded up
  firstDeparture: '09:30:00',
};
const WALK_TRIP: TripView = { legs: [{ kind: 'walk', startIso: '09:15:00', endIso: '10:05:20' }], tripMinutes: 3020, firstDeparture: null };

function rowOf(n: number, account: ListedAccountView): ScreenRow {
  return { rowKey: n, cert: 100 + n, account, position: { lat: 36.1 + n / 100, lon: -115.1 } };
}
function answerOf(rows: ScreenRow[]): ScreenAnswer {
  return { postcode: '89169', start: START, rows, sourceDates: DATES, ruleText: 'made-up rule words' };
}
const trips = (certs: number[], seconds: number): BranchTrips[] =>
  certs.map((cert) => ({ cert, trip: { ...BUS_TRIP, tripMinutes: seconds }, walkingJourney: { ...WALK_TRIP, tripMinutes: 90000 } }));

describe('the sheet model', () => {
  it('Req 17.2, 17.9: the sheet model holds, for a row, the cells the list shows character for character, the branch address, the open trip, the sources and their dates', () => {
    const answer = answerOf([rowOf(1, readAccount(1)), rowOf(2, unreadAccount(2))]);
    const classes = classifyRows(answer.rows, trips([101, 102], 1800), 'bus', 30);
    const sheet = sheetModel({ answer, classes, openRowKey: 1, record: RECORD, way: 'bus', limitMinutes: 30 });
    expect(sheet.rows.map((r) => r.rowKey)).toEqual([1, 2]);
    expect(sheet.rows[0]!.cells).toEqual([
      { label: "the bank's name, from the bank's own website", text: 'Made Up Bank 1' },
      { label: "the low-cost account's name", text: 'Made Up Account 1' },
      { label: "monthly fee, as the bank's own website says", text: 'fee 1' },
      { label: "how the fee is waived, as the bank's own website says", text: 'waived 1' },
      { label: "opening deposit, as the bank's own website says", text: 'deposit 1' },
      { label: "overdraft rule, as the bank's own website says", text: 'overdraft 1' },
      { label: "Who may open it, as the bank's page says", text: 'who 1' },
      { label: "Does the bank's page say this low-cost account meets the national account standards?", text: 'standards 1' },
      { label: "the address of the low-cost account's page", text: 'made-up.example/1' },
      { label: 'the date that page was read', text: '2026-11-20' },
    ]);
    expect(sheet.rows[0]!.branchAddressText).toBe('1 Made Up Street, Madeupville 00001');
    expect(sheet.rows[0]!.distanceText).toBe('Distance (km): 1.5');
    // The open trip is the open row's, with its steps.
    expect(sheet.openTrip).not.toBeNull();
    expect(sheet.openTrip!.rowKey).toBe(1);
    expect(sheet.openTrip!.trip.steps).toHaveLength(5);
    // The sources and the dates they were read.
    expect(sheet.smallPrint.sourceLines.join('\n')).toContain('2026-11-01');
    expect(sheet.smallPrint.sourceLines.join('\n')).toContain('2026-11-02');
    expect(sheet.smallPrint.sourceLines.join('\n')).toContain('2026-11-03');
    expect(sheet.smallPrint.sourceLines).toHaveLength(3);
    expect(sheet.ruleText).toBe('made-up rule words');
    expect(sheet.postcode).toBe('89169');
  });

  it("Req 17.5: an account whose page was not read says `terms not read; see the bank's page`", () => {
    const answer = answerOf([rowOf(1, readAccount(1)), rowOf(2, unreadAccount(2))]);
    const sheet = sheetModel({ answer, classes: classifyRows(answer.rows, null, 'bus', 30), openRowKey: null, record: null, way: 'bus', limitMinutes: 30 });
    expect(sheet.rows[1]!.termsNotRead).toBe(NOT_READ);
    expect(sheet.rows[1]!.cells.map((c) => c.label)).toEqual([
      "the bank's name, from the bank's own website",
      "the low-cost account's name",
      "the address of the low-cost account's page",
      'the date that page was read',
    ]);
    expect(sheet.rows[0]!.termsNotRead).toBeNull();
  });

  it('Req 17.4, 17.9: the sentence `This app is not endorsed by, sponsored by or affiliated with any bank it names.` appears once, for one row and for five', () => {
    for (const n of [1, 5]) {
      const rows = Array.from({ length: n }, (_, i) => rowOf(i + 1, i % 2 === 0 ? readAccount(i + 1) : unreadAccount(i + 1)));
      const answer = answerOf(rows);
      const classes = classifyRows(rows, trips(rows.map((r) => r.cert), 1800), 'bus', 30);
      const sheet = sheetModel({ answer, classes, openRowKey: 1, record: RECORD, way: 'bus', limitMinutes: 30 });
      expect(JSON.stringify(sheet).split(NOT_ENDORSED).length - 1, `${n} rows`).toBe(1);
      expect(sheet.smallPrint.notEndorsed).toBe(NOT_ENDORSED);
      expect(sheet.rows).toHaveLength(n);
    }
  });

  it('Req 4.5, 17.3: a sheet that shows a trip carries the Agency_Credit and the Day_And_Time, and one that shows none carries neither', () => {
    const rows = [rowOf(1, readAccount(1))];
    const answer = answerOf(rows);
    const withTrip = sheetModel({ answer, classes: classifyRows(rows, trips([101], 1800), 'bus', 30), openRowKey: 1, record: RECORD, way: 'bus', limitMinutes: 30 });
    expect(withTrip.smallPrint.trip).not.toBeNull();
    expect(withTrip.smallPrint.trip!.dayAndTime.text).toBe('Day and time: 2031-03-04 09:15');
    expect(withTrip.smallPrint.trip!.credit.name).toBe('Regional Transportation Commission of Southern Nevada (RTC)');
    expect(withTrip.smallPrint.trip!.credit.linkHref).toBe('https://www.rtcsnv.com/');
    expect(withTrip.smallPrint.trip!.credit.line).toBe('This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.');
    expect(withTrip.openTrip!.trip.credit.name).toBe(withTrip.smallPrint.trip!.credit.name);
    expect(withTrip.openTrip!.trip.dayAndTime.text).toBe('Day and time: 2031-03-04 09:15');

    const noTrip = sheetModel({ answer, classes: classifyRows(rows, null, 'bus', 30), openRowKey: 1, record: null, way: 'bus', limitMinutes: 30 });
    expect(noTrip.openTrip).toBeNull();
    expect(noTrip.smallPrint.trip).toBeNull();
    expect(JSON.stringify(noTrip)).not.toContain('rtcsnv');
  });
});

describe('the picture input', () => {
  const frame = { scene: { width: 1440, height: 810 }, layout: 'overlay' as const, band: { left: 424, right: 988 } };

  it('Req 10.2, 12.2: `pictureInputFor` gives each row `reach`, whole `minutes` and `isBusTrip`; a no-trip row has no minutes', () => {
    const rows = [rowOf(1, unreadAccount(1)), rowOf(2, unreadAccount(2)), rowOf(3, unreadAccount(3))];
    const answer = answerOf(rows);
    // Row 1: a bus trip of 29 minutes; row 2: a bus trip of 31 minutes one second over; row 3: no trip.
    const entries = [...trips([101], 29 * 60), ...trips([102], 30 * 60 + 1)];
    const classes = classifyRows(rows, entries, 'bus', 30);
    const state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: [1, 2, 3] });
    const input = pictureInputFor({ state, answer, classes, record: RECORD, frame, streets: null, buildings: null });
    expect(input.rows.map((r) => r.rowKey)).toEqual([1, 2, 3]);
    expect(input.rows[0]).toMatchObject({ reach: 'in', minutes: 29, isBusTrip: true, bankName: 'Made Up Bank 1' });
    expect(input.rows[1]).toMatchObject({ reach: 'out', minutes: 31, isBusTrip: true });
    expect(input.rows[2]).toMatchObject({ reach: 'no-trip', minutes: null, isBusTrip: false });
    expect(input.rows[0]!.position).toEqual(rows[0]!.position);
    // The state and the frame go through unchanged, and no closed branches are given.
    expect(input).toMatchObject({
      start: { postcode: '89169', lat: 36.0, lon: -115.0 },
      scene: frame.scene, layout: 'overlay', band: frame.band,
      limitMinutes: 30, way: 'bus', view: 'this-trip', openRowKey: 1, yearPick: 'all', closed: null, streets: null, buildings: null,
    });
  });

  it("Req 12.2: the open trip's legs carry the positions the Trips_File holds, and the walks join them", () => {
    const rows = [rowOf(1, unreadAccount(1))];
    const answer = answerOf(rows);
    const classes = classifyRows(rows, trips([101], 1800), 'bus', 30);
    const state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: [1] });
    const input = pictureInputFor({ state, answer, classes, record: RECORD, frame, streets: null, buildings: null });
    const branch = rows[0]!.position;
    expect(input.open).not.toBeNull();
    expect(input.open!.legs).toEqual([
      { kind: 'walk', from: START, to: A },
      {
        kind: 'ride', from: A, to: B, boardingLabel: 'Stop A', alightingLabel: 'Stop B',
        departClock: '09:30:00', arriveClock: '09:52:00', arriveMinutesFromStart: 37, // 09:52 less the 09:15 start
      },
      { kind: 'walk', from: B, to: C },
      {
        kind: 'ride', from: C, to: D, boardingLabel: 'Stop C', alightingLabel: 'Stop D',
        departClock: '09:58:00', arriveClock: '10:10:00', arriveMinutesFromStart: 55, // 10:10 less the 09:15 start
      },
      { kind: 'walk', from: D, to: branch },
    ]);
  });

  it('Req 12.2: on foot the open trip is the walk from the start to the branch, and with no open row or no trip there is none', () => {
    const rows = [rowOf(1, unreadAccount(1)), rowOf(2, unreadAccount(2))];
    const answer = answerOf(rows);
    const entries: BranchTrips[] = [{ cert: 101, trip: BUS_TRIP, walkingJourney: WALK_TRIP }];
    let state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: [1, 2] });
    state = reduce(state, { type: 'set-way', way: 'foot' });
    const classes = classifyRows(rows, entries, 'foot', 30);
    const foot = pictureInputFor({ state, answer, classes, record: RECORD, frame, streets: null, buildings: null });
    expect(foot.way).toBe('foot');
    expect(foot.open!.legs).toEqual([{ kind: 'walk', from: START, to: rows[0]!.position }]);
    expect(foot.rows[0]).toMatchObject({ isBusTrip: false });
    // The open row 2 has no trip: no geometry.
    const second = pictureInputFor({ state: reduce(state, { type: 'open-row', rowKey: 2 }), answer, classes, record: RECORD, frame, streets: null, buildings: null });
    expect(second.open).toBeNull();
    // No open row: none.
    const none = pictureInputFor({ state: { ...state, openRowKey: null }, answer, classes, record: RECORD, frame, streets: null, buildings: null });
    expect(none.open).toBeNull();
    expect(none.openRowKey).toBeNull();
  });

  it('Req 26.6: with the Trips_File absent no row has minutes, a mark or a bus trip, and nothing is open', () => {
    const rows = [rowOf(1, unreadAccount(1))];
    const answer = answerOf(rows);
    const classes = classifyRows(rows, null, 'bus', 30);
    const state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: [1] });
    const input = pictureInputFor({ state, answer, classes, record: null, frame, streets: null, buildings: null });
    expect(input.rows[0]).toMatchObject({ reach: 'no-trip', minutes: null, isBusTrip: false });
    expect(input.open).toBeNull();
  });
});

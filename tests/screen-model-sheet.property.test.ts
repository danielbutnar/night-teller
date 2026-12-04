// Feature: designed-screen, Property 21: The print sheet is the text.
// Validates: Requirements 17.2, 17.6, 17.8.
// For any answer, the sheet model holds each listed row's cells character for character, the branch address, the open trip,
// the sources and their dates; it holds no picture data; it is the same for every view and year. Made-up values only.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { ListedAccountView } from '../src/page/view-model.js';
import type { BranchTrips, TripView, TripsRecord } from '../src/page/trips.js';
import { cardModel, classifyRows, sheetModel, type ScreenAnswer, type ScreenRow } from '../src/page/screen-model.js';
import { firstState, reduce } from '../src/page/screen-state.js';

const RECORD: TripsRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null };
const POS = { lat: 36.1, lon: -115.2 };

// Hostile and awkward cell text: empty, markup, an address, a long run, and plain words. Cells are kept as given.
const textArb = fc.oneof(
  fc.constantFrom('', ' ', 'Made Up', '<b>x</b>', '&amp; & <', 'https://made-up.example/a?b=1', 'line\nbreak', '$5'),
  fc.string({ maxLength: 30 }),
);

const accountArb = (n: number): fc.Arbitrary<ListedAccountView> =>
  fc
    .record({
      unread: fc.boolean(),
      cells: fc.array(textArb, { minLength: 10, maxLength: 10 }),
      street: textArb,
      km: fc.double({ min: 0, max: 99, noNaN: true }).map((x) => x.toFixed(1)),
    })
    .map(({ unread, cells, street, km }): ListedAccountView => ({
      bankName: { label: 'bank', text: cells[0]! },
      accountName: { label: 'account', text: cells[1]! },
      branchAddress: { street, city: `City ${n}`, zip: '00001' },
      bankDistanceKm: km,
      terms: unread
        ? { unread: true, termsNotReadText: "terms not read; see the bank's page" }
        : {
            unread: false,
            monthlyFee: { label: 'fee', text: cells[2]! },
            feeWaivedHow: { label: 'waived', text: cells[3]! },
            openingDeposit: { label: 'deposit', text: cells[4]! },
            overdraftRule: { label: 'overdraft', text: cells[5]! },
            whoMayOpen: { label: 'who', text: cells[6]! },
            standards: { label: 'standards', text: cells[7]! },
          },
      pageAddress: { label: 'address', text: cells[8]! },
      dateRead: { label: 'date', text: cells[9]! },
    }));

const tripArb: fc.Arbitrary<TripView> = fc
  .record({ ride: fc.boolean(), seconds: fc.integer({ min: 60, max: 6000 }) })
  .map(({ ride, seconds }) => ({
    legs: ride
      ? [
          { kind: 'walk' as const, startIso: '09:15:00', endIso: '09:20:00' },
          {
            kind: 'ride' as const, boardingStopName: 'Stop A', alightingStopName: 'Stop B', boardingPosition: POS, alightingPosition: POS,
            departureIso: '09:30:00', arrivalIso: '09:52:00', routeLabel: '9', headsign: null,
          },
        ]
      : [{ kind: 'walk' as const, startIso: '09:15:00', endIso: '10:05:00' }],
    tripMinutes: seconds,
    firstDeparture: ride ? '09:30:00' : null,
  }));

const caseArb = fc
  .integer({ min: 0, max: 5 })
  .chain((n) =>
    fc.record({
      accounts: fc.tuple(...Array.from({ length: n }, (_, i) => accountArb(i + 1))),
      entries: fc.array(fc.record({ trip: tripArb, walk: tripArb }), { minLength: n, maxLength: n }),
      withEntry: fc.array(fc.boolean(), { minLength: n, maxLength: n }),
      openPick: fc.nat(10),
      withRecord: fc.boolean(),
      way: fc.constantFrom('foot' as const, 'bus' as const),
      limit: fc.constantFrom(15 as const, 30 as const, 45 as const),
      dates: fc.record({ registerReadAt: textArb, officesReadAt: textArb, gazetteerReadAt: textArb }),
      ruleText: textArb,
    }),
  );

function build(c: {
  accounts: ListedAccountView[];
  entries: Array<{ trip: TripView; walk: TripView }>;
  withEntry: boolean[];
  ruleText: string;
  dates: { registerReadAt: string; officesReadAt: string; gazetteerReadAt: string };
}) {
  const rows: ScreenRow[] = c.accounts.map((account, i) => ({ rowKey: i + 1, cert: 100 + i, account, position: { lat: 36.1 + i / 100, lon: -115.1 } }));
  const answer: ScreenAnswer = { postcode: '89169', start: { lat: 36, lon: -115 }, rows, sourceDates: c.dates, ruleText: c.ruleText };
  const trips: BranchTrips[] = c.entries.flatMap((e, i) => (c.withEntry[i] ? [{ cert: 100 + i, trip: e.trip, walkingJourney: e.walk }] : []));
  return { rows, answer, trips };
}

describe('Property 21: the print sheet is the text', () => {
  it('Req 17.2: the sheet model holds each listed row\'s cells character for character, the branch address, the open trip, the sources and their dates', () => {
    fc.assert(
      fc.property(caseArb, ({ accounts, entries, withEntry, openPick, withRecord, way, limit, dates, ruleText }) => {
        const { rows, answer, trips } = build({ accounts, entries, withEntry, ruleText, dates });
        const record = withRecord ? RECORD : null;
        const classes = classifyRows(rows, withRecord ? trips : null, way, limit);
        const openRowKey = rows.length === 0 ? null : (rows[openPick % rows.length]!.rowKey);
        const sheet = sheetModel({ answer, classes, openRowKey, record, way, limitMinutes: limit });
        expect(sheet.rows.map((r) => r.rowKey)).toEqual(rows.map((r) => r.rowKey));
        rows.forEach((r, i) => {
          const a = r.account;
          const expected = [a.bankName, a.accountName, ...(a.terms.unread ? [] : [a.terms.monthlyFee, a.terms.feeWaivedHow, a.terms.openingDeposit, a.terms.overdraftRule, a.terms.whoMayOpen, a.terms.standards]), a.pageAddress, a.dateRead];
          expect(sheet.rows[i]!.cells).toEqual(expected);
          expect(sheet.rows[i]!.branchAddressText).toBe(`${a.branchAddress.street}, ${a.branchAddress.city} ${a.branchAddress.zip}`);
          expect(sheet.rows[i]!.termsNotRead).toBe(a.terms.unread ? a.terms.termsNotReadText : null);
        });
        // The open trip is the card's trip for the open row.
        if (openRowKey !== null) {
          const i = rows.findIndex((r) => r.rowKey === openRowKey);
          const card = cardModel({ account: rows[i]!.account, reach: classes[i]!.reach, trip: classes[i]!.trip, record, way });
          expect(sheet.openTrip === null ? null : sheet.openTrip.trip).toEqual(card.trip);
        } else {
          expect(sheet.openTrip).toBeNull();
        }
        // The sources and the dates they were read.
        const lines = sheet.smallPrint.sourceLines.join('\n');
        for (const d of [dates.registerReadAt, dates.officesReadAt, dates.gazetteerReadAt]) expect(lines).toContain(d);
        expect(sheet.smallPrint.sourceLines).toHaveLength(3);
      }),
      { numRuns: 200 },
    );
  });

  it('Req 17.6: the sheet model holds no picture data and is the same for every view and year', () => {
    fc.assert(
      fc.property(caseArb, fc.constantFrom('this-trip' as const, 'wider-area' as const), fc.oneof(fc.constant('all' as const), fc.constant('before-2019' as const), fc.integer({ min: 2019, max: 2030 })), (c, view, year) => {
        const { rows, answer, trips } = build(c);
        const keys = rows.map((r) => r.rowKey);
        const open = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: keys });
        const other = reduce(reduce(open, { type: 'set-view', view }), { type: 'pick-year', year });
        const make = (state: typeof open) =>
          sheetModel({
            answer,
            classes: classifyRows(rows, trips, state.way, state.limitMinutes),
            openRowKey: state.openRowKey,
            record: RECORD,
            way: state.way,
            limitMinutes: state.limitMinutes,
          });
        const a = make(open);
        const b = make(other);
        expect(b).toEqual(a);
        // No picture data: none of the names of the picture's input or output appears as a key.
        const keysSeen = new Set<string>();
        const walk = (v: unknown): void => {
          if (Array.isArray(v)) v.forEach(walk);
          else if (typeof v === 'object' && v !== null) {
            for (const [k, x] of Object.entries(v)) {
              keysSeen.add(k);
              walk(x);
            }
          }
        };
        walk(a);
        for (const banned of ['svg', 'overlays', 'scene', 'band', 'layout', 'view', 'yearPick', 'streets', 'buildings', 'crossesDrawn', 'lit', 'position', 'camera']) {
          expect(keysSeen.has(banned), banned).toBe(false);
        }
      }),
      { numRuns: 200 },
    );
  });
});

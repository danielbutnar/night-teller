// Feature: designed-screen, Property 20 (whole screen): every sentence, label and heading that the screen writes, the overlays'
// texts included, passes the word and naming tests of plain-screen and account-terms and the lists of product.md, "Never
// claimed"; every credit and label of the Maps_Buttons is as the requirements give it.
// Validates: Requirements 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.7, 23.9.
// Cells and rule text are data and are not scanned. The word lists are imported from tests/page-words.ts, not copied.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildAnswerPanel, buildTopBar, buildViewButtons } from '../src/page/screen-dom.js';
import { classifyRows, sheetModel, type ScreenAnswer, type ScreenRow } from '../src/page/screen-model.js';
import { firstState, reduce } from '../src/page/screen-state.js';
import type { BranchTrips, TripView, TripsRecord } from '../src/page/trips.js';
import type { ListedAccountView } from '../src/page/view-model.js';
import { composeCity } from '../src/picture/city.js';
import { composeFlat } from '../src/picture/flat.js';
import { allElements } from './page-fake-dom.js';
import { pictureInputArb } from './picture-city-generators.js';
import { BANNED_WORDS, bare, claims, FORBIDDEN_CLAIMS } from './page-words.js';
import { byClass, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

const NOT_ENDORSED = 'This app is not endorsed by, sponsored by or affiliated with any bank it names.';
const POS = { lat: 36.1, lon: -115.2 };
const RECORD: TripsRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null };

function findings(s: string): string[] {
  const low = s.toLowerCase();
  const out = BANNED_WORDS.filter((w) => low.includes(w));
  for (const re of [...FORBIDDEN_CLAIMS, ...claims]) if (re.test(s)) out.push(String(re));
  return [...out, ...bare(s)];
}

// The elements whose text the screen itself writes (everything else is a cell or the rule text).
const SYSTEM_CLASSES = [
  'headline', 'no-trip-line', 'from-line', 'trip-absent', 'trips-none', 'no-trip-text', 'day-and-time', 'first-departure',
  'walk-offer', 'step', 'agency-name', 'agency-line', 'distance-sentence', 'walk-rule', 'disclaimer', 'group-label',
  'maps-button', 'brand', 'minutes', 'way',
];

const wordArb = fc.constantFrom('Alder', 'Birch', 'Cedar', 'Dune', 'Elm', 'Fir', 'Gum');
const tripArb: fc.Arbitrary<TripView> = fc
  .record({ ride: fc.boolean(), head: fc.option(wordArb, { nil: null }), a: wordArb, b: wordArb, seconds: fc.integer({ min: 60, max: 6000 }) })
  .map(({ ride, head, a, b, seconds }) => ({
    legs: ride
      ? [
          { kind: 'walk' as const, startIso: '09:15:00', endIso: '09:20:00' },
          { kind: 'ride' as const, boardingStopName: a, alightingStopName: b, boardingPosition: POS, alightingPosition: POS, departureIso: '09:30:00', arrivalIso: '09:52:00', routeLabel: '9', headsign: head },
        ]
      : [{ kind: 'walk' as const, startIso: '09:15:00', endIso: '10:00:00' }],
    tripMinutes: seconds,
    firstDeparture: ride ? '09:30:00' : null,
  }));

const account = (n: number, unread: boolean): ListedAccountView => ({
  bankName: { label: 'bank', text: `Made Up Bank ${n}` },
  accountName: { label: 'account', text: `Made Up Account ${n}` },
  branchAddress: { street: `${n} Made Up Street`, city: 'Madeupville', zip: '00001' },
  bankDistanceKm: `${n}.5`,
  terms: unread
    ? { unread: true, termsNotReadText: "terms not read; see the bank's page" }
    : {
        unread: false,
        monthlyFee: { label: 'fee', text: 'x' },
        feeWaivedHow: { label: 'waived', text: 'x' },
        openingDeposit: { label: 'deposit', text: 'x' },
        overdraftRule: { label: 'overdraft', text: 'x' },
        whoMayOpen: { label: 'who', text: 'x' },
        standards: { label: 'standards', text: 'x' },
      },
  pageAddress: { label: 'address', text: 'x' },
  dateRead: { label: 'date', text: 'x' },
});

const caseArb = fc.integer({ min: 0, max: 5 }).chain((n) =>
  fc.record({
    n: fc.constant(n),
    unread: fc.array(fc.boolean(), { minLength: n, maxLength: n }),
    trips: fc.array(fc.option(fc.record({ trip: tripArb, walk: tripArb }), { nil: null }), { minLength: n, maxLength: n }),
    usable: fc.boolean(),
    way: fc.constantFrom('foot' as const, 'bus' as const),
    limit: fc.constantFrom(15 as const, 30 as const, 45 as const),
    open: fc.nat(10),
  }),
);

describe('Property 20 (whole screen): the screen\'s own words', () => {
  it('Req 23.1 to 23.7: every sentence, label and heading of the panel, the top bar and the view buttons passes the word and naming tests, and the not-endorsed sentence is in the panel once', () => {
    fc.assert(
      fc.property(caseArb, ({ n, unread, trips, usable, way, limit, open }) => {
        const rows: ScreenRow[] = Array.from({ length: n }, (_, i) => ({ rowKey: i + 1, cert: 100 + i, account: account(i + 1, unread[i] as boolean), position: { lat: 36.1 + i / 100, lon: -115.1 } }));
        const answer: ScreenAnswer = { postcode: '89169', start: { lat: 36, lon: -115 }, rows, sourceDates: { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' }, ruleText: 'made-up rule words' };
        const entries: BranchTrips[] = trips.flatMap((t, i) => (t === null ? [] : [{ cert: 100 + i, trip: t.trip, walkingJourney: t.walk }]));
        const record = usable ? RECORD : null;
        const classes = classifyRows(rows, usable ? entries : null, way, limit);
        const openKey = n === 0 ? null : (rows[open % n] as ScreenRow).rowKey;
        const sheet = sheetModel({ answer, classes, openRowKey: openKey, record, way, limitMinutes: limit });
        let state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: rows.map((r) => r.rowKey) });
        state = { ...state, way, limitMinutes: limit, openRowKey: openKey };
        const openRow = rows.find((r) => r.rowKey === openKey);
        const doc = new ScreenDocument();
        const panel = buildAnswerPanel(
          doc as never,
          {
            state, sheet, classes, ruleText: answer.ruleText,
            openRow: openRow === undefined ? null : { rowKey: openRow.rowKey, branchAddress: 'x', position: openRow.position, trip: classes.find((c) => c.rowKey === openRow.rowKey)?.trip ?? null },
            tripAbsentText: usable ? null : 'The trip is not shown here: the file of computed trips could not be used. See the README for how it is made.',
            tripsNoneSentence: null,
          },
          () => undefined,
          { open: () => null },
        ) as never as ScreenElement;
        const bar = buildTopBar(doc as never, { postcodeText: '', reachText: '7', way, limitMinutes: limit }, () => undefined, () => undefined) as never as ScreenElement;
        const views = buildViewButtons(doc as never, 'this-trip', () => undefined) as never as ScreenElement;
        const strings: string[] = [];
        for (const root of [panel, bar, views]) {
          for (const cls of SYSTEM_CLASSES) for (const el of byClass(root, cls)) strings.push(el.textContent);
          for (const el of allElements(root)) {
            if ((el.tagName === 'button' && el.className !== 'row') || el.tagName === 'label') strings.push(el.textContent);
            for (const a of ['aria-label']) {
              const v = el.getAttribute(a);
              if (v !== null) strings.push(v);
            }
          }
        }
        for (const s of strings) expect(findings(s), s).toEqual([]);
        // The not-endorsed sentence, once; the date each source was read, on the answer.
        expect(panel.textContent.split(NOT_ENDORSED).length - 1).toBe(1);
        for (const d of ['2026-11-01', '2026-11-02', '2026-11-03']) expect(panel.textContent).toContain(d);
        // The Maps_Buttons are as the requirements give them, and there is no Google name or logo.
        const maps = byClass(panel, 'maps-button').map((b) => b.textContent);
        expect(maps === undefined || maps.length === 0 || (maps[0] === 'Directions' && maps[1] === 'See the street')).toBe(true);
        expect(panel.textContent).not.toMatch(/google/i);
        // Every credit is the agency's words.
        for (const c of byClass(panel, 'agency-name')) expect(c.textContent).toBe('Regional Transportation Commission of Southern Nevada (RTC)');
        for (const c of byClass(panel, 'agency-line')) expect(c.textContent).toBe('This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.');
      }),
      { numRuns: 150 },
    );
  });

  it('Req 23.1 to 23.6, 21.1: the credit, the name and every overlay text of both modules pass the tests', () => {
    fc.assert(
      fc.property(pictureInputArb, (input) => {
        for (const out of [composeCity(input), composeFlat(input)]) {
          const strings = [out.credit, out.name];
          for (const o of out.overlays) {
            if ('text' in o) strings.push(...(Array.isArray(o.text) ? o.text : [o.text]));
            if ('ariaLabel' in o) strings.push(o.ariaLabel);
          }
          for (const s of strings) expect(findings(s), s).toEqual([]);
          expect(out.credit.startsWith('\u00a9 OpenStreetMap contributors')).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('Req 23.2: the scan finds each planted fault', () => {
    for (const w of ['free', 'no fee', 'no minimum', 'certified', 'every account', 'door to door', 'all banks']) expect(findings(`a ${w} word`), w).not.toEqual([]);
    expect(findings('an account')).not.toEqual([]);
    expect(findings('a low-cost account')).toEqual([]);
  });
});

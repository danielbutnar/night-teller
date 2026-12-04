// Example tests of the open account, the Maps_Buttons and the agency's credit (designed-screen Requirements 3.4, 3.14, 4, 5).
// Made-up document, made-up Trips_File, made-up window. Expected values are written here, never read from the code's output.
import { describe, expect, it } from 'vitest';
import { buildAnswerPanel } from '../src/page/screen-dom.js';
import { classifyRows, sheetModel, type ScreenAnswer, type ScreenRow } from '../src/page/screen-model.js';
import { firstState, reduce, type ScreenState } from '../src/page/screen-state.js';
import type { BranchTrips, TripView, TripsRecord } from '../src/page/trips.js';
import { TRIP_ABSENT_TEXT, type ListedAccountView } from '../src/page/view-model.js';
import { domAnchorFindings } from './page-agency-link.js';
import { allElements } from './page-fake-dom.js';
import { byClass, byTag, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

const RECORD: TripsRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null };
const POS = { lat: 36.1, lon: -115.2 };
const AGENCY_NAME = 'Regional Transportation Commission of Southern Nevada (RTC)';
const AGENCY_LINE = 'This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.';

const account = (n: number): ListedAccountView => ({
  bankName: { label: "the bank's name, from the bank's own website", text: `Made Up Bank ${n}` },
  accountName: { label: "the low-cost account's name", text: `Made Up Account ${n}` },
  branchAddress: { street: `${n} Made Up Street`, city: 'Madeupville', zip: '00001' },
  bankDistanceKm: `${n}.5`,
  terms: { unread: true, termsNotReadText: "terms not read; see the bank's page" },
  pageAddress: { label: "the address of the low-cost account's page", text: `made-up.example/${n}` },
  dateRead: { label: 'the date that page was read', text: '2026-11-20' },
});

const rideTrip = (seconds: number): TripView => ({
  legs: [
    { kind: 'walk', startIso: '09:15:00', endIso: '09:20:00' },
    {
      kind: 'ride', boardingStopName: 'Stop A', alightingStopName: 'Stop B', boardingPosition: POS, alightingPosition: POS,
      departureIso: '09:30:00', arrivalIso: '09:52:00', routeLabel: '77 Made Up Line', headsign: 'Toward Nowhere',
    },
  ],
  tripMinutes: seconds,
  firstDeparture: '09:30:00',
});
const walkTrip = (seconds: number): TripView => ({ legs: [{ kind: 'walk', startIso: '09:15:00', endIso: '10:00:00' }], tripMinutes: seconds, firstDeparture: null });

interface Built {
  el: ScreenElement;
  opened: Array<{ url: string; target: string; features: string }>;
  state: ScreenState;
}

// n rows; row 1 in reach by bus, row 2 out of reach (31 minutes), the rest with no trip. `usable` false: no Trips_File.
function build(opts: { n?: number; open?: number | null; usable?: boolean; limit?: 15 | 30 | 45 } = {}): Built {
  const n = opts.n ?? 3;
  const usable = opts.usable ?? true;
  const rows: ScreenRow[] = Array.from({ length: n }, (_, i) => ({ rowKey: i + 1, cert: 101 + i, account: account(i + 1), position: { lat: 36.1 + (i + 1) / 100, lon: -115.1 } }));
  const answer: ScreenAnswer = { postcode: '89169', start: { lat: 36, lon: -115 }, rows, sourceDates: { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' }, ruleText: 'made-up rule words' };
  const trips: BranchTrips[] | null = usable
    ? [
        { cert: 101, trip: rideTrip(600), walkingJourney: walkTrip(2400) },
        { cert: 102, trip: rideTrip(31 * 60), walkingJourney: walkTrip(5000) },
        ...(n >= 3 ? [{ cert: 103, trip: walkTrip(900), walkingJourney: walkTrip(900) }] : []),
      ].slice(0, n)
    : null;
  const record = usable ? RECORD : null;
  const way = 'bus' as const;
  const limit = opts.limit ?? 30;
  const classes = classifyRows(rows, trips, way, limit);
  const openKey = opts.open === undefined ? 1 : opts.open;
  const sheet = sheetModel({ answer, classes, openRowKey: openKey, record, way, limitMinutes: limit });
  let state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: rows.map((r) => r.rowKey) });
  state = reduce(state, { type: 'set-limit', minutes: limit });
  state = openKey === null ? { ...state, openRowKey: null } : reduce(state, { type: 'open-row', rowKey: openKey });
  const open = openKey === null ? undefined : rows.find((r) => r.rowKey === openKey);
  const opened: Built['opened'] = [];
  const doc = new ScreenDocument();
  const el = buildAnswerPanel(
    doc as never,
    {
      state,
      sheet,
      classes,
      ruleText: answer.ruleText,
      openRow:
        open === undefined
          ? null
          : { rowKey: open.rowKey, branchAddress: `${open.rowKey} Made Up Street, Madeupville 00001`, position: open.position, trip: classes.find((c) => c.rowKey === open.rowKey)?.trip ?? null },
      tripAbsentText: usable ? null : TRIP_ABSENT_TEXT,
      tripsNoneSentence: null,
    },
    () => undefined,
    { open: (url: string, target: string, features: string) => void opened.push({ url, target, features }) },
  ) as never as ScreenElement;
  return { el, opened, state };
}

describe('the open account', () => {
  it('Req 4.1, 4.6, 4.9: the open account shows the trip as steps, and the Agency_Link is the one anchor of the page, with the address `https://www.rtcsnv.com/`', () => {
    for (const n of [1, 5]) {
      const { el } = build({ n, open: 1 });
      const steps = byClass(el, 'step');
      expect(steps.map((s) => s.className)).toEqual(['step walk', 'step ride']);
      expect(steps[1]!.textContent).toContain('77 Made Up Line');
      expect(steps[1]!.textContent).toContain('Toward Nowhere');
      expect(steps[1]!.textContent).toContain('Stop A');
      expect(steps[1]!.textContent).toContain('09:52:00');
      expect(byClass(el, 'first-departure')[0]!.textContent).toBe('First departure: 09:30:00');
      expect(byClass(el, 'day-and-time')[0]!.textContent).toBe('Day and time: 2031-03-04 09:15');
      // The agency's credit is with the trip, once.
      expect(el.textContent.split(AGENCY_NAME).length - 1).toBe(1);
      expect(el.textContent.split(AGENCY_LINE).length - 1).toBe(1);
      const anchors = byTag(el, 'a');
      expect(anchors).toHaveLength(1);
      expect(anchors[0]!.getAttribute('href')).toBe('https://www.rtcsnv.com/');
      expect(anchors[0]!.hasAttribute('target')).toBe(false);
      expect(domAnchorFindings(el, { holdsTrip: true })).toEqual([]);
      expect(allElements(el).filter((e) => ['img', 'iframe', 'frame', 'object', 'embed', 'svg'].includes(e.tagName))).toEqual([]);
      // `href` is on that anchor alone.
      expect(allElements(el).filter((e) => e.hasAttribute('href'))).toHaveLength(1);
    }
  });

  it('Req 4.2: a Walking_Journey in the bus way shows `No bus is faster.` in its card and no First_Departure', () => {
    const { el } = build({ n: 3, open: 3 });
    expect(byClass(el, 'walk-offer')[0]!.textContent).toBe('No bus is faster.');
    expect(byClass(el, 'first-departure')).toEqual([]);
  });

  it('Req 4.7: with no trip shown there is no Agency_Link, no credit and no day and time', () => {
    const { el } = build({ n: 3, open: 2 + 1 + 0, limit: 15 });
    // Row 3's walking journey is 900 s, a trip: so open a row that has none instead.
    const none = build({ n: 4, open: 4 });
    expect(byTag(none.el, 'a')).toEqual([]);
    expect(none.el.textContent).not.toContain('rtcsnv');
    expect(none.el.textContent).not.toContain(AGENCY_NAME);
    expect(byClass(none.el, 'day-and-time')).toEqual([]);
    expect(byClass(none.el, 'no-trip-text').map((e) => e.textContent)).toContain('no trip computed here');
    expect(el.textContent.length).toBeGreaterThan(0);
  });

  it('Req 4.8, 4.10: with the Trips_File absent the Trip_Absent_Text shows, no trip, no Agency_Link, and the rest of the answer shows', () => {
    const { el } = build({ usable: false, open: 1 });
    expect(byClass(el, 'trip-absent').length).toBeGreaterThan(0);
    for (const p of byClass(el, 'trip-absent')) expect(p.textContent).toBe(TRIP_ABSENT_TEXT);
    expect(byTag(el, 'a')).toEqual([]);
    expect(byClass(el, 'step')).toEqual([]);
    expect(el.textContent).not.toContain('Day and time');
    expect(el.textContent).not.toMatch(/no bus|no branch/i);
    // The rest of the answer: the Headline, every row and its cells, the small print.
    expect(byClass(el, 'headline')).toHaveLength(1);
    expect(byTag(el, 'li').filter((li) => li.className === 'account')).toHaveLength(3);
    expect(byClass(el, 'small-print')).toHaveLength(1);
    expect(domAnchorFindings(el, { holdsTrip: false })).toEqual([]);
  });
});

describe('the Maps_Buttons', () => {
  it('Req 5.1, 5.6, 5.9: the Maps_Buttons are `button` elements reading `Directions` and `See the street`, with no Google name or logo', () => {
    const { el } = build();
    const buttons = byClass(el, 'maps-button');
    expect(buttons.map((b) => b.tagName)).toEqual(['button', 'button']);
    expect(buttons.map((b) => b.textContent)).toEqual(['Directions', 'See the street']);
    expect(el.textContent).not.toMatch(/google/i);
    expect(allElements(el).filter((e) => ['img', 'svg', 'image'].includes(e.tagName))).toEqual([]);
    // Only the open row has them.
    expect(byClass(build({ open: null }).el, 'maps-button')).toEqual([]);
  });

  it('Req 5.2, 5.3, 5.7: a press builds the address and calls `open` with `_blank` and `noopener`; before any press the output holds neither address', () => {
    const { el, opened } = build();
    const everything = JSON.stringify(allElements(el).map((e) => [e.attributes, e.textContent]));
    expect(everything).not.toContain('google.com');
    expect(everything).not.toContain('/maps/');
    expect(opened).toEqual([]);
    const [directions, street] = byClass(el, 'maps-button');
    directions!.fire('click');
    const address = '1 Made Up Street, Madeupville 00001';
    expect(opened).toEqual([
      { url: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=transit`, target: '_blank', features: 'noopener' },
    ]);
    street!.fire('click');
    expect(opened).toHaveLength(2);
    expect(opened[1]!.url).toBe('https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=36.110000,-115.100000');
    expect(opened[1]!.target).toBe('_blank');
    expect(opened[1]!.features).toBe('noopener');
    // Still no anchor: the buttons are the only way out.
    expect(domAnchorFindings(el, { holdsTrip: true })).toEqual([]);
  });
});

describe('a row out of reach', () => {
  it('Req 3.4, 3.14: pressing a row out of reach opens its card in the state `open and out of reach` and leaves the Headline\'s number unchanged', () => {
    const closed = build({ open: 1 });
    const out = build({ open: 2 });
    const headlineOf = (b: Built) => byClass(b.el, 'headline')[0]!.textContent;
    expect(headlineOf(out)).toBe('2 low-cost accounts at branches you can reach in 30 minutes'); // rows 1 and 3; row 2 is out of reach
    expect(headlineOf(out)).toBe(headlineOf(closed));
    const rowOf = (b: Built, key: number) => byTag(b.el, 'li').find((li) => li.getAttribute('data-row') === String(key))!;
    expect(rowOf(out, 2).getAttribute('data-card')).toBe('open and out of reach');
    expect(rowOf(out, 2).getAttribute('data-open')).toBe('true');
    expect(rowOf(closed, 1).getAttribute('data-card')).toBe('open');
    expect(rowOf(out, 1).getAttribute('data-open')).toBe('false');
    // The card of a row out of reach still shows its trip, so that it can be read.
    expect(byClass(rowOf(out, 2), 'step').length).toBeGreaterThan(0);
    expect(out.state.openRowKey).toBe(2);
  });
});

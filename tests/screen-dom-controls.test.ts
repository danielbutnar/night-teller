// Example tests of the screen's controls, Headline and rows (designed-screen Requirements 2, 3, 26.6) on the made-up document.
// A made-up Trips_Record whose Reach is not 10. Expected values are written here, never read from the code's output.
import { describe, expect, it } from 'vitest';
import { readBoxes } from '../src/page/dom.js';
import { buildAnswerPanel, buildTopBar, buildViewButtons } from '../src/page/screen-dom.js';
import { classifyRows, sheetModel, type ScreenAnswer, type ScreenRow } from '../src/page/screen-model.js';
import { firstState, reduce, type ScreenAction } from '../src/page/screen-state.js';
import type { BranchTrips, TripView, TripsRecord } from '../src/page/trips.js';
import type { ListedAccountView } from '../src/page/view-model.js';
import { allElements } from './page-fake-dom.js';
import { byClass, byTag, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

const RECORD: TripsRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null };
const POS = { lat: 36.1, lon: -115.2 };
const noop = (): void => undefined;

function topBar(actions: ScreenAction[] = []) {
  const doc = new ScreenDocument();
  const first = firstState(RECORD.reachKm);
  const bar = buildTopBar(
    doc as never,
    { postcodeText: '', reachText: first.reachRaw, way: first.way, limitMinutes: first.limitMinutes },
    (a) => void actions.push(a),
    noop,
  ) as never as ScreenElement;
  doc.body.appendChild(bar);
  return { doc, bar };
}

const account = (n: number): ListedAccountView => ({
  bankName: { label: "the bank's name, from the bank's own website", text: `Made Up Bank ${n}` },
  accountName: { label: "the low-cost account's name", text: `Made Up Account ${n}` },
  branchAddress: { street: `${n} Made Up Street`, city: 'Madeupville', zip: '00001' },
  bankDistanceKm: `${n}.5`,
  terms: { unread: true, termsNotReadText: "terms not read; see the bank's page" },
  pageAddress: { label: "the address of the low-cost account's page", text: `made-up.example/${n}` },
  dateRead: { label: 'the date that page was read', text: '2026-11-20' },
});

const ride = (seconds: number): TripView => ({
  legs: [
    {
      kind: 'ride', boardingStopName: 'Stop A', alightingStopName: 'Stop B', boardingPosition: POS, alightingPosition: POS,
      departureIso: '09:30:00', arrivalIso: '09:52:00', routeLabel: '77 Made Up Line', headsign: null,
    },
  ],
  tripMinutes: seconds,
  firstDeparture: '09:30:00',
});

// Row 1 in reach (10 minutes), row 2 out of reach (31 minutes), row 3 with no trip.
function panel(openRowKey: number | null = 1, way: 'foot' | 'bus' = 'bus') {
  const rows: ScreenRow[] = [1, 2, 3].map((n) => ({ rowKey: n, cert: 100 + n, account: account(n), position: { lat: 36.1 + n / 100, lon: -115.1 } }));
  const answer: ScreenAnswer = { postcode: '89169', start: { lat: 36, lon: -115 }, rows, sourceDates: { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' }, ruleText: 'made-up rule words' };
  const trips: BranchTrips[] = [
    { cert: 101, trip: ride(600), walkingJourney: ride(600) },
    { cert: 102, trip: ride(31 * 60), walkingJourney: ride(31 * 60) },
  ];
  const classes = classifyRows(rows, trips, way, 30);
  const sheet = sheetModel({ answer, classes, openRowKey, record: RECORD, way, limitMinutes: 30 });
  let state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: [1, 2, 3] });
  state = openRowKey === null ? { ...state, openRowKey: null } : reduce(state, { type: 'open-row', rowKey: openRowKey });
  const doc = new ScreenDocument();
  const actions: ScreenAction[] = [];
  const el = buildAnswerPanel(
    doc as never,
    { state, sheet, classes, ruleText: answer.ruleText, openRow: null, tripAbsentText: null, tripsNoneSentence: null },
    (a) => void actions.push(a),
    { open: () => null },
  ) as never as ScreenElement;
  return { el, actions, doc };
}

describe('the top bar', () => {
  it('Req 2.1, 2.2, 2.13: the Limit_Buttons 15, 30 and 45 and the Way_Buttons are visible buttons, each with a text label, and are not drop-downs', () => {
    const { bar } = topBar();
    expect(byClass(bar, 'limit-button').map((b) => b.textContent)).toEqual(['15 min', '30 min', '45 min']);
    expect(byClass(bar, 'way-button').map((b) => b.textContent)).toEqual(['On foot', 'On foot or by bus']);
    for (const b of [...byClass(bar, 'limit-button'), ...byClass(bar, 'way-button')]) {
      expect(b.tagName).toBe('button');
      expect(b.textContent.length).toBeGreaterThan(0);
    }
    expect(byTag(bar, 'select')).toEqual([]);
    expect(byTag(bar, 'option')).toEqual([]);
    // A group is named for a screen reader, and its label is text.
    expect(byClass(bar, 'group').map((g) => g.getAttribute('aria-label'))).toEqual(['How you travel', 'Time limit']);
    expect(byClass(bar, 'group-label').map((l) => l.textContent)).toEqual(['How you travel', 'within']);
  });

  it("Req 2.3, 2.4, 2.13: the Postcode_Box `postcode`, the Reach_Box `reach` and one submit button are in one form, and the Reach_Box holds the Trips_Record's reach (not 10)", () => {
    const { doc, bar } = topBar();
    expect(bar.tagName).toBe('form');
    expect(byTag(bar, 'form')).toHaveLength(1); // the bar is the one form
    const inputs = byTag(bar, 'input');
    expect(inputs.map((i) => i.id)).toEqual(['postcode', 'reach']);
    expect(inputs[1]!.value).toBe('7');
    expect(inputs[1]!.value).not.toBe('10');
    const submits = byTag(bar, 'button').filter((b) => b.getAttribute('type') === 'submit');
    expect(submits).toHaveLength(1);
    // No other control of reach: no slider, no unit control, no second number box.
    expect(inputs.filter((i) => i.getAttribute('type') === 'range')).toEqual([]);
    expect(inputs.filter((i) => i.getAttribute('type') === 'number')).toHaveLength(1);
    // Each box has a label.
    expect(byTag(bar, 'label').map((l) => l.getAttribute('for'))).toEqual(['postcode', 'reach']);
    // The boxes are found by their ids, as plain-screen reads them.
    inputs[0]!.value = ' 89169 ';
    expect(readBoxes(doc as never)).toEqual({ postcodeText: '89169', reachRaw: '7' });
  });

  it('Req 2.5, 2.6: the first values are 30, `On foot or by bus` and `This trip`, and the View_Buttons are `This trip` and `Wider area`', () => {
    const { bar } = topBar();
    const pressed = (cls: string) => byClass(bar, cls).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);
    expect(pressed('limit-button')).toEqual(['30 min']);
    expect(pressed('way-button')).toEqual(['On foot or by bus']);
    const doc = new ScreenDocument();
    const views = buildViewButtons(doc as never, firstState(7).view, noop) as never as ScreenElement;
    expect(byClass(views, 'view-button').map((b) => b.textContent)).toEqual(['This trip', 'Wider area']);
    expect(byClass(views, 'view-button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent)).toEqual(['This trip']);
    // Where the Strip is shown "All" would be chosen first; the Strip waits for closed-branches and is not in this screen.
    expect(byClass(views, 'strip')).toEqual([]);
  });

  it('Req 2.8: a press on a button sends only its own action', () => {
    const actions: ScreenAction[] = [];
    const { bar } = topBar(actions);
    byClass(bar, 'limit-button')[0]!.fire('click');
    byClass(bar, 'way-button')[0]!.fire('click');
    expect(actions).toEqual([
      { type: 'set-limit', minutes: 15 },
      { type: 'set-way', way: 'foot' },
    ]);
  });

  it('Req 2.12, 2.15: the Postcode_Box, the Reach_Box and the submit button keep what plain-screen gives them: ids, no name, no native validation', () => {
    const { bar } = topBar();
    for (const input of byTag(bar, 'input')) {
      for (const attr of ['name', 'required', 'pattern', 'min', 'max', 'step']) expect(input.hasAttribute(attr), `${attr} on ${input.id}`).toBe(false);
    }
    expect(byTag(bar, 'input')[0]!.getAttribute('type')).toBe('text');
    expect(byTag(bar, 'input')[1]!.getAttribute('type')).toBe('number');
    expect(byTag(bar, 'label')[0]!.textContent).toBe('Postcode (five digits)');
    expect(byTag(bar, 'label')[1]!.textContent.toLowerCase()).toContain('kilometres');
  });
});

describe('the Headline and the rows', () => {
  it('Req 3.4, 26.6: a row out of reach is grey with its minutes struck through, a no-trip row shows an en dash, and the minutes and the way are elements of their own', () => {
    const { el } = panel(null);
    const items = byTag(el, 'li').filter((li) => li.className === 'account');
    expect(items.map((li) => li.getAttribute('data-reach'))).toEqual(['in', 'out', 'no-trip']);
    const minutes = (li: ScreenElement) => byClass(li, 'minutes')[0]!;
    expect(minutes(items[0]!).textContent).toBe('10');
    expect(minutes(items[0]!).getAttribute('data-struck')).toBeNull();
    expect(minutes(items[1]!).textContent).toBe('31');
    expect(minutes(items[1]!).getAttribute('data-struck')).toBe('true'); // struck through by the stylesheet
    expect(minutes(items[2]!).textContent).toBe('\u2013');
    expect(byClass(items[2]!, 'no-trip-text')[0]!.textContent).toBe('no trip computed here');
    // The way is an element of its own, and a no-trip row has none.
    expect(byClass(items[0]!, 'way').map((w) => w.textContent)).toEqual(['by bus']);
    expect(byClass(items[1]!, 'way').map((w) => w.textContent)).toEqual(['by bus']);
    expect(byClass(items[2]!, 'way')).toEqual([]);
    // The bank's and the account's names are elements of their own, in a button.
    const head = byTag(items[0]!, 'button')[0]!;
    expect(head.className).toBe('row');
    expect(byClass(head, 'bank-name')[0]!.textContent).toBe('Made Up Bank 1');
    expect(byClass(head, 'account-name')[0]!.textContent).toBe('Made Up Account 1');
    // Only the row in reach is counted in the Headline.
    expect(byClass(el, 'headline')[0]!.textContent).toBe('1 low-cost account at a branch you can reach in 30 minutes');
    expect(byClass(el, 'no-trip-line')[0]!.textContent).toBe('1 has no trip computed here.');
  });

  it('Req 3.8, 3.12: no Count_Sentence and no Smallest_Minutes sentence in the output', () => {
    for (const way of ['bus', 'foot'] as const) {
      const { el } = panel(1, way);
      const text = el.textContent;
      expect(text).not.toMatch(/low-cost accounts in reach are within/);
      expect(text).not.toMatch(/None is within/);
      expect(text).not.toMatch(/The quickest takes/);
      expect(byClass(el, 'count-sentence')).toEqual([]);
      expect(byClass(el, 'smallest-sentence')).toEqual([]);
    }
  });

  it('Req 3.7: pressing a row sends `open-row` with its key, and the open row is marked open', () => {
    const { el, actions } = panel(1);
    const items = byTag(el, 'li').filter((li) => li.className === 'account');
    expect(items.map((li) => li.getAttribute('data-open'))).toEqual(['true', 'false', 'false']);
    byTag(items[2]!, 'button')[0]!.fire('click');
    expect(actions).toEqual([{ type: 'open-row', rowKey: 3 }]);
    // Every row holds its cells, once; the sheet is the list.
    for (const li of items) expect(allElements(li).filter((e) => e.className === 'terms-not-read')).toHaveLength(1);
  });
});

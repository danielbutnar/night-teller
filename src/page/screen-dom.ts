/// <reference lib="dom" />
// The screen's builders (designed-screen design, "The screen model" and Requirements 2 to 5, 17). Each takes a document and a
// model and returns elements. Every string is set with textContent or a text node; innerHTML is never set, no bank name is
// ever markup. The only anchor is the Agency_Link of the open account. Each control reports through the `dispatch` it is given.
// Status: not run. Nothing here has been seen working in a browser in this repository.
import { directionsUrl, openInNewTab, streetUrl } from './maps-links.js';
import type { ScreenAction, ScreenState, LimitMinutes, View, Way } from './screen-state.js';
import type { CardTrip, RowClass, SheetModel, SheetRow, SmallPrint } from './screen-model.js';
import type { TripOfferView, TripsSection } from './view-model.js';
import { AGENCY_LINK_HREF, DISTANCE_SENTENCE, WALK_OFFER_WORDS, type ListedAccountView, type ShownCell, type SourceDatesView } from './view-model.js';
import type { LatLon } from '../picture/geo.js';
import { arrivalClock, departureClock, type LegView, type TripView } from './trips.js';
import type { StripModel } from './closed.js';

export type Dispatch = (action: ScreenAction) => void;

export const WAY_BUTTONS: ReadonlyArray<{ way: Way; label: string }> = [
  { way: 'foot', label: 'On foot' },
  { way: 'bus', label: 'On foot or by bus' },
];
export const LIMIT_BUTTONS: ReadonlyArray<{ minutes: LimitMinutes; label: string }> = [
  { minutes: 15, label: '15 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 45, label: '45 min' },
];
export const VIEW_BUTTONS: ReadonlyArray<{ view: View; label: string }> = [
  { view: 'this-trip', label: 'This trip' },
  { view: 'wider-area', label: 'Wider area' },
];

export function make(doc: Document, tag: string, text?: string, className?: string): HTMLElement {
  const el = doc.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className !== undefined) el.className = className;
  return el;
}

// A press or a submit is listened for only where the element can listen, so a made-up element without that is left alone.
export function listen(el: HTMLElement, type: string, fn: (event: Event) => void): void {
  if (typeof (el as { addEventListener?: unknown }).addEventListener === 'function') el.addEventListener(type, fn);
}

function button(doc: Document, text: string, className: string, onPress: (() => void) | null): HTMLElement {
  const b = make(doc, 'button', text, className);
  b.setAttribute('type', 'button');
  if (onPress !== null) listen(b, 'click', () => onPress());
  return b;
}

// ---- The top bar (Requirements 2.1 to 2.6, 2.12, 2.13) ----

export interface TopBarModel {
  postcodeText: string;
  reachText: string; // the Trips_Record's reach at first
  way: Way;
  limitMinutes: LimitMinutes;
}

function group(doc: Document, labelText: string, groupName: string): HTMLElement {
  const g = make(doc, 'div', undefined, 'group');
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', groupName);
  g.appendChild(make(doc, 'span', labelText, 'group-label'));
  return g;
}

// The Way_Buttons and the Limit_Buttons: visible buttons, each with a text label, the chosen one pressed.
export function buildChoiceGroups(doc: Document, way: Way, limit: LimitMinutes, dispatch: Dispatch): HTMLElement[] {
  const ways = group(doc, 'How you travel', 'How you travel');
  for (const w of WAY_BUTTONS) {
    const b = button(doc, w.label, 'choice way-button', () => dispatch({ type: 'set-way', way: w.way }));
    b.setAttribute('aria-pressed', w.way === way ? 'true' : 'false');
    b.setAttribute('data-way', w.way);
    ways.appendChild(b);
  }
  const limits = group(doc, 'within', 'Time limit');
  for (const l of LIMIT_BUTTONS) {
    const b = button(doc, l.label, 'choice limit-button', () => dispatch({ type: 'set-limit', minutes: l.minutes }));
    b.setAttribute('aria-pressed', l.minutes === limit ? 'true' : 'false');
    b.setAttribute('data-minutes', String(l.minutes));
    limits.appendChild(b);
  }
  return [ways, limits];
}

// A label with its box, so that the label can stand above the box where the parts stack.
function field(doc: Document, label: HTMLElement, box: HTMLElement): HTMLElement {
  const f = make(doc, 'div', undefined, 'field');
  f.appendChild(label);
  f.appendChild(box);
  return f;
}

// The Postcode_Box, the Reach_Box and the one submit button, in one form, with the page's own ids, and the two groups of
// buttons beside them. The Reach_Box holds the reach it is given (the Trips_Record's); there is no other control of reach.
export function buildTopBar(doc: Document, model: TopBarModel, dispatch: Dispatch, onPrint: () => void): HTMLElement {
  const form = make(doc, 'form', undefined, 'top-bar-form');
  form.id = 'search-form';
  form.appendChild(make(doc, 'span', 'Night Teller', 'brand'));

  const postcodeLabel = make(doc, 'label', 'Postcode (five digits)', 'box-label');
  postcodeLabel.setAttribute('for', 'postcode');
  const postcode = make(doc, 'input') as HTMLInputElement;
  postcode.setAttribute('type', 'text');
  postcode.id = 'postcode';
  postcode.value = model.postcodeText;
  form.appendChild(field(doc, postcodeLabel, postcode));

  const reachLabel = make(doc, 'label', 'Reach (kilometres)', 'box-label');
  reachLabel.setAttribute('for', 'reach');
  const reach = make(doc, 'input') as HTMLInputElement;
  reach.setAttribute('type', 'number');
  reach.id = 'reach';
  reach.value = model.reachText;
  form.appendChild(field(doc, reachLabel, reach));

  for (const g of buildChoiceGroups(doc, model.way, model.limitMinutes, dispatch)) form.appendChild(g);

  const submit = make(doc, 'button', 'Show', 'submit');
  submit.setAttribute('type', 'submit');
  form.appendChild(submit);
  form.appendChild(button(doc, 'Print the sheet', 'print', onPrint));
  return form;
}

// "This trip" and "Wider area".
export function buildViewButtons(doc: Document, view: View, dispatch: Dispatch): HTMLElement {
  const g = group(doc, 'View', 'View');
  for (const v of VIEW_BUTTONS) {
    const b = button(doc, v.label, 'choice view-button', () => dispatch({ type: 'set-view', view: v.view }));
    b.setAttribute('aria-pressed', v.view === view ? 'true' : 'false');
    b.setAttribute('data-view', v.view);
    g.appendChild(b);
  }
  return g;
}

// ---- Cells, the trip and the credit ----

export function cellLine(doc: Document, cell: ShownCell): HTMLElement {
  const line = make(doc, 'div', undefined, 'cell');
  line.appendChild(make(doc, 'span', `${cell.label}: `, 'label'));
  line.appendChild(make(doc, 'span', cell.text, 'value'));
  return line;
}

// A line of the open account's card: a label that is a question ends in its own mark, with no colon after it.
export function cardLine(doc: Document, cell: ShownCell): HTMLElement {
  const line = make(doc, 'div', undefined, 'cell');
  line.appendChild(make(doc, 'span', cell.label.endsWith('?') ? `${cell.label} ` : `${cell.label}: `, 'label'));
  line.appendChild(make(doc, 'span', cell.text, 'value'));
  return line;
}

// The cells of one listed account, as the plain screen shows them. Used by the legacy render and by the screen's rows.
export function accountDetails(doc: Document, a: ListedAccountView, into: HTMLElement): void {
  into.appendChild(cellLine(doc, a.bankName));
  into.appendChild(cellLine(doc, a.accountName));
  into.appendChild(make(doc, 'div', `Branch: ${a.branchAddress.street}, ${a.branchAddress.city} ${a.branchAddress.zip}`, 'cell'));
  into.appendChild(make(doc, 'div', `Distance (km): ${a.bankDistanceKm}`, 'cell'));
  // One switch on terms.unread (account-terms). Text only, no link.
  if (a.terms.unread) {
    into.appendChild(make(doc, 'div', a.terms.termsNotReadText, 'terms-not-read'));
  } else {
    into.appendChild(cellLine(doc, a.terms.monthlyFee));
    into.appendChild(cellLine(doc, a.terms.feeWaivedHow));
    into.appendChild(cellLine(doc, a.terms.openingDeposit));
    into.appendChild(cellLine(doc, a.terms.overdraftRule));
    into.appendChild(cellLine(doc, a.terms.whoMayOpen));
    // Standards_Cell, before the page address and date read.
    into.appendChild(cellLine(doc, a.terms.standards));
  }
  into.appendChild(cellLine(doc, a.pageAddress));
  into.appendChild(cellLine(doc, a.dateRead));
}

// The legacy account item of the plain screen: one list item holding every cell.
export function accountItem(doc: Document, a: ListedAccountView): HTMLElement {
  const li = make(doc, 'li', undefined, 'account');
  accountDetails(doc, a, li);
  return li;
}

export function sourceDatesBlock(doc: Document, d: SourceDatesView): HTMLElement {
  const block = make(doc, 'div', undefined, 'source-dates');
  block.appendChild(make(doc, 'p', `FDIC register of institutions, read on ${d.registerReadAt}`));
  block.appendChild(make(doc, 'p', `FDIC offices copy, read on ${d.officesReadAt}`));
  block.appendChild(make(doc, 'p', `Census gazetteer, read on ${d.gazetteerReadAt}`));
  return block;
}

function legLine(doc: Document, leg: LegView, before: LegView | undefined): HTMLElement {
  if (leg.kind === 'walk') {
    // A walk after a ride is not a time to leave by: it starts at that ride's arrival, rounded up (bus-reach 7.9).
    const start = before?.kind === 'ride' ? arrivalClock(leg.startIso) : departureClock(leg.startIso);
    return make(doc, 'li', `Walk from ${start} to ${arrivalClock(leg.endIso)}`, 'leg');
  }
  const headsign = leg.headsign === null ? '' : ` towards ${leg.headsign}`;
  return make(
    doc,
    'li',
    `Bus ${leg.routeLabel}${headsign}: board at ${leg.boardingStopName} at ${departureClock(leg.departureIso)}, get off at ${leg.alightingStopName} at ${arrivalClock(leg.arrivalIso)}`,
    'leg',
  );
}

function tripItem(doc: Document, offer: TripOfferView): HTMLElement {
  const li = make(doc, 'li', undefined, 'trip-item');
  li.appendChild(cellLine(doc, offer.bankName));
  li.appendChild(make(doc, 'div', `Day and time: ${offer.dayAndTime.serviceDay} ${offer.dayAndTime.startTime}`, 'cell'));
  if (offer.isWalkOffer) {
    li.appendChild(make(doc, 'div', WALK_OFFER_WORDS, 'cell'));
  } else if (offer.trip !== null && offer.trip.firstDeparture !== null) {
    li.appendChild(make(doc, 'div', `First departure: ${departureClock(offer.trip.firstDeparture)}`, 'cell'));
  }
  if (offer.trip !== null) {
    // Only the rounding of seconds up to minutes, for display (bus-reach Requirement 7.9).
    li.appendChild(make(doc, 'div', `Time from the start: ${Math.ceil(offer.trip.tripMinutes / 60)} minutes`, 'cell'));
    const legs = make(doc, 'ol', undefined, 'legs');
    const shownLegs = offer.trip.legs;
    shownLegs.forEach((leg, i) => legs.appendChild(legLine(doc, leg, shownLegs[i - 1])));
    li.appendChild(legs);
  }
  return li;
}

// The agency's name as text, its one text link and its line. The Agency_Link is the page's one anchor element.
export function creditBlock(doc: Document, credit: { name: string; linkHref: string; linkText: string; line: string }): HTMLElement {
  const block = make(doc, 'div', undefined, 'agency-credit');
  block.appendChild(make(doc, 'p', credit.name, 'agency-name'));
  const linkLine = make(doc, 'p');
  const link = doc.createElement('a');
  link.textContent = credit.linkText;
  link.setAttribute('href', AGENCY_LINK_HREF);
  link.setAttribute('rel', 'noopener noreferrer');
  linkLine.appendChild(link);
  block.appendChild(linkLine);
  block.appendChild(make(doc, 'p', credit.line, 'agency-line'));
  return block;
}

// bus-reach Requirements 7, 8 and 9, as the legacy render shows the trips: the offered trips, the No_Trip_Line, the credit.
// The Count_Sentence and the Smallest_Minutes sentence are gone: the Headline replaces them (designed-screen Requirement 22).
export function tripsBlock(doc: Document, section: TripsSection): HTMLElement {
  const block = make(doc, 'div', undefined, 'trips');
  switch (section.kind) {
    case 'absent':
      block.appendChild(make(doc, 'p', section.text, 'trip-absent'));
      break;
    case 'none-for-postcode':
      block.appendChild(make(doc, 'p', section.sentence, 'trips-none'));
      break;
    case 'offered': {
      if (section.noTripLine !== null) block.appendChild(make(doc, 'p', section.noTripLine, 'no-trip-line'));
      if (section.offers.length > 0) {
        const list = make(doc, 'ul', undefined, 'trips-list');
        for (const offer of section.offers) list.appendChild(tripItem(doc, offer));
        block.appendChild(list);
      }
      if (section.showAgencyCredit) {
        block.appendChild(creditBlock(doc, { name: section.agencyName, linkHref: section.agencyLinkHref, linkText: 'The RTC website', line: section.agencyLine }));
      }
      break;
    }
  }
  return block;
}

// ---- The answer panel of the screen: the Headline, the rows, the open account, the small print ----

export interface OpenRowView {
  rowKey: number;
  branchAddress: string; // the address text that Directions goes to
  position: LatLon;
  trip: TripView | null;
}

export interface AnswerPanelModel {
  state: ScreenState;
  sheet: SheetModel;
  classes: RowClass[];
  ruleText: string;
  openRow: OpenRowView | null;
  tripAbsentText: string | null; // the Trip_Absent_Text, when the Trips_File is absent or unusable
  tripsNoneSentence: string | null; // the No_Trips_Sentence, when the file is usable and holds no trip for the postcode
  strip?: StripModel | null; // the closed strip; null or absent when the Closed_Input is absent
}

// ---- The closed strip (Requirement 15) ----

const pickText = (pick: string | number): string => String(pick);

// The sentence, the buttons ("All", "before 2019", each year, with its count) and the Closed_Count_Sentence. Each button is a
// visible button with a text label. With no closed branch the buttons are left out. Only text is set; no anchor.
export function buildStrip(doc: Document, strip: StripModel, dispatch: Dispatch, sentence?: string): HTMLElement {
  const block = make(doc, 'div', undefined, 'strip');
  block.appendChild(make(doc, 'p', sentence ?? strip.sentence, 'strip-sentence'));
  if (strip.all !== null) {
    const g = make(doc, 'div', undefined, 'strip-buttons');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', 'Pick a year');
    for (const b of [strip.all, ...strip.buttons]) {
      const el = button(doc, '', 'strip-button', b.enabled ? () => dispatch({ type: 'pick-year', year: b.pick }) : null);
      // The text reads "label count"; the stylesheet shows the figure first, then the bar, then the label.
      el.appendChild(make(doc, 'span', b.label, 'strip-label'));
      el.appendChild(doc.createTextNode(' '));
      el.appendChild(make(doc, 'span', String(b.count), 'strip-figure'));
      const bar = make(doc, 'span', undefined, 'strip-bar');
      // Proportional to the count against the strip's largest: a multiple of one token length. A count of 0 sets no height.
      if (b.barRatio > 0) bar.setAttribute('style', `height: calc(var(--m-row-height) * ${b.barRatio.toFixed(4)})`);
      bar.setAttribute('aria-hidden', 'true');
      el.appendChild(bar);
      el.setAttribute('data-year', pickText(b.pick));
      el.setAttribute('data-bar', b.barRatio.toFixed(2));
      el.setAttribute('aria-pressed', b.picked ? 'true' : 'false');
      if (!b.enabled) el.setAttribute('disabled', 'disabled');
      g.appendChild(el);
    }
    block.appendChild(g);
  }
  const count = make(doc, 'p', strip.countSentence, 'closed-count-sentence');
  count.setAttribute('data-count-sentence', 'true');
  block.appendChild(count);
  return block;
}

// Writes the Closed_Count_Sentence again, after the picture has been drawn and m is known.
export function refreshCountSentence(root: HTMLElement | null, text: string): void {
  if (root === null || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-count-sentence]').forEach((el) => {
    el.textContent = text;
  });
}

// Marks the chosen Way_Button and Limit_Button as pressed, after a press. A made-up element that cannot search is left alone.
export function refreshChoices(root: HTMLElement | null, state: ScreenState): void {
  if (root === null || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-way]').forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-way') === state.way ? 'true' : 'false'));
  root.querySelectorAll('[data-minutes]').forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-minutes') === String(state.limitMinutes) ? 'true' : 'false'));
}

export function refreshViewButtons(root: HTMLElement | null, state: ScreenState): void {
  if (root === null || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-view') === state.view ? 'true' : 'false'));
}

// The open account's trip as steps: each leg with its stops, its Route_Label, its Headsign, the First_Departure,
// the Day_And_Time, and the Agency_Credit with it.
function tripSteps(doc: Document, trip: CardTrip): HTMLElement {
  const block = make(doc, 'div', undefined, 'trip');
  const steps = make(doc, 'ol', undefined, 'steps');
  for (const step of trip.steps) steps.appendChild(make(doc, 'li', step.text, `step ${step.kind}`));
  block.appendChild(steps);
  if (trip.firstDepartureText !== null) block.appendChild(make(doc, 'p', trip.firstDepartureText, 'first-departure'));
  if (trip.walkOfferWords !== null) block.appendChild(make(doc, 'p', trip.walkOfferWords, 'walk-offer'));
  block.appendChild(make(doc, 'p', trip.dayAndTime.text, 'day-and-time'));
  block.appendChild(creditBlock(doc, trip.credit));
  return block;
}

// "Directions" and "See the street": plain buttons. The addresses are built only when one is pressed.
export function mapsButtons(doc: Document, open: OpenRowView, win: { open(url: string, target: string, features: string): unknown }): HTMLElement {
  const wrap = make(doc, 'div', undefined, 'maps-buttons');
  wrap.appendChild(button(doc, 'Directions', 'maps-button', () => openInNewTab(win, directionsUrl(open.branchAddress, open.trip))));
  wrap.appendChild(button(doc, 'See the street', 'maps-button', () => openInNewTab(win, streetUrl(open.position))));
  return wrap;
}

function rowItem(
  doc: Document,
  row: SheetRow,
  cls: RowClass | undefined,
  model: AnswerPanelModel,
  dispatch: Dispatch,
  win: { open(url: string, target: string, features: string): unknown },
): HTMLElement {
  const isOpen = model.state.openRowKey === row.rowKey;
  const li = make(doc, 'li', undefined, 'account');
  li.setAttribute('data-row', String(row.rowKey));
  li.setAttribute('data-reach', cls?.reach ?? 'no-trip');
  li.setAttribute('data-open', isOpen ? 'true' : 'false');
  const head = button(doc, '', 'row', () => dispatch({ type: 'open-row', rowKey: row.rowKey }));
  head.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  const minutes = make(doc, 'span', row.minutesText, 'minutes');
  if (cls?.struckThrough === true) minutes.setAttribute('data-struck', 'true');
  head.appendChild(minutes);
  if (row.wayText !== null) head.appendChild(make(doc, 'span', row.wayText, 'way'));
  head.appendChild(make(doc, 'span', row.cells[0]?.text ?? '', 'bank-name'));
  head.appendChild(make(doc, 'span', row.cells[1]?.text ?? '', 'account-name'));
  if (row.reachNote === 'no trip computed here') head.appendChild(make(doc, 'span', row.reachNote, 'no-trip-text'));
  li.appendChild(head);

  const details = make(doc, 'div', undefined, 'details');
  if (isOpen) {
    li.setAttribute('data-card', cls?.reach === 'out' ? 'open and out of reach' : 'open');
    if (model.sheet.openTrip !== null && model.sheet.openTrip.rowKey === row.rowKey) details.appendChild(tripSteps(doc, model.sheet.openTrip.trip));
    else if (model.tripAbsentText !== null) {
      // The Trip_Absent_Text stands once on the screen, in the list above the rows, not again in the card.
    } else if (model.sheet.openNote !== null) details.appendChild(make(doc, 'p', model.sheet.openNote, 'no-trip-text'));
    if (model.openRow !== null && model.openRow.rowKey === row.rowKey) details.appendChild(mapsButtons(doc, model.openRow, win));
  }
  details.appendChild(make(doc, 'div', `Branch: ${row.branchAddressText}`, 'cell'));
  details.appendChild(make(doc, 'div', row.distanceText, 'cell'));
  for (const c of row.cells) details.appendChild(cardLine(doc, c));
  if (row.termsNotRead !== null) details.appendChild(make(doc, 'div', row.termsNotRead, 'terms-not-read'));
  li.appendChild(details);
  return li;
}

export function smallPrintBlock(doc: Document, print: SmallPrint): HTMLElement {
  const block = make(doc, 'footer', undefined, 'small-print');
  const dates = make(doc, 'div', undefined, 'source-dates');
  for (const line of print.sourceLines) dates.appendChild(make(doc, 'p', line));
  block.appendChild(dates);
  block.appendChild(make(doc, 'p', print.walkRule, 'walk-rule'));
  block.appendChild(make(doc, 'p', print.notEndorsed, 'disclaimer'));
  return block;
}

// The whole answer as the list and the sheet: one document, shown on screen and printed by the print stylesheet.
export function buildAnswerPanel(
  doc: Document,
  model: AnswerPanelModel,
  dispatch: Dispatch,
  win: { open(url: string, target: string, features: string): unknown },
): HTMLElement {
  const panel = make(doc, 'div', undefined, 'answer-panel');
  const head = make(doc, 'div', undefined, 'headline-block');
  head.appendChild(make(doc, 'h2', model.sheet.headline, 'headline'));
  if (model.sheet.noTripLine !== null) head.appendChild(make(doc, 'p', model.sheet.noTripLine, 'no-trip-line'));
  head.appendChild(make(doc, 'p', model.sheet.fromLine, 'from-line'));
  head.appendChild(make(doc, 'p', model.ruleText, 'rule-text'));
  panel.appendChild(head);
  if (model.tripAbsentText !== null) panel.appendChild(make(doc, 'p', model.tripAbsentText, 'trip-absent'));
  if (model.tripsNoneSentence !== null) panel.appendChild(make(doc, 'p', model.tripsNoneSentence, 'trips-none'));
  const byKey = new Map(model.classes.map((c) => [c.rowKey, c]));
  const list = make(doc, 'ul', undefined, 'accounts');
  for (const row of model.sheet.rows) list.appendChild(rowItem(doc, row, byKey.get(row.rowKey), model, dispatch, win));
  panel.appendChild(list);
  if (model.strip !== null && model.strip !== undefined) panel.appendChild(buildStrip(doc, model.strip, dispatch, model.sheet.closedPart?.sentence));
  panel.appendChild(make(doc, 'p', DISTANCE_SENTENCE, 'distance-sentence'));
  panel.appendChild(smallPrintBlock(doc, model.sheet.smallPrint));
  return panel;
}

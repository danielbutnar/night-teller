// The screen model (designed-screen design, "The screen model"; Requirements 3, 4, 10, 12, 17). Pure and DOM-free:
// no file, no network, no clock, no picture mode. The list, the Headline, the open account's card, the small print and the
// sheet are the same whichever picture module drew the picture, or none.
// Status: not run. Nothing here has been seen working on the page in this repository.
import type { ScreenState } from './screen-state.js';
import type { LatLon } from '../picture/geo.js';
import type {
  BuildingArea,
  OpenTripGeometry,
  PictureInput,
  PictureRow,
  StreetArea,
  TripLeg,
  Way,
} from '../picture/picture-types.js';
import type { Band } from '../picture/rects.js';
import type { BranchTrips, LegView, TripView, TripsRecord } from './trips.js';
import { stripModel, type ClosedInput } from './closed.js';
import {
  AGENCY_LINE,
  AGENCY_LINK_HREF,
  AGENCY_NAME,
  DISCLAIMER,
  TRIP_ABSENT_TEXT,
  WALK_OFFER_WORDS,
  noTripLineText,
  type ListedAccountView,
  type ShownCell,
  type SourceDatesView,
} from './view-model.js';

export type { Way };

// ---- Rows, the Headline and the No_Trip_Line (Requirement 3) ----

// What a row needs to be matched to its trips: the table row number and the register's number of its bank.
export interface RowRef {
  rowKey: number;
  cert: number;
}

export type Reach = 'in' | 'out' | 'no-trip';

export const NO_MINUTES_TEXT = '\u2013'; // an en dash (Requirement 3.5)
export const NO_TRIP_TEXT = 'no trip computed here';

export interface RowClass {
  rowKey: number;
  cert: number;
  reach: Reach;
  seconds: number | null; // the trip's seconds, as the Trips_File holds them
  minutes: number | null; // whole minutes, rounded up; null for a row with no trip
  minutesText: string; // the minutes as text, or an en dash
  wayText: 'on foot' | 'by bus' | null;
  isBusTrip: boolean; // the trip shown holds a ride, in the way "On foot or by bus"
  hasMark: boolean; // a row with a trip has a mark in the picture; a row with no trip has none
  struckThrough: boolean; // the minutes of a row out of reach
  grey: boolean; // a row out of reach
  noTripText: string | null; // `no trip computed here` for a row with no trip
  trip: TripView | null; // the trip of the chosen way
}

function hasRide(trip: TripView): boolean {
  return trip.legs.some((leg) => leg.kind === 'ride');
}

// Compares in seconds, as `offerBranches` of bus-reach does, and takes the trip of the chosen way: `trip` for the bus,
// `walkingJourney` for on foot. The first entry of a cert wins. Pure; takes no picture mode (Requirement 3.13, 7.8).
export function classifyRows(rows: RowRef[], branchTrips: BranchTrips[] | null, way: Way, limitMinutes: number): RowClass[] {
  const byCert = new Map<number, BranchTrips>();
  for (const entry of branchTrips ?? []) if (!byCert.has(entry.cert)) byCert.set(entry.cert, entry);
  const limitSeconds = limitMinutes * 60;
  return rows.map((r): RowClass => {
    const entry = byCert.get(r.cert);
    if (entry === undefined) {
      return {
        rowKey: r.rowKey,
        cert: r.cert,
        reach: 'no-trip',
        seconds: null,
        minutes: null,
        minutesText: NO_MINUTES_TEXT,
        wayText: null,
        isBusTrip: false,
        hasMark: false,
        struckThrough: false,
        grey: false,
        noTripText: NO_TRIP_TEXT,
        trip: null,
      };
    }
    const trip = way === 'foot' ? entry.walkingJourney : entry.trip;
    const seconds = trip.tripMinutes;
    const reach: Reach = seconds <= limitSeconds ? 'in' : 'out';
    const minutes = Math.ceil(seconds / 60);
    const bus = way === 'bus' && hasRide(trip);
    return {
      rowKey: r.rowKey,
      cert: r.cert,
      reach,
      seconds,
      minutes,
      minutesText: String(minutes),
      wayText: bus ? 'by bus' : 'on foot',
      isBusTrip: bus,
      hasMark: true,
      struckThrough: reach === 'out',
      grey: reach === 'out',
      noTripText: null,
      trip,
    };
  });
}

export function reachCounts(classes: RowClass[]): { in: number; out: number; noTrip: number } {
  let inCount = 0;
  let outCount = 0;
  let noTrip = 0;
  for (const c of classes) {
    if (c.reach === 'in') inCount += 1;
    else if (c.reach === 'out') outCount += 1;
    else noTrip += 1;
  }
  return { in: inCount, out: outCount, noTrip };
}

// The three forms of `ui.md`, "The main part: the answer". The number is the count of rows in reach.
export function headline(inReachCount: number, limitMinutes: number): string {
  if (inReachCount === 0) return `No low-cost account at a branch you can reach in ${limitMinutes} minutes`;
  if (inReachCount === 1) return `1 low-cost account at a branch you can reach in ${limitMinutes} minutes`;
  return `${inReachCount} low-cost accounts at branches you can reach in ${limitMinutes} minutes`;
}

// The line of bus-reach, kept under the Headline whenever it applies; null when no row lacks a trip.
export function noTripLine(noTripCount: number): string | null {
  return noTripLineText(noTripCount);
}

export type { ScreenState };

// ---- The open account's card, the small print and the line under the Headline (Requirements 3.4, 4, 17.4) ----

// The agency's name, its one text link and its line, in the words of bus-reach. They stand with every trip shown.
export interface AgencyCredit {
  name: string;
  linkHref: string;
  linkText: string;
  line: string;
}

export const AGENCY_LINK_TEXT = 'The RTC website';

export function agencyCredit(): AgencyCredit {
  return { name: AGENCY_NAME, linkHref: AGENCY_LINK_HREF, linkText: AGENCY_LINK_TEXT, line: AGENCY_LINE };
}

// The day and the time that the trips were computed for, as the Trips_Record holds them (never computed here).
export interface DayAndTime {
  serviceDay: string;
  startTime: string;
  text: string;
}

export function dayAndTime(record: TripsRecord): DayAndTime {
  return { serviceDay: record.serviceDay, startTime: record.startTime, text: `Day and time: ${record.serviceDay} ${record.startTime}` };
}

export interface CardStep {
  kind: 'walk' | 'ride';
  text: string;
}

export interface CardTrip {
  steps: CardStep[];
  firstDepartureText: string | null; // `First departure: …` for a trip with a ride
  walkOfferWords: string | null; // `No bus is faster.` for a Walking_Journey in the bus way
  dayAndTime: DayAndTime;
  credit: AgencyCredit;
}

export type CardState = 'open' | 'open and out of reach';

export interface CardModel {
  state: CardState;
  account: ListedAccountView;
  branchAddressText: string;
  trip: CardTrip | null;
  absentText: string | null; // the Trip_Absent_Text, when the Trips_File is absent or unusable
  noTripText: string | null; // `no trip computed here`, when the file is usable and holds no trip for the row
}

// One step of a leg, in the words the plain screen already uses. Times and names are the Trips_File's; nothing is computed.
function stepOf(leg: LegView): CardStep {
  if (leg.kind === 'walk') return { kind: 'walk', text: `Walk from ${leg.startIso} to ${leg.endIso}` };
  const headsign = leg.headsign === null ? '' : ` towards ${leg.headsign}`;
  return {
    kind: 'ride',
    text: `Bus ${leg.routeLabel}${headsign}: board at ${leg.boardingStopName} at ${leg.departureIso}, get off at ${leg.alightingStopName} at ${leg.arrivalIso}`,
  };
}

// Takes trip fields from the Trips_File only; computes no time, stop or route. `trip` is the trip of the chosen way, or
// null; `record` is null when the Trips_File is absent or unusable (Requirement 4.8).
export function cardModel(input: {
  account: ListedAccountView;
  reach: Reach;
  trip: TripView | null;
  record: TripsRecord | null;
  way: Way;
}): CardModel {
  const { account, reach, trip, record, way } = input;
  const a = account.branchAddress;
  const base = {
    state: (reach === 'out' ? 'open and out of reach' : 'open') as CardState,
    account,
    branchAddressText: `${a.street}, ${a.city} ${a.zip}`,
  };
  if (record === null) return { ...base, trip: null, absentText: TRIP_ABSENT_TEXT, noTripText: null };
  if (trip === null) return { ...base, trip: null, absentText: null, noTripText: NO_TRIP_TEXT };
  const holdsRide = trip.legs.some((leg) => leg.kind === 'ride');
  return {
    ...base,
    trip: {
      steps: trip.legs.map(stepOf),
      firstDepartureText: holdsRide && trip.firstDeparture !== null ? `First departure: ${trip.firstDeparture}` : null,
      walkOfferWords: way === 'bus' && !holdsRide ? WALK_OFFER_WORDS : null,
      dayAndTime: dayAndTime(record),
      credit: agencyCredit(),
    },
    absentText: null,
    noTripText: null,
  };
}

export interface SmallPrint {
  sourceLines: string[]; // the three sources and the dates they were read
  walkRule: string;
  notEndorsed: string; // once
  // Present only when a trip is shown anywhere (Requirement 4.5): the day and time, and the agency's credit.
  trip: { dayAndTime: DayAndTime; credit: AgencyCredit } | null;
}

export const WALK_RULE_TEXT = 'A walk is the straight line times 1.3, at 4.5 km an hour.';

export function smallPrint(sourceDates: SourceDatesView, record: TripsRecord | null, tripShown: boolean): SmallPrint {
  return {
    sourceLines: [
      `FDIC register of institutions, read on ${sourceDates.registerReadAt}`,
      `FDIC offices copy, read on ${sourceDates.officesReadAt}`,
      `Census gazetteer, read on ${sourceDates.gazetteerReadAt}`,
    ],
    walkRule: WALK_RULE_TEXT,
    notEndorsed: DISCLAIMER,
    trip: tripShown && record !== null ? { dayAndTime: dayAndTime(record), credit: agencyCredit() } : null,
  };
}

// The line under the Headline: where the answer starts from, then what "low-cost" means here in the project's own words.
export function underHeadline(postcode: string, ruleText: string): string[] {
  return [`From the centre of ${postcode}, with no car.`, ruleText];
}

// ---- The sheet model and the picture's input (Requirements 10.2, 12.2, 17) ----

export interface ScreenRow extends RowRef {
  account: ListedAccountView; // the row as the list shows it
  position: LatLon; // the branch
}

// What the screen model needs of the Answer, in the Answer's order.
export interface ScreenAnswer {
  postcode: string;
  start: LatLon;
  rows: ScreenRow[];
  sourceDates: SourceDatesView;
  ruleText: string;
}

export interface SheetRow {
  rowKey: number;
  minutesText: string;
  wayText: 'on foot' | 'by bus' | null;
  reachNote: 'out of reach' | 'no trip computed here' | null;
  cells: ShownCell[]; // the cells the list shows, character for character, in the list's order
  termsNotRead: string | null; // the fixed text of an account whose page was not read
  branchAddressText: string;
  distanceText: string;
}

export interface SheetModel {
  postcode: string;
  headline: string;
  noTripLine: string | null;
  fromLine: string;
  ruleText: string;
  rows: SheetRow[];
  // The open row's trip with the day and time and the agency's credit, or null when it has none.
  openTrip: { rowKey: number; trip: CardTrip } | null;
  openNote: string | null; // the Trip_Absent_Text or `no trip computed here` for an open row with no trip
  smallPrint: SmallPrint;
  // The Strip's part of the sheet (Requirement 17.7): its sentence and the count of each button; null when the Closed_Input is
  // absent. It takes no year pick and no count of crosses, so the sheet is the same for every view, year and picture mode.
  closedPart: { sentence: string; lines: string[] } | null;
}

function closedPartOf(closed: ClosedInput | null, reachKm: number): SheetModel['closedPart'] {
  if (closed === null) return null;
  const strip = stripModel(closed, reachKm, 'all', 0);
  if (strip === null) return null;
  const buttons = strip.all === null ? [] : [strip.all, ...strip.buttons];
  return { sentence: strip.sentence, lines: buttons.map((b) => `${b.label}: ${b.count}`) };
}

function listCells(a: ListedAccountView): ShownCell[] {
  const cells: ShownCell[] = [a.bankName, a.accountName];
  if (!a.terms.unread) {
    cells.push(a.terms.monthlyFee, a.terms.feeWaivedHow, a.terms.openingDeposit, a.terms.overdraftRule, a.terms.whoMayOpen, a.terms.standards);
  }
  cells.push(a.pageAddress, a.dateRead);
  return cells;
}

// The printed sheet is the answer as text. It holds no picture data and takes no view, year or picture mode.
export function sheetModel(input: {
  answer: ScreenAnswer;
  classes: RowClass[];
  openRowKey: number | null;
  record: TripsRecord | null;
  way: Way;
  limitMinutes: number;
  closed?: ClosedInput | null;
  reachKm?: number;
}): SheetModel {
  const { answer, classes, openRowKey, record, way, limitMinutes } = input;
  const counts = reachCounts(classes);
  const byKey = new Map(classes.map((c) => [c.rowKey, c]));
  const rows = answer.rows.map((r): SheetRow => {
    const c = byKey.get(r.rowKey);
    const a = r.account;
    return {
      rowKey: r.rowKey,
      minutesText: c?.minutesText ?? NO_MINUTES_TEXT,
      wayText: c?.wayText ?? null,
      reachNote: c === undefined || c.reach === 'no-trip' ? NO_TRIP_TEXT : c.reach === 'out' ? 'out of reach' : null,
      cells: listCells(a),
      termsNotRead: a.terms.unread ? a.terms.termsNotReadText : null,
      branchAddressText: `${a.branchAddress.street}, ${a.branchAddress.city} ${a.branchAddress.zip}`,
      distanceText: `Distance (km): ${a.bankDistanceKm}`,
    };
  });
  const open = openRowKey === null ? undefined : answer.rows.find((r) => r.rowKey === openRowKey);
  let openTrip: SheetModel['openTrip'] = null;
  let openNote: string | null = null;
  if (open !== undefined) {
    const c = byKey.get(open.rowKey);
    const card = cardModel({ account: open.account, reach: c?.reach ?? 'no-trip', trip: c?.trip ?? null, record, way });
    if (card.trip !== null) openTrip = { rowKey: open.rowKey, trip: card.trip };
    else openNote = card.absentText ?? card.noTripText;
  }
  return {
    postcode: answer.postcode,
    headline: headline(counts.in, limitMinutes),
    noTripLine: noTripLine(counts.noTrip),
    fromLine: underHeadline(answer.postcode, answer.ruleText)[0]!,
    ruleText: answer.ruleText,
    rows,
    openTrip,
    openNote,
    smallPrint: smallPrint(answer.sourceDates, record, openTrip !== null),
    closedPart: closedPartOf(input.closed ?? null, input.reachKm ?? 0),
  };
}

// "09:52", "09:52:00" or an ISO date and time: the seconds of the day it ends with, or null.
function clockSeconds(text: string): number | null {
  const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?$/.exec(text.trim());
  if (m === null) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0);
}

// The geometry of the open row's trip, from the positions that the Trips_File holds. A walk joins the end of the leg before
// it (the start at first) to the boarding position of the next ride, or to the branch after the last ride. The minutes at a
// ride's arrival come from the Trips_File's clock times and the Trips_Record's start time and only light the picture.
function openGeometry(trip: TripView, start: LatLon, branch: LatLon, record: TripsRecord | null, fallbackMinutes: number): OpenTripGeometry {
  const startSeconds = record === null ? null : clockSeconds(record.startTime);
  const legs: TripLeg[] = [];
  let cursor = start;
  trip.legs.forEach((leg, i) => {
    if (leg.kind === 'walk') {
      const next = trip.legs.slice(i + 1).find((l) => l.kind === 'ride');
      const to = next !== undefined && next.kind === 'ride' ? next.boardingPosition : branch;
      legs.push({ kind: 'walk', from: cursor, to });
      cursor = to;
      return;
    }
    const arrival = clockSeconds(leg.arrivalIso);
    let minutes = fallbackMinutes;
    if (arrival !== null && startSeconds !== null) {
      const span = arrival >= startSeconds ? arrival - startSeconds : arrival + 86400 - startSeconds;
      minutes = Math.ceil(span / 60);
    }
    legs.push({
      kind: 'ride',
      from: leg.boardingPosition,
      to: leg.alightingPosition,
      boardingLabel: leg.boardingStopName,
      alightingLabel: leg.alightingStopName,
      departClock: leg.departureIso,
      arriveClock: leg.arrivalIso,
      arriveMinutesFromStart: minutes,
    });
    cursor = leg.alightingPosition;
  });
  return { legs };
}

// Builds the Picture_Input of the design from the state, the answer, the classified rows, the Trips_Record and the parsed
// files. `closed` stays null until the closed-branches input is supplied.
export function pictureInputFor(input: {
  state: ScreenState;
  answer: ScreenAnswer;
  classes: RowClass[];
  record: TripsRecord | null;
  frame: { scene: { width: number; height: number }; layout: 'overlay' | 'stacked'; band: Band };
  streets: StreetArea | null;
  buildings: BuildingArea | null;
}): PictureInput {
  const { state, answer, classes, record, frame } = input;
  const byKey = new Map(classes.map((c) => [c.rowKey, c]));
  const rows = answer.rows.map((r): PictureRow => {
    const c = byKey.get(r.rowKey);
    return {
      rowKey: r.rowKey,
      bankName: r.account.bankName.text,
      position: r.position,
      reach: c?.reach ?? 'no-trip',
      minutes: c?.minutes ?? null,
      isBusTrip: c?.isBusTrip ?? false,
    };
  });
  const openRow = state.openRowKey === null ? undefined : answer.rows.find((r) => r.rowKey === state.openRowKey);
  const openClass = openRow === undefined ? undefined : byKey.get(openRow.rowKey);
  const open =
    openRow !== undefined && openClass !== undefined && openClass.trip !== null
      ? openGeometry(openClass.trip, answer.start, openRow.position, record, openClass.minutes ?? 0)
      : null;
  return {
    start: { postcode: answer.postcode, lat: answer.start.lat, lon: answer.start.lon },
    scene: frame.scene,
    layout: frame.layout,
    band: frame.band,
    limitMinutes: state.limitMinutes,
    way: state.way,
    view: state.view,
    rows,
    openRowKey: state.openRowKey,
    open,
    closed: null,
    yearPick: state.yearPick,
    streets: input.streets,
    buildings: input.buildings,
  };
}

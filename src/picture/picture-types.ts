// The types that the two picture modules share (designed-screen design, "Shared state: ScreenState and PictureInput"). Pure.
import type { LatLon } from './geo.js';
import type { Band } from './rects.js';

export type Way = 'foot' | 'bus'; // "On foot" | "On foot or by bus"
export type View = 'this-trip' | 'wider-area';
export type YearPick = 'all' | 'before-2019' | number; // a year since 2019

// ---- The street file and the building file (design, "Data Models") ----

export interface Box5 {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface StreetArea {
  postcode: string;
  originE5: number; // longitude times 100,000
  originN5: number; // latitude times 100,000
  boxE5: Box5; // offsets from the origin
  streets: Array<{ c: 1 | 2 | 3; n?: string; p: number[] }>; // class large=1, middle=2, small=3; name only for 1; p = x0,y0,x1,y1,…
  parks: Array<{ p: number[] }>;
}

export interface StreetFile {
  format: 1;
  area: StreetArea;
}

export interface BuildingArea {
  postcode: string;
  originE5: number;
  originN5: number;
  boxE5: Box5;
  buildings: Array<{ k: string; h: number | null; p: number[] }>; // kind (the building tag), height in metres or null, outline x0,y0,…
}

export interface BuildingFile {
  format: 1;
  area: BuildingArea;
}

export interface OsmNote {
  addressAsked: string;
  requestsMade: number;
  requestedAt: string; // ISO date and time the script asked
  box: Box5;
  recordsReceived: number;
}

// ---- What both picture modules are given ----

export interface PictureRow {
  rowKey: number;
  bankName: string; // plain text, for the names of badges and flags
  position: LatLon; // the branch
  reach: 'in' | 'out' | 'no-trip';
  minutes: number | null; // whole minutes, rounded up, as the list shows; null for 'no-trip'
  isBusTrip: boolean;
}

export type TripLeg =
  | { kind: 'walk'; from: LatLon; to: LatLon }
  | {
      kind: 'ride';
      from: LatLon;
      to: LatLon;
      boardingLabel: string;
      alightingLabel: string;
      departClock: string;
      arriveClock: string;
      arriveMinutesFromStart: number;
    };

// Geometry of the open row's trip. A ride's ends are the boarding and alighting positions that the Trips_File holds.
export interface OpenTripGeometry {
  legs: TripLeg[];
}

export interface PictureClosed {
  branches: Array<{ id: string; bankName: string; position: LatLon; closedDate: string; year: number }>;
  countOfPick: number; // n of the count sentence: the count on the chosen button
}

export interface PictureInput {
  start: { postcode: string; lat: number; lon: number };
  scene: { width: number; height: number }; // px, measured by the host
  layout: 'overlay' | 'stacked';
  band: Band; // the free band, px
  limitMinutes: number;
  way: Way;
  view: View;
  rows: PictureRow[]; // list order (nearest first)
  openRowKey: number | null;
  open: OpenTripGeometry | null; // the open row's trip, or null
  closed: PictureClosed | null; // null when the closed input is absent
  yearPick: YearPick;
  streets: StreetArea | null;
  buildings: BuildingArea | null;
}

// ---- What both picture modules give back ----

export type Overlay =
  | { kind: 'open-flag'; rowKey: number; text: string[]; x: number; y: number; grey: boolean; ariaLabel: string }
  | { kind: 'badge'; rowKey: number; text: string; x: number; y: number; grey: boolean; ariaLabel: string }
  | { kind: 'start-flag'; text: string[]; x: number; y: number }
  | { kind: 'stop-label'; text: string[]; x: number; y: number }
  | { kind: 'ring-label'; text: string; x: number; y: number }
  | { kind: 'closed-flag'; id: string; text: string[]; x: number; y: number };

export interface LitSummary {
  well: number;
  last5: number;
  out: number;
}

export interface PictureOutput {
  mode: 'city' | 'flat';
  svg: string; // the whole SVG as one string, set once per change
  name: string; // the SVG's accessible name
  credit: string; // the credit line for this mode
  overlays: Overlay[]; // flags, badges, labels: the page's own elements, placed at pixels
  crossesDrawn: number; // m of the closed strip's count sentence
  lit: LitSummary; // counts per grade; used by tests, not shown
}

// Both modules implement this. Pure.
export interface PictureModule {
  readonly id: 'city' | 'flat';
  compose(input: PictureInput): PictureOutput;
}

// The one report. The host attaches it to every overlay of kind 'badge'.
export type BadgeReport = (rowKey: number) => void;

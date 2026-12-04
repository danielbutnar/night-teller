// The Trips_File's types and its reader (bus-reach Requirements 6, 8, 13). Pure: takes already-fetched text, opens no
// file and imports nothing from src/timetable/, so the page's build carries no node module.
// Status: not run. Nothing here has been seen working on a real Trips_File in this repository.

export interface RideView {
  boardingStopName: string;
  alightingStopName: string;
  // The stop records' own positions (designed-screen Requirement 22.5). The reader requires both on every ride.
  boardingPosition: { lat: number; lon: number };
  alightingPosition: { lat: number; lon: number };
  departureIso: string;
  arrivalIso: string;
  routeLabel: string;
  headsign: string | null;
}

export type LegView = { kind: 'walk'; startIso: string; endIso: string } | ({ kind: 'ride' } & RideView);

export interface TripView {
  legs: LegView[];
  tripMinutes: number;
  firstDeparture: string | null;
}

// feedVersion null is the statement that the Timetable gives none (Requirement 13.3).
export interface TripsRecord {
  serviceDay: string;
  startTime: string;
  reachKm: number;
  feedVersion: string | null;
}

export interface BranchTrips {
  cert: number;
  trip: TripView;
  walkingJourney: TripView;
}

export type TripsFileRead =
  | { ok: true; record: TripsRecord; byPostcode: Map<string, BranchTrips[]> }
  | { ok: false };

const UNUSABLE: TripsFileRead = { ok: false };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// designed-screen Requirement 22.5: a latitude and a longitude that are finite numbers.
function isPosition(value: unknown): boolean {
  return isObject(value) && typeof value.lat === 'number' && Number.isFinite(value.lat) && typeof value.lon === 'number' && Number.isFinite(value.lon);
}

// Every ride of the trip carries both positions; a ride without them makes the file malformed.
function ridesHavePositions(trip: Record<string, unknown>): boolean {
  if (!Array.isArray(trip.legs)) return true;
  return trip.legs.every((leg) => !isObject(leg) || leg.kind !== 'ride' || (isPosition(leg.boardingPosition) && isPosition(leg.alightingPosition)));
}

// Requirement 8.4, 13.10: an absent file, a refusal, an empty file, text that is not JSON, no record, or a record
// missing its Service_Day, Start_Time or Reach all give { ok: false }.
export function readTripsFile(fileTextOrError: string | Error | undefined): TripsFileRead {
  if (typeof fileTextOrError !== 'string' || fileTextOrError.trim() === '') return { ok: false };
  let file: unknown;
  try {
    file = JSON.parse(fileTextOrError);
  } catch {
    return { ok: false };
  }
  if (!isObject(file) || !isObject(file.record) || !Array.isArray(file.trips)) return { ok: false };
  const { serviceDay, startTime, reachKm, feedVersion } = file.record;
  if (typeof serviceDay !== 'string' || serviceDay === '') return UNUSABLE;
  if (typeof startTime !== 'string' || startTime === '') return UNUSABLE;
  if (typeof reachKm !== 'number' || !Number.isFinite(reachKm)) return UNUSABLE;
  const record: TripsRecord = {
    serviceDay,
    startTime,
    reachKm,
    feedVersion: typeof feedVersion === 'string' ? feedVersion : null,
  };
  const byPostcode = new Map<string, BranchTrips[]>();
  for (const entry of file.trips) {
    if (!isObject(entry) || typeof entry.postcode !== 'string' || typeof entry.cert !== 'number') return UNUSABLE;
    if (!isObject(entry.trip) || !isObject(entry.walkingJourney)) return UNUSABLE;
    if (!ridesHavePositions(entry.trip) || !ridesHavePositions(entry.walkingJourney)) return UNUSABLE;
    const list = byPostcode.get(entry.postcode) ?? [];
    list.push({
      cert: entry.cert,
      trip: entry.trip as unknown as TripView,
      walkingJourney: entry.walkingJourney as unknown as TripView,
    });
    byPostcode.set(entry.postcode, list);
  }
  return { ok: true, record, byPostcode };
}

// bus-reach Requirement 7.9 (amended): every clock time is HH:MM. A time at which a person leaves or boards is rounded
// down to the minute, so the page never tells anyone to come later than the bus; a time of arrival is rounded up.
// Input is the Trips_File's HH:MM:SS (hours may pass 24). Anything else is returned unchanged.
function clockMinutes(clock: string, up: boolean): string {
  const m = /^(\d{1,3}):(\d{2}):(\d{2})$/.exec(clock);
  if (m === null) return clock;
  let total = Number(m[1]) * 60 + Number(m[2]) + (up && Number(m[3]) > 0 ? 1 : 0);
  const hours = Math.floor(total / 60);
  total -= hours * 60;
  return `${String(hours).padStart(2, '0')}:${String(total).padStart(2, '0')}`;
}
export const departureClock = (clock: string): string => clockMinutes(clock, false);
export const arrivalClock = (clock: string): string => clockMinutes(clock, true);

// The offer rules (bus-reach Requirements 7.5 to 7.12, 7.18). tripMinutes holds whole seconds (Glossary: Trip_Minutes is
// held in seconds and shown in minutes rounded up), so the comparison with the chosen minutes is made in seconds.
export type Mode = 'bus' | 'foot';
export const CHOSEN_MINUTES_OPTIONS = [15, 30, 45] as const; // changed 4 December 2026 by the spec `designed-screen`, Requirement 22
export const DEFAULT_MODE: Mode = 'bus';
export const DEFAULT_MINUTES = 30;

export interface OfferedBranch {
  cert: number;
  trip: TripView;
  isWalkOffer: boolean;
}

export interface OfferResult {
  offered: OfferedBranch[];
  accountsInReach: number;
  withinMinutes: number;
  noTripComputed: number;
}

function tripFor(entry: BranchTrips, mode: Mode): TripView {
  return mode === 'foot' ? entry.walkingJourney : entry.trip;
}

function hasRideLeg(trip: TripView): boolean {
  return trip.legs.some((leg) => leg.kind === 'ride');
}

// `certsInReach` comes from the caller (the Answer); this function never decides what is in reach. A cert in reach
// with no entry in `branchTrips` counts as having no trip computed and is never within the minutes.
export function offerBranches(
  branchTrips: BranchTrips[],
  certsInReach: number[],
  mode: Mode,
  chosenMinutes: number,
): OfferResult {
  const byCert = new Map<number, BranchTrips>();
  for (const entry of branchTrips) if (!byCert.has(entry.cert)) byCert.set(entry.cert, entry);
  const certs = [...new Set(certsInReach)];
  const limitSeconds = chosenMinutes * 60;
  const offered: OfferedBranch[] = [];
  let noTripComputed = 0;
  for (const cert of certs) {
    const entry = byCert.get(cert);
    if (entry === undefined) {
      noTripComputed += 1;
      continue;
    }
    const trip = tripFor(entry, mode);
    if (trip.tripMinutes <= limitSeconds) {
      offered.push({ cert, trip, isWalkOffer: mode === 'bus' && !hasRideLeg(trip) });
    }
  }
  return { offered, accountsInReach: certs.length, withinMinutes: offered.length, noTripComputed };
}

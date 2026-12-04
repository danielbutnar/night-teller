// Earliest-arrival search over a Timetable (bus-reach Requirements 3, 4). Pure: no file access, no network.
// Label-correcting search: for each stop, the earliest time a rider can board there (`ready`) and the earliest time a
// Ride reaches it (`rideAt`). Each label is an immutable node that points to its parent, so a Journey is read back
// without the labels changing under it.
import { distanceKm, type Position } from '../distance/great-circle.js';
import { isServiceActive } from './calendar.js';
import type { StopTime, Timetable } from './read-timetable.js';

export type { Position };

// A Leg carries stop ids, the stop names, the route label and the headsign as the Timetable gives them, and times.
export type Leg =
  | { kind: 'walk'; fromStopId: string | null; toStopId: string | null; startSeconds: number; endSeconds: number }
  | {
      kind: 'ride';
      tripId: string;
      boardingStopId: string;
      boardingStopName: string;
      alightingStopId: string;
      alightingStopName: string;
      boardingPosition: Position; // the boarding stop record's latitude and longitude (designed-screen Requirement 22.5)
      alightingPosition: Position; // likewise for the alighting stop
      departureSeconds: number;
      arrivalSeconds: number;
      routeLabel: string;
      headsign: string | null;
    };

export interface Journey {
  legs: Leg[];
  arrivalSeconds: number;
}

export const START_WALK_LIMIT_METRES = 1000;
export const CHANGE_WALK_LIMIT_METRES = 300;
export const LAST_WALK_LIMIT_METRES = 1000;

const WALK_FACTOR = 1.3;
const WALK_METRES_PER_SECOND = 1.25;
const WHOLE_SECOND_TOLERANCE = 1e-6;

// Straight distance in metres -> whole seconds, rounded up; no more than a millionth of a second above a whole second
// counts as that second.
export function walkSeconds(straightDistanceMetres: number): number {
  const exact = (straightDistanceMetres * WALK_FACTOR) / WALK_METRES_PER_SECOND;
  return Math.max(0, Math.ceil(exact - WHOLE_SECOND_TOLERANCE));
}

type Label =
  | { kind: 'start'; stopId: string; arrival: number; walkStart: number }
  | { kind: 'ride'; arrival: number; trip: ActiveTrip; boardIndex: number; alightIndex: number; parent: Label }
  | { kind: 'change'; stopId: string; arrival: number; walkStart: number; parent: Label };

interface Call { stopId: string; arr: number; dep: number }
interface ActiveTrip { id: string; calls: Call[]; routeLabel: string; headsign: string | null }

// The latitude and longitude of a stop record, as the Timetable gives them.
const positionOf = (stop: Position): Position => ({ lat: stop.lat, lon: stop.lon });

// Every Straight_Distance is rounded to the nearest millimetre before a walk limit is compared with it and before a
// Walk_Time is computed from it.
const metres = (a: Position, b: Position): number => Math.round(distanceKm(a, b) * 1000 * 1000) / 1000;

// The limits of Requirement 3: a Straight_Distance of at most the limit.
const within = (distance: number, limit: number): boolean => distance <= limit;

export function findEarliestArrival(
  timetable: Timetable,
  start: Position,
  destination: Position,
  day: string,
  startSeconds: number,
): Journey {
  const walkingArrival = startSeconds + walkSeconds(metres(start, destination));
  const walking: Journey = {
    legs: [{ kind: 'walk', fromStopId: null, toStopId: null, startSeconds, endSeconds: walkingArrival }],
    arrivalSeconds: walkingArrival,
  };

  const stops = timetable.stops;
  const ready = new Map<string, Label>(); // earliest time a rider can be at the stop to board
  const rideAt = new Map<string, Label>(); // earliest arrival of a Ride at the stop (a ride label)

  // Start walks: seed boarding only.
  for (const stop of stops.values()) {
    const d = metres(start, stop);
    if (within(d, START_WALK_LIMIT_METRES)) {
      ready.set(stop.id, { kind: 'start', stopId: stop.id, arrival: startSeconds + walkSeconds(d), walkStart: startSeconds });
    }
  }

  const active: ActiveTrip[] = [];
  for (const trip of timetable.trips.values()) {
    if (!isServiceActive(timetable.calendar, trip.serviceId, day)) continue;
    const times: StopTime[] = timetable.stopTimesByTrip.get(trip.id) ?? [];
    const calls: Call[] = times
      .filter((t) => stops.has(t.stopId))
      .map((t) => ({ stopId: t.stopId, arr: t.arrivalSeconds, dep: t.departureSeconds }));
    if (calls.length >= 2) {
      active.push({ id: trip.id, calls, routeLabel: timetable.routes.get(trip.routeId)?.label ?? '', headsign: trip.headsign });
    }
  }

  const neighbours = new Map<string, { id: string; seconds: number }[]>();
  const changeNeighbours = (stopId: string): { id: string; seconds: number }[] => {
    let list = neighbours.get(stopId);
    if (list === undefined) {
      list = [];
      const from = stops.get(stopId)!;
      for (const other of stops.values()) {
        if (other.id === stopId) continue;
        const d = metres(from, other);
        if (within(d, CHANGE_WALK_LIMIT_METRES)) list.push({ id: other.id, seconds: walkSeconds(d) });
      }
      neighbours.set(stopId, list);
    }
    return list;
  };

  let changed = true;
  while (changed) {
    changed = false;
    for (const trip of active) {
      let board = -1;
      for (let i = 0; i < trip.calls.length - 1; i++) {
        const label = ready.get(trip.calls[i]!.stopId);
        if (label !== undefined && label.arrival <= trip.calls[i]!.dep) {
          board = i;
          break;
        }
      }
      if (board < 0) continue;
      const parent = ready.get(trip.calls[board]!.stopId)!;
      for (let j = board + 1; j < trip.calls.length; j++) {
        const call = trip.calls[j]!;
        const known = rideAt.get(call.stopId);
        if (known !== undefined && known.arrival <= call.arr) continue;
        const label: Label = { kind: 'ride', arrival: call.arr, trip, boardIndex: board, alightIndex: j, parent };
        rideAt.set(call.stopId, label);
        changed = true;
        const knownReady = ready.get(call.stopId);
        if (knownReady === undefined || call.arr < knownReady.arrival) ready.set(call.stopId, label);
      }
    }
    // A change on foot, only directly after a Ride; the arrival can board but cannot walk again.
    for (const [stopId, ride] of [...rideAt]) {
      for (const n of changeNeighbours(stopId)) {
        const arrival = ride.arrival + n.seconds;
        const knownReady = ready.get(n.id);
        if (knownReady === undefined || arrival < knownReady.arrival) {
          ready.set(n.id, { kind: 'change', stopId: n.id, arrival, walkStart: ride.arrival, parent: ride });
          changed = true;
        }
      }
    }
  }

  // Last_Walk, only directly after a Ride. A Last_Walk of 0 metres is not a Leg.
  let best: { label: Label; stopId: string; lastMetres: number; arrival: number } | null = null;
  for (const [stopId, ride] of rideAt) {
    const d = metres(stops.get(stopId)!, destination);
    if (!within(d, LAST_WALK_LIMIT_METRES)) continue;
    const arrival = d === 0 ? ride.arrival : ride.arrival + walkSeconds(d);
    if (best === null || arrival < best.arrival) best = { label: ride, stopId, lastMetres: d, arrival };
  }
  if (best === null || best.arrival >= walking.arrivalSeconds) return walking;

  const legs: Leg[] = [];
  if (best.lastMetres > 0) {
    legs.push({ kind: 'walk', fromStopId: best.stopId, toStopId: null, startSeconds: best.label.arrival, endSeconds: best.arrival });
  }
  let label: Label | null = best.label;
  while (label !== null) {
    if (label.kind === 'start') {
      legs.push({ kind: 'walk', fromStopId: null, toStopId: label.stopId, startSeconds: label.walkStart, endSeconds: label.arrival });
      label = null;
    } else if (label.kind === 'change') {
      const from = label.parent.kind === 'ride' ? label.parent.trip.calls[label.parent.alightIndex]!.stopId : null;
      legs.push({ kind: 'walk', fromStopId: from, toStopId: label.stopId, startSeconds: label.walkStart, endSeconds: label.arrival });
      label = label.parent;
    } else {
      const board = label.trip.calls[label.boardIndex]!;
      const alight = label.trip.calls[label.alightIndex]!;
      legs.push({
        kind: 'ride',
        tripId: label.trip.id,
        boardingStopId: board.stopId,
        boardingStopName: stops.get(board.stopId)!.name,
        alightingStopId: alight.stopId,
        alightingStopName: stops.get(alight.stopId)!.name,
        boardingPosition: positionOf(stops.get(board.stopId)!),
        alightingPosition: positionOf(stops.get(alight.stopId)!),
        departureSeconds: board.dep,
        arrivalSeconds: alight.arr,
        routeLabel: label.trip.routeLabel,
        headsign: label.trip.headsign,
      });
      label = label.parent;
    }
  }
  legs.reverse();
  return { legs, arrivalSeconds: best.arrival };
}

// Requirement 4.7: the Arrival minus the Start_Time, in whole seconds.
export function tripMinutesSeconds(journey: Journey, startSeconds: number): number {
  return journey.arrivalSeconds - startSeconds;
}

// Requirements 4.2, 4.3: the first Ride's departure, or null for a Journey with no Ride.
export function firstDepartureSeconds(journey: Journey): number | null {
  for (const leg of journey.legs) if (leg.kind === 'ride') return leg.departureSeconds;
  return null;
}

// Test helper, not a test. The Reference_Calculator of bus-reach (Requirement 5, criterion 6): the earliest arrival at
// every stop, by one priority-queue sweep over all stops. It shares no code with src/timetable/search.ts or
// src/timetable/calendar.ts and imports only src/distance/great-circle.ts and the Timetable type. Made-up Timetables only; no file access.
import { distanceKm, type Position } from '../src/distance/great-circle.js';
import type { Timetable } from '../src/timetable/read-timetable.js';

// The calculator's own check of the calendar rule (removed days, then added days, then the weekly rule inside its
// dates), so a fault in src/timetable/calendar.ts is not shared with the search.
function runsOnDay(calendar: Timetable['calendar'], serviceId: string, day: string): boolean {
  if (calendar.removed.get(serviceId)?.has(day)) return false;
  if (calendar.added.get(serviceId)?.has(day)) return true;
  const weekly = calendar.weekly.get(serviceId);
  if (weekly === undefined) return false;
  if (day < weekly.startDate || day > weekly.endDate) return false;
  return weekly.weekdays[new Date(day + 'T00:00:00Z').getUTCDay()] === true;
}

export const START_WALK_LIMIT_M = 1000;
export const CHANGE_WALK_LIMIT_M = 300;
export const LAST_WALK_LIMIT_M = 1000;

// A Walk_Time is rounded up after taking a millionth of a second off.
const SECOND_SLACK_S = 1e-6;

// Every Straight_Distance is rounded to the nearest millimetre before a limit is compared with it and before a
// Walk_Time is computed from it.
function straightMetres(a: Position, b: Position): number {
  return Math.round(distanceKm(a, b) * 1000 * 1000) / 1000;
}

// Walk_Distance = Straight_Distance x 1.3, at 1.25 m/s, rounded up to a whole second.
export function referenceWalkSeconds(a: Position, b: Position): number {
  return Math.ceil((straightMetres(a, b) * 1.3) / 1.25 - SECOND_SLACK_S);
}

export interface ReferenceResult {
  // Earliest arrival (seconds since midnight of the Service_Day) at each stop reached by any allowed way.
  atStops: Map<string, number>;
  walkingArrival: number; // the Walking_Journey's arrival at the Destination
  atDestination: number; // the Earliest_Arrival at the Destination
}

type Kind = 'start' | 'ride' | 'change';
interface Entry { time: number; stop: string; kind: Kind }

// A small binary min-heap on time.
class Heap {
  private items: Entry[] = [];
  get size(): number { return this.items.length; }
  push(e: Entry): void {
    const a = this.items;
    a.push(e);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].time <= a[i].time) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): Entry {
    const a = this.items;
    const top = a[0];
    const last = a.pop() as Entry;
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].time < a[m].time) m = l;
        if (r < a.length && a[r].time < a[m].time) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

// The earliest arrival at every stop and at the destination, by the rules of Requirement 3:
// a start walk of at most 1,000 m; a change on foot of at most 300 m, only directly after a Ride; a Last_Walk of at most
// 1,000 m, only directly after a Ride; walking all the way always allowed.
export function referenceEarliestArrivals(
  timetable: Timetable,
  day: string,
  start: Position,
  startSeconds: number,
  destination: Position,
): ReferenceResult {
  const stops = [...timetable.stops.values()];
  const best = new Map<string, number>(); // earliest arrival by any way (what a rider can board from)
  const rideArr = new Map<string, number>(); // earliest arrival by a Ride (what a change or a Last_Walk may follow)
  const boardedFrom = new Map<string, number>(); // earliest time already used to board at the stop

  // Every call of every trip running on the day, by stop.
  const callsAt = new Map<string, { tripId: string; index: number }[]>();
  for (const [tripId, times] of timetable.stopTimesByTrip) {
    const trip = timetable.trips.get(tripId);
    if (trip === undefined || !runsOnDay(timetable.calendar, trip.serviceId, day)) continue;
    times.forEach((st, index) => {
      const list = callsAt.get(st.stopId) ?? [];
      list.push({ tripId, index });
      callsAt.set(st.stopId, list);
    });
  }

  const heap = new Heap();
  const offer = (stop: string, time: number, kind: Kind): void => {
    if (time < (best.get(stop) ?? Infinity)) best.set(stop, time);
    if (kind === 'ride') {
      if (time >= (rideArr.get(stop) ?? Infinity)) return;
      rideArr.set(stop, time);
    } else if (time > (best.get(stop) ?? Infinity)) return;
    heap.push({ time, stop, kind });
  };

  for (const s of stops) {
    if (straightMetres(start, s) <= START_WALK_LIMIT_M) {
      offer(s.id, startSeconds + referenceWalkSeconds(start, s), 'start');
    }
  }

  while (heap.size > 0) {
    const { time, stop, kind } = heap.pop();
    if (kind === 'ride' && time > (rideArr.get(stop) ?? Infinity)) continue;
    const here = timetable.stops.get(stop);
    if (here === undefined) continue;

    // Board every trip that leaves this stop at or after the rider's arrival.
    if (time <= (best.get(stop) ?? Infinity) && time < (boardedFrom.get(stop) ?? Infinity)) {
      boardedFrom.set(stop, time);
      for (const { tripId, index } of callsAt.get(stop) ?? []) {
        const times = timetable.stopTimesByTrip.get(tripId) ?? [];
        if (times[index].departureSeconds < time) continue;
        for (let j = index + 1; j < times.length; j++) offer(times[j].stopId, times[j].arrivalSeconds, 'ride');
      }
    }

    // A change on foot, only directly after a Ride.
    if (kind === 'ride') {
      for (const s of stops) {
        if (s.id === stop) continue;
        if (straightMetres(here, s) <= CHANGE_WALK_LIMIT_M) {
          offer(s.id, time + referenceWalkSeconds(here, s), 'change');
        }
      }
    }
  }

  const walkingArrival = startSeconds + referenceWalkSeconds(start, destination);
  let atDestination = walkingArrival;
  // A Last_Walk, only directly after a Ride; a walk of 0 metres when the Destination is the stop itself.
  for (const [stopId, arrival] of rideArr) {
    const s = timetable.stops.get(stopId);
    if (s === undefined) continue;
    if (straightMetres(s, destination) <= LAST_WALK_LIMIT_M) {
      atDestination = Math.min(atDestination, arrival + referenceWalkSeconds(s, destination));
    }
  }
  return { atStops: best, walkingArrival, atDestination };
}

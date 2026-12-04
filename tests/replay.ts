// Test helper, not a test. Replays a Journey against a Timetable and lists every fault found (an empty list means it replays).
// Shares no code with src/timetable/search.ts: only its types (erased at build) and the calendar rule are imported.
import type { Journey } from '../src/timetable/search.js';
import type { Timetable } from '../src/timetable/read-timetable.js';
import { isServiceActive } from '../src/timetable/calendar.js';

export function replay(timetable: Timetable, day: string, journey: Journey): string[] {
  const faults: string[] = [];
  const legs = journey.legs;
  if (legs.length === 0) return ['the journey has no leg'];

  let prev: (typeof legs)[number] | null = null;
  legs.forEach((leg, i) => {
    const where = `leg ${i}`;
    if (leg.kind === 'ride') {
      const trip = timetable.trips.get(leg.tripId);
      if (trip === undefined) faults.push(`${where}: trip ${leg.tripId} is not in the timetable`);
      else if (!isServiceActive(timetable.calendar, trip.serviceId, day)) faults.push(`${where}: trip ${leg.tripId} does not run on ${day}`);
      const times = timetable.stopTimesByTrip.get(leg.tripId) ?? [];
      const b = times.findIndex((t) => t.stopId === leg.boardingStopId && t.departureSeconds === leg.departureSeconds);
      const a = times.findIndex((t, k) => k > b && b >= 0 && t.stopId === leg.alightingStopId && t.arrivalSeconds === leg.arrivalSeconds);
      if (trip !== undefined && b < 0) faults.push(`${where}: no call of ${leg.tripId} at ${leg.boardingStopId} departing ${leg.departureSeconds}`);
      else if (trip !== undefined && a < 0) faults.push(`${where}: no later call of ${leg.tripId} at ${leg.alightingStopId} arriving ${leg.arrivalSeconds}`);
      if (leg.arrivalSeconds < leg.departureSeconds) faults.push(`${where}: arrives before it departs`);
      if (prev !== null) {
        const prevEnd = prev.kind === 'ride' ? prev.arrivalSeconds : prev.endSeconds;
        if (leg.departureSeconds < prevEnd) faults.push(`${where}: departs before the leg before ends`);
        const prevStop = prev.kind === 'ride' ? prev.alightingStopId : prev.toStopId;
        if (prevStop !== leg.boardingStopId) faults.push(`${where}: boards at ${leg.boardingStopId}, not where the leg before ends`);
      }
    } else {
      if (leg.endSeconds < leg.startSeconds) faults.push(`${where}: a walk ends before it starts`);
      if (prev !== null) {
        const prevEnd = prev.kind === 'ride' ? prev.arrivalSeconds : prev.endSeconds;
        if (leg.startSeconds < prevEnd) faults.push(`${where}: starts before the leg before ends`);
        if (prev.kind === 'walk') faults.push(`${where}: a walk directly after a walk`);
        else if (leg.fromStopId !== prev.alightingStopId) faults.push(`${where}: walks from ${leg.fromStopId}, not from the alighting stop`);
      } else if (leg.fromStopId !== null) faults.push(`${where}: the first walk does not start at the start`);
      if (leg.fromStopId === null && i > 0) faults.push(`${where}: a walk from the start that is not first`);
      if (leg.toStopId === null && i !== legs.length - 1) faults.push(`${where}: a walk to the destination that is not last`);
    }
    prev = leg;
  });

  const last = legs[legs.length - 1]!;
  const end = last.kind === 'ride' ? last.arrivalSeconds : last.endSeconds;
  if (end !== journey.arrivalSeconds) faults.push('the arrival is not the end of the last leg');
  return faults;
}

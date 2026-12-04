// Example tests of the Trip's fields (bus-reach Requirement 4). Made-up Timetables only. Expected values are the
// brief's arithmetic and the names, times and headsigns of the Timetable built here, never the search's own output.
// Not run until task 7.8 adds the fields: these tests are written to fail first.
import { describe, expect, it } from 'vitest';
import type { Position } from '../src/distance/great-circle.js';
import {
  findEarliestArrival,
  firstDepartureSeconds,
  tripMinutesSeconds,
  type Journey,
} from '../src/timetable/search.js';
import { east } from './timetable-generators.js';
import { makeTimetable, type StopTime, type Timetable } from './timetable-writer.js';

const DAY = '2026-11-24';
const T10 = 36000; // 10:00:00
const START: Position = { lat: 36.1, lon: -115.1 };
const hms = (h: number, m: number, s = 0): number => h * 3600 + m * 60 + s;
const at = (m: number): Position => east(START, m);

interface Call { stop: string; arr: number; dep: number }
interface TripSpec { route: string; headsign: string | null; calls: Call[] }
interface RideLeg {
  kind: 'ride';
  boardingStopName: string;
  alightingStopName: string;
  departureSeconds: number;
  arrivalSeconds: number;
  routeLabel: string;
  headsign: string | null;
}
interface WalkLeg { kind: 'walk'; startSeconds: number; endSeconds: number }
type AnyLeg = RideLeg | WalkLeg;
const legsOf = (j: Journey): AnyLeg[] => j.legs as unknown as AnyLeg[];

// Every stop and every route has a name that differs from every other.
const STOP_METRES: Record<string, number> = { A: 50, B: 950, N: 1200, D: 6000 };
const STOP_NAMES: Record<string, string> = {
  A: 'Alder Street Terminal',
  B: 'Birch Court Plaza',
  N: 'Nutmeg Junction',
  D: 'Dune Ridge Centre',
};
const ROUTE_LABELS: Record<string, string> = { R1: '101 Harbour Express', R2: '202 Valley Local' };

function timetableOf(stopMetres: Record<string, number>, trips: Record<string, TripSpec>): Timetable {
  return makeTimetable({
    stops: new Map(
      Object.entries(stopMetres).map(([id, m]) => {
        const p = east(START, m);
        return [id, { id, name: STOP_NAMES[id] ?? `Stop ${id}`, lat: p.lat, lon: p.lon }];
      }),
    ),
    routes: new Map(Object.entries(ROUTE_LABELS).map(([id, label]) => [id, { id, label }])),
    trips: new Map(
      Object.entries(trips).map(([id, t]) => [id, { id, routeId: t.route, serviceId: 'SV1', headsign: t.headsign }]),
    ),
    stopTimesByTrip: new Map(
      Object.entries(trips).map(([id, t]) => [
        id,
        t.calls.map(
          (c, i): StopTime => ({ tripId: id, stopId: c.stop, sequence: i + 1, arrivalSeconds: c.arr, departureSeconds: c.dep }),
        ),
      ]),
    ),
    calendar: {
      weekly: new Map([['SV1', { weekdays: [true, true, true, true, true, true, true], startDate: '2026-01-01', endDate: '2026-12-31' }]]),
      added: new Map(),
      removed: new Map(),
    },
  });
}

// The Worked_Case with names: bus 1 (route R1, headsign given) A 10:01 -> B 10:20; bus 2 (route R2, no headsign)
// N 10:30 -> D 10:40.
const HEADSIGN_1 = 'To Birch Court';
const WORKED = timetableOf(STOP_METRES, {
  T1: { route: 'R1', headsign: HEADSIGN_1, calls: [{ stop: 'A', arr: hms(10, 1), dep: hms(10, 1) }, { stop: 'B', arr: hms(10, 20), dep: hms(10, 20) }] },
  T2: { route: 'R2', headsign: null, calls: [{ stop: 'N', arr: hms(10, 30), dep: hms(10, 30) }, { stop: 'D', arr: hms(10, 40), dep: hms(10, 40) }] },
});
const worked = (): Journey => findEarliestArrival(WORKED, START, at(6000), DAY, T10);

describe('the Trip of a Journey', () => {
  it('bus-reach Req 4.1, 4.8: each Leg of the Worked_Case gives its kind, times, and for each Ride its boarding and alighting stop names, times and Route_Label, with names that differ for every stop and route', () => {
    // Names of the made-up Timetable must differ for every stop and route.
    expect(new Set(Object.values(STOP_NAMES)).size).toBe(Object.keys(STOP_NAMES).length);
    expect(new Set(Object.values(ROUTE_LABELS)).size).toBe(Object.keys(ROUTE_LABELS).length);

    const legs = legsOf(worked());
    expect(legs.map((l) => l.kind)).toEqual(['walk', 'ride', 'walk', 'ride']);
    // Walk to A: 50 m * 1.04 = 52 s. Walk B to N: 250 m * 1.04 = 260 s after bus 1 arrives.
    expect(legs[0]).toMatchObject({ kind: 'walk', startSeconds: T10, endSeconds: T10 + 52 });
    expect(legs[1]).toMatchObject({
      kind: 'ride',
      boardingStopName: 'Alder Street Terminal',
      alightingStopName: 'Birch Court Plaza',
      departureSeconds: hms(10, 1),
      arrivalSeconds: hms(10, 20),
      routeLabel: '101 Harbour Express',
    });
    expect(legs[2]).toMatchObject({ kind: 'walk', startSeconds: hms(10, 20), endSeconds: hms(10, 20) + 260 });
    expect(legs[3]).toMatchObject({
      kind: 'ride',
      boardingStopName: 'Nutmeg Junction',
      alightingStopName: 'Dune Ridge Centre',
      departureSeconds: hms(10, 30),
      arrivalSeconds: hms(10, 40),
      routeLabel: '202 Valley Local',
    });

    // A Timetable of one trip and one route.
    const single = timetableOf({ A: 50, D: 6000 }, {
      T1: { route: 'R1', headsign: null, calls: [{ stop: 'A', arr: hms(10, 1), dep: hms(10, 1) }, { stop: 'D', arr: hms(10, 9), dep: hms(10, 9) }] },
    });
    const one = legsOf(findEarliestArrival(single, START, at(6000), DAY, T10));
    expect(one.map((l) => l.kind)).toEqual(['walk', 'ride']);
    expect(one[1]).toMatchObject({
      boardingStopName: 'Alder Street Terminal',
      alightingStopName: 'Dune Ridge Centre',
      departureSeconds: hms(10, 1),
      arrivalSeconds: hms(10, 9),
      routeLabel: '101 Harbour Express',
    });
  });

  it('bus-reach Req 4.2, 4.3: the First_Departure is the first Ride\'s departure and a pure walk has none', () => {
    expect(firstDepartureSeconds(worked())).toBe(hms(10, 1));

    const walk = findEarliestArrival(timetableOf({}, {}), START, at(3000), DAY, T10);
    expect(legsOf(walk).map((l) => l.kind)).toEqual(['walk']);
    expect(firstDepartureSeconds(walk)).toBeNull();
  });

  it('bus-reach Req 4.5: a walk starts at the end of the Leg before it and at the Start_Time for the first walk, and a wait is only before a Ride', () => {
    const legs = legsOf(worked());
    // The first walk starts at the Start_Time.
    expect(legs[0]).toMatchObject({ kind: 'walk', startSeconds: T10 });
    // The walk to A ends at 10:00:52 and bus 1 leaves at 10:01:00: a wait of 8 s, before a Ride.
    expect(hms(10, 1) - (T10 + 52)).toBe(8);
    expect(legs[1]).toMatchObject({ kind: 'ride', departureSeconds: hms(10, 1) });
    // The walk B to N starts exactly when bus 1 arrives (10:20:00), with no gap.
    expect(legs[2]).toMatchObject({ kind: 'walk', startSeconds: hms(10, 20) });
    // That walk ends at 10:24:20; bus 2 leaves at 10:30:00: a wait, before a Ride.
    expect(hms(10, 30)).toBeGreaterThan(hms(10, 20) + 260);
    expect(legs[3]).toMatchObject({ kind: 'ride', departureSeconds: hms(10, 30) });
    // Every walk after the first starts where the Leg before it ends.
    expect((legs[2] as WalkLeg).startSeconds).toBe((legs[1] as RideLeg).arrivalSeconds);
  });

  it('bus-reach Req 4.6: a Ride on a trip with a headsign carries it and one without carries none', () => {
    const legs = legsOf(worked());
    expect(legs[1]).toMatchObject({ kind: 'ride', headsign: HEADSIGN_1 });
    expect((legs[3] as RideLeg).headsign ?? null).toBeNull();
    expect(legs[3]).toMatchObject({ kind: 'ride', routeLabel: '202 Valley Local' });
  });

  it('bus-reach Req 4.7: the Trip_Minutes of a Journey with a wait between two Rides is its Arrival minus the Start_Time in seconds', () => {
    const journey = worked();
    // Arrival 10:40:00, Start_Time 10:00:00: 40 minutes, 2,400 seconds, waits included (8 s and 5 min 40 s).
    expect(tripMinutesSeconds(journey, T10)).toBe(2400);
    // A pure walk of 3000 m: 3000 * 1.04 = 3120 s.
    const walk = findEarliestArrival(timetableOf({}, {}), START, at(3000), DAY, T10);
    expect(tripMinutesSeconds(walk, T10)).toBe(3120);
  });
});

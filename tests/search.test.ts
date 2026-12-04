// Example tests of the earliest-arrival search. Made-up Timetables only. Expected values are the brief's arithmetic
// (metres times 1.3, divided by 1.25 metres a second, rounded up), worked out by hand in the comments.
import { describe, expect, it } from 'vitest';
import type { Position } from '../src/distance/great-circle.js';
import {
  CHANGE_WALK_LIMIT_METRES,
  LAST_WALK_LIMIT_METRES,
  START_WALK_LIMIT_METRES,
  findEarliestArrival,
  walkSeconds,
} from '../src/timetable/search.js';
import { east } from './timetable-generators.js';
import { makeTimetable, type StopTime, type Timetable } from './timetable-writer.js';

const DAY = '2026-11-24'; // a Tuesday
const T10 = 36000; // 10:00:00
const START: Position = { lat: 36.1, lon: -115.1 };

const hms = (h: number, m: number, s = 0): number => h * 3600 + m * 60 + s;

interface Call { stop: string; arr: number; dep: number }

// Stops named by id at metres east of the start; each trip is a list of calls; service SV1 runs every day of 2026.
function timetableOf(
  stopMetres: Record<string, number>,
  trips: Record<string, Call[]>,
  extra: Partial<Timetable> = {},
): Timetable {
  return makeTimetable({
    stops: new Map(
      Object.entries(stopMetres).map(([id, m]) => {
        const p = east(START, m);
        return [id, { id, name: `Made-up Stop ${id}`, lat: p.lat, lon: p.lon }];
      }),
    ),
    routes: new Map([['R1', { id: 'R1', label: '1 Made-up Line' }]]),
    trips: new Map(Object.keys(trips).map((id) => [id, { id, routeId: 'R1', serviceId: 'SV1', headsign: null }])),
    stopTimesByTrip: new Map(
      Object.entries(trips).map(([id, calls]) => [
        id,
        calls.map(
          (c, i): StopTime => ({ tripId: id, stopId: c.stop, sequence: i + 1, arrivalSeconds: c.arr, departureSeconds: c.dep }),
        ),
      ]),
    ),
    calendar: {
      weekly: new Map([['SV1', { weekdays: [true, true, true, true, true, true, true], startDate: '2026-01-01', endDate: '2026-12-31' }]]),
      added: new Map(),
      removed: new Map(),
    },
    ...extra,
  });
}

// The Worked_Case: A 50 m, B 950 m, N 1200 m, D 6000 m. Bus 1 A 10:01 -> B 10:20; bus 2 N 10:30 -> D 10:40.
const STOPS = { A: 50, B: 950, N: 1200, D: 6000 };
const BUS1: Call[] = [
  { stop: 'A', arr: hms(10, 1), dep: hms(10, 1) },
  { stop: 'B', arr: hms(10, 20), dep: hms(10, 20) },
];
const BUS2: Call[] = [
  { stop: 'N', arr: hms(10, 30), dep: hms(10, 30) },
  { stop: 'D', arr: hms(10, 40), dep: hms(10, 40) },
];
const at = (m: number): Position => east(START, m);

describe('findEarliestArrival', () => {
  it('bus-reach Req 3.12, 3.13: the Worked_Case gives walking 11:44:00, the walk to B 10:16:28, and the Earliest_Arrival at D 10:40:00 by walk to A, bus 1, walk B to N, bus 2, with a Last_Walk of 0 metres that is not a Leg', () => {
    const tt = timetableOf(STOPS, { T1: BUS1, T2: BUS2 });

    // Walking all the way: 6000 * 1.3 / 1.25 = 6240 s; 10:00:00 + 6240 s = 11:44:00.
    const walkOnly = findEarliestArrival(timetableOf(STOPS, {}), START, at(6000), DAY, T10);
    expect(walkOnly.arrivalSeconds).toBe(hms(11, 44, 0));

    // The walk to B: 950 * 1.3 / 1.25 = 988 s = 16 min 28 s; the bus reaches B only at 10:20.
    const toB = findEarliestArrival(tt, START, at(950), DAY, T10);
    expect(toB.arrivalSeconds).toBe(hms(10, 16, 28));

    const journey = findEarliestArrival(tt, START, at(6000), DAY, T10);
    expect(journey.arrivalSeconds).toBe(hms(10, 40, 0));
    expect(journey.legs).toHaveLength(4); // the Last_Walk of 0 metres (D is a stop) is not a Leg
    const [walkA, bus1, walkN, bus2] = journey.legs;
    // Walk to A: 50 * 1.04 = 52 s.
    expect(walkA).toMatchObject({ kind: 'walk', startSeconds: T10, endSeconds: T10 + 52 });
    expect(bus1).toMatchObject({
      kind: 'ride',
      boardingStopName: 'Made-up Stop A',
      alightingStopName: 'Made-up Stop B',
      departureSeconds: hms(10, 1),
      arrivalSeconds: hms(10, 20),
    });
    // Walk B to N: 250 * 1.04 = 260 s, starting when bus 1 arrives.
    expect(walkN).toMatchObject({ kind: 'walk', startSeconds: hms(10, 20), endSeconds: hms(10, 20) + 260 });
    expect(bus2).toMatchObject({
      kind: 'ride',
      boardingStopName: 'Made-up Stop N',
      alightingStopName: 'Made-up Stop D',
      departureSeconds: hms(10, 30),
      arrivalSeconds: hms(10, 40),
    });
  });

  it('bus-reach Req 3.14: the walk from the start to N is refused, the walk B to N after the walk from the start is refused, and the same walk after bus 1 is allowed', () => {
    expect(START_WALK_LIMIT_METRES).toBe(1000);
    expect(CHANGE_WALK_LIMIT_METRES).toBe(300);

    // N is 1,200 m out (above 1,000): with bus 2 alone the walk to N is refused, so only walking reaches D.
    const onlyBus2 = timetableOf(STOPS, { T2: BUS2 });
    const refusedStart = findEarliestArrival(onlyBus2, START, at(6000), DAY, T10);
    expect(refusedStart.arrivalSeconds).toBe(hms(11, 44, 0));
    expect(refusedStart.legs).toHaveLength(1);

    // B is 950 m out, so the start walk to B is allowed; B to N (250 m, within 300) after that walk is refused.
    const noBus1 = timetableOf({ B: 950, N: 1200, D: 6000 }, { T2: BUS2 });
    const refusedChange = findEarliestArrival(noBus1, START, at(6000), DAY, T10);
    expect(refusedChange.arrivalSeconds).toBe(hms(11, 44, 0));
    expect(refusedChange.legs).toHaveLength(1);

    // The same walk after bus 1 is allowed: the Worked_Case reaches D at 10:40:00 with the walk as its third Leg.
    const allowed = findEarliestArrival(timetableOf(STOPS, { T1: BUS1, T2: BUS2 }), START, at(6000), DAY, T10);
    expect(allowed.legs[2]?.kind).toBe('walk');
    expect(allowed.arrivalSeconds).toBe(hms(10, 40, 0));
  });

  it('bus-reach Req 3.2, 3.15: a walk whose exact time is not a whole second takes the next whole second up', () => {
    // 1 m: 1.3 / 1.25 = 1.04 s -> 2 s. 100 m: 104 s exactly. 100.001 m: 104.00104 s -> 105 s. 0 m: 0 s.
    expect(walkSeconds(1)).toBe(2);
    expect(walkSeconds(100)).toBe(104);
    expect(walkSeconds(100.001)).toBe(105);
    expect(walkSeconds(0)).toBe(0);
    // A rounding error of a millionth of a second or less adds no second: 100.0000001 m is 104.00000104 s.
    expect(walkSeconds(100.0000001)).toBe(104);

    // 10 m is 10.4 s: a walk to a destination 10 m away arrives 11 s after the start.
    const journey = findEarliestArrival(timetableOf({}, {}), START, at(10), DAY, T10);
    expect(journey.arrivalSeconds).toBe(T10 + 11);
  });

  it('bus-reach Req 3.9, 3.15: a Branch 1,000 metres from an alighting stop is reached by the Last_Walk, and one 1,001 metres from every alighting stop only by walking', () => {
    expect(LAST_WALK_LIMIT_METRES).toBe(1000);
    // Bus from A (50 m) at 10:01:00 to E (8000 m) at 10:05:00 (arrival 36300).
    const tt = timetableOf({ A: 50, E: 8000 }, {
      T1: [
        { stop: 'A', arr: hms(10, 1), dep: hms(10, 1) },
        { stop: 'E', arr: hms(10, 5), dep: hms(10, 5) },
      ],
    });

    // 1,000 m past E: Last_Walk 1000 * 1.04 = 1040 s after 10:05:00. Walking would take 9000 * 1.04 = 9360 s.
    const reached = findEarliestArrival(tt, START, at(9000), DAY, T10);
    expect(reached.arrivalSeconds).toBe(hms(10, 5) + 1040);
    expect(reached.legs.map((l) => l.kind)).toEqual(['walk', 'ride', 'walk']);

    // 1,001 m past E: no Last_Walk; the Walking_Journey is 9001 * 1.04 = 9361.04 s -> 9362 s.
    const refused = findEarliestArrival(tt, START, at(9001), DAY, T10);
    expect(refused.arrivalSeconds).toBe(T10 + 9362);
    expect(refused.legs.map((l) => l.kind)).toEqual(['walk']);
  });

  it('bus-reach Req 3.10, 3.15: a Last_Walk after a walk is refused', () => {
    // X is 900 m out (walkable first); the Branch is 900 m past X, 1,800 m from the start. No bus runs.
    // The only Journey with a Last_Walk after the start walk would be walk, walk; it is refused, so the answer is
    // the one Walking_Journey: 1800 * 1.04 = 1872 s.
    const tt = timetableOf({ X: 900 }, {});
    const journey = findEarliestArrival(tt, START, at(1800), DAY, T10);
    expect(journey.arrivalSeconds).toBe(T10 + 1872);
    expect(journey.legs).toHaveLength(1);
    expect(journey.legs[0]?.kind).toBe('walk');
  });

  it('bus-reach Req 3.6: a rider arriving at a stop at the departure time boards, one second later does not, and a trip not running on the Service_Day is never boarded', () => {
    // The walk to A (50 m) takes 52 s: the rider is at A at 36052. E is 8000 m out and is the Destination.
    const ride = (dep: number): Call[] => [
      { stop: 'A', arr: dep, dep },
      { stop: 'E', arr: dep + 300, dep: dep + 300 },
    ];
    const walkingArrival = T10 + 8320; // 8000 * 1.04

    const boards = findEarliestArrival(timetableOf({ A: 50, E: 8000 }, { T1: ride(T10 + 52) }), START, at(8000), DAY, T10);
    expect(boards.arrivalSeconds).toBe(T10 + 52 + 300);
    expect(boards.legs.map((l) => l.kind)).toEqual(['walk', 'ride']);

    const missed = findEarliestArrival(timetableOf({ A: 50, E: 8000 }, { T1: ride(T10 + 51) }), START, at(8000), DAY, T10);
    expect(missed.arrivalSeconds).toBe(walkingArrival);
    expect(missed.legs).toHaveLength(1);

    // The trip's service runs on no day: the same departure that boards above is never boarded.
    const notRunning = timetableOf({ A: 50, E: 8000 }, { T1: ride(T10 + 52) }, {
      calendar: {
        weekly: new Map([['SV1', { weekdays: [false, false, false, false, false, false, false], startDate: '2026-01-01', endDate: '2026-12-31' }]]),
        added: new Map(),
        removed: new Map(),
      },
    });
    const never = findEarliestArrival(notRunning, START, at(8000), DAY, T10);
    expect(never.arrivalSeconds).toBe(walkingArrival);
    expect(never.legs).toHaveLength(1);
  });

  it('bus-reach Req 3.7: a Destination with no stop within reach is the Walking_Journey', () => {
    // A bus runs A -> E, but the Destination, 3000 m out, is 2950 m from A and 5000 m from E: no stop within 1,000 m.
    const tt = timetableOf({ A: 50, E: 8000 }, {
      T1: [
        { stop: 'A', arr: hms(10, 1), dep: hms(10, 1) },
        { stop: 'E', arr: hms(10, 5), dep: hms(10, 5) },
      ],
    });
    const journey = findEarliestArrival(tt, START, at(3000), DAY, T10);
    expect(journey.legs).toHaveLength(1);
    expect(journey.legs[0]?.kind).toBe('walk');
    expect(journey.arrivalSeconds).toBe(T10 + 3120); // 3000 * 1.04

    // An empty Timetable gives the Walking_Journey too.
    const empty = findEarliestArrival(timetableOf({}, {}), START, at(3000), DAY, T10);
    expect(empty.arrivalSeconds).toBe(T10 + 3120);
  });
});

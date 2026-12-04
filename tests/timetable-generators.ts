// Test helper, not a test. Made-up values only. fast-check generators of made-up Timetables with a start, a
// Destination, a Service_Day, a Start_Time and the Chosen_Minutes, for the property tests of bus-reach.
// Requirement 3, criteria 16 and 17: the shapes are produced on purpose, and `shapesOf` finds them again from the data.
import fc from 'fast-check';
import { distanceKm, type Position } from '../src/distance/great-circle.js';
import type { Timetable } from '../src/timetable/read-timetable.js';
import type { CalendarRules } from '../src/timetable/calendar.js';
import { makeTimetable } from './timetable-writer.js';

export const SERVICE_DAY = '2026-11-24'; // a Tuesday

export interface Scenario {
  timetable: Timetable;
  start: Position;
  destination: Position;
  day: string;
  startSeconds: number;
  chosenMinutes: number;
}

const EARTH_RADIUS_M = 6371000;

export function metresBetween(a: Position, b: Position): number {
  return distanceKm(a, b) * 1000;
}

// The Walk_Time of the requirements: straight line times 1.3, at 1.25 metres a second, rounded up to a whole second.
// The haversine of a point placed exactly 6,000 m away comes out a few nano-metres over (6000.0000000x m), and a plain
// ceil would then give 6,241 s where the brief's arithmetic gives 6,240 s, so a float error of 1e-6 s is ignored.
export function walkSecondsOf(a: Position, b: Position): number {
  return Math.ceil((metresBetween(a, b) * 1.3) / 1.25 - 1e-6);
}

// The point `metres` east of `origin` on the same parallel, at that great-circle distance (the inverse of the haversine).
export function east(origin: Position, metres: number): Position {
  const s = Math.sin(metres / (2 * EARTH_RADIUS_M)) / Math.cos((origin.lat * Math.PI) / 180);
  return { lat: origin.lat, lon: origin.lon + (2 * Math.asin(s) * 180) / Math.PI };
}

interface Call { stop: number; arr: number; dep: number }
interface TripSpec { id: string; calls: Call[] }

const WEEKDAYS_ALL = [true, true, true, true, true, true, true];

function calendarOf(): CalendarRules {
  return {
    weekly: new Map([['SV1', { weekdays: WEEKDAYS_ALL, startDate: '2026-01-01', endDate: '2026-12-31' }]]),
    added: new Map(),
    removed: new Map(),
  };
}

// Stops S0, S1, ... at the given positions; one route; each trip on service SV1.
function build(points: Position[], trips: TripSpec[], calendar: CalendarRules = calendarOf()): Timetable {
  return makeTimetable({
    stops: new Map(points.map((p, i) => [`S${i}`, { id: `S${i}`, name: `Made-up Stop ${i}`, lat: p.lat, lon: p.lon }])),
    trips: new Map(trips.map((t) => [t.id, { id: t.id, routeId: 'R1', serviceId: 'SV1', headsign: null }])),
    stopTimesByTrip: new Map(
      trips.map((t) => [
        t.id,
        t.calls.map((c, i) => ({ tripId: t.id, stopId: `S${c.stop}`, sequence: i + 1, arrivalSeconds: c.arr, departureSeconds: c.dep })),
      ]),
    ),
    calendar,
  });
}

const arbStart: fc.Arbitrary<Position> = fc.record({
  lat: fc.double({ min: 35.9, max: 36.3, noNaN: true }),
  lon: fc.double({ min: -115.4, max: -114.9, noNaN: true }),
});
const arbStartSeconds = fc.integer({ min: 18000, max: 75600 });
const arbMinutes = fc.constantFrom(10, 20, 30, 45);
// Distances that sit on the limit and a little either side of it.
const arbAroundLimit = (limit: number): fc.Arbitrary<number> => fc.constantFrom(limit, limit, limit, limit + 0.5, limit - 0.5, limit + 1);

function scenario(
  timetable: Timetable,
  start: Position,
  destination: Position,
  startSeconds: number,
  chosenMinutes: number,
): Scenario {
  return { timetable, start, destination, day: SERVICE_DAY, startSeconds, chosenMinutes };
}

// An empty Timetable: no stop, no trip, no stop time.
export const arbEmptyTimetable: fc.Arbitrary<Scenario> = fc
  .tuple(arbStart, arbStartSeconds, arbMinutes, fc.integer({ min: 0, max: 8000 }))
  .map(([start, s, m, d]) =>
    scenario(makeTimetable({ stops: new Map(), trips: new Map(), stopTimesByTrip: new Map() }), start, east(start, d), s, m),
  );

// A Timetable of one trip over two to four stops on one line.
export const arbOneTripTimetable: fc.Arbitrary<Scenario> = fc
  .tuple(arbStart, arbStartSeconds, arbMinutes, fc.array(fc.integer({ min: 0, max: 5000 }), { minLength: 2, maxLength: 4 }), fc.integer({ min: 0, max: 1500 }), fc.integer({ min: 60, max: 900 }), fc.integer({ min: 0, max: 900 }))
  .map(([start, s, m, offsets, wait, hop, destOffset]) => {
    const sorted = [...offsets].sort((a, b) => a - b);
    const points = sorted.map((o) => east(start, o));
    let t = s + wait;
    const calls = points.map((_, i) => {
      const call = { stop: i, arr: t, dep: t + 30 };
      t += hop;
      return call;
    });
    return scenario(build(points, [{ id: 'T1', calls }]), start, east(points[points.length - 1], destOffset), s, m);
  });

interface WorkedParams {
  start: Position;
  startSeconds: number;
  chosenMinutes: number;
  aM: number; bM: number; nM: number; dM: number;
  dep1: number; arrB: number; dep2: number; arrD: number;
}

function workedCase(p: WorkedParams): Scenario {
  const [a, b, n, d] = [p.aM, p.bM, p.nM, p.dM].map((m) => east(p.start, m));
  const timetable = build(
    [a, b, n, d],
    [
      { id: 'T1', calls: [{ stop: 0, arr: p.dep1, dep: p.dep1 }, { stop: 1, arr: p.arrB, dep: p.arrB }] },
      { id: 'T2', calls: [{ stop: 2, arr: p.dep2, dep: p.dep2 }, { stop: 3, arr: p.arrD, dep: p.arrD }] },
    ],
  );
  return scenario(timetable, p.start, d, p.startSeconds, p.chosenMinutes);
}

// The Worked_Case of Requirement 3, criterion 12, with its own values: 50, 950, 1,200 and 6,000 metres; bus 1 leaves A
// at 10:01 and reaches B at 10:20; bus 2 leaves N at 10:30 and reaches D at 10:40; the start is at 10:00.
export const arbExactWorkedCase: fc.Arbitrary<Scenario> = fc.constant(
  workedCase({
    start: { lat: 36.1, lon: -115.1 },
    startSeconds: 36000,
    chosenMinutes: 30,
    aM: 50, bM: 950, nM: 1200, dM: 6000,
    dep1: 36060, arrB: 37200, dep2: 37800, arrD: 38400,
  }),
);

// The same shape with other distances and times: A within reach, B within 1,000 metres, N past 1,000 metres and within
// 300 metres of B, D too far to walk to within the Chosen_Minutes; B is reached on foot and by bus at different times,
// in either order (the task and criterion 3.16 say the walk is later; the Worked_Case's own numbers have it earlier).
export const arbWorkedCaseShape: fc.Arbitrary<Scenario> = fc
  .tuple(
    arbStart, arbStartSeconds, arbMinutes,
    fc.integer({ min: 10, max: 500 }), fc.integer({ min: 900, max: 1000 }), fc.integer({ min: 101, max: 300 }), fc.integer({ min: 5000, max: 9000 }),
    fc.integer({ min: 0, max: 600 }), fc.integer({ min: 300, max: 1500 }), fc.integer({ min: 0, max: 600 }), fc.integer({ min: 300, max: 2000 }),
  )
  .map(([start, startSeconds, chosenMinutes, aM, bM, nGap, dM, w1, r1, w2, r2]) => {
    const nM = bM + nGap;
    const a = east(start, aM);
    const b = east(start, bM);
    const n = east(start, nM);
    const dep1 = startSeconds + walkSecondsOf(start, a) + w1;
    // The bus reaches B before or after the walk from the start does (the Worked_Case: the walk, 10:16:28, is first).
    const arrB = dep1 + r1;
    const dep2 = arrB + walkSecondsOf(b, n) + w2;
    return workedCase({ start, startSeconds, chosenMinutes, aM, bM, nM, dM, dep1, arrB, dep2, arrD: dep2 + r2 });
  });

// A stop at (about) 1,000 metres from the start, reached by a trip that leaves it after the walk.
export const arbStopAtStartLimit: fc.Arbitrary<Scenario> = fc
  .tuple(arbStart, arbStartSeconds, arbMinutes, arbAroundLimit(1000), fc.integer({ min: 1500, max: 5000 }), fc.integer({ min: 0, max: 600 }), fc.integer({ min: 0, max: 900 }))
  .map(([start, s, m, gap, far, wait, destOffset]) => {
    const p0 = east(start, gap);
    const p1 = east(start, gap + far);
    const dep = s + walkSecondsOf(start, p0) + wait;
    return scenario(build([p0, p1], [{ id: 'T1', calls: [{ stop: 0, arr: dep, dep }, { stop: 1, arr: dep + 900, dep: dep + 900 }] }]), start, east(p1, destOffset), s, m);
  });

// A stop at (about) 300 metres from the alighting stop of a first trip, where a second trip boards.
export const arbStopAtChangeLimit: fc.Arbitrary<Scenario> = fc
  .tuple(arbStart, arbStartSeconds, arbMinutes, fc.integer({ min: 100, max: 900 }), fc.integer({ min: 1500, max: 3000 }), arbAroundLimit(300), fc.integer({ min: 1500, max: 4000 }), fc.integer({ min: 0, max: 600 }), fc.integer({ min: 0, max: 800 }))
  .map(([start, s, m, a0, ride, gap, ride2, wait, destOffset]) => {
    const p0 = east(start, a0);
    const p1 = east(p0, ride);
    const p2 = east(p1, gap);
    const p3 = east(p2, ride2);
    const dep1 = s + walkSecondsOf(start, p0) + wait;
    const arr1 = dep1 + 900;
    const dep2 = arr1 + walkSecondsOf(p1, p2) + wait;
    return scenario(
      build(
        [p0, p1, p2, p3],
        [
          { id: 'T1', calls: [{ stop: 0, arr: dep1, dep: dep1 }, { stop: 1, arr: arr1, dep: arr1 }] },
          { id: 'T2', calls: [{ stop: 2, arr: dep2, dep: dep2 }, { stop: 3, arr: dep2 + 900, dep: dep2 + 900 }] },
        ],
      ),
      start, east(p3, destOffset), s, m,
    );
  });

// A Destination at (about) 1,000 metres from the alighting stop of the last Ride.
export const arbDestinationAtLastWalkLimit: fc.Arbitrary<Scenario> = fc
  .tuple(arbStart, arbStartSeconds, arbMinutes, fc.integer({ min: 100, max: 900 }), fc.integer({ min: 2000, max: 6000 }), arbAroundLimit(1000), fc.integer({ min: 0, max: 600 }))
  .map(([start, s, m, a0, ride, gap, wait]) => {
    const p0 = east(start, a0);
    const p1 = east(p0, ride);
    const dep = s + walkSecondsOf(start, p0) + wait;
    return scenario(build([p0, p1], [{ id: 'T1', calls: [{ stop: 0, arr: dep, dep }, { stop: 1, arr: dep + 900, dep: dep + 900 }] }]), start, east(p1, gap), s, m);
  });

// A rider who walks to a stop and arrives at (about) the second the trip leaves it: on time, one second early or one late.
export const arbRiderAtDeparture: fc.Arbitrary<Scenario> = fc
  .tuple(arbStart, arbStartSeconds, arbMinutes, fc.integer({ min: 100, max: 1000 }), fc.integer({ min: 2000, max: 5000 }), fc.constantFrom(0, 0, 0, 1, -1), fc.integer({ min: 0, max: 900 }))
  .map(([start, s, m, d0, ride, shift, destOffset]) => {
    const p0 = east(start, d0);
    const p1 = east(p0, ride);
    const dep = s + walkSecondsOf(start, p0) + shift;
    return scenario(build([p0, p1], [{ id: 'T1', calls: [{ stop: 0, arr: dep, dep }, { stop: 1, arr: dep + 900, dep: dep + 900 }] }]), start, east(p1, destOffset), s, m);
  });

// A trip with stop times later than 24:00:00 (more than 86,400 seconds).
export const arbPastMidnight: fc.Arbitrary<Scenario> = fc
  .tuple(arbStart, fc.integer({ min: 80000, max: 86000 }), arbMinutes, fc.integer({ min: 0, max: 800 }), fc.integer({ min: 2000, max: 5000 }), fc.integer({ min: 86401, max: 90000 }), fc.integer({ min: 60, max: 3000 }), fc.integer({ min: 0, max: 900 }))
  .map(([start, s, m, d0, ride, arr1, more, destOffset]) => {
    const p0 = east(start, d0);
    const p1 = east(p0, ride);
    const p2 = east(p1, ride);
    const dep0 = Math.min(s + walkSecondsOf(start, p0), arr1 - 60);
    const calls = [
      { stop: 0, arr: dep0, dep: dep0 },
      { stop: 1, arr: arr1, dep: arr1 + 30 },
      { stop: 2, arr: arr1 + 30 + more, dep: arr1 + 30 + more },
    ];
    return scenario(build([p0, p1, p2], [{ id: 'T1', calls }]), start, east(p2, destOffset), s, m);
  });

// Calendar shapes of Requirement 2.11, for SERVICE_DAY (Tuesday 2026-11-24), service SV1.
const calendarShapes: CalendarRules[] = [
  // a weekday inside the dates of calendar.txt
  { weekly: new Map([['SV1', { weekdays: [false, true, true, true, true, true, false], startDate: '2026-01-01', endDate: '2026-12-31' }]]), added: new Map(), removed: new Map() },
  // the same weekday outside the dates (ends the day before; starts the day after)
  { weekly: new Map([['SV1', { weekdays: WEEKDAYS_ALL, startDate: '2026-01-01', endDate: '2026-11-23' }]]), added: new Map(), removed: new Map() },
  { weekly: new Map([['SV1', { weekdays: WEEKDAYS_ALL, startDate: '2026-11-25', endDate: '2026-12-31' }]]), added: new Map(), removed: new Map() },
  // a day removed by calendar_dates.txt
  { weekly: new Map([['SV1', { weekdays: WEEKDAYS_ALL, startDate: '2026-01-01', endDate: '2026-12-31' }]]), added: new Map(), removed: new Map([['SV1', new Set([SERVICE_DAY])]]) },
  // a day added by calendar_dates.txt to a weekly rule that does not run on it
  { weekly: new Map([['SV1', { weekdays: [false, false, false, false, false, false, false], startDate: '2026-01-01', endDate: '2026-12-31' }]]), added: new Map([['SV1', new Set([SERVICE_DAY])]]), removed: new Map() },
  // calendar_dates.txt only
  { weekly: new Map(), added: new Map([['SV1', new Set([SERVICE_DAY])]]), removed: new Map() },
  // calendar_dates.txt only, the day not added
  { weekly: new Map(), added: new Map([['SV1', new Set(['2026-11-26'])]]), removed: new Map() },
];

export const arbCalendarShape: fc.Arbitrary<Scenario> = fc
  .tuple(arbOneTripTimetable, fc.constantFrom(...calendarShapes))
  .map(([base, calendar]) => ({ ...base, timetable: { ...base.timetable, calendar } }));

// Any of the shapes above.
export const arbScenario: fc.Arbitrary<Scenario> = fc.oneof(
  arbEmptyTimetable,
  arbOneTripTimetable,
  arbExactWorkedCase,
  arbWorkedCaseShape,
  arbWorkedCaseShape,
  arbStopAtStartLimit,
  arbStopAtChangeLimit,
  arbDestinationAtLastWalkLimit,
  arbRiderAtDeparture,
  arbPastMidnight,
  arbCalendarShape,
);

// ---- Finding the shapes again, from the data of a case (used by the tests of the generators) ----

const NEAR = 1e-3; // metres

function alightingStopIds(t: Timetable): Set<string> {
  const ids = new Set<string>();
  for (const times of t.stopTimesByTrip.values()) for (const st of times.slice(1)) ids.add(st.stopId);
  return ids;
}

export function hasWorkedCaseShape(sc: Scenario): boolean {
  const { timetable: t, start, destination, startSeconds, chosenMinutes } = sc;
  if (metresBetween(start, destination) <= 1000) return false;
  if (walkSecondsOf(start, destination) <= chosenMinutes * 60) return false;
  const alighting = alightingStopIds(t);
  for (const b of t.stops.values()) {
    if (!alighting.has(b.id) || metresBetween(start, b) > 1000) continue;
    // B is reached by bus before walking gets there.
    let busArrival = Infinity;
    for (const times of t.stopTimesByTrip.values()) {
      for (const st of times.slice(1)) if (st.stopId === b.id) busArrival = Math.min(busArrival, st.arrivalSeconds);
    }
    // The walk and the bus reach B at different times, in either order.
    if (busArrival === startSeconds + walkSecondsOf(start, b)) continue;
    for (const n of t.stops.values()) {
      if (metresBetween(start, n) > 1000 && metresBetween(b, n) <= 300) return true;
    }
  }
  return false;
}

// The four distances of the Worked_Case: A 50, B 950, N 1,200 (250 past B), D 6,000.
export function hasWorkedCaseDistances(sc: Scenario): boolean {
  const near = (a: Position, metres: number): boolean => [...sc.timetable.stops.values()].some((s) => Math.abs(metresBetween(a, s) - metres) < 0.01);
  return (
    near(sc.start, 50) && near(sc.start, 950) && near(sc.start, 1200) &&
    Math.abs(metresBetween(sc.start, sc.destination) - 6000) < 0.01 &&
    sc.timetable.stops.size === 4
  );
}

export function shapesOf(sc: Scenario): Set<string> {
  const found = new Set<string>();
  const t = sc.timetable;
  const stops = [...t.stops.values()];
  if (t.stops.size === 0 && t.trips.size === 0) found.add('empty');
  if (t.trips.size === 1) found.add('one-trip');
  if (hasWorkedCaseShape(sc)) found.add('worked-case');
  if (hasWorkedCaseDistances(sc)) found.add('worked-case-distances');
  if (stops.some((s) => Math.abs(metresBetween(sc.start, s) - 1000) < NEAR)) found.add('stop-1000-from-start');
  const alighting = alightingStopIds(t);
  const alightingStops = stops.filter((s) => alighting.has(s.id));
  if (alightingStops.some((a) => stops.some((s) => s.id !== a.id && Math.abs(metresBetween(a, s) - 300) < NEAR))) found.add('stop-300-from-alighting');
  if (alightingStops.some((a) => Math.abs(metresBetween(a, sc.destination) - 1000) < NEAR)) found.add('destination-1000-from-alighting');
  for (const times of t.stopTimesByTrip.values()) {
    for (const st of times) {
      const stop = t.stops.get(st.stopId);
      if (stop !== undefined && metresBetween(sc.start, stop) <= 1000 && st.departureSeconds === sc.startSeconds + walkSecondsOf(sc.start, stop)) found.add('rider-at-departure');
      if (st.arrivalSeconds > 86400 || st.departureSeconds > 86400) found.add('past-24h');
    }
  }
  const { weekly, added, removed } = t.calendar;
  for (const [service, rule] of weekly) {
    const inDates = sc.day >= rule.startDate && sc.day <= rule.endDate;
    if (inDates && rule.weekdays[2] === true && !removed.get(service)?.has(sc.day)) found.add('calendar-weekly-inside');
    if (!inDates) found.add('calendar-weekly-outside');
    if (removed.get(service)?.has(sc.day) && inDates && rule.weekdays[2] === true) found.add('calendar-day-removed');
    if (added.get(service)?.has(sc.day) && !(inDates && rule.weekdays[2] === true)) found.add('calendar-day-added');
  }
  if (weekly.size > 0 && added.size === 0 && removed.size === 0) found.add('calendar-only-calendar-txt');
  if (weekly.size === 0 && added.size > 0) found.add('calendar-only-calendar-dates-txt');
  return found;
}

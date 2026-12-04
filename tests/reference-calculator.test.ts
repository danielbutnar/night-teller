// Feature: bus-reach, Reference_Calculator (Requirement 3, criteria 12 and 13; Requirement 5, criteria 3 and 6).
// Made-up values only. Expected values come from the brief's arithmetic, not from the calculator's output.
import { describe, expect, it } from 'vitest';
import { east } from './timetable-generators.js';
import { makeTimetable } from './timetable-writer.js';
import { referenceEarliestArrivals } from './reference-calculator.js';
import type { CalendarRules } from '../src/timetable/calendar.js';

const START = { lat: 36.1, lon: -115.1 };
const DAY = '2026-11-24';
const T = (h: number, m: number, s = 0): number => h * 3600 + m * 60 + s;

const calendar: CalendarRules = {
  weekly: new Map([['SV1', { weekdays: [true, true, true, true, true, true, true], startDate: '2026-01-01', endDate: '2026-12-31' }]]),
  added: new Map(),
  removed: new Map(),
};

// A, B, N, D at 50, 950, 1,200 and 6,000 metres on one line from the start.
function workedCase(extraNMetres = 1200) {
  const pos = [50, 950, extraNMetres, 6000].map((m) => east(START, m));
  const ids = ['A', 'B', 'N', 'D'];
  const timetable = makeTimetable({
    stops: new Map(ids.map((id, i) => [id, { id, name: `Made-up stop ${id}`, lat: pos[i].lat, lon: pos[i].lon }])),
    trips: new Map([
      ['T1', { id: 'T1', routeId: 'R1', serviceId: 'SV1', headsign: null }],
      ['T2', { id: 'T2', routeId: 'R1', serviceId: 'SV1', headsign: null }],
    ]),
    stopTimesByTrip: new Map([
      ['T1', [
        { tripId: 'T1', stopId: 'A', sequence: 1, arrivalSeconds: T(10, 1), departureSeconds: T(10, 1) },
        { tripId: 'T1', stopId: 'B', sequence: 2, arrivalSeconds: T(10, 20), departureSeconds: T(10, 20) },
      ]],
      ['T2', [
        { tripId: 'T2', stopId: 'N', sequence: 1, arrivalSeconds: T(10, 30), departureSeconds: T(10, 30) },
        { tripId: 'T2', stopId: 'D', sequence: 2, arrivalSeconds: T(10, 40), departureSeconds: T(10, 40) },
      ]],
    ]),
    calendar,
  });
  return { timetable, destination: pos[3] };
}

describe('bus-reach Reference_Calculator', () => {
  it('bus-reach Req 3.12, 3.13: the Worked_Case gives walking 11:44:00, B at 10:16:28 and D at 10:40:00', () => {
    const { timetable, destination } = workedCase();
    const r = referenceEarliestArrivals(timetable, DAY, START, T(10, 0), destination);
    // 6,000 m x 1.3 / 1.25 = 6,240 s after 10:00:00 is 11:44:00.
    expect(r.walkingArrival).toBe(T(11, 44, 0));
    // 950 m x 1.3 / 1.25 = 988 s after 10:00:00 is 10:16:28; the bus reaches B only at 10:20.
    expect(r.atStops.get('B')).toBe(T(10, 16, 28));
    // Walk to A (52 s), bus 1, walk B to N (250 m: 260 s, after the ride at 10:20, so 10:24:20), bus 2 at 10:30, D 10:40.
    expect(r.atStops.get('D')).toBe(T(10, 40, 0));
    expect(r.atDestination).toBe(T(10, 40, 0));
  });

  it('bus-reach Req 3.14: N is reached only by the walk after bus 1 (10:24:20), never from the start', () => {
    const { timetable, destination } = workedCase();
    const r = referenceEarliestArrivals(timetable, DAY, START, T(10, 0), destination);
    // The start walk to N (1,200 m > 1,000) is refused; the change B to N follows the ride: 10:20:00 + 260 s.
    expect(r.atStops.get('N')).toBe(T(10, 24, 20));
  });

  it('bus-reach Req 3.14: a change on foot after a walk from the start is refused (bus 1 removed, N is not reached)', () => {
    const { timetable, destination } = workedCase();
    timetable.trips.delete('T1');
    const r = referenceEarliestArrivals(timetable, DAY, START, T(10, 0), destination);
    expect(r.atStops.has('N')).toBe(false); // B is reached on foot, but B to N may not follow a walk
    expect(r.atStops.get('B')).toBe(T(10, 16, 28));
    expect(r.atDestination).toBe(T(11, 44, 0));
  });

  it('bus-reach Req 5.3: a stop 1,000 m away is reached on foot and a stop 1,001 m away is not', () => {
    const at = (m: number) => east(START, m);
    const timetable = makeTimetable({
      stops: new Map([
        ['E', { id: 'E', name: 'Made-up stop E', lat: at(1000).lat, lon: at(1000).lon }],
        ['F', { id: 'F', name: 'Made-up stop F', lat: at(1001).lat, lon: at(1001).lon }],
      ]),
      trips: new Map(),
      stopTimesByTrip: new Map(),
      calendar,
    });
    const r = referenceEarliestArrivals(timetable, DAY, START, T(10, 0), at(5000));
    expect(r.atStops.get('E')).toBe(T(10, 0) + 1040); // 1,000 m x 1.3 / 1.25
    expect(r.atStops.has('F')).toBe(false);
  });

  it('bus-reach Req 5.6: a Last_Walk of 1,000 m after a ride is taken and a walk of 1,001 m is not', () => {
    const { timetable, destination: d } = workedCase();
    // Destination 1,000 m past D: Last_Walk 1,000 x 1.3 / 1.25 = 1,040 s after 10:40:00 is 10:57:20.
    const near = referenceEarliestArrivals(timetable, DAY, START, T(10, 0), east(d, 1000));
    expect(near.atDestination).toBe(T(10, 57, 20));
    // 1,001 m past D: no Last_Walk, so only walking all the way (about 7,001 m: 7,281 s up to 7,282 s).
    const farPoint = east(d, 1001);
    const out = referenceEarliestArrivals(timetable, DAY, START, T(10, 0), farPoint);
    expect(out.atDestination).toBe(out.walkingArrival);
    expect(out.walkingArrival).toBeGreaterThan(T(10, 40));
  });

  it('bus-reach Req 5.3: a trip not running on the Service_Day is never boarded', () => {
    const { timetable, destination } = workedCase();
    const r = referenceEarliestArrivals(timetable, '2027-06-01', START, T(10, 0), destination);
    expect(r.atStops.has('D')).toBe(false);
    expect(r.atDestination).toBe(T(11, 44, 0));
  });
});

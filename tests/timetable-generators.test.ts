// Tests of the generators of tests/timetable-generators.ts: each shape that Requirement 3, criteria 16 and 17, and
// Requirement 2.11 ask for is found, from the data of the case, among 1,000 generated cases.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { arbScenario, east, metresBetween, shapesOf, walkSecondsOf, hasWorkedCaseDistances, hasWorkedCaseShape, arbExactWorkedCase, type Scenario } from './timetable-generators.js';

const sample: Scenario[] = fc.sample(arbScenario, { numRuns: 1000, seed: 20261203 });
const counts = new Map<string, number>();
for (const sc of sample) for (const shape of shapesOf(sc)) counts.set(shape, (counts.get(shape) ?? 0) + 1);

function expectFound(shape: string): void {
  expect(counts.get(shape) ?? 0, `no case of shape "${shape}" in 1,000`).toBeGreaterThan(0);
}

describe('bus-reach generators', () => {
  it('bus-reach Req 3.17: the sample holds 1,000 cases', () => {
    expect(sample).toHaveLength(1000);
  });

  it('bus-reach Req 3.17: an empty Timetable is generated', () => expectFound('empty'));
  it('bus-reach Req 3.17: a Timetable of one trip is generated', () => expectFound('one-trip'));
  it('bus-reach Req 3.17: a stop at exactly 1,000 metres from the start is generated', () => expectFound('stop-1000-from-start'));
  it('bus-reach Req 3.17: a stop at exactly 300 metres from an alighting stop is generated', () => expectFound('stop-300-from-alighting'));
  it('bus-reach Req 3.17: a Destination at exactly 1,000 metres from an alighting stop is generated', () => expectFound('destination-1000-from-alighting'));
  it('bus-reach Req 3.17: a rider at a stop at exactly a departure time is generated', () => expectFound('rider-at-departure'));
  it('bus-reach Req 3.17: a trip with a stop time later than 24:00:00 is generated', () => expectFound('past-24h'));

  it('bus-reach Req 3.16: the shape of the Worked_Case is generated', () => expectFound('worked-case'));

  // Requirement 3.16: a stop B reached on foot earlier than a bus reaches it, where only the bus's arrival allows the
  // change on foot that follows: B within 1,000 m of the start, the walk to B arrives before the bus alights at B, a stop N
  // more than 1,000 m from the start and within 300 m of B, and a trip leaving N no earlier than the bus's arrival at B plus
  // the walk from B to N. A change on foot after the walk is refused by the rules, so only the bus allows it. The Worked_Case
  // itself is left out, so that the check tests the generators and not the constant.
  it('bus-reach Req 3.16: a stop reached on foot earlier than a bus reaches it, where only the bus allows the change on foot, is generated', () => {
    const found = sample.filter((sc) => {
      if (hasWorkedCaseDistances(sc) || !hasWorkedCaseShape(sc)) return false;
      const t = sc.timetable;
      for (const b of t.stops.values()) {
        if (metresBetween(sc.start, b) > 1000) continue;
        const walkArrival = sc.startSeconds + walkSecondsOf(sc.start, b);
        for (const times of t.stopTimesByTrip.values()) {
          for (const call of times.slice(1)) {
            if (call.stopId !== b.id || call.arrivalSeconds <= walkArrival) continue;
            for (const n of t.stops.values()) {
              if (metresBetween(sc.start, n) <= 1000 || metresBetween(b, n) > 300) continue;
              const change = call.arrivalSeconds + walkSecondsOf(b, n);
              for (const other of t.stopTimesByTrip.values()) {
                if (other.some((o, i) => i < other.length - 1 && o.stopId === n.id && o.departureSeconds >= change)) return true;
              }
            }
          }
        }
      }
      return false;
    });
    expect(found.length, 'no case of a stop reached on foot before the bus, with the change on foot after the bus, in 1,000').toBeGreaterThan(0);
  });

  it('bus-reach Req 3.16: the Worked_Case itself is generated, found by its four distances 50, 950, 1,200 and 6,000 metres', () => {
    expectFound('worked-case-distances');
    const exact = fc.sample(arbExactWorkedCase, 1)[0];
    expect(hasWorkedCaseDistances(exact)).toBe(true);
    expect(hasWorkedCaseShape(exact)).toBe(true);
    const stops = [...exact.timetable.stops.values()];
    const fromStart = stops.map((s) => Math.round(metresBetween(exact.start, s)));
    expect(fromStart).toEqual([50, 950, 1200, 1000 * 6]);
    expect(Math.round(metresBetween(stops[1], stops[2]))).toBe(250);
    // Walking all the way takes 6,000 x 1.3 / 1.25 = 6,240 s, which is 11:44:00 from 10:00.
    expect(walkSecondsOf(exact.start, exact.destination)).toBe(6240);
    // The walk to B (950 m) takes 988 s: 10:16:28, before bus 1 reaches B at 10:20.
    expect(exact.startSeconds + walkSecondsOf(exact.start, stops[1])).toBe(10 * 3600 + 16 * 60 + 28);
  });

  it('bus-reach Req 2.11: each calendar shape is generated', () => {
    for (const shape of [
      'calendar-weekly-inside',
      'calendar-weekly-outside',
      'calendar-day-removed',
      'calendar-day-added',
      'calendar-only-calendar-txt',
      'calendar-only-calendar-dates-txt',
    ]) expectFound(shape);
  });

  it('bus-reach Req 3.17: east places a point at the asked distance', () => {
    const start = { lat: 36.1, lon: -115.1 };
    for (const m of [1, 300, 1000, 6000]) expect(Math.abs(metresBetween(start, east(start, m)) - m)).toBeLessThan(1e-6);
  });
});

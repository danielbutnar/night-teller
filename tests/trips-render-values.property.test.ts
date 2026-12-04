// Feature: bus-reach, Property 12: Every value the Page shows for a Trip traces to the Trips_File alone.
// Validates: Requirements 7.8, 7.9, 7.14, 7.15.
// Made-up Trips_Files and the made-up document. Stop names, route labels and headsigns are made of a fixed word and a
// number, so that any such word in the output that the file does not hold is found. The expected offer is worked out
// here from the generated seconds, apart from the code under test.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { readTripsFile, type BranchTrips, type LegView, type Mode, type TripView } from '../src/page/trips.js';
import { buildTripsSection, buildViewModel, shownCell, type ShownCell } from '../src/page/view-model.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import { allElements, makePage } from './page-fake-dom.js';

const POSTCODE = '89169';
const rows = [makeRow(1)];
const listedVm = buildViewModel(makeListedAnswer([makeListed(rows[0]!, 1.5)]), rows, 'made-up rule', 'p', 'r');

function clock(seconds: number): string {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

const timeArb = fc.integer({ min: 0, max: 26 * 3600 - 1 }).map(clock);
const walkLegArb: fc.Arbitrary<LegView> = fc.record({ kind: fc.constant('walk' as const), startIso: timeArb, endIso: timeArb });
const rideLegArb: fc.Arbitrary<LegView> = fc.record({
  kind: fc.constant('ride' as const),
  boardingStopName: fc.nat(999).map((n) => `Stop-${n}`),
  alightingStopName: fc.nat(999).map((n) => `Stop-${n}`),
  boardingPosition: fc.constant({ lat: 36.1, lon: -115.2 }),
  alightingPosition: fc.constant({ lat: 36.12, lon: -115.18 }),
  departureIso: timeArb,
  arrivalIso: timeArb,
  routeLabel: fc.nat(999).map((n) => `Line-${n}`),
  headsign: fc.option(fc.nat(999).map((n) => `Head-${n}`), { nil: null }),
});
// Seconds on and one over each of the four choices, and any other.
const secondsArb = fc.oneof(fc.constantFrom(600, 601, 1200, 1201, 1800, 1801, 2700, 2701), fc.integer({ min: 1, max: 6000 }));
const tripArb: fc.Arbitrary<TripView> = fc
  .record({ legs: fc.array(fc.oneof(walkLegArb, rideLegArb), { minLength: 1, maxLength: 4 }), tripMinutes: secondsArb })
  .map(({ legs, tripMinutes }) => {
    const firstRide = legs.find((l) => l.kind === 'ride');
    return { legs, tripMinutes, firstDeparture: firstRide?.kind === 'ride' ? firstRide.departureIso : null };
  });

const caseArb = fc.record({
  entries: fc.uniqueArray(fc.integer({ min: 1, max: 8 }), { maxLength: 6 }).chain((certs) =>
    fc.tuple(...certs.map((cert) => fc.record({ cert: fc.constant(cert), trip: tripArb, walkingJourney: tripArb }))),
  ),
  inReach: fc.uniqueArray(fc.integer({ min: 1, max: 10 }), { maxLength: 8 }),
  mode: fc.constantFrom<Mode>('bus', 'foot'),
  minutes: fc.constantFrom(10, 20, 30, 45),
});

// Requirement 7.9 (amended): a time of leaving or boarding is shown rounded down to HH:MM, a time of arrival rounded up.
// Worked out here from the seconds, apart from the code under test.
function secondsOf(iso: string): number {
  const [h, m, s] = iso.split(':').map(Number) as [number, number, number];
  return h * 3600 + m * 60 + s;
}
function shownClock(totalMinutes: number): string {
  return String(Math.floor(totalMinutes / 60)).padStart(2, '0') + ':' + String(totalMinutes % 60).padStart(2, '0');
}
const down = (iso: string): string => shownClock(Math.floor(secondsOf(iso) / 60));
const up = (iso: string): string => shownClock(Math.ceil(secondsOf(iso) / 60));

function valuesOf(trip: TripView): string[] {
  const out: string[] = [];
  for (const [i, leg] of trip.legs.entries()) {
    // A walk after a ride starts at that ride's arrival, rounded up (Requirement 7.9, amended).
    if (leg.kind === 'walk') out.push(trip.legs[i - 1]?.kind === 'ride' ? up(leg.startIso) : down(leg.startIso), up(leg.endIso));
    else out.push(leg.boardingStopName, leg.alightingStopName, down(leg.departureIso), up(leg.arrivalIso), leg.routeLabel);
    if (leg.kind === 'ride' && leg.headsign !== null) out.push(leg.headsign);
  }
  if (trip.firstDeparture !== null) out.push(down(trip.firstDeparture));
  return out;
}

describe('render of a Trip: its values', () => {
  it('bus-reach Property 12: every stop, route, headsign and time of a shown Trip is a value of the Trips_File, and every value of an offered Trip is shown', () => {
    fc.assert(
      fc.property(caseArb, ({ entries, inReach, mode, minutes }) => {
        const list = entries as BranchTrips[];
        const text = writeTripsFileText(
          { serviceDay: '2027-02-09', startTime: '08:45', reachKm: 10, feedVersion: null },
          list.map((e) => ({ postcode: POSTCODE, ...e })),
        );
        const names = new Map<number, ShownCell>(inReach.map((c) => [c, shownCell('bank', `Bank-${c}`)]));
        const section = buildTripsSection(readTripsFile(text), POSTCODE, inReach, names, mode, minutes);
        const { doc, root } = makePage();
        render(doc as never, root as never, listedVm, section);

        // Worked out here: an offer is an account in reach, with a Trip, whose chosen journey fits in seconds.
        const journey = (e: BranchTrips): TripView => (mode === 'foot' ? e.walkingJourney : e.trip);
        const offered = list.filter((e) => inReach.includes(e.cert) && journey(e).tripMinutes <= minutes * 60);
        const items = allElements(root).filter((e) => e.className.split(' ').includes('trip-item'));
        expect(items).toHaveLength(offered.length);

        // 08:45 is the Start_Time of the record, shown as the Day_And_Time.
        const allowed = new Set([...offered.flatMap((e) => valuesOf(journey(e))), '08:45']);
        const shown = items.map((i) => i.textContent).join('\n');
        for (const token of shown.match(/\d{2}:\d{2}:\d{2}|\d{2}:\d{2}|Stop-\d+|Line-\d+|Head-\d+/g) ?? []) {
          expect(allowed.has(token), token).toBe(true);
        }
        for (const e of offered) {
          const item = items.find((i) => i.textContent.includes(`Bank-${e.cert}`));
          expect(item).toBeDefined();
          for (const v of valuesOf(journey(e))) expect(item?.textContent ?? '', v).toContain(v);
        }
        // No Trip for an account the file does not hold (Requirement 7.15).
        for (const c of inReach) {
          if (!list.some((e) => e.cert === c)) expect(shown).not.toContain(`Bank-${c}`);
        }
      }),
      { numRuns: 150 },
    );
  });
});

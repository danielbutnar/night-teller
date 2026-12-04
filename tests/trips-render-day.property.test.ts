// Feature: bus-reach, Property 15: The shown day and time come only from the Trips_Record, and the Feed_Version is
// never shown.
// Validates: Requirements 13.5, 13.6.
// The Feed_Version is made to collide with a generated stop name or route label, so that a render which printed it
// would be found by comparing the output with the output of the same Trips_File that has no Feed_Version.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { readTripsFile, type BranchTrips, type TripsRecord } from '../src/page/trips.js';
import { buildTripsSection, buildViewModel, shownCell, type ShownCell } from '../src/page/view-model.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import { allElements, countOccurrences, makePage } from './page-fake-dom.js';

const POSTCODE = '89169';
const rows = [makeRow(1)];
const listedVm = buildViewModel(makeListedAnswer([makeListed(rows[0]!, 1.5)]), rows, 'made-up rule', 'p', 'r');

const journey = (stop: string, label: string, headsign: string) => ({
  legs: [
    { kind: 'ride' as const, boardingStopName: stop, alightingStopName: `${stop} End`, boardingPosition: { lat: 36.1, lon: -115.2 }, alightingPosition: { lat: 36.12, lon: -115.18 }, departureIso: '10:05:00', arrivalIso: '10:20:00', routeLabel: label, headsign },
  ],
  tripMinutes: 600,
  firstDeparture: '10:05:00',
});

const dayArb = fc
  .tuple(fc.integer({ min: 2027, max: 2031 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 28 }))
  .map(([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
const timeArb = fc.tuple(fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 59 })).map(([h, m]) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
const wordArb = fc.nat(99).map((n) => `Word-${n}`);

const caseArb = fc.record({
  serviceDay: dayArb,
  startTime: timeArb,
  stops: fc.array(wordArb, { minLength: 1, maxLength: 4 }),
  labels: fc.array(wordArb, { minLength: 1, maxLength: 4 }),
  heads: fc.array(wordArb, { minLength: 1, maxLength: 4 }),
  pick: fc.nat(2),
  pickIndex: fc.nat(3),
  certs: fc.uniqueArray(fc.integer({ min: 1, max: 4 }), { minLength: 1, maxLength: 4 }),
});

describe('render: the day and time', () => {
  it('bus-reach Property 15: each Trip shows the Service_Day and Start_Time of the Trips_Record, and a Feed_Version equal to a shown word changes nothing', () => {
    fc.assert(
      fc.property(caseArb, ({ serviceDay, startTime, stops, labels, heads, pick, pickIndex, certs }) => {
        const entries: BranchTrips[] = certs.map((cert, i) => ({
          cert,
          trip: journey(stops[i % stops.length]!, labels[i % labels.length]!, heads[i % heads.length]!),
          walkingJourney: journey('W', 'W', 'W'),
        }));
        const pool = [stops, labels, heads][pick]!;
        const collide = pool[pickIndex % pool.length]!;
        const names = new Map<number, ShownCell>(certs.map((c) => [c, shownCell('bank', `Bank-${c}`)]));

        const shownFor = (feedVersion: string | null) => {
          const record: TripsRecord = { serviceDay, startTime, reachKm: 10, feedVersion };
          const text = writeTripsFileText(record, entries.map((e) => ({ postcode: POSTCODE, ...e })));
          const section = buildTripsSection(readTripsFile(text), POSTCODE, certs, names, 'bus', 30);
          const { doc, root } = makePage();
          render(doc as never, root as never, listedVm, section);
          return root;
        };

        const withVersion = shownFor(collide);
        const without = shownFor(null);
        // The Feed_Version changes nothing in the output.
        expect(withVersion.textContent).toBe(without.textContent);

        // The day and time of the record appear with every Trip, and no other date is shown for a Trip.
        const items = allElements(withVersion).filter((e) => e.className.split(' ').includes('trip-item'));
        expect(items).toHaveLength(certs.length);
        for (const item of items) {
          expect(countOccurrences(item.textContent, `${serviceDay} ${startTime}`)).toBe(1);
          expect(item.textContent.match(/\d{4}-\d{2}-\d{2}/g)).toEqual([serviceDay]);
        }
      }),
      { numRuns: 150 },
    );
  });
});

// Feature: bus-reach, Property 14: The Agency_Credit appears exactly when, and only when, a Trip is shown, once with the
// list of Trips and not once per Trip.
// Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5, 9.6.
// The words of the credit are written out here from the Glossary.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { readTripsFile, type BranchTrips, type Mode } from '../src/page/trips.js';
import { buildTripsSection, buildViewModel, shownCell, type ShownCell } from '../src/page/view-model.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { domAnchorFindings } from './page-agency-link.js';
import { makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import { allElements, countOccurrences, makePage } from './page-fake-dom.js';

const POSTCODE = '89169';
const NAME = 'Regional Transportation Commission of Southern Nevada (RTC)';
const LINE = 'This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.';
const ADDRESS = 'https://www.rtcsnv.com/';
const rows = [makeRow(1)];
const listedVm = buildViewModel(makeListedAnswer([makeListed(rows[0]!, 1.5)]), rows, 'made-up rule', 'p', 'r');

const journey = (seconds: number) => ({
  legs: [
    { kind: 'ride' as const, boardingStopName: 'S1', alightingStopName: 'S2', boardingPosition: { lat: 36.1, lon: -115.2 }, alightingPosition: { lat: 36.12, lon: -115.18 }, departureIso: '10:05:00', arrivalIso: '10:20:00', routeLabel: 'L1', headsign: null },
  ],
  tripMinutes: seconds,
  firstDeparture: '10:05:00',
});

const secondsArb = fc.oneof(fc.constantFrom(600, 601, 1200, 1201, 1800, 1801, 2700, 2701), fc.integer({ min: 1, max: 6000 }));
const caseArb = fc.record({
  entries: fc.uniqueArray(fc.integer({ min: 1, max: 8 }), { maxLength: 6 }).chain((certs) =>
    fc.tuple(...certs.map((cert) => fc.record({ cert: fc.constant(cert), s1: secondsArb, s2: secondsArb }))),
  ),
  inReach: fc.uniqueArray(fc.integer({ min: 1, max: 10 }), { maxLength: 8 }),
  mode: fc.constantFrom<Mode>('bus', 'foot'),
  minutes: fc.constantFrom(10, 20, 30, 45),
  postcode: fc.constantFrom(POSTCODE, '89115'),
});

describe('render: the Agency_Credit', () => {
  it('bus-reach Property 14: the name, the one link and the line appear once with the list when at least one Trip is shown, and never otherwise', () => {
    let withTrips = 0;
    let withoutTrips = 0;
    fc.assert(
      fc.property(caseArb, ({ entries, inReach, mode, minutes, postcode }) => {
        const list: BranchTrips[] = entries.map((e) => ({ cert: e.cert, trip: journey(e.s1), walkingJourney: journey(e.s2) }));
        const text = writeTripsFileText(
          { serviceDay: '2027-02-09', startTime: '08:45', reachKm: 10, feedVersion: null },
          list.map((e) => ({ postcode: POSTCODE, ...e })),
        );
        const names = new Map<number, ShownCell>(inReach.map((c) => [c, shownCell('bank', `Bank-${c}`)]));
        const section = buildTripsSection(readTripsFile(text), postcode, inReach, names, mode, minutes);
        const { doc, root } = makePage();
        render(doc as never, root as never, listedVm, section);

        // Worked out here: a Trip is shown for a Postcode the file holds, for an account in reach whose journey fits.
        const seconds = (e: (typeof entries)[number]) => (mode === 'foot' ? e.s2 : e.s1);
        const shownCount =
          postcode === POSTCODE ? entries.filter((e) => inReach.includes(e.cert) && seconds(e) <= minutes * 60).length : 0;
        const shown = root.textContent;
        const anchors = allElements(root).filter((e) => e.tagName === 'a');

        if (shownCount > 0) {
          withTrips += 1;
          expect(countOccurrences(shown, NAME)).toBe(1);
          expect(countOccurrences(shown, LINE)).toBe(1);
          expect(anchors).toHaveLength(1);
          expect(anchors[0]?.attributes['href']).toBe(ADDRESS);
          expect('target' in (anchors[0]?.attributes ?? {})).toBe(false);
          expect(domAnchorFindings(root, { holdsTrip: true })).toEqual([]);
          const tripItems = allElements(root).filter((e) => e.className.split(' ').includes('trip-item'));
          expect(tripItems).toHaveLength(shownCount);
          for (const item of tripItems) {
            expect(item.textContent).not.toContain('Regional Transportation');
            expect(allElements(item).some((e) => e.tagName === 'a')).toBe(false);
          }
        } else {
          withoutTrips += 1;
          expect(countOccurrences(shown, NAME)).toBe(0);
          expect(countOccurrences(shown, LINE)).toBe(0);
          expect(shown).not.toContain(ADDRESS);
          expect(anchors).toHaveLength(0);
        }
      }),
      { numRuns: 200 },
    );
    // The generator reached both sides.
    expect(withTrips).toBeGreaterThan(0);
    expect(withoutTrips).toBeGreaterThan(0);
  });
});

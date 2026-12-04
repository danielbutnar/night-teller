// Feature: bus-reach, Property 13: Exactly the right outcome is shown for a Trips_File's condition.
// Validates: Requirements 7.13, 8.1, 8.2, 8.3, 8.4, 13.10.
// Eight conditions: absent, unreadable, no Trips_Record, no Service_Day, no Start_Time, no Reach, no Trip for the
// Postcode, at least one Trip. The No_Trips_Sentence is written out here in full from the Glossary.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { loadTripsFile, render } from '../src/page/dom.js';
import { readTripsFile } from '../src/page/trips.js';
import { buildTripsSection, buildViewModel, shownCell, TRIP_ABSENT_TEXT, type ShownCell } from '../src/page/view-model.js';
import { domAnchorFindings } from './page-agency-link.js';
import { makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import { allElements, countOccurrences, makePage } from './page-fake-dom.js';

const POSTCODE = '89169';
const rows = [makeRow(1), makeRow(2)];
const listedVm = buildViewModel(
  makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i))),
  rows,
  'made-up rule',
  'p',
  'r',
);

const CONDITIONS = [
  'absent',
  'unreadable',
  'no-record',
  'no-service-day',
  'no-start-time',
  'no-reach',
  'no-trip-for-postcode',
  'a-trip',
] as const;
type Condition = (typeof CONDITIONS)[number];

const journey = (seconds: number) => ({
  legs: [
    { kind: 'walk', startIso: '10:00:00', endIso: '10:02:00' },
    { kind: 'ride', boardingStopName: 'S1', alightingStopName: 'S2', boardingPosition: { lat: 36.1, lon: -115.2 }, alightingPosition: { lat: 36.12, lon: -115.18 }, departureIso: '10:05:00', arrivalIso: '10:20:00', routeLabel: 'L1', headsign: null },
  ],
  tripMinutes: seconds,
  firstDeparture: '10:05:00',
});

function fileFor(condition: Condition, reachKm: number, otherPostcode: string): string | Error | undefined {
  const record = { serviceDay: '2027-02-09', startTime: '08:45', reachKm, feedVersion: null };
  const trips = [{ postcode: POSTCODE, cert: 1, trip: journey(600), walkingJourney: journey(900) }];
  switch (condition) {
    case 'absent':
      return new Error('made-up refusal');
    case 'unreadable':
      return '{ this is not json';
    case 'no-record':
      return JSON.stringify({ trips });
    case 'no-service-day':
      return JSON.stringify({ record: { startTime: '08:45', reachKm, feedVersion: null }, trips });
    case 'no-start-time':
      return JSON.stringify({ record: { serviceDay: '2027-02-09', reachKm, feedVersion: null }, trips });
    case 'no-reach':
      return JSON.stringify({ record: { serviceDay: '2027-02-09', startTime: '08:45', feedVersion: null }, trips });
    case 'no-trip-for-postcode':
      return JSON.stringify({ record, trips: trips.map((t) => ({ ...t, postcode: otherPostcode })) });
    case 'a-trip':
      return JSON.stringify({ record, trips });
  }
}

describe('render: the outcome for each Trips_File condition', () => {
  it('bus-reach Property 13: the Trip_Absent_Text, the No_Trips_Sentence or the Trips appear exactly when the condition calls for them', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...CONDITIONS),
        fc.integer({ min: 1, max: 40 }),
        fc.constantFrom('89115', '89101', '89000'),
        fc.constantFrom<'bus' | 'foot'>('bus', 'foot'),
        async (condition, reachKm, otherPostcode, mode) => {
          const fileText = fileFor(condition, reachKm, otherPostcode);
          // A file that was absent reaches the Page as a refusal of the fetch.
          const fetchFn = (async () => {
            if (fileText instanceof Error) throw fileText;
            return { ok: true, status: 200, text: async () => fileText ?? '' };
          }) as unknown as typeof fetch;
          const loaded = await loadTripsFile(fetchFn);
          const names = new Map<number, ShownCell>([[1, shownCell('bank', 'Made Up Bank 1')]]);
          const section = buildTripsSection(readTripsFile(loaded), POSTCODE, [1], names, mode, 30);
          const { doc, root } = makePage();
          render(doc as never, root as never, listedVm, section);
          const plain = makePage();
          render(plain.doc as never, plain.root as never, listedVm);

          const text = root.textContent;
          const base = plain.root.textContent;
          const items = allElements(root).filter((e) => e.className.split(' ').includes('trip-item'));
          const anchors = allElements(root).filter((e) => e.tagName === 'a');
          const noTripsSentence = `No trip is computed for this postcode: trips are computed only where a stop of the timetable lies within ${reachKm} km of the postcode's centre, and only to the low-cost accounts within ${reachKm} km.`;

          if (condition === 'no-trip-for-postcode') {
            expect(countOccurrences(text, noTripsSentence)).toBe(1);
            expect(text.replace(noTripsSentence, '')).toBe(base);
            expect(countOccurrences(text, TRIP_ABSENT_TEXT)).toBe(0);
            expect(items).toHaveLength(0);
            expect(anchors).toHaveLength(0);
          } else if (condition === 'a-trip') {
            expect(countOccurrences(text, TRIP_ABSENT_TEXT)).toBe(0);
            expect(text).not.toContain('No trip is computed for this postcode');
            // Both journeys of the made-up file fit in 30 minutes, so the one account in reach is offered.
            expect(items).toHaveLength(1);
            // Changed 4 December 2026 (designed-screen Requirement 22, criterion 4): no Count_Sentence; the offered trip is the proof.
            expect(text).not.toContain('low-cost accounts in reach are within');
            expect(text).not.toContain('None is within');
            expect(anchors).toHaveLength(1);
            expect(domAnchorFindings(root, { holdsTrip: true })).toEqual([]);
          } else {
            // The six unusable conditions all read as an absent file.
            expect(countOccurrences(text, TRIP_ABSENT_TEXT)).toBe(1);
            expect(text.replace(TRIP_ABSENT_TEXT, '')).toBe(base);
            expect(text).not.toContain('No trip is computed for this postcode');
            expect(text).not.toMatch(/no bus|out of reach|not in reach/i);
            expect(items).toHaveLength(0);
            expect(anchors).toHaveLength(0);
          }
        },
      ),
      { numRuns: 120 },
    );
  });
});

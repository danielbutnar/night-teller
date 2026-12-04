// bus-reach Requirement 7, criterion 9 (amended): every clock time the page shows is HH:MM; a time a person leaves or
// boards at is rounded down, a time of arrival is rounded up. Made-up Trips_File and made-up document only.
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { readTripsFile, type TripView, type TripsRecord } from '../src/page/trips.js';
import { buildTripsSection, buildViewModel, shownCell } from '../src/page/view-model.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import { allElements, makePage } from './page-fake-dom.js';

const RECORD: TripsRecord = { serviceDay: '2027-02-09', startTime: '10:00', reachKm: 10, feedVersion: null };
const rows = [makeRow(1)];
const vm = buildViewModel(makeListedAnswer(rows.map((r) => makeListed(r, 1.5))), rows, 'rule', 'p', 'r');

const trip: TripView = {
  legs: [
    { kind: 'walk', startIso: '10:00:00', endIso: '10:10:30' },
    {
      kind: 'ride',
      boardingStopName: 'Made Up Boarding',
      alightingStopName: 'Made Up Alighting',
      boardingPosition: { lat: 36.1, lon: -115.1 },
      alightingPosition: { lat: 36.2, lon: -115.2 },
      departureIso: '10:12:21',
      arrivalIso: '10:40:01',
      routeLabel: '10 Made Up Line',
      headsign: null,
    },
    { kind: 'walk', startIso: '10:40:01', endIso: '10:45:59' },
  ],
  tripMinutes: 2700,
  firstDeparture: '10:12:21',
};

function shownTrip(shown: TripView = trip): string {
  const text = writeTripsFileText(RECORD, [{ postcode: '89169', cert: 1, trip: shown, walkingJourney: shown }]);
  const names = new Map([[1, shownCell('bank', 'Made Up Bank')]]);
  const section = buildTripsSection(readTripsFile(text), '89169', [1], names, 'bus', 45);
  const { doc, root } = makePage();
  render(doc as never, root as never, vm, section);
  return allElements(root).find((e) => e.className.split(' ').includes('trip-item'))?.textContent ?? '';
}

describe('clock times on the page', () => {
  it('bus-reach Req 7.9: a departure at 10:12:21 is shown as 10:12, in the First_Departure and at boarding', () => {
    const item = shownTrip();
    expect(item).toContain('First departure: 10:12');
    expect(item).not.toContain('10:12:21');
    expect(item).toContain('at Made Up Boarding at 10:12,');
  });

  it('bus-reach Req 7.9: an arrival at 10:40:01 is shown as 10:41', () => {
    const item = shownTrip();
    expect(item).toContain('get off at Made Up Alighting at 10:41');
    expect(item).not.toContain('10:40:01');
  });

  it('bus-reach Req 7.9: a walk starts rounded down and ends rounded up, and no time shows seconds', () => {
    const item = shownTrip();
    expect(item).toContain('Walk from 10:00 to 10:11');
    expect(item).toContain('Walk from 10:41 to 10:46');
    expect(item).not.toMatch(/\d{1,2}:\d{2}:\d{2}/);
  });

  it('bus-reach Req 7.9: a walk after a ride starts at the arrival of the ride, rounded up, the same minute', () => {
    const afterRide: TripView = {
      legs: [
        {
          kind: 'ride',
          boardingStopName: 'Made Up Boarding',
          alightingStopName: 'Made Up Alighting',
          boardingPosition: { lat: 36.1, lon: -115.1 },
          alightingPosition: { lat: 36.2, lon: -115.2 },
          departureIso: '10:05:00',
          arrivalIso: '10:20:30',
          routeLabel: '10 Made Up Line',
          headsign: null,
        },
        { kind: 'walk', startIso: '10:20:30', endIso: '10:25:00' },
      ],
      tripMinutes: 1500,
      firstDeparture: '10:05:00',
    };
    const item = shownTrip(afterRide);
    expect(item).toContain('get off at Made Up Alighting at 10:21');
    expect(item).toContain('Walk from 10:21 to 10:25');
    expect(item).not.toContain('10:20');
  });
});

// Task 11.7 (spec: bus-reach). The Page's render of the trips. A made-up Trips_File (written by the writer and read by
// the reader), a made-up Answer, the made-up document of tests/page-fake-dom.ts. No browser, no network.
// Every expected sentence is written out here in full from the Glossary; none is taken from the code's output.
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { readTripsFile, type BranchTrips, type Mode, type TripView, type TripsRecord } from '../src/page/trips.js';
import { buildTripsSection, buildViewModel, shownCell, type ShownCell } from '../src/page/view-model.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { domAnchorFindings } from './page-agency-link.js';
import { makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import { allElements, countOccurrences, makePage } from './page-fake-dom.js';

const POSTCODE = '89169';
const RECORD: TripsRecord = { serviceDay: '2027-02-09', startTime: '08:45', reachKm: 10, feedVersion: null };

const rows = [makeRow(1), makeRow(2)];
const listedVm = buildViewModel(
  makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i))),
  rows,
  'made-up rule text',
  'made-up postcode message',
  'made-up reach message',
);

function ride(n: number, headsign: string | null): TripView {
  return {
    legs: [
      { kind: 'walk', startIso: '08:45:00', endIso: '08:52:00' },
      {
        kind: 'ride',
        boardingStopName: `Made Up Boarding ${n}`,
        alightingStopName: `Made Up Alighting ${n}`,
        boardingPosition: { lat: 36.1 + n / 100, lon: -115.2 },
        alightingPosition: { lat: 36.12 + n / 100, lon: -115.18 },
        departureIso: '08:57:00',
        arrivalIso: '09:08:00',
        routeLabel: `${n}0 Made Up Line ${n}`,
        headsign,
      },
      { kind: 'walk', startIso: '09:08:00', endIso: '09:10:00' },
    ],
    tripMinutes: 1501,
    firstDeparture: '08:57:00',
  };
}

function walk(seconds: number): TripView {
  return { legs: [{ kind: 'walk', startIso: '08:45:00', endIso: '09:00:00' }], tripMinutes: seconds, firstDeparture: null };
}

function bankNames(certs: number[]): Map<number, ShownCell> {
  return new Map(certs.map((c) => [c, shownCell("the bank's name, from the bank's own website", `Made Up Bank ${c}`)]));
}

function sectionFor(
  entries: BranchTrips[],
  certsInReach: number[],
  mode: Mode = 'bus',
  minutes = 30,
  record: TripsRecord = RECORD,
  postcode = POSTCODE,
) {
  const text = writeTripsFileText(record, entries.map((e) => ({ postcode: POSTCODE, ...e })));
  return buildTripsSection(readTripsFile(text), postcode, certsInReach, bankNames([...certsInReach, 1, 2, 3, 4, 5, 6]), mode, minutes);
}

function show(section: ReturnType<typeof sectionFor>) {
  const { doc, root } = makePage();
  render(doc as never, root as never, listedVm, section);
  const plain = makePage();
  render(plain.doc as never, plain.root as never, listedVm);
  return { root, text: root.textContent, baseText: plain.root.textContent };
}

function tripItems(root: ReturnType<typeof makePage>['root']) {
  return allElements(root).filter((e) => e.className.split(' ').includes('trip-item'));
}

describe('render of the trips', () => {
  it('bus-reach Req 7.8, 13.5: a Trip is shown with its stops, Route_Labels, Headsigns, First_Departure and the Day_And_Time of a made-up Trips_Record that differs from the first values of the Settings_File', () => {
    const { root, text } = show(sectionFor([{ cert: 1, trip: ride(1, 'Made Up Headsign One'), walkingJourney: walk(2000) }], [1]));
    const items = tripItems(root);
    expect(items).toHaveLength(1);
    const item = items[0]?.textContent ?? '';
    for (const expected of [
      'Made Up Bank 1',
      'Made Up Boarding 1',
      'Made Up Alighting 1',
      '10 Made Up Line 1',
      'Made Up Headsign One',
      '08:57',
      '09:08',
      '2027-02-09',
      '08:45',
      '26 minutes',
    ]) {
      expect(item, expected).toContain(expected);
    }
    expect(item).toMatch(/First departure: 08:57/);
    // The first values of the Settings_File are not in the output.
    expect(text).not.toContain('2026-11-24');
  });

  it('bus-reach Req 7.8: a Ride whose trip has no Headsign shows none', () => {
    const { root } = show(sectionFor([{ cert: 1, trip: ride(1, null), walkingJourney: walk(2000) }], [1]));
    const item = tripItems(root)[0]?.textContent ?? '';
    expect(item).toContain('10 Made Up Line 1');
    expect(item).not.toMatch(/null|undefined/);
  });

  it('bus-reach Req 7.7: a walk offer shows `No bus is faster.` and no First_Departure', () => {
    const { root } = show(
      sectionFor(
        [
          { cert: 1, trip: ride(1, null), walkingJourney: walk(2000) },
          { cert: 2, trip: walk(900), walkingJourney: walk(900) },
        ],
        [1, 2],
      ),
    );
    const items = tripItems(root);
    expect(items).toHaveLength(2);
    const byBank = (n: number) => items.find((i) => i.textContent.includes(`Made Up Bank ${n}`))?.textContent ?? '';
    expect(byBank(2)).toContain('No bus is faster.');
    expect(byBank(2)).not.toMatch(/First departure/);
    expect(byBank(1)).not.toContain('No bus is faster.');
    expect(byBank(1)).toMatch(/First departure: 08:57/);
  });

  it('bus-reach Req 7.10, 7.11, 7.19 (amended): there is no Count_Sentence and no Smallest_Minutes sentence; only a trip within the minutes is offered, and the No_Trip_Line is the one line left', () => {
    const entries: BranchTrips[] = [
      { cert: 1, trip: ride(1, null), walkingJourney: walk(2000) },
      { cert: 2, trip: { ...ride(2, null), tripMinutes: 720 }, walkingJourney: walk(3000) },
    ];
    const forbidden = [/low-cost accounts in reach are within/, /None is within/, /The quickest takes/];
    // Limit 30 minutes: cert 1 takes 1501 s (26 minutes) and cert 2 720 s: both offered.
    const some = show(sectionFor(entries, [1, 2]));
    expect(tripItems(some.root)).toHaveLength(2);
    // Limit 20 minutes: 1501 s is out, 720 s is in.
    const twenty = show(sectionFor(entries, [1, 2], 'bus', 20));
    expect(tripItems(twenty.root)).toHaveLength(1);
    expect(twenty.text).toContain('Made Up Bank 2');
    expect(twenty.text).not.toContain('Made Up Bank 1'); // 1501 s is out of the 20 minutes: not offered
    // Limit 10 minutes: none within; there is no sentence about the quickest.
    const none = show(sectionFor(entries, [1, 2], 'bus', 10));
    expect(tripItems(none.root)).toHaveLength(0);
    const foot = show(sectionFor(entries, [1, 2], 'foot', 10));
    expect(tripItems(foot.root)).toHaveLength(0);
    for (const shown of [some, twenty, none, foot]) for (const re of forbidden) expect(shown.text).not.toMatch(re);
  });

  it('bus-reach Req 7.12, 7.15 (amended): a Branch with no Trip is not offered, is not called out of reach, shows no Trip, and is counted in the No_Trip_Line', () => {
    const { root, text } = show(sectionFor([{ cert: 1, trip: ride(1, null), walkingJourney: walk(2000) }], [1, 3]));
    expect(text).toContain('1 has no trip computed here.');
    expect(text).not.toMatch(/low-cost accounts in reach are within/);
    const items = tripItems(root);
    expect(items).toHaveLength(1);
    expect(text).not.toContain('Made Up Bank 3');
    expect(text).not.toMatch(/out of reach|not in reach|no bus/i);
  });

  it('bus-reach Req 7.13, 7.20: a Postcode with no Trip shows the Answer as `plain-screen` gives it and the No_Trips_Sentence', () => {
    const record = { ...RECORD, reachKm: 12 };
    const section = sectionFor([{ cert: 1, trip: ride(1, null), walkingJourney: walk(2000) }], [1], 'bus', 30, record, '89115');
    const { root, text, baseText } = show(section);
    const sentence =
      "No trip is computed for this postcode: trips are computed only where a stop of the timetable lies within 12 km of the postcode's centre, and only to the low-cost accounts within 12 km.";
    expect(countOccurrences(text, sentence)).toBe(1);
    expect(text.replace(sentence, '')).toBe(baseText);
    expect(tripItems(root)).toHaveLength(0);
    expect(allElements(root).some((e) => e.tagName === 'a')).toBe(false);
  });

  it('bus-reach Req 9.1, 9.2, 9.3, 9.4, 9.5, 9.7: with one Trip and with five, the Agency_Name as text, one anchor with the address and no frame, no `target`, the Agency_Line word for word; the Agency_Credit appears once with the list of Trips, not once per Trip', () => {
    for (const n of [1, 5]) {
      const certs = Array.from({ length: n }, (_, i) => i + 1);
      const entries = certs.map((c) => ({ cert: c, trip: ride(c, null), walkingJourney: walk(2000) }));
      const { root, text } = show(sectionFor(entries, certs));
      expect(tripItems(root)).toHaveLength(n);
      expect(countOccurrences(text, 'Regional Transportation Commission of Southern Nevada (RTC)')).toBe(1);
      expect(countOccurrences(text, 'This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.')).toBe(1);
      const anchors = allElements(root).filter((e) => e.tagName === 'a');
      expect(anchors).toHaveLength(1);
      expect(anchors[0]?.attributes['href']).toBe('https://www.rtcsnv.com/');
      expect('target' in (anchors[0]?.attributes ?? {})).toBe(false);
      expect(anchors[0]?.textContent ?? '').not.toBe('');
      expect(allElements(root).filter((e) => ['img', 'iframe', 'frame', 'object', 'embed', 'svg'].includes(e.tagName))).toEqual([]);
      expect(domAnchorFindings(root, { holdsTrip: true })).toEqual([]);
      // The credit is not inside any one Trip.
      for (const item of tripItems(root)) expect(allElements(item).some((e) => e.tagName === 'a')).toBe(false);
    }
  });

  it('bus-reach Req 9.6, 8.1: with no Trip, no Agency_Link and no anchor', () => {
    const outside = sectionFor([{ cert: 1, trip: ride(1, null), walkingJourney: walk(2000) }], [1], 'bus', 30, RECORD, '89115');
    const nothingWithin = sectionFor([{ cert: 1, trip: ride(1, null), walkingJourney: walk(2000) }], [1], 'bus', 10);
    const unusable = buildTripsSection(readTripsFile(undefined), POSTCODE, [1], bankNames([1]), 'bus', 30);
    for (const section of [outside, nothingWithin, unusable]) {
      const { root, text } = show(section);
      expect(allElements(root).some((e) => e.tagName === 'a')).toBe(false);
      expect(text).not.toContain('https://www.rtcsnv.com/');
      expect(text).not.toContain('Regional Transportation Commission');
      expect(domAnchorFindings(root, { holdsTrip: false })).toEqual([]);
    }
  });

  it('bus-reach Req 13.6, 13.9: a made-up Feed_Version in the Trips_File appears nowhere in the output', () => {
    const record = { ...RECORD, feedVersion: 'FEEDV-MARK-77' };
    const text = writeTripsFileText(record, [{ postcode: POSTCODE, cert: 1, trip: ride(1, null), walkingJourney: walk(2000) }]);
    expect(text).toContain('FEEDV-MARK-77');
    const section = buildTripsSection(readTripsFile(text), POSTCODE, [1], bankNames([1]), 'bus', 30);
    const shown = show(section).text;
    expect(shown).not.toContain('FEEDV-MARK-77');
    expect(shown).toContain('Made Up Bank 1');
  });

  it('bus-reach Req 7.18 (amended): a Reach_Box value above the Reach of the Trips_Record counts the accounts beyond it only in the No_Trip_Line and says nothing more', () => {
    const entries: BranchTrips[] = [
      { cert: 1, trip: ride(1, null), walkingJourney: walk(2000) },
      { cert: 2, trip: ride(2, null), walkingJourney: walk(2000) },
    ];
    // Certs 5 and 6 lie beyond the Reach of the Trips_Record: in reach of the Reach_Box, with no Trip.
    const { text, root } = show(sectionFor(entries, [1, 2, 5, 6]));
    expect(text).toContain('2 have no trip computed here.');
    expect(text).not.toMatch(/low-cost accounts in reach are within/);
    expect(tripItems(root)).toHaveLength(2);
    expect(text).not.toMatch(/beyond|too far|outside|out of reach/i);
    expect(text).not.toContain('Made Up Bank 5');
    expect(text).not.toContain('Made Up Bank 6');
  });
});

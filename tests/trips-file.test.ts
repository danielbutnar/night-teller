// Example tests of the Trips_File's writer and reader (bus-reach Requirements 6, 8, 13). Made-up values only. Expected
// values are the values built here, never the writer's own output. Not run until task 8.2: written to fail first.
import { describe, expect, it } from 'vitest';
import type { Position } from '../src/distance/great-circle.js';
import { findEarliestArrival } from '../src/timetable/search.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { east } from './timetable-generators.js';
import { makeTimetable, type StopTime } from './timetable-writer.js';
import {
  readTripsFile,
  type BranchTrips,
  type TripsRecord,
  type TripView,
} from '../src/page/trips.js';

type FileTrip = { postcode: string } & BranchTrips;

const RECORD: TripsRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: 'made-up-feed-17' };

const BUS_TRIP: TripView = {
  legs: [
    { kind: 'walk', startIso: '09:15:00', endIso: '09:21:10' },
    {
      kind: 'ride',
      boardingStopName: 'Made Up Stop Alpha',
      alightingStopName: 'Made Up Stop Beta',
      boardingPosition: { lat: 36.1021, lon: -115.2043 },
      alightingPosition: { lat: 36.1398, lon: -115.1517 },
      departureIso: '09:30:00',
      arrivalIso: '09:52:00',
      routeLabel: '77 Made Up Line',
      headsign: 'Toward Nowhere',
    },
    { kind: 'walk', startIso: '09:52:00', endIso: '09:58:30' },
  ],
  tripMinutes: 43.5,
  firstDeparture: '09:30:00',
};

const WALK_TRIP: TripView = {
  legs: [{ kind: 'walk', startIso: '09:15:00', endIso: '10:05:20' }],
  tripMinutes: 50.33,
  firstDeparture: null,
};

const NO_HEADSIGN_TRIP: TripView = {
  legs: [
    {
      kind: 'ride',
      boardingStopName: 'Made Up Stop Gamma',
      alightingStopName: 'Made Up Stop Delta',
      boardingPosition: { lat: 36.2, lon: -115.3 },
      alightingPosition: { lat: 36.25, lon: -115.35 },
      departureIso: '09:20:00',
      arrivalIso: '09:40:00',
      routeLabel: '5',
      headsign: null,
    },
  ],
  tripMinutes: 25,
  firstDeparture: '09:20:00',
};

const TRIPS: FileTrip[] = [
  { postcode: '00001', cert: 90001, trip: BUS_TRIP, walkingJourney: WALK_TRIP },
  { postcode: '00002', cert: 90002, trip: NO_HEADSIGN_TRIP, walkingJourney: WALK_TRIP },
];

function parsed(text: string): { record: Record<string, unknown>; trips: Array<Record<string, unknown>> } {
  return JSON.parse(text);
}

describe('the Trips_File writer', () => {
  it('bus-reach Req 6.5, 13.1: the written text holds each Trip with its Postcode, Branch, Legs, stops, Route_Labels, Headsigns where given, times and its Walking_Journey, and the Trips_Record with Service_Day, Start_Time and Reach', () => {
    const text = writeTripsFileText(RECORD, TRIPS);
    const file = parsed(text);

    expect(file.record.serviceDay).toBe('2031-03-04');
    expect(file.record.startTime).toBe('09:15');
    expect(file.record.reachKm).toBe(7);

    expect(file.trips).toHaveLength(2);
    expect(file.trips[0]).toEqual(TRIPS[0]);
    expect(file.trips[1]).toEqual(TRIPS[1]);

    for (const word of [
      '00001', '90001', 'Made Up Stop Alpha', 'Made Up Stop Beta', '77 Made Up Line', 'Toward Nowhere',
      '09:30:00', '09:52:00', '10:05:20', 'Made Up Stop Gamma', '"headsign":null',
    ]) {
      expect(text.replace(/\s/g, '')).toContain(word.replace(/\s/g, ''));
    }
  });

  it('bus-reach Req 13.2, 13.3: the Feed_Version is written when the Timetable gives one, and a statement that it gives none is written when it does not, with the Trips still written', () => {
    const withVersion = parsed(writeTripsFileText(RECORD, TRIPS));
    expect(withVersion.record.feedVersion).toBe('made-up-feed-17');

    const none = writeTripsFileText({ ...RECORD, feedVersion: null }, TRIPS);
    const noneFile = parsed(none);
    expect(noneFile.record.feedVersion).toBeNull();
    expect(none).not.toContain('made-up-feed-17');
    expect(noneFile.trips).toHaveLength(2);
    expect(noneFile.trips[0]).toEqual(TRIPS[0]);

    // The reader keeps the statement that the Timetable gave none.
    const read = readTripsFile(none);
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.record.feedVersion).toBeNull();
  });
});

describe('readTripsFile', () => {
  const goodRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null };
  const oneTrip = [{ postcode: '00001', cert: 90001, trip: BUS_TRIP, walkingJourney: WALK_TRIP }];
  const without = (key: string): Record<string, unknown> => {
    const copy: Record<string, unknown> = { ...goodRecord };
    delete copy[key];
    return copy;
  };

  it('bus-reach Req 8.4, 13.10: `readTripsFile` returns not usable for an absent file, a refusal, an empty file, text that is not JSON, a file with Trips and no Trips_Record, a record with no Service_Day, no Start_Time, and no Reach', () => {
    const unusable: Array<string | Error | undefined> = [
      undefined,
      new Error('made-up refusal'),
      '',
      'this is not JSON {',
      JSON.stringify({ trips: oneTrip }),
      JSON.stringify({ record: without('serviceDay'), trips: oneTrip }),
      JSON.stringify({ record: without('startTime'), trips: oneTrip }),
      JSON.stringify({ record: without('reachKm'), trips: oneTrip }),
    ];
    for (const input of unusable) {
      expect(readTripsFile(input)).toEqual({ ok: false });
    }
  });

  it('bus-reach Req 8.4, 8.6: a file with a complete record is usable and its Trips are grouped by Postcode', () => {
    const read = readTripsFile(JSON.stringify({ record: goodRecord, trips: oneTrip }));
    expect(read.ok).toBe(true);
    if (read.ok) {
      expect(read.record).toEqual(goodRecord);
      expect(read.byPostcode.get('00001')).toEqual([{ cert: 90001, trip: BUS_TRIP, walkingJourney: WALK_TRIP }]);
    }
  });

  // designed-screen Requirement 22, criterion 5 (amends bus-reach Requirement 6).
  const withoutField = (trip: TripView, field: 'boardingPosition' | 'alightingPosition'): TripView => ({
    ...trip,
    legs: trip.legs.map((leg) => {
      if (leg.kind !== 'ride') return leg;
      const copy: Record<string, unknown> = { ...leg };
      delete copy[field];
      return copy as unknown as typeof leg;
    }),
  });
  const withPosition = (trip: TripView, field: 'boardingPosition' | 'alightingPosition', value: unknown): TripView => ({
    ...trip,
    legs: trip.legs.map((leg) => (leg.kind === 'ride' ? ({ ...leg, [field]: value } as unknown as typeof leg) : leg)),
  });

  it('Req 22.5: a ride without `boardingPosition` or without `alightingPosition` is refused as malformed, and a Trips_File that holds such a ride is an Unusable_Trips_File', () => {
    for (const field of ['boardingPosition', 'alightingPosition'] as const) {
      // In the Trip, and in the Walking_Journey of another entry.
      const inTrip = [{ postcode: '00001', cert: 90001, trip: withoutField(BUS_TRIP, field), walkingJourney: WALK_TRIP }];
      const inWalking = [{ postcode: '00001', cert: 90001, trip: BUS_TRIP, walkingJourney: withoutField(BUS_TRIP, field) }];
      // One good entry beside a bad one still makes the whole file unusable.
      const mixed = [oneTrip[0], { postcode: '00002', cert: 90002, trip: withoutField(NO_HEADSIGN_TRIP, field), walkingJourney: WALK_TRIP }];
      for (const trips of [inTrip, inWalking, mixed]) {
        expect(readTripsFile(JSON.stringify({ record: goodRecord, trips })), field).toEqual({ ok: false });
      }
      // A position that is not a latitude and a longitude of finite numbers is refused too.
      for (const bad of [null, 'here', 5, [], {}, { lat: 36 }, { lon: -115 }, { lat: '36', lon: -115 }, { lat: null, lon: null }]) {
        const trips = [{ postcode: '00001', cert: 90001, trip: withPosition(BUS_TRIP, field, bad), walkingJourney: WALK_TRIP }];
        expect(readTripsFile(JSON.stringify({ record: goodRecord, trips })), `${field} ${JSON.stringify(bad)}`).toEqual({ ok: false });
      }
    }
    // A file without any ride (walks only) needs no position.
    const walksOnly = [{ postcode: '00001', cert: 90001, trip: WALK_TRIP, walkingJourney: WALK_TRIP }];
    expect(readTripsFile(JSON.stringify({ record: goodRecord, trips: walksOnly })).ok).toBe(true);
  });

  it('Req 22.5: a ride that holds both positions is read back with them', () => {
    const read = readTripsFile(JSON.stringify({ record: goodRecord, trips: oneTrip }));
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const ride = read.byPostcode.get('00001')![0]!.trip.legs[1]!;
    expect(ride.kind === 'ride' && ride.boardingPosition).toEqual({ lat: 36.1021, lon: -115.2043 });
    expect(ride.kind === 'ride' && ride.alightingPosition).toEqual({ lat: 36.1398, lon: -115.1517 });
  });
});

describe('the positions of a computed ride', () => {
  it('Req 22.5: a made-up timetable fixture\'s computed ride carries the positions of its boarding and alighting stops as the fixture\'s stop records give them', () => {
    const start: Position = { lat: 36.1, lon: -115.1 };
    const boardAt = east(start, 50);
    const alightAt = east(start, 6000);
    const stopTime = (tripId: string, stopId: string, sequence: number, seconds: number): StopTime => ({
      tripId, stopId, sequence, arrivalSeconds: seconds, departureSeconds: seconds,
    });
    const timetable = makeTimetable({
      stops: new Map([
        ['A', { id: 'A', name: 'Stop A', lat: boardAt.lat, lon: boardAt.lon }],
        ['D', { id: 'D', name: 'Stop D', lat: alightAt.lat, lon: alightAt.lon }],
      ]),
      routes: new Map([['R1', { id: 'R1', label: '1 Made Up' }]]),
      trips: new Map([['T1', { id: 'T1', routeId: 'R1', serviceId: 'SV1', headsign: null }]]),
      stopTimesByTrip: new Map([['T1', [stopTime('T1', 'A', 1, 36060), stopTime('T1', 'D', 2, 36540)]]]),
      calendar: {
        weekly: new Map([['SV1', { weekdays: [true, true, true, true, true, true, true], startDate: '2026-01-01', endDate: '2026-12-31' }]]),
        added: new Map(),
        removed: new Map(),
      },
    });
    const journey = findEarliestArrival(timetable, start, east(start, 6000), '2026-11-24', 36000);
    const ride = journey.legs.find((leg) => leg.kind === 'ride');
    expect(ride).toBeDefined();
    if (ride === undefined || ride.kind !== 'ride') return;
    expect(ride.boardingPosition).toEqual({ lat: boardAt.lat, lon: boardAt.lon });
    expect(ride.alightingPosition).toEqual({ lat: alightAt.lat, lon: alightAt.lon });
  });
});

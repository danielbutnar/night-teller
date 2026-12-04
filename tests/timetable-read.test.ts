// bus-reach task 5.1. Made-up Timetables only; no file of data/timetables/ is read.
import { describe, expect, it } from 'vitest';
import { readTimetable } from '../src/timetable/read-timetable.js';
import { makeTimetable, writeGtfsEntries } from './timetable-writer.js';

const encoder = new TextEncoder();

describe('readTimetable', () => {
  it('bus-reach Req 1.1: the GTFS_Files of a made-up Timetable are read into stops, routes, trips, stop times and calendar', () => {
    const made = makeTimetable();
    const read = readTimetable(writeGtfsEntries(made));
    expect([...read.stops.values()]).toEqual([...made.stops.values()]);
    expect([...read.routes.values()]).toEqual([...made.routes.values()]);
    expect([...read.trips.values()]).toEqual([...made.trips.values()]);
    expect(read.stopTimesByTrip.get('T1')).toEqual(made.stopTimesByTrip.get('T1'));
    expect(read.calendar.weekly.get('SV1')).toEqual(made.calendar.weekly.get('SV1'));
  });

  it('bus-reach Req 1.4, 1.9: no `stop_times.txt`, an unreadable `calendar.txt`, and neither calendar file each throw a message naming the file (both calendar files for the last)', () => {
    const noStopTimes = writeGtfsEntries(makeTimetable());
    noStopTimes.delete('stop_times.txt');
    expect(() => readTimetable(noStopTimes)).toThrow(/stop_times\.txt/);

    const badCalendar = writeGtfsEntries(makeTimetable());
    badCalendar.set('calendar.txt', encoder.encode('nonsense\nrow\n'));
    expect(() => readTimetable(badCalendar)).toThrow(/calendar\.txt/);

    const neither = writeGtfsEntries(makeTimetable());
    neither.delete('calendar.txt');
    neither.delete('calendar_dates.txt');
    expect(() => readTimetable(neither)).toThrow(/calendar\.txt[\s\S]*calendar_dates\.txt|calendar_dates\.txt[\s\S]*calendar\.txt/);
  });

  it('bus-reach Req 1.4, 1.9: a required file with a malformed UTF-8 byte that passes the column checks stops the command and names the file', () => {
    const entries = writeGtfsEntries(makeTimetable());
    const bytes = entries.get('stops.txt') as Uint8Array;
    const text = new TextDecoder().decode(bytes);
    const nl = text.indexOf(',', text.indexOf('\n')) + 1;
    const head = encoder.encode(text.slice(0, nl));
    const tail = encoder.encode(text.slice(nl));
    entries.set('stops.txt', Uint8Array.from([...head, 0xff, ...tail]));
    expect(() => readTimetable(entries)).toThrow(/stops\.txt/);
  });

  it('bus-reach Req 1.5, 1.9: a stop time of 25:10:00 is read as 90600 seconds', () => {
    const made = makeTimetable({
      stopTimesByTrip: new Map([
        [
          'T1',
          [
            { tripId: 'T1', stopId: 'S1', sequence: 1, arrivalSeconds: 90000, departureSeconds: 90000 },
            { tripId: 'T1', stopId: 'S2', sequence: 2, arrivalSeconds: 90600, departureSeconds: 90600 },
          ],
        ],
      ]),
    });
    const entries = writeGtfsEntries(made);
    expect(new TextDecoder().decode(entries.get('stop_times.txt'))).toContain('25:10:00');
    const read = readTimetable(entries);
    expect(read.stopTimesByTrip.get('T1')?.[1].arrivalSeconds).toBe(90600);
    expect(read.stopTimesByTrip.get('T1')?.[1].departureSeconds).toBe(90600);
  });

  it('bus-reach Req 1.9: `calendar_dates.txt` alone is read', () => {
    const made = makeTimetable({
      calendar: { weekly: new Map(), added: new Map([['SV1', new Set(['2026-11-24'])]]), removed: new Map() },
    });
    const entries = writeGtfsEntries(made);
    expect(entries.has('calendar.txt')).toBe(false);
    expect(entries.has('calendar_dates.txt')).toBe(true);
    const read = readTimetable(entries);
    expect(read.calendar.weekly.size).toBe(0);
    expect([...(read.calendar.added.get('SV1') ?? [])]).toEqual(['2026-11-24']);
  });

  it('bus-reach Req 13.2, 13.3, 13.7: a `feed_info.txt` with a version gives it, one with none gives null, and no `feed_info.txt` gives null', () => {
    const withVersion = writeGtfsEntries(makeTimetable({ feedVersion: 'made-up-v7' }));
    expect(readTimetable(withVersion).feedVersion).toBe('made-up-v7');

    const emptyVersion = writeGtfsEntries(makeTimetable());
    emptyVersion.set(
      'feed_info.txt',
      encoder.encode('feed_publisher_name,feed_publisher_url,feed_lang,feed_version\nMade-up Agency,https://example.invalid/,en,\n'),
    );
    expect(readTimetable(emptyVersion).feedVersion).toBeNull();

    const noFile = writeGtfsEntries(makeTimetable());
    expect(noFile.has('feed_info.txt')).toBe(false);
    expect(readTimetable(noFile).feedVersion).toBeNull();
  });

  it('bus-reach Req 4.6: a trip with a `trip_headsign` keeps it and a trip without gives null', () => {
    const base = makeTimetable();
    const made = makeTimetable({
      trips: new Map([
        ['T1', { id: 'T1', routeId: 'R1', serviceId: 'SV1', headsign: 'Made-up Town' }],
        ['T2', { id: 'T2', routeId: 'R1', serviceId: 'SV1', headsign: null }],
      ]),
      stopTimesByTrip: new Map([
        ...base.stopTimesByTrip,
        [
          'T2',
          [
            { tripId: 'T2', stopId: 'S1', sequence: 1, arrivalSeconds: 40000, departureSeconds: 40000 },
            { tripId: 'T2', stopId: 'S2', sequence: 2, arrivalSeconds: 41000, departureSeconds: 41000 },
          ],
        ],
      ]),
    });
    const read = readTimetable(writeGtfsEntries(made));
    expect(read.trips.get('T1')?.headsign).toBe('Made-up Town');
    expect(read.trips.get('T2')?.headsign).toBeNull();
  });
});

// Test helper, not a test. Made-up values only. Writes a made-up Timetable as GTFS files and as a zip.
// The Timetable types below mirror design.md of bus-reach. Task 5.2 creates
// src/timetable/read-timetable.ts; then these declarations become `import type { ... } from '../src/timetable/read-timetable.ts'`.
import { crc32, deflateRawSync } from 'node:zlib';

export interface Stop { id: string; name: string; lat: number; lon: number }
export interface Route { id: string; label: string }
export interface StopTime { tripId: string; stopId: string; sequence: number; arrivalSeconds: number; departureSeconds: number }
export interface GtfsTrip { id: string; routeId: string; serviceId: string; headsign: string | null }
export interface CalendarRules {
  weekly: Map<string, { weekdays: boolean[]; startDate: string; endDate: string }>;
  added: Map<string, Set<string>>;
  removed: Map<string, Set<string>>;
}
export interface Timetable {
  stops: Map<string, Stop>;
  routes: Map<string, Route>;
  trips: Map<string, GtfsTrip>;
  stopTimesByTrip: Map<string, StopTime[]>;
  calendar: CalendarRules;
  feedVersion: string | null;
}

// A made-up Timetable: one stop pair, one route, one trip, one weekday service. `partial` overrides any field.
export function makeTimetable(partial: Partial<Timetable> = {}): Timetable {
  return {
    stops: new Map([
      ['S1', { id: 'S1', name: 'Made-up First Stop', lat: 36.1, lon: -115.1 }],
      ['S2', { id: 'S2', name: 'Made-up Second Stop', lat: 36.12, lon: -115.12 }],
    ]),
    routes: new Map([['R1', { id: 'R1', label: '7 Made-up Line' }]]),
    trips: new Map([['T1', { id: 'T1', routeId: 'R1', serviceId: 'SV1', headsign: 'Made-up Town' }]]),
    stopTimesByTrip: new Map([
      [
        'T1',
        [
          { tripId: 'T1', stopId: 'S1', sequence: 1, arrivalSeconds: 36000, departureSeconds: 36060 },
          { tripId: 'T1', stopId: 'S2', sequence: 2, arrivalSeconds: 37200, departureSeconds: 37200 },
        ],
      ],
    ]),
    calendar: {
      weekly: new Map([
        ['SV1', { weekdays: [false, true, true, true, true, true, false], startDate: '2026-01-01', endDate: '2026-12-31' }],
      ]),
      added: new Map(),
      removed: new Map(),
    },
    feedVersion: null,
    ...partial,
  };
}

const encoder = new TextEncoder();

function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function csv(header: string[], rows: string[][]): Uint8Array {
  const lines = [header.join(','), ...rows.map((row) => row.map(cell).join(','))];
  return encoder.encode(lines.join('\n') + '\n');
}

// GTFS writes times as H:MM:SS past midnight too: 90600 seconds is "25:10:00", 86400 is "24:00:00".
export function gtfsTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function gtfsDate(day: string): string {
  return day.replaceAll('-', '');
}

// The GTFS_Files of a made-up Timetable. calendar.txt / calendar_dates.txt are written only when they hold rows;
// feed_info.txt only when the Timetable has a Feed_Version.
export function writeGtfsEntries(timetable: Timetable): Map<string, Uint8Array> {
  const entries = new Map<string, Uint8Array>();
  entries.set(
    'stops.txt',
    csv(['stop_id', 'stop_name', 'stop_lat', 'stop_lon'], [...timetable.stops.values()].map((s) => [s.id, s.name, String(s.lat), String(s.lon)])),
  );
  entries.set(
    'routes.txt',
    csv(['route_id', 'route_short_name', 'route_long_name'], [...timetable.routes.values()].map((r) => [r.id, r.label, ''])),
  );
  entries.set(
    'trips.txt',
    csv(['route_id', 'service_id', 'trip_id', 'trip_headsign'], [...timetable.trips.values()].map((t) => [t.routeId, t.serviceId, t.id, t.headsign ?? ''])),
  );
  const stopTimeRows: string[][] = [];
  for (const times of timetable.stopTimesByTrip.values()) {
    for (const st of [...times].sort((a, b) => a.sequence - b.sequence)) {
      stopTimeRows.push([st.tripId, gtfsTime(st.arrivalSeconds), gtfsTime(st.departureSeconds), st.stopId, String(st.sequence)]);
    }
  }
  entries.set('stop_times.txt', csv(['trip_id', 'arrival_time', 'departure_time', 'stop_id', 'stop_sequence'], stopTimeRows));

  const { weekly, added, removed } = timetable.calendar;
  if (weekly.size > 0) {
    entries.set(
      'calendar.txt',
      csv(
        ['service_id', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'start_date', 'end_date'],
        [...weekly].map(([serviceId, rule]) => {
          // weekdays is indexed from Sunday (0) to Saturday (6); GTFS columns run Monday to Sunday.
          const monToSun = [1, 2, 3, 4, 5, 6, 0].map((i) => (rule.weekdays[i] ? '1' : '0'));
          return [serviceId, ...monToSun, gtfsDate(rule.startDate), gtfsDate(rule.endDate)];
        }),
      ),
    );
  }
  const dateRows: string[][] = [];
  for (const [serviceId, days] of added) for (const day of days) dateRows.push([serviceId, gtfsDate(day), '1']);
  for (const [serviceId, days] of removed) for (const day of days) dateRows.push([serviceId, gtfsDate(day), '2']);
  if (dateRows.length > 0) entries.set('calendar_dates.txt', csv(['service_id', 'date', 'exception_type'], dateRows));

  if (timetable.feedVersion !== null) {
    entries.set('feed_info.txt', csv(['feed_publisher_name', 'feed_publisher_url', 'feed_lang', 'feed_version'], [['Made-up Agency', 'https://example.invalid/', 'en', timetable.feedVersion]]));
  }
  return entries;
}

function u16(value: number): Uint8Array {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff);
}
function u32(value: number): Uint8Array {
  return Uint8Array.of(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff);
}
function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// A zip with local headers, a central directory and an end record. method: 'stored' (0) or 'deflate' (8).
// `rawMethods` lets a test set a method number by entry name (for example 12) while the bytes stay stored.
export function writeZip(
  entries: Map<string, Uint8Array>,
  options: { method: 'stored' | 'deflate'; methodByName?: Map<string, number> },
): Uint8Array {
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const nameBytes = encoder.encode(name);
    const override = options.methodByName?.get(name);
    const method = override ?? (options.method === 'deflate' ? 8 : 0);
    const body = method === 8 ? deflateRawSync(data) : data;
    const crc = crc32(data);
    const header = join([
      u32(0x04034b50), u16(20), u16(0), u16(method), u16(0), u16(0x21),
      u32(crc), u32(body.length), u32(data.length), u16(nameBytes.length), u16(0), nameBytes,
    ]);
    local.push(header, body);
    central.push(
      join([
        u32(0x02014b50), u16(20), u16(20), u16(0), u16(method), u16(0), u16(0x21),
        u32(crc), u32(body.length), u32(data.length), u16(nameBytes.length), u16(0), u16(0),
        u16(0), u16(0), u32(0), u32(offset), nameBytes,
      ]),
    );
    offset += header.length + body.length;
  }
  const centralBytes = join(central);
  const end = join([
    u32(0x06054b50), u16(0), u16(0), u16(entries.size), u16(entries.size),
    u32(centralBytes.length), u32(offset), u16(0),
  ]);
  return join([...local, centralBytes, end]);
}

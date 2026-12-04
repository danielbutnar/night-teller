// Reads the GTFS files of a transit timetable (already unzipped) into a Timetable. Pure: no file access, no network.
import type { CalendarRules } from './calendar.ts';

export interface Stop { id: string; name: string; lat: number; lon: number }
export interface Route { id: string; label: string }
// Seconds since midnight of the Service_Day: a GTFS time of 25:10:00 is 90600.
export interface StopTime { tripId: string; stopId: string; sequence: number; arrivalSeconds: number; departureSeconds: number }
export interface GtfsTrip { id: string; routeId: string; serviceId: string; headsign: string | null }

export interface Timetable {
  stops: Map<string, Stop>;
  routes: Map<string, Route>;
  trips: Map<string, GtfsTrip>;
  stopTimesByTrip: Map<string, StopTime[]>; // sorted by sequence
  calendar: CalendarRules;
  feedVersion: string | null;
}

const decoder = new TextDecoder('utf-8', { fatal: true });

function fail(file: string, why: string): never {
  throw new Error(`${file}: ${why}`);
}

// Splits CSV text into rows of cells; handles quoted cells, doubled quotes, CRLF and a leading byte-order mark.
function parseCsv(text: string): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [];
  let cellText = '';
  let quoted = false;
  let any = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cellText += '"';
          i++;
        } else quoted = false;
      } else cellText += ch;
    } else if (ch === '"') {
      quoted = true;
      any = true;
    } else if (ch === ',') {
      row.push(cellText);
      cellText = '';
      any = true;
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      if (any || cellText !== '') {
        row.push(cellText);
        rows.push(row);
      }
      row = [];
      cellText = '';
      any = false;
    } else {
      cellText += ch;
      any = true;
    }
  }
  if (any || cellText !== '') {
    row.push(cellText);
    rows.push(row);
  }
  return rows;
}

interface Table { file: string; rows: Map<string, string>[] }

function readTable(entries: Map<string, Uint8Array>, file: string, required: string[]): Table {
  const bytes = entries.get(file);
  if (bytes === undefined) fail(file, 'file is missing from the timetable');
  let text: string;
  try {
    text = decoder.decode(bytes);
  } catch {
    return fail(file, 'file cannot be read as text');
  }
  const parsed = parseCsv(text);
  if (parsed.length === 0) fail(file, 'file is empty');
  const header = parsed[0].map((h) => h.trim());
  for (const name of required) {
    if (!header.includes(name)) fail(file, `column "${name}" is missing`);
  }
  const rows = parsed.slice(1).map((cells) => {
    const row = new Map<string, string>();
    header.forEach((name, i) => row.set(name, (cells[i] ?? '').trim()));
    return row;
  });
  return { file, rows };
}

function need(table: Table, row: Map<string, string>, column: string): string {
  const value = row.get(column) ?? '';
  if (value === '') fail(table.file, `a row has no ${column}`);
  return value;
}

function num(table: Table, row: Map<string, string>, column: string): number {
  const text = need(table, row, column);
  const value = Number(text);
  if (!Number.isFinite(value)) fail(table.file, `${column} "${text}" is not a number`);
  return value;
}

function seconds(table: Table, text: string): number {
  const match = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(text);
  if (match === null) return fail(table.file, `time "${text}" is not H:MM:SS`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

function day(table: Table, text: string): string {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(text);
  if (match === null) return fail(table.file, `date "${text}" is not YYYYMMDD`);
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function addTo(map: Map<string, Set<string>>, key: string, value: string): void {
  const set = map.get(key);
  if (set === undefined) map.set(key, new Set([value]));
  else set.add(value);
}

// Route_Label: both names, or one name once where the two are the same or one holds the other (the longer is kept).
function routeLabel(short: string, long: string): string {
  if (short === '' || long === '') return short + long;
  if (long.includes(short)) return long;
  if (short.includes(long)) return short;
  return `${short} ${long}`;
}

// Throws, naming the missing or unreadable file, when a required GTFS file is absent or malformed;
// names both calendar.txt and calendar_dates.txt when neither is present.
export function readTimetable(entries: Map<string, Uint8Array>): Timetable {
  const stopsTable = readTable(entries, 'stops.txt', ['stop_id', 'stop_name', 'stop_lat', 'stop_lon']);
  const stops = new Map<string, Stop>();
  for (const row of stopsTable.rows) {
    const id = need(stopsTable, row, 'stop_id');
    stops.set(id, { id, name: row.get('stop_name') ?? '', lat: num(stopsTable, row, 'stop_lat'), lon: num(stopsTable, row, 'stop_lon') });
  }

  const routesTable = readTable(entries, 'routes.txt', ['route_id']);
  const routes = new Map<string, Route>();
  for (const row of routesTable.rows) {
    const id = need(routesTable, row, 'route_id');
    routes.set(id, { id, label: routeLabel(row.get('route_short_name') ?? '', row.get('route_long_name') ?? '') });
  }

  const tripsTable = readTable(entries, 'trips.txt', ['route_id', 'service_id', 'trip_id']);
  const trips = new Map<string, GtfsTrip>();
  for (const row of tripsTable.rows) {
    const id = need(tripsTable, row, 'trip_id');
    const headsign = row.get('trip_headsign') ?? '';
    trips.set(id, {
      id,
      routeId: need(tripsTable, row, 'route_id'),
      serviceId: need(tripsTable, row, 'service_id'),
      headsign: headsign === '' ? null : headsign,
    });
  }

  const timesTable = readTable(entries, 'stop_times.txt', ['trip_id', 'arrival_time', 'departure_time', 'stop_id', 'stop_sequence']);
  const stopTimesByTrip = new Map<string, StopTime[]>();
  for (const row of timesTable.rows) {
    const tripId = need(timesTable, row, 'trip_id');
    const arrivalText = row.get('arrival_time') ?? '';
    const departureText = row.get('departure_time') ?? '';
    if (arrivalText === '' && departureText === '') fail(timesTable.file, `trip ${tripId} has a stop time with no arrival and no departure`);
    const arrivalSeconds = seconds(timesTable, arrivalText === '' ? departureText : arrivalText);
    const departureSeconds = seconds(timesTable, departureText === '' ? arrivalText : departureText);
    const stopTime: StopTime = { tripId, stopId: need(timesTable, row, 'stop_id'), sequence: num(timesTable, row, 'stop_sequence'), arrivalSeconds, departureSeconds };
    const list = stopTimesByTrip.get(tripId);
    if (list === undefined) stopTimesByTrip.set(tripId, [stopTime]);
    else list.push(stopTime);
  }
  for (const list of stopTimesByTrip.values()) list.sort((a, b) => a.sequence - b.sequence);

  if (!entries.has('calendar.txt') && !entries.has('calendar_dates.txt')) {
    fail('calendar.txt and calendar_dates.txt', 'neither file is in the timetable');
  }
  const calendar: CalendarRules = { weekly: new Map(), added: new Map(), removed: new Map() };
  if (entries.has('calendar.txt')) {
    const table = readTable(entries, 'calendar.txt', [
      'service_id', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'start_date', 'end_date',
    ]);
    for (const row of table.rows) {
      const flag = (name: string): boolean => (row.get(name) ?? '') === '1';
      calendar.weekly.set(need(table, row, 'service_id'), {
        // Index 0 = Sunday ... 6 = Saturday, as calendar.ts expects.
        weekdays: [flag('sunday'), flag('monday'), flag('tuesday'), flag('wednesday'), flag('thursday'), flag('friday'), flag('saturday')],
        startDate: day(table, need(table, row, 'start_date')),
        endDate: day(table, need(table, row, 'end_date')),
      });
    }
  }
  if (entries.has('calendar_dates.txt')) {
    const table = readTable(entries, 'calendar_dates.txt', ['service_id', 'date', 'exception_type']);
    for (const row of table.rows) {
      const serviceId = need(table, row, 'service_id');
      const date = day(table, need(table, row, 'date'));
      const type = need(table, row, 'exception_type');
      if (type === '1') addTo(calendar.added, serviceId, date);
      else if (type === '2') addTo(calendar.removed, serviceId, date);
      else fail(table.file, `exception_type "${type}" is not 1 or 2`);
    }
  }

  let feedVersion: string | null = null;
  if (entries.has('feed_info.txt')) {
    const table = readTable(entries, 'feed_info.txt', []);
    const version = table.rows[0]?.get('feed_version') ?? '';
    feedVersion = version === '' ? null : version;
  }

  return { stops, routes, trips, stopTimesByTrip, calendar, feedVersion };
}

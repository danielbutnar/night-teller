// Trip_Report of the bus-reach spec (task 14.2, Requirement 11).
//
// Reads data/derived/trips.json, the Settings_File and, when present, the Timetable_File. It computes no Trip: it
// counts the Trips the Trips_File holds for the Test_Postcodes and replays each against the Timetable with a rule
// written apart from src/timetable/search.ts (the rule of tests/replay.ts, matching rides by stop name, time and
// route label, because the file holds no ids). It writes no file, opens no keys file and never sets an exit code.
// Status: not run on the real Timetable_File until the script is run here.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WITHIN_SECONDS = 1800;

let sourcesPromise;
// The same pattern as tests/acceptance/postcode-answer/run.mjs: the hook is loaded first, the .ts sources after it.
function loadSources() {
  sourcesPromise ??= (async () => {
    await import('../../../scripts/ts-specifier-hook.mjs');
    const zip = await import('../../../src/timetable/zip.ts');
    const timetable = await import('../../../src/timetable/read-timetable.ts');
    const settings = await import('../../../src/timetable/settings.ts');
    const calendar = await import('../../../src/timetable/calendar.ts');
    return { zip, timetable, settings, calendar };
  })();
  return sourcesPromise;
}

// The Test_Postcodes file is one object; `drawn` is an array and each element's `zcta` is a postcode.
export function readTestPostcodes(jsonText) {
  const data = JSON.parse(jsonText);
  if (typeof data !== 'object' || data === null || Array.isArray(data) || !Array.isArray(data.drawn)) {
    throw new Error('the Test_Postcodes file: expected an object with a `drawn` array');
  }
  return data.drawn.map((entry, i) => {
    if (typeof entry !== 'object' || entry === null || typeof entry.zcta !== 'string') {
      throw new Error(`the Test_Postcodes file: drawn[${i}] lacks a zcta as text`);
    }
    return entry.zcta;
  });
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

// 'HH:MM:SS' (hours may pass 23) to seconds, or null.
function clockSeconds(text) {
  const m = typeof text === 'string' ? /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(text) : null;
  return m === null ? null : Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

// Does every ride of the trip exist in the timetable on the day? A ride matches when one GTFS trip of its route label
// runs on the day, calls at the boarding stop name at the departure time and, later, at the alighting stop name at
// the arrival time. A trip with no ride has nothing to replay against the timetable and replays.
function replays(tt, calendar, day, tripView) {
  if (!isObject(tripView) || !Array.isArray(tripView.legs)) return false;
  for (const leg of tripView.legs) {
    if (!isObject(leg)) return false;
    if (leg.kind === 'walk') continue;
    if (leg.kind !== 'ride') return false;
    const dep = clockSeconds(leg.departureIso);
    const arr = clockSeconds(leg.arrivalIso);
    if (dep === null || arr === null || arr < dep) return false;
    let found = false;
    for (const gtfs of tt.trips.values()) {
      if ((tt.routes.get(gtfs.routeId)?.label ?? '') !== leg.routeLabel) continue;
      if (!calendar.isServiceActive(tt.calendar, gtfs.serviceId, day)) continue;
      const calls = tt.stopTimesByTrip.get(gtfs.id) ?? [];
      const nameOf = (c) => tt.stops.get(c.stopId)?.name;
      const b = calls.findIndex((c) => nameOf(c) === leg.boardingStopName && c.departureSeconds === dep);
      if (b < 0) continue;
      if (calls.findIndex((c, k) => k > b && nameOf(c) === leg.alightingStopName && c.arrivalSeconds === arr) >= 0) {
        found = true;
        break;
      }
    }
    if (!found) return false;
  }
  return true;
}

function noteDate(path) {
  try {
    const note = JSON.parse(readFileSync(path, 'utf8'));
    return typeof note?.requestedAt === 'string' ? note.requestedAt : 'not readable';
  } catch {
    return 'not readable';
  }
}

export async function runReport(options) {
  const out = options.out ?? ((line) => console.log(line));
  const lines = [];
  const emit = (line) => {
    lines.push(line);
    try {
      out(line);
    } catch {
      // a failing printer never stops the report
    }
  };
  try {
    if (!existsSync(options.timetablePath)) {
      emit('trip not run: no timetable file');
      return { lines };
    }
    const src = await loadSources();
    const read = (path) => readFileSync(path, 'utf8');

    const settings = src.settings.parseTripsSettings(read(options.settingsPath));
    const tt = src.timetable.readTimetable(src.zip.readZipEntries(new Uint8Array(readFileSync(options.timetablePath))));
    const file = JSON.parse(read(options.tripsPath));
    if (!isObject(file) || !isObject(file.record) || !Array.isArray(file.trips)) {
      throw new Error('the Trips_File holds no record and trips');
    }
    const testPostcodes = new Set(readTestPostcodes(read(options.testPostcodesPath)));

    const record = file.record;
    const recordVersion = typeof record.feedVersion === 'string' ? record.feedVersion : null;
    const differs = [];
    if (record.serviceDay !== settings.serviceDay) differs.push('Service_Day');
    if (record.startTime !== settings.startTime) differs.push('Start_Time');
    if (record.reachKm !== settings.reachKm) differs.push('Reach');
    if (recordVersion !== tt.feedVersion) differs.push('Feed_Version');
    if (differs.length > 0) {
      emit(`trip not counted: the Trips_File differs from the Settings_File and the Timetable in place: ${differs.join(', ')}`);
      return { lines };
    }

    let pairs = 0;
    let replayed = 0;
    let total = 0;
    const withTrip = new Set();
    for (const entry of file.trips) {
      if (!isObject(entry) || !testPostcodes.has(entry.postcode)) continue;
      withTrip.add(entry.postcode);
      total += 1;
      if (replays(tt, src.calendar, settings.serviceDay, entry.trip)) replayed += 1;
      const within = (view) => isObject(view) && typeof view.tripMinutes === 'number' && view.tripMinutes <= WITHIN_SECONDS;
      if (within(entry.trip) || within(entry.walkingJourney)) pairs += 1;
    }
    emit(`pairs within 30 minutes on foot or by bus: ${pairs}`);
    emit(`trips replayed: ${replayed} of ${total}`);
    emit(`Test_Postcodes with no trip: ${testPostcodes.size - withTrip.size}`);
    emit(`source read at (register): ${noteDate(options.registerNotePath)}`);
    emit(`source read at (offices): ${noteDate(options.officesNotePath)}`);
    emit(`source read at (gazetteer): ${noteDate(options.gazetteerNotePath)}`);
  } catch (err) {
    emit(`trip not run: ${err instanceof Error ? err.message : String(err)}`);
  }
  return { lines };
}

export function reportPaths(root) {
  const r = (...parts) => join(root, ...parts);
  return {
    tripsPath: r('data', 'derived', 'trips.json'),
    settingsPath: r('data', 'trips-settings.json'),
    timetablePath: r('data', 'timetables', 'rtcsnv', 'google_transit.zip'),
    testPostcodesPath: r('docs', 'research', 'postcodes-nevada.json'),
    registerNotePath: r('data', 'cache', 'fdic-institutions.note.json'),
    officesNotePath: r('data', 'cache', 'fdic-offices.note.json'),
    gazetteerNotePath: r('data', 'cache', 'census-gazetteer.note.json'),
  };
}

export async function main() {
  try {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    await runReport(reportPaths(root));
  } catch (err) {
    console.log(`trip not run: ${err instanceof Error ? err.message : String(err)}`);
  }
  // The exit code is never set: the process ends with its default, zero.
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}

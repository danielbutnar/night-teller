import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makeTimetable, writeGtfsEntries, writeZip } from './timetable-writer.js';

// Spec: bus-reach, task 13.4. Runs the command's run(paths) from scripts/trips.mjs (task 13.5, not yet written)
// on made-up files under a temporary folder. The real data/ is never read or written. Everything here is made up.
//
// Shape assumed for run(paths) (13.5 must match it):
//   run(paths): Promise<unknown>, every path absolute, read or written only as given:
//     paths.settings, paths.timetable (the zip), paths.gazetteer, paths.gazetteerNote, paths.offices,
//     paths.officesNote, paths.register, paths.registerNote, paths.accounts, paths.tradeNames, paths.trips (the output).
//   A fault makes the promise reject with an instance of the exported class RunFailure (extends Error); its message names the
//   file at fault. The tests read only the written Trips_File, never the resolved value. run() creates the folder of paths.trips.
//   Importing the module must not start a run.

interface Paths {
  settings: string; timetable: string; gazetteer: string; gazetteerNote: string; offices: string; officesNote: string;
  register: string; registerNote: string; accounts: string; tradeNames: string; trips: string;
}
type Command = { run: (paths: Paths) => Promise<unknown>; RunFailure: new (message: string) => Error };

async function loadCommand(): Promise<Command> {
  const specifier = new URL('../scripts/trips.mjs', import.meta.url).href;
  return (await import(/* @vite-ignore */ specifier)) as Command;
}

const DAY = '2026-11-24'; // a Tuesday; makeTimetable's service runs Monday to Friday of 2026
const CENTRE = { lat: 36.17, lon: -115.14 };
const north = (d: number) => ({ lat: CENTRE.lat + d, lon: CENTRE.lon });
const STOP_A = north(0.0045);
const STOP_B = north(0.05);
const OFFICES = { 1: north(0.0505), 2: north(0.01), 3: north(0.2), 4: north(0.051) };

const GOOD_SETTINGS = JSON.stringify({ serviceDay: DAY, startTime: '10:00', reachKm: 10 });
const SENTINEL = 'made-up earlier Trips_File, not JSON \u00e9\n';

const COLUMNS = 'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';
const accountRow = (n: number, bank: string, address: string) =>
  `${n},${bank},,Made-up Account ${n},${address},fee words,,deposit words,,,,2004-04-10`;

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

function stopTimes() {
  return new Map([
    ['T1', [
      { tripId: 'T1', stopId: 'A', sequence: 1, arrivalSeconds: 36900, departureSeconds: 36900 },
      { tripId: 'T1', stopId: 'B', sequence: 2, arrivalSeconds: 37500, departureSeconds: 37500 },
    ]],
  ]);
}

function timetableWith(feedVersion: string | null) {
  return makeTimetable({
    stops: new Map([
      ['A', { id: 'A', name: 'Made-up Stop A', lat: STOP_A.lat, lon: STOP_A.lon }],
      ['B', { id: 'B', name: 'Made-up Stop B', lat: STOP_B.lat, lon: STOP_B.lon }],
    ]),
    stopTimesByTrip: stopTimes(),
    feedVersion,
  });
}

interface Opts {
  settings?: string | null; // null: no settings file
  zip?: Uint8Array | null; // null: no timetable file
  feedVersion?: string | null;
  existingTrips?: string | null; // null: no Trips_File and no data/derived/ folder
}

function project(opts: Opts = {}): { paths: Paths; root: string } {
  const root = mkdtempSync(join(tmpdir(), 'trips-command-'));
  dirs.push(root);
  const p = (...parts: string[]) => join(root, ...parts);
  const put = (path: string, text: string | Uint8Array) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  };
  const paths: Paths = {
    settings: p('data', 'trips-settings.json'),
    timetable: p('data', 'timetables', 'rtcsnv', 'google' + '_transit.zip'),
    gazetteer: p('data', 'cache', 'census-gazetteer.txt'),
    gazetteerNote: p('data', 'cache', 'census-gazetteer.note.json'),
    offices: p('data', 'cache', 'fdic-offices.json'),
    officesNote: p('data', 'cache', 'fdic-offices.note.json'),
    register: p('data', 'cache', 'fdic-institutions.json'),
    registerNote: p('data', 'cache', 'fdic-institutions.note.json'),
    accounts: p('data', 'accounts', 'accounts.csv'),
    tradeNames: p('data', 'accounts', 'trade-names.csv'),
    trips: p('data', 'derived', 'trips.json'),
  };
  if (opts.settings !== null) put(paths.settings, opts.settings ?? GOOD_SETTINGS);
  const zip = opts.zip === undefined ? writeZip(writeGtfsEntries(timetableWith(opts.feedVersion ?? null)), { method: 'deflate' }) : opts.zip;
  if (zip !== null) put(paths.timetable, zip);

  put(paths.gazetteer, [
    'GEOID|INTPTLAT|INTPTLONG',
    `00001|${CENTRE.lat}|${CENTRE.lon}`,
    `00002|${CENTRE.lat + 0.5}|${CENTRE.lon}`,
  ].join('\n'));
  put(paths.gazetteerNote, JSON.stringify({ requestedAt: '2003-03-03T03:03:03Z', rowsReceived: 2 }));
  const office = (cert: number, uninum: number, at: { lat: number; lon: number }) => ({
    CERT: cert, UNINUM: uninum, LATITUDE: at.lat, LONGITUDE: at.lon,
    ADDRESS: `${uninum} Made-up Street`, CITY: 'Testville', ZIP: '00001', SERVTYPE: 11,
  });
  put(paths.offices, JSON.stringify([1, 2, 3, 4].map((c) => office(c, 100 + c, OFFICES[c as 1 | 2 | 3 | 4]))));
  put(paths.officesNote, JSON.stringify({ requestedAt: '2002-02-02T02:02:02Z', requestsMade: 1, recordsReceived: 4 }));
  put(paths.register, JSON.stringify([1, 2, 3, 4].map((c) => ({ NAME: `Madeup Institution ${c}`, CERT: c, WEBADDR: `https://inst${c}.example` }))));
  put(paths.registerNote, JSON.stringify({ requestedAt: '2001-01-01T01:01:01Z', requestsMade: 1, institutionsReceived: 4 }));
  put(paths.accounts, [
    COLUMNS,
    accountRow(1, 'Page Name 1', 'https://inst1.example/a1'),
    accountRow(2, 'Page Name 2', 'https://inst2.example/a2'),
    accountRow(3, 'Page Name 3', 'https://inst3.example/a3'),
    accountRow(4, 'Made-up Trade Name', 'https://unrelated.example/a4'),
  ].join('\n'));
  put(paths.tradeNames, ['page_name,register_legal_name,where_read', 'Made-up Trade Name,Madeup Institution 4,made-up'].join('\n'));

  if (opts.existingTrips !== null && opts.existingTrips !== undefined) put(paths.trips, opts.existingTrips);
  return { paths, root };
}

function allFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...allFiles(full));
    else out.push(full);
  }
  return out.sort();
}

async function failure(paths: Paths): Promise<Error> {
  const { run, RunFailure } = await loadCommand();
  let caught: unknown;
  try {
    await run(paths);
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(RunFailure);
  return caught as Error;
}

function readTrips(paths: Paths) {
  return JSON.parse(readFileSync(paths.trips, 'utf8')) as {
    record: { serviceDay: string; startTime: string; reachKm: number; feedVersion: string | null };
    trips: Array<{ postcode: string; cert: number; trip: { legs: Array<{ kind: string }>; firstDeparture: string | null } }>;
  };
}

describe('trips-command', () => {
  it('bus-reach Req 1.2, 6.6: no Timetable_File says the timetable file is not there, computes nothing, and leaves a made-up Trips_File unchanged', async () => {
    const { paths } = project({ zip: null, existingTrips: SENTINEL });
    const error = await failure(paths);
    expect(error.message).toMatch(/timetable file is not there/i);
    expect(readFileSync(paths.trips, 'utf8')).toBe(SENTINEL);
  });

  it('bus-reach Req 1.4, 6.6: a zip with no `stop_times.txt` stops naming the file and leaves the Trips_File unchanged', async () => {
    const entries = writeGtfsEntries(timetableWith(null));
    entries.delete('stop_times.txt');
    const { paths } = project({ zip: writeZip(entries, { method: 'stored' }), existingTrips: SENTINEL });
    const error = await failure(paths);
    expect(error.message).toContain('stop_times.txt');
    expect(readFileSync(paths.trips, 'utf8')).toBe(SENTINEL);
  });

  it('bus-reach Req 2.3, 2.10, 6.6: each settings fault names the Settings_File, computes nothing and leaves the Trips_File byte for byte as it was', async () => {
    const faults: Array<string | null> = [
      null, // file missing
      '{ not json',
      JSON.stringify({ serviceDay: '24/11/2026', startTime: '10:00', reachKm: 10 }),
      JSON.stringify({ serviceDay: DAY, startTime: '10.00', reachKm: 10 }),
      JSON.stringify({ serviceDay: DAY, startTime: '10:00', reachKm: 0 }),
      JSON.stringify({ serviceDay: DAY, startTime: '10:00', reachKm: -3 }),
      JSON.stringify({ serviceDay: DAY, startTime: '10:00', reachKm: 'ten' }),
    ];
    for (const settings of faults) {
      const { paths } = project({ settings, existingTrips: SENTINEL });
      const error = await failure(paths);
      expect(error.message, String(settings)).toContain('trips-settings.json');
      expect(readFileSync(paths.trips)).toEqual(Buffer.from(SENTINEL, 'utf8'));
    }
  });

  it('bus-reach Req 2.4, 2.5, 2.8: a Service_Day that is not a Calendar_Day_Active stops, says so, computes no Trip, and chooses no other day', async () => {
    // 2026-11-28 is a Saturday (the made-up service runs Monday to Friday); 2027-06-01 is outside the service's dates.
    for (const day of ['2026-11-28', '2027-06-01']) {
      const settings = JSON.stringify({ serviceDay: day, startTime: '10:00', reachKm: 10 });
      const withFile = project({ settings, existingTrips: SENTINEL });
      const error = await failure(withFile.paths);
      expect(error.message).toContain(day);
      expect(error.message).toMatch(/active|runs?\b/i);
      const mentioned = error.message.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
      expect(mentioned.every((d) => d === day)).toBe(true);
      expect(readFileSync(withFile.paths.trips, 'utf8')).toBe(SENTINEL);

      const without = project({ settings, existingTrips: null });
      await failure(without.paths);
      expect(existsSync(without.paths.trips)).toBe(false);
    }
  });

  it('bus-reach Req 2.6, 6.1, 6.5: a good run writes the Trips_File with the Trips of the made-up Postcodes and the Trips_Record', async () => {
    const { run } = await loadCommand();
    const { paths } = project({ existingTrips: null });
    expect(existsSync(dirname(paths.trips))).toBe(false); // the command creates data/derived/
    await run(paths);

    const file = readTrips(paths);
    expect(file.record).toMatchObject({ serviceDay: DAY, startTime: '10:00', reachKm: 10 });
    // Postcode 00002 is 55 km from every stop: no Trip. Branch 3 is 22 km from 00001: not listed, no Trip.
    expect(file.trips.every((t) => t.postcode === '00001')).toBe(true);
    expect(file.trips.map((t) => t.cert).sort()).toEqual([1, 2, 4]);
    // Branch 1 sits beside stop B (reached by the bus): a Ride and a First_Departure. Branch 2 is reachable only on foot.
    const byCert = new Map(file.trips.map((t) => [t.cert, t.trip]));
    expect(byCert.get(1)!.legs.some((l) => l.kind === 'ride')).toBe(true);
    expect(byCert.get(1)!.firstDeparture).not.toBeNull();
    expect(byCert.get(2)!.legs.every((l) => l.kind === 'walk')).toBe(true);
    expect(byCert.get(2)!.firstDeparture).toBeNull();
  });

  it('bus-reach Req 13.1, 13.2, 13.3, 13.7: the Trips_Record holds the settings and the Feed_Version of a made-up Timetable with one, with an empty one, and with no `feed_info.txt`', async () => {
    const { run } = await loadCommand();
    const settings = JSON.stringify({ serviceDay: DAY, startTime: '09:30', reachKm: 12.5 });
    const cases: Array<[string | null, string | null, boolean]> = [
      ['made-up-feed-7', 'made-up-feed-7', true],
      ['', null, true], // a feed_info.txt whose feed_version is empty: the Timetable gives none
      [null, null, false], // no feed_info.txt at all
    ];
    for (const [given, expected, hasFeedInfo] of cases) {
      const entries = writeGtfsEntries(timetableWith(given));
      expect(entries.has('feed_info.txt')).toBe(hasFeedInfo);
      const { paths } = project({ settings, zip: writeZip(entries, { method: 'stored' }) });
      await run(paths);
      const file = readTrips(paths);
      expect(file.record).toEqual({ serviceDay: DAY, startTime: '09:30', reachKm: 12.5, feedVersion: expected });
      expect(file.trips.length).toBeGreaterThan(0); // the Trips are still written
    }
  });

  it('designed-screen Req 22.5: the written Trips_File is usable to readTripsFile and every ride carries both stop positions of the fixture', async () => {
    const { run } = await loadCommand();
    const { readTripsFile } = await import('../src/page/trips.js');
    const { paths } = project({ existingTrips: null });
    await run(paths);

    const read = readTripsFile(readFileSync(paths.trips, 'utf8'));
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    const rides = [...read.byPostcode.values()].flat().flatMap((b) => [...b.trip.legs, ...b.walkingJourney.legs]).filter((l) => l.kind === 'ride');
    expect(rides.length).toBeGreaterThan(0);
    const byName = new Map([['Made-up Stop A', STOP_A], ['Made-up Stop B', STOP_B]]);
    for (const ride of rides) {
      if (ride.kind !== 'ride') continue;
      expect(ride.boardingPosition).toEqual(byName.get(ride.boardingStopName));
      expect(ride.alightingPosition).toEqual(byName.get(ride.alightingStopName));
    }
  });

  it('bus-reach Req 6.7: no file other than the Trips_File is written under the made-up `data/derived/`', async () => {
    const { run } = await loadCommand();
    const { paths, root } = project({ existingTrips: null });
    const before = allFiles(root);
    await run(paths);
    const after = allFiles(root);
    expect(after.filter((f) => !before.includes(f))).toEqual([paths.trips]);
    expect(before.every((f) => after.includes(f))).toBe(true);
    expect(readdirSync(dirname(paths.trips))).toEqual(['trips.json']);

    // A failed run writes nothing either.
    const failed = project({ zip: null, existingTrips: null });
    const filesBefore = allFiles(failed.root);
    await failure(failed.paths);
    expect(allFiles(failed.root)).toEqual(filesBefore);
  });
});

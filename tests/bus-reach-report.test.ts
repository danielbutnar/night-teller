import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makeTimetable, writeGtfsEntries, writeZip } from './timetable-writer.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import type { TripView, TripsRecord } from '../src/page/trips.js';

// Spec: bus-reach, task 14.1. Tests the Trip_Report (Requirement 11) that task 14.2 writes in
// tests/acceptance/bus-reach/run.mjs. Everything is made up and lives under a temporary folder. The only real file
// read is docs/research/postcodes-nevada.json, and only to take the list of the thirty Postcodes.
//
// Contract that 14.2 must meet (the same shape as tests/acceptance/postcode-answer/run.mjs):
//   export async function runReport(options): Promise<{ lines: string[] }>
//     options: { tripsPath, settingsPath, timetablePath, testPostcodesPath, registerNotePath, officesNotePath,
//                gazetteerNotePath, out?: (line: string) => void }   every path absolute, read only as given.
//     Never throws, never sets process.exitCode, never writes a file. Each line is also passed to `out`.
//     When the Timetable_File is absent the lines are exactly ['trip not run: no timetable file'].
//     Otherwise, when the Trips_Record agrees with the Settings_File and the Timetable in place, the lines hold
//       `pairs within 30 minutes on foot or by bus: <n>`
//       `trips replayed: <k> of <m>`
//       `Test_Postcodes with no trip: <z>`
//       `source read at (register): <requestedAt>`, `... (offices): ...`, `... (gazetteer): ...`
//     and, when it differs, one line holding the word `differs` and the names of what differs (Service_Day,
//       Start_Time, Reach, Feed_Version) and none of the three figure lines.
//     A Trip is the `trip` of one entry of the Trips_File for a Test_Postcode. A pair is such an entry whose
//     `trip` or `walkingJourney` has tripMinutes (whole seconds) of at most 1800.
//   export function readTestPostcodes(jsonText): string[]   (the `drawn[].zcta` values)

interface Options {
  tripsPath: string; settingsPath: string; timetablePath: string; testPostcodesPath: string;
  registerNotePath: string; officesNotePath: string; gazetteerNotePath: string; out?: (line: string) => void;
}
type Report = { runReport: (options: Options) => Promise<{ lines: string[] }> };

async function loadReport(): Promise<Report> {
  const specifier = new URL('./acceptance/bus-reach/run.mjs', import.meta.url).href;
  return (await import(/* @vite-ignore */ specifier)) as Report;
}

const DAY = '2026-11-24';
const SETTINGS = { serviceDay: DAY, startTime: '10:00', reachKm: 10 };
const DATES = { register: '2001-01-01T01:01:01Z', offices: '2002-02-02T02:02:02Z', gazetteer: '2003-03-03T03:03:03Z' };
const MADE_UP_POSTCODES = ['00011', '00012', '00013', '00014', '00015'];

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

// The thirty Postcodes of the research's draw: the one real file this test reads, for the list only.
function thirtyPostcodes(): string[] {
  const text = readFileSync(new URL('../docs/research/postcodes-nevada.json', import.meta.url), 'utf8');
  const drawn = (JSON.parse(text) as { drawn: Array<{ zcta: string }> }).drawn;
  return drawn.map((d) => d.zcta);
}

const clock = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');

// A trip that is one walk of `seconds` from 10:00:00. It has no Ride, so it replays whatever the timetable holds.
function walkView(seconds: number): TripView {
  return { legs: [{ kind: 'walk', startIso: '10:00:00', endIso: clock(36000 + seconds) }], tripMinutes: seconds, firstDeparture: null };
}

// A walk and one Ride of the made-up Timetable (makeTimetable's trip T1: S1 at 10:01:00, S2 at 10:20:00).
function busView(departureIso = '10:01:00'): TripView {
  return {
    legs: [
      { kind: 'walk', startIso: '10:00:00', endIso: '10:01:00' },
      {
        kind: 'ride', boardingStopName: 'Made-up First Stop', alightingStopName: 'Made-up Second Stop',
        boardingPosition: { lat: 36.1, lon: -115.1 }, alightingPosition: { lat: 36.2, lon: -115.2 },
        departureIso, arrivalIso: '10:20:00', routeLabel: '7 Made-up Line', headsign: 'Made-up Town',
      },
    ],
    tripMinutes: 1200,
    firstDeparture: departureIso,
  };
}

interface Entry { postcode: string; cert: number; trip: TripView; walkingJourney: TripView }
// bus 1200 seconds is the made-up Ride; any other value is a plain walk of that many seconds.
const entry = (postcode: string, cert: number, busSeconds: number, walkSeconds: number): Entry => ({
  postcode, cert, trip: busSeconds === 1200 ? busView() : walkView(busSeconds), walkingJourney: walkView(walkSeconds),
});

interface Opts {
  entries?: Entry[];
  postcodes?: string[];
  record?: Partial<TripsRecord>;
  timetableVersion?: string | null;
  noTimetable?: boolean;
  tripsText?: string | null; // overrides the written Trips_File; null: no file
}

function project(opts: Opts = {}) {
  const root = mkdtempSync(join(tmpdir(), 'bus-reach-report-'));
  dirs.push(root);
  const put = (path: string, text: string | Uint8Array) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  };
  const options: Options = {
    tripsPath: join(root, 'data', 'derived', 'trips.json'),
    settingsPath: join(root, 'data', 'trips-settings.json'),
    timetablePath: join(root, 'data', 'timetables', 'rtcsnv', 'google' + '_transit.zip'),
    testPostcodesPath: join(root, 'postcodes.json'),
    registerNotePath: join(root, 'data', 'cache', 'fdic-institutions.note.json'),
    officesNotePath: join(root, 'data', 'cache', 'fdic-offices.note.json'),
    gazetteerNotePath: join(root, 'data', 'cache', 'census-gazetteer.note.json'),
  };
  put(options.settingsPath, JSON.stringify(SETTINGS));
  put(options.testPostcodesPath, JSON.stringify({ drawn: (opts.postcodes ?? MADE_UP_POSTCODES).map((zcta) => ({ zcta })) }));
  put(options.registerNotePath, JSON.stringify({ requestedAt: DATES.register }));
  put(options.officesNotePath, JSON.stringify({ requestedAt: DATES.offices }));
  put(options.gazetteerNotePath, JSON.stringify({ requestedAt: DATES.gazetteer }));
  if (!opts.noTimetable) {
    const timetable = makeTimetable({ feedVersion: opts.timetableVersion ?? null });
    put(options.timetablePath, writeZip(writeGtfsEntries(timetable), { method: 'deflate' }));
  }
  if (opts.tripsText !== null) {
    const record: TripsRecord = { ...SETTINGS, feedVersion: opts.timetableVersion ?? null, ...opts.record };
    put(options.tripsPath, opts.tripsText ?? writeTripsFileText(record, opts.entries ?? []));
  }
  return { root, options };
}

async function report(options: Options): Promise<{ lines: string[]; out: string[] }> {
  const { runReport } = await loadReport();
  const out: string[] = [];
  const result = await runReport({ ...options, out: (line) => out.push(line) });
  return { lines: result.lines, out };
}

const FIGURE_LINES = [/pairs within 30 minutes on foot or by bus: /, /trips replayed: /, /Test_Postcodes with no trip: /];
const find = (lines: string[], pattern: RegExp) => lines.find((l) => pattern.test(l));

function snapshot(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...snapshot(full));
    else out.push(`${full}\u0000${readFileSync(full).toString('base64')}`);
  }
  return out;
}

describe('bus-reach-report', () => {
  it('bus-reach Req 11.1: the pairs within 30 minutes on foot or by bus among the Test_Postcodes', async () => {
    const codes = thirtyPostcodes();
    expect(codes).toHaveLength(30);
    const outside = '99999';
    expect(codes).not.toContain(outside);
    // [postcode, cert, bus seconds, walking seconds]; 1800 is within 30 minutes, 1801 is not.
    const entries = [
      entry(codes[0]!, 1, 1200, 2400), // bus within
      entry(codes[0]!, 2, 1500, 1500), // within
      entry(codes[0]!, 3, 1801, 2400), // one second over both
      entry(codes[1]!, 1, 1800, 1800), // exactly 30 minutes
      entry(codes[2]!, 4, 3000, 3000), // far
      entry(outside, 1, 600, 600), // within, but not a Test_Postcode
    ];
    const { options } = project({ entries, postcodes: codes });
    // The expected count, by a separate calculation over the made-up data.
    const set = new Set(codes);
    let expected = 0;
    for (const e of entries) if (set.has(e.postcode) && (e.trip.tripMinutes <= 1800 || e.walkingJourney.tripMinutes <= 1800)) expected += 1;
    expect(expected).toBe(3);
    const { lines, out } = await report(options);
    expect(find(lines, /pairs within 30 minutes on foot or by bus: /)).toBe(`pairs within 30 minutes on foot or by bus: ${expected}`);
    expect(out).toEqual(lines);
  });

  it('bus-reach Req 11.2: how many Trips replay out of the number of Trips, with one made-up Trip that fails to replay', async () => {
    const codes = MADE_UP_POSTCODES;
    const bad: Entry = { postcode: codes[2]!, cert: 1, trip: busView('10:02:00'), walkingJourney: walkView(2400) }; // no such call
    const entries = [entry(codes[0]!, 1, 1200, 2400), entry(codes[0]!, 2, 1500, 1500), entry(codes[1]!, 1, 1200, 2400), bad];
    const outsideBad: Entry = { ...bad, postcode: '99999' }; // not a Test_Postcode: counted nowhere
    const { options } = project({ entries: [...entries, outsideBad], postcodes: codes });
    const { lines } = await report(options);
    expect(find(lines, /trips replayed: /)).toBe('trips replayed: 3 of 4');
  });

  it('bus-reach Req 11.3: a Test_Postcode with no Trip counts no pair and is counted in the number of such Postcodes', async () => {
    const codes = thirtyPostcodes();
    const entries = [entry(codes[0]!, 1, 1200, 2400), entry(codes[5]!, 1, 1500, 1500), entry(codes[5]!, 2, 3000, 3000)];
    const { options } = project({ entries, postcodes: codes });
    const withTrips = new Set(entries.map((e) => e.postcode));
    const expectedNone = codes.filter((c) => !withTrips.has(c)).length;
    expect(expectedNone).toBe(28);
    const { lines } = await report(options);
    expect(find(lines, /Test_Postcodes with no trip: /)).toBe(`Test_Postcodes with no trip: ${expectedNone}`);
    expect(find(lines, /pairs within 30 minutes/)).toBe('pairs within 30 minutes on foot or by bus: 2');
  });

  it('bus-reach Req 11.4: a Service_Day, a Start_Time, a Reach and a Feed_Version that differ each say which differs and count nothing; two statements of no Feed_Version count as the same', async () => {
    const entries = [entry(MADE_UP_POSTCODES[0]!, 1, 1200, 2400)];
    const differing: Array<[string, Opts]> = [
      ['Service_Day', { record: { serviceDay: '2026-11-25' } }],
      ['Start_Time', { record: { startTime: '10:30' } }],
      ['Reach', { record: { reachKm: 12 } }],
      ['Feed_Version', { timetableVersion: 'made-up-v2', record: { feedVersion: 'made-up-v1' } }],
      ['Feed_Version', { timetableVersion: 'made-up-v2', record: { feedVersion: null } }],
      ['Feed_Version', { timetableVersion: null, record: { feedVersion: 'made-up-v1' } }],
    ];
    for (const [name, opts] of differing) {
      const { options } = project({ entries, ...opts });
      const { lines } = await report(options);
      const text = lines.join('\n');
      const line = lines.find((l) => /differs/.test(l));
      expect(line, `${name}: ${text}`).toBeDefined();
      expect(line!).toContain(name);
      for (const other of ['Service_Day', 'Start_Time', 'Reach', 'Feed_Version'].filter((n) => n !== name)) expect(line!).not.toContain(other);
      for (const figure of FIGURE_LINES) expect(find(lines, figure), `${name} counted something`).toBeUndefined();
    }
    // Two statements of no Feed_Version (null in the record, none in the Timetable in place) are the same version.
    const same = project({ entries, record: { feedVersion: null }, timetableVersion: null });
    const sameLines = (await report(same.options)).lines;
    expect(sameLines.some((l) => /differs/.test(l))).toBe(false);
    expect(find(sameLines, /pairs within 30 minutes/)).toBe('pairs within 30 minutes on foot or by bus: 1');
    // And two equal versions agree.
    const equal = project({ entries, record: { feedVersion: 'made-up-v1' }, timetableVersion: 'made-up-v1' });
    expect(find((await report(equal.options)).lines, /pairs within 30 minutes/)).toBe('pairs within 30 minutes on foot or by bus: 1');
  });

  it('bus-reach Req 11.5: with no Timetable_File the output is `trip not run: no timetable file` and nothing else for the trip', async () => {
    const { options } = project({ noTimetable: true, entries: [entry(MADE_UP_POSTCODES[0]!, 1, 1200, 2400)] });
    const { lines, out } = await report(options);
    expect(lines).toEqual(['trip not run: no timetable file']);
    expect(out).toEqual(['trip not run: no timetable file']);
  });

  it('bus-reach Req 11.6: whatever it counts, the report returns without throwing and sets no failing exit status', async () => {
    const entries = [entry(MADE_UP_POSTCODES[0]!, 1, 1200, 2400), { ...entry(MADE_UP_POSTCODES[1]!, 1, 1200, 2400), trip: busView('10:02:00') }];
    const cases: Opts[] = [
      { entries },
      { entries, record: { serviceDay: '2026-11-25' } },
      { noTimetable: true },
      { tripsText: null },
      { tripsText: 'not JSON {' },
      { tripsText: '' },
    ];
    for (const opts of cases) {
      const { options } = project(opts);
      const before = process.exitCode;
      const { lines } = await report(options);
      expect(Array.isArray(lines)).toBe(true);
      expect(process.exitCode).toBe(before);
    }
    // Unreadable settings, an unreadable zip and a missing Test_Postcodes file.
    const a = project({ entries });
    writeFileSync(a.options.settingsPath, 'not JSON');
    const b = project({ entries });
    writeFileSync(b.options.timetablePath, 'not a zip');
    const c = project({ entries });
    rmSync(c.options.testPostcodesPath);
    for (const options of [a.options, b.options, c.options]) {
      const before = process.exitCode;
      await expect(report(options)).resolves.toBeDefined();
      expect(process.exitCode).toBe(before);
    }
  });

  it('bus-reach Req 11.7: each figure is printed with the dates the sources were read and no figure of the research is printed', async () => {
    const codes = MADE_UP_POSTCODES;
    const entries = [entry(codes[0]!, 1, 1200, 2400), entry(codes[1]!, 1, 1500, 1500)];
    const { options } = project({ entries, postcodes: codes });
    const { lines } = await report(options);
    for (const figure of FIGURE_LINES) expect(find(lines, figure)).toBeDefined();
    const text = lines.join('\n');
    expect(text).toContain(`source read at (register): ${DATES.register}`);
    expect(text).toContain(`source read at (offices): ${DATES.offices}`);
    expect(text).toContain(`source read at (gazetteer): ${DATES.gazetteer}`);
    // The research's provisional figures (an account in reach in 23 of 30 postcodes, 107 pairs) are never printed.
    expect(text).not.toMatch(/\b107\b/);
    expect(text).not.toMatch(/23 of 30/);
    expect(text).not.toMatch(/provisional/i);
  });

  it('bus-reach Req 11.8: the report writes no file', async () => {
    const entries = [entry(MADE_UP_POSTCODES[0]!, 1, 1200, 2400), { ...entry(MADE_UP_POSTCODES[1]!, 1, 1200, 2400), trip: busView('10:02:00') }];
    for (const opts of [{ entries }, { entries, record: { reachKm: 12 } }, { noTimetable: true as const }]) {
      const { root, options } = project(opts);
      const before = snapshot(root);
      await report(options);
      expect(snapshot(root)).toEqual(before);
    }
  });
});

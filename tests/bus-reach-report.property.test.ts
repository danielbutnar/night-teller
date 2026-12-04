import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { makeTimetable, writeGtfsEntries, writeZip } from './timetable-writer.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import type { TripView, TripsRecord } from '../src/page/trips.js';

// Feature: bus-reach, Property 16: The Trip_Report's printed counts and replay result match a separately computed expectation.
// Validates: Requirements 11.1, 11.2, 11.3, 11.4, 11.6.
// Everything is made up and lives under a temporary folder. Expected values are computed from the generated spec,
// not from the report's output.

interface Options {
  tripsPath: string; settingsPath: string; timetablePath: string; testPostcodesPath: string;
  registerNotePath: string; officesNotePath: string; gazetteerNotePath: string; out?: (line: string) => void;
}
type Report = { runReport: (options: Options) => Promise<{ lines: string[] }> };

async function loadReport(): Promise<Report> {
  const specifier = new URL('./acceptance/bus-reach/run.mjs', import.meta.url).href;
  return (await import(/* @vite-ignore */ specifier)) as Report;
}

const SETTINGS = { serviceDay: '2026-11-24', startTime: '10:00', reachKm: 10 };
const DATES = { register: '2001-01-01T01:01:01Z', offices: '2002-02-02T02:02:02Z', gazetteer: '2003-03-03T03:03:03Z' };
const POOL = ['00011', '00012', '00013', '00014', '00015', '00016', '00017', '00018'];
const OUTSIDE = '99999';
const KINDS = ['Service_Day', 'Start_Time', 'Reach', 'Feed_Version'] as const;
type Kind = (typeof KINDS)[number];

const clock = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');

function walkView(seconds: number): TripView {
  return { legs: [{ kind: 'walk', startIso: '10:00:00', endIso: clock(36000 + seconds) }], tripMinutes: seconds, firstDeparture: null };
}

// The made-up Ride of makeTimetable's trip T1; a departure of 10:02:00 matches no call, so it fails to replay.
function busView(departureIso: string): TripView {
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

// 'ok' replays, 'bad' is a deliberate replay failure, a number is a plain walk of that many seconds.
type TripSpec = 'ok' | 'bad' | number;
interface EntrySpec { postcode: string; trip: TripSpec; walk: number }

const secondsArb = fc.oneof(fc.constantFrom(1, 1799, 1800, 1801, 3600), fc.integer({ min: 1, max: 4000 }));
const entryArb: fc.Arbitrary<EntrySpec> = fc.record({
  postcode: fc.constantFrom(...POOL, OUTSIDE),
  trip: fc.oneof({ weight: 2, arbitrary: fc.constantFrom<TripSpec>('ok', 'bad') }, { weight: 2, arbitrary: secondsArb }),
  walk: secondsArb,
});
const caseArb = fc.record({
  testPostcodes: fc.uniqueArray(fc.constantFrom(...POOL), { maxLength: POOL.length }),
  entries: fc.array(entryArb, { maxLength: 14 }),
  mismatches: fc.oneof(fc.constant<Kind[]>([]), fc.subarray([...KINDS], { minLength: 1 })),
  feedVersion: fc.constantFrom<string | null>(null, 'made-up-v1'),
});

const tripView = (t: TripSpec): TripView => (t === 'ok' ? busView('10:01:00') : t === 'bad' ? busView('10:02:00') : walkView(t));
const tripSeconds = (t: TripSpec) => (t === 'ok' || t === 'bad' ? 1200 : t);

interface CaseSpec { testPostcodes: string[]; entries: EntrySpec[]; mismatches: Kind[]; feedVersion: string | null }

async function runCase(c: CaseSpec) {
  const root = mkdtempSync(join(tmpdir(), 'bus-reach-report-prop-'));
  try {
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
    put(options.testPostcodesPath, JSON.stringify({ drawn: c.testPostcodes.map((zcta) => ({ zcta })) }));
    put(options.registerNotePath, JSON.stringify({ requestedAt: DATES.register }));
    put(options.officesNotePath, JSON.stringify({ requestedAt: DATES.offices }));
    put(options.gazetteerNotePath, JSON.stringify({ requestedAt: DATES.gazetteer }));
    put(options.timetablePath, writeZip(writeGtfsEntries(makeTimetable({ feedVersion: c.feedVersion })), { method: 'deflate' }));

    const record: TripsRecord = { ...SETTINGS, feedVersion: c.feedVersion };
    if (c.mismatches.includes('Service_Day')) record.serviceDay = '2026-11-25';
    if (c.mismatches.includes('Start_Time')) record.startTime = '10:30';
    if (c.mismatches.includes('Reach')) record.reachKm = 12;
    if (c.mismatches.includes('Feed_Version')) record.feedVersion = 'made-up-v9';
    const entries = c.entries.map((e, i) => ({ postcode: e.postcode, cert: i + 1, trip: tripView(e.trip), walkingJourney: walkView(e.walk) }));
    put(options.tripsPath, writeTripsFileText(record, entries));

    const { runReport } = await loadReport();
    const before = process.exitCode;
    const out: string[] = [];
    const result = await runReport({ ...options, out: (line) => out.push(line) });
    return { lines: result.lines, out, exitUnchanged: process.exitCode === before };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('bus-reach-report property', () => {
  it('bus-reach Property 16: the printed counts, the replay result and the mismatch lines match a separate calculation', async () => {
    await fc.assert(
      fc.asyncProperty(caseArb, async (c) => {
        const { lines, out, exitUnchanged } = await runCase(c);
        expect(exitUnchanged).toBe(true); // 11.6
        expect(out).toEqual(lines);
        const text = lines.join('\n');
        const differsLine = lines.find((l) => /differs/.test(l));
        const figure = (pattern: RegExp) => lines.find((l) => pattern.test(l));

        if (c.mismatches.length > 0) {
          // 11.4: one line, naming exactly the kinds that differ, and none of the three figure lines.
          expect(differsLine, text).toBeDefined();
          for (const k of KINDS) {
            if (c.mismatches.includes(k)) expect(differsLine!).toContain(k);
            else expect(differsLine!).not.toContain(k);
          }
          expect(figure(/pairs within 30 minutes/)).toBeUndefined();
          expect(figure(/trips replayed/)).toBeUndefined();
          expect(figure(/Test_Postcodes with no trip/)).toBeUndefined();
          return;
        }

        expect(differsLine, text).toBeUndefined();
        const set = new Set(c.testPostcodes);
        const inSet = c.entries.filter((e) => set.has(e.postcode));
        const pairs = inSet.filter((e) => tripSeconds(e.trip) <= 1800 || e.walk <= 1800).length; // 11.1
        const replayed = inSet.filter((e) => e.trip !== 'bad').length; // 11.2
        const noTrip = c.testPostcodes.filter((p) => !inSet.some((e) => e.postcode === p)).length; // 11.3
        expect(figure(/pairs within 30 minutes on foot or by bus: /)).toBe(`pairs within 30 minutes on foot or by bus: ${pairs}`);
        expect(figure(/trips replayed: /)).toBe(`trips replayed: ${replayed} of ${inSet.length}`);
        expect(figure(/Test_Postcodes with no trip: /)).toBe(`Test_Postcodes with no trip: ${noTrip}`);
      }),
      { numRuns: 120 },
    );
  }, 120_000);
});

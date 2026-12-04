import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { makeTimetable, writeGtfsEntries, writeZip } from './timetable-writer.js';

// Spec: bus-reach, task 13.6. Runs run(paths) of scripts/trips.mjs on made-up files under a temporary folder.
// The real data/ is never read or written. Every value here is made up.
// Same shape of paths as tests/trips-command.test.ts.

interface Paths {
  settings: string; timetable: string; gazetteer: string; gazetteerNote: string; offices: string; officesNote: string;
  register: string; registerNote: string; accounts: string; tradeNames: string; trips: string;
}
type Command = { run: (paths: Paths) => Promise<unknown>; RunFailure: new (message: string) => Error };

async function loadCommand(): Promise<Command> {
  const specifier = new URL('../scripts/trips.mjs', import.meta.url).href;
  return (await import(/* @vite-ignore */ specifier)) as Command;
}

const DAY = '2026-11-24';
const CENTRE = { lat: 36.17, lon: -115.14 };
const north = (d: number) => ({ lat: CENTRE.lat + d, lon: CENTRE.lon });
const STOP_A = north(0.0045);
const STOP_B = north(0.05);
const OFFICES = { 1: north(0.0505), 2: north(0.01), 3: north(0.2), 4: north(0.051) };
const SENTINEL = 'made-up earlier Trips_File, not JSON \u00e9\n';

const COLUMNS = 'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';
const accountRow = (n: number, bank: string, address: string) =>
  `${n},${bank},,Made-up Account ${n},${address},fee words,,deposit words,,,,2004-04-10`;

function timetableWith(calendar?: ReturnType<typeof makeTimetable>['calendar']) {
  return makeTimetable({
    stops: new Map([
      ['A', { id: 'A', name: 'Made-up Stop A', lat: STOP_A.lat, lon: STOP_A.lon }],
      ['B', { id: 'B', name: 'Made-up Stop B', lat: STOP_B.lat, lon: STOP_B.lon }],
    ]),
    stopTimesByTrip: new Map([
      ['T1', [
        { tripId: 'T1', stopId: 'A', sequence: 1, arrivalSeconds: 36900, departureSeconds: 36900 },
        { tripId: 'T1', stopId: 'B', sequence: 2, arrivalSeconds: 37500, departureSeconds: 37500 },
      ]],
    ]),
    ...(calendar ? { calendar } : {}),
  });
}

// settings: null means no settings file. Returns the made-up project's paths; the caller removes root.
function project(settings: string | null, calendar?: ReturnType<typeof makeTimetable>['calendar'], existingTrips: string | null = SENTINEL) {
  const root = mkdtempSync(join(tmpdir(), 'trips-command-prop-'));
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
  if (settings !== null) put(paths.settings, settings);
  put(paths.timetable, writeZip(writeGtfsEntries(timetableWith(calendar)), { method: 'deflate' }));
  put(paths.gazetteer, ['GEOID|INTPTLAT|INTPTLONG', `00001|${CENTRE.lat}|${CENTRE.lon}`, `00002|${CENTRE.lat + 0.5}|${CENTRE.lon}`].join('\n'));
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
  if (existingTrips !== null) put(paths.trips, existingTrips);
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

async function outcome(paths: Paths): Promise<{ error: Error | null }> {
  const { run, RunFailure } = await loadCommand();
  try {
    await run(paths);
    return { error: null };
  } catch (error) {
    expect(error).toBeInstanceOf(RunFailure);
    return { error: error as Error };
  }
}

describe('trips-command properties', () => {
  // Feature: bus-reach, Property 5: Settings faults stop the command and leave the Trips_File unchanged
  // Validates: Requirements 2.3, 2.10
  it('bus-reach Property 5: a settings fault of any of the five shapes stops the command, names the Settings_File and leaves the Trips_File byte for byte as it was', async () => {
    const good = { serviceDay: DAY, startTime: '10:00', reachKm: 10 };
    const settingsFault = fc.oneof(
      fc.constant<string | null>(null), // missing
      fc.string().map((s) => `{ not json ${s}`), // not valid JSON, whatever follows
      fc.oneof(
        fc.string().filter((s) => !/^\d{4}-\d{2}-\d{2}$/.test(s)),
        fc.constantFrom('24/11/2026', '2026-1-1', '20261124', ' 2026-11-24'),
        fc.integer().map((n) => n as unknown as string),
        fc.constant(null as unknown as string),
      ).map((serviceDay) => JSON.stringify({ ...good, serviceDay })), // bad day
      fc.oneof(
        fc.string().filter((s) => !/^\d{2}:\d{2}$/.test(s)),
        fc.constantFrom('10.00', '9:30', '1000', '10:00:00'),
        fc.integer().map((n) => n as unknown as string),
        fc.constant(null as unknown as string),
      ).map((startTime) => JSON.stringify({ ...good, startTime })), // bad time
      fc.oneof(
        fc.constant<unknown>(0),
        fc.double({ max: -1e-9, noNaN: true, noDefaultInfinity: true }),
        fc.string(),
        fc.constant<unknown>(null),
        fc.boolean(),
      ).map((reachKm) => JSON.stringify({ ...good, reachKm })), // bad Reach
    );
    await fc.assert(
      fc.asyncProperty(settingsFault, fc.boolean(), async (settings, hasEarlier) => {
        const { paths, root } = project(settings, undefined, hasEarlier ? SENTINEL : null);
        try {
          const before = allFiles(root);
          const bytes = hasEarlier ? readFileSync(paths.trips) : null;
          const { error } = await outcome(paths);
          expect(error, String(settings)).not.toBeNull();
          expect(error!.message).toContain('trips-settings.json');
          expect(allFiles(root)).toEqual(before);
          if (bytes !== null) expect(readFileSync(paths.trips)).toEqual(bytes);
          else expect(existsSync(paths.trips)).toBe(false);
        } finally {
          rmSync(root, { recursive: true, force: true });
        }
      }),
      { numRuns: 100 },
    );
  }, 120_000);

  // Feature: bus-reach, Property 6: Only an active calendar day gets trips, and no other day is substituted
  // Validates: Requirements 2.4, 2.5, 2.6, 2.7
  it('bus-reach Property 6: a Service_Day that is active in the calendar gets the Trips of every pair and any other day gets none and no other day is used', async () => {
    const WINDOW = Array.from({ length: 15 }, (_, i) => `2026-11-${String(16 + i).padStart(2, '0')}`); // 16 to 30 November 2026
    const generated = fc.record({
      shape: fc.constantFrom('both', 'weekly', 'dates'),
      weekdays: fc.array(fc.boolean(), { minLength: 7, maxLength: 7 }),
      edges: fc.tuple(fc.integer({ min: 0, max: 14 }), fc.integer({ min: 0, max: 14 })),
      marks: fc.array(fc.constantFrom('none', 'add', 'remove'), { minLength: 15, maxLength: 15 }),
      dayIndex: fc.integer({ min: 0, max: 14 }),
    });
    const seen = { active: 0, inactive: 0 };
    await fc.assert(
      fc.asyncProperty(generated, async (g) => {
        const marks: Array<'none' | 'add' | 'remove' | (string & {})> = g.shape === 'weekly' ? g.marks.map(() => 'none') : [...g.marks];
        if (g.shape === 'dates' && marks.every((m) => m === 'none')) marks[0] = 'add'; // a file with no rows is not written
        const [lo, hi] = g.edges[0] <= g.edges[1] ? g.edges : [g.edges[1], g.edges[0]];
        const added = new Set(WINDOW.filter((_, i) => marks[i] === 'add'));
        const removed = new Set(WINDOW.filter((_, i) => marks[i] === 'remove'));
        const calendar = {
          weekly: new Map(g.shape === 'dates' ? [] : [['SV1', { weekdays: g.weekdays, startDate: WINDOW[lo], endDate: WINDOW[hi] }]]),
          added: new Map(added.size ? [['SV1', added]] : []),
          removed: new Map(removed.size ? [['SV1', removed]] : []),
        } as ReturnType<typeof makeTimetable>['calendar'];

        const day = WINDOW[g.dayIndex];
        // The expected answer, from the generated calendar by its own rule (added and removed days never overlap).
        const weekdayOn = g.weekdays[new Date(`${day}T00:00:00Z`).getUTCDay()]; // index 0 is Sunday
        const inDates = g.dayIndex >= lo && g.dayIndex <= hi;
        const expectedActive = added.has(day) || (g.shape !== 'dates' && weekdayOn && inDates && !removed.has(day));
        seen[expectedActive ? 'active' : 'inactive'] += 1;

        const settings = JSON.stringify({ serviceDay: day, startTime: '10:00', reachKm: 10 });
        const { paths, root } = project(settings, calendar);
        try {
          const before = allFiles(root);
          const { error } = await outcome(paths);
          if (expectedActive) {
            expect(error?.message, day).toBeUndefined();
            const file = JSON.parse(readFileSync(paths.trips, 'utf8')) as { record: { serviceDay: string }; trips: Array<{ postcode: string; cert: number }> };
            expect(file.record.serviceDay).toBe(day);
            // Postcode 00001 has the made-up branches of institutions 1, 2 and 4 within the Reach; 00002 has none.
            expect(file.trips.every((t) => t.postcode === '00001')).toBe(true);
            expect(file.trips.map((t) => t.cert).sort()).toEqual([1, 2, 4]);
          } else {
            expect(error, day).not.toBeNull();
            expect(error!.message).toContain(day);
            const mentioned = error!.message.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
            expect(mentioned.every((d) => d === day)).toBe(true);
            expect(allFiles(root)).toEqual(before);
            expect(readFileSync(paths.trips, 'utf8')).toBe(SENTINEL);
          }
        } finally {
          rmSync(root, { recursive: true, force: true });
        }
      }),
      { numRuns: 100 },
    );
    expect(seen.active).toBeGreaterThan(0);
    expect(seen.inactive).toBeGreaterThan(0);
  }, 120_000);
});

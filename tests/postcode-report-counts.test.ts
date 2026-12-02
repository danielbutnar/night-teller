// Tests of the counting and printing of the Postcode_Report (Requirements 10.4 to 10.7, 14.2 to 14.10,
// 14.13, 14.14, 15.11).
//
// Only made-up copies, a made-up Accounts_Table and made-up Test_Postcodes, written to a temporary
// folder. No file of data/, no keys file, no docs/research file and no real log is read or written.
//
// `runReport` comes from tests/acceptance/postcode-answer/run.mjs and is written in task 17.4. It does
// not exist yet, so every test here fails until 17.4; that is expected for task 17.3.
//
// Names and shapes this file fixes for task 17.4 (the design does not fix them):
//   runReport(options): Promise<ReportResult>
//     options (every path is a parameter; the tests always pass every one of them):
//       accountsPath, tradeNamesPath, registerPath, registerNotePath,
//       officesPath, officesNotePath, gazetteerPath, gazetteerNotePath,
//       testPostcodesPath   the JSON file of the Test_Postcodes (docs/research/postcodes-nevada.json
//                           in the real run). SHAPE (decided by Daniel, who read the file): one object
//                           with the fields seed, state, weighting, universe, centres, drawn; `drawn`
//                           is an array of objects with code, zcta (five-digit text), lat, lon, pop10,
//                           place, how. The Test_Postcodes are the `zcta` values of `drawn`, in order.
//       logPath             the Log_File (only read)
//       out                 optional (line: string) => void; default console.log. The tests pass none.
//     returns ReportResult:
//       counts: { postcodes: number; pairs: number } | null   (null when a file is missing)
//       notListed: number | null    Test_Postcodes the gazetteer does not list
//       lines: string[]             everything the report prints, one entry per line
//       missing: string | null      the name of the first missing file, as the readers name it
//                                   (data/cache/fdic-offices.json, ...-offices.note.json,
//                                   census-gazetteer.txt, census-gazetteer.note.json)
//     runReport never calls process.exit and never throws for a missing file; the script's `main`
//     does the exit(0).
//   The printed lines hold: a line with formatRecordedRun(counts), the three Source_Dates
//   (the notes' requestedAt as written in the notes), and a line with the words "not listed" and
//   the number of Test_Postcodes the gazetteer does not list.

import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

type Counts = { postcodes: number; pairs: number };
interface ReportResult {
  counts: Counts | null;
  notListed: number | null;
  lines: string[];
  missing: string | null;
}
interface Options {
  accountsPath: string;
  tradeNamesPath: string;
  registerPath: string;
  registerNotePath: string;
  officesPath: string;
  officesNotePath: string;
  gazetteerPath: string;
  gazetteerNotePath: string;
  testPostcodesPath: string;
  logPath: string;
}
interface RunModule {
  runReport(options: Options): Promise<ReportResult>;
}

// ---- made-up inputs -------------------------------------------------------------------------

const REGISTER_AT = '2011-11-11T11:11:11Z';
const OFFICES_AT = '2012-12-12T12:12:12Z';
const GAZETTEER_AT = '2013-01-13T13:13:13Z';

const CENTRES: Record<string, { lat: number; lon: number }> = {
  '00001': { lat: 36.0, lon: -115.0 },
  '00002': { lat: 37.0, lon: -114.0 },
  '00003': { lat: 38.0, lon: -113.0 },
};
// 00004 and 00005 are not in the gazetteer.
const TEST_POSTCODES = ['00001', '00002', '00003', '00004', '00005'];

interface MadeOffice {
  cert: number;
  uni: number;
  lat: number;
  lon: number;
  serv: number;
}
// Latitude steps of 0.01 degree are about 1.1 km; the Reach is 10 km, so none sits near the edge.
const OFFICES: MadeOffice[] = [
  // near 00001: certs 1 to 6 are full service and in reach (six candidates, the cap is five)
  ...[1, 2, 3, 4, 5, 6].map((c) => ({ cert: c, uni: 100 + c, lat: 36 + 0.01 * c, lon: -115, serv: c % 2 === 0 ? 12 : 11 })),
  { cert: 7, uni: 107, lat: 36.01, lon: -115, serv: 13 }, // not counted: home banking
  { cert: 8, uni: 108, lat: 36.02, lon: -115, serv: 11 }, // an institution with no row in the table
  { cert: 9, uni: 109, lat: 36.01, lon: -115, serv: 21 }, // not counted: limited service
  // near 00002
  { cert: 2, uni: 202, lat: 37.05, lon: -114, serv: 11 },
  { cert: 3, uni: 203, lat: 37.05, lon: -114, serv: 12 },
  { cert: 2, uni: 212, lat: 37.3, lon: -114, serv: 11 },
  // 00003 has only an office about 22 km away
  { cert: 4, uni: 304, lat: 38.2, lon: -113, serv: 11 },
];
// One row of the table for each of these certs; cert 8 has none.
const ROW_CERTS = [1, 2, 3, 4, 5, 6, 7, 9];
const CERTS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const ACCOUNT_HEADER = [
  'row', 'bank_name_on_page', 'legal_name_on_page', 'account_name', 'page_address', 'monthly_fee',
  'fee_waived_how', 'opening_deposit', 'overdraft_rule', 'page_says_meets_standards',
  'who_may_open_on_page', 'date_read',
].join(',');

function accountRowText(cert: number, n: number): string {
  return [
    n, `Page Name ${cert}`, '', `Made-up Account ${cert}`, `https://inst${cert}.example/account${cert}`,
    `fee words ${cert}`, '', `deposit words ${cert}`, '', '', '', `2014-04-${10 + n}`,
  ].join(',');
}

function accountsCsv(certs: number[]): string {
  return `${[ACCOUNT_HEADER, ...certs.map((c, i) => accountRowText(c, i + 1))].join('\n')}\n`;
}

const GAZETTEER_HEADER = 'GEOID|GEOIDFQ|ALAND|AWATER|ALAND_SQMI|AWATER_SQMI|INTPTLAT|INTPTLONG';
function gazetteerText(centres: Record<string, { lat: number; lon: number }>): string {
  const body = Object.entries(centres).map(([z, c]) => `${z}|8600000US${z}|1|1|1|1|${c.lat}|${c.lon}`);
  return `${[GAZETTEER_HEADER, ...body].join('\n')}\n`;
}

function officesJson(offices: MadeOffice[]): string {
  return JSON.stringify(
    offices.map((o) => ({
      CERT: o.cert, UNINUM: String(o.uni), LATITUDE: o.lat, LONGITUDE: o.lon,
      ADDRESS: `${o.uni} Test Street`, CITY: 'Testville', ZIP: '00001', SERVTYPE: o.serv, STNAME: 'Nevada',
    })),
  );
}

function registerJson(certs: number[]): string {
  return JSON.stringify(certs.map((c) => ({ NAME: `Madeup Institution ${c}`, CERT: c, WEBADDR: `https://inst${c}.example` })));
}

// ---- the separate calculation ---------------------------------------------------------------
// The spherical law of cosines, written here and not taken from src/. Offices are attached to a
// cert directly and a row's cert is known by construction, so neither the Join nor the report's
// output is used to derive an expected value.

const R = 6371;
function lawOfCosinesKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const c =
    Math.sin(a.lat * rad) * Math.sin(b.lat * rad) +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
  return R * Math.acos(Math.max(-1, Math.min(1, c)));
}

function expectedCounts(
  codes: string[],
  centres: Record<string, { lat: number; lon: number }>,
  offices: MadeOffice[],
  rowCerts: number[],
  reach: number,
): { postcodes: number; pairs: number; notListed: number } {
  let postcodes = 0;
  let pairs = 0;
  let notListed = 0;
  for (const code of codes) {
    const centre = centres[code];
    if (!centre) {
      notListed += 1;
      continue;
    }
    let inReach = 0;
    for (const cert of new Set(rowCerts)) {
      const ds = offices
        .filter((o) => o.cert === cert && (o.serv === 11 || o.serv === 12))
        .map((o) => lawOfCosinesKm(centre, o));
      if (ds.length > 0 && Math.min(...ds) <= reach) inReach += 1;
    }
    const listed = Math.min(inReach, 5);
    if (listed > 0) postcodes += 1;
    pairs += listed;
  }
  return { postcodes, pairs, notListed };
}

// ---- harness --------------------------------------------------------------------------------

let run: RunModule;
let dir: string;
let counter = 0;

beforeAll(async () => {
  const url = pathToFileURL(join(process.cwd(), 'tests', 'acceptance', 'postcode-answer', 'run.mjs')).href;
  run = (await import(/* @vite-ignore */ url)) as RunModule;
  dir = mkdtempSync(join(tmpdir(), 'postcode-report-counts-'));
});

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

function put(name: string, text: string): string {
  const path = join(dir, `${counter++}-${name}`);
  writeFileSync(path, text, 'utf8');
  return path;
}

function makeOptions(over: Partial<Options> = {}, postcodes: string[] = TEST_POSTCODES): Options {
  return {
    accountsPath: put('accounts.csv', accountsCsv(ROW_CERTS)),
    tradeNamesPath: put('trade-names.csv', 'page_name,register_legal_name,where_read\n'),
    registerPath: put('register.json', registerJson(CERTS)),
    registerNotePath: put('register.note.json', JSON.stringify({ requestedAt: REGISTER_AT })),
    officesPath: put('offices.json', officesJson(OFFICES)),
    officesNotePath: put('offices.note.json', JSON.stringify({ requestedAt: OFFICES_AT, recordsReceived: OFFICES.length })),
    gazetteerPath: put('gazetteer.txt', gazetteerText(CENTRES)),
    gazetteerNotePath: put('gazetteer.note.json', JSON.stringify({ requestedAt: GAZETTEER_AT, rowsReceived: 3 })),
    testPostcodesPath: put('postcodes.json', postcodesFileText(postcodes)),
    logPath: join(dir, 'no-such-log.md'),
    ...over,
  };
}

// A made-up file of the shape of the research's Test_Postcodes file; every value is invented.
function postcodesFileText(postcodes: string[]): string {
  return JSON.stringify({
    seed: 1,
    state: 'Madeupstate',
    weighting: 'made-up weighting',
    universe: postcodes.length,
    centres: postcodes.length,
    drawn: postcodes.map((zcta, i) => ({
      code: `Q${String(i + 1).padStart(2, '0')}`,
      zcta,
      lat: 36.5,
      lon: -115.5,
      pop10: 1000 + i,
      place: `Madeup Place ${i}`,
      how: 'made-up',
    })),
  });
}

// ---- tests ----------------------------------------------------------------------------------

describe('the Report_Counts (Requirements 14.2, 14.3, 14.4, 14.13, 14.14)', () => {
  it('the report answers each Test_Postcode with a Reach of 10 and prints both Report_Counts, each equal to a count the test derives from the made-up inputs by a separate calculation, never from the report\'s own output', async () => {
    const expected = expectedCounts(TEST_POSTCODES, CENTRES, OFFICES, ROW_CERTS, 10);
    // Worked by hand from the layout above (not from any output): 00001 lists five of its six
    // candidates, 00002 lists two, 00003 and the two unlisted codes list none.
    expect(expected).toEqual({ postcodes: 2, pairs: 7, notListed: 2 });

    const result = await run.runReport(makeOptions());

    expect(result.counts).toEqual({ postcodes: expected.postcodes, pairs: expected.pairs });
    const printed = result.lines.join('\n');
    expect(printed).toContain(`postcodes=${expected.postcodes} pairs=${expected.pairs}`);
  });

  it('gives the same counts when the Test_Postcodes are taken in another order', async () => {
    const expected = expectedCounts(TEST_POSTCODES, CENTRES, OFFICES, ROW_CERTS, 10);
    const reversed = [...TEST_POSTCODES].reverse();
    const result = await run.runReport(makeOptions({}, reversed));
    expect(result.counts).toEqual({ postcodes: expected.postcodes, pairs: expected.pairs });
  });
});

describe('the Source_Dates and the postcodes the gazetteer does not list (Requirements 14.5, 14.6)', () => {
  it('the output holds the Source_Dates of the run and the number of Test_Postcodes the gazetteer does not list', async () => {
    const expected = expectedCounts(TEST_POSTCODES, CENTRES, OFFICES, ROW_CERTS, 10);
    const result = await run.runReport(makeOptions());
    const printed = result.lines.join('\n');

    expect(printed).toContain(REGISTER_AT);
    expect(printed).toContain(OFFICES_AT);
    expect(printed).toContain(GAZETTEER_AT);
    // The rows' own date_read is not a Source_Date of the report.
    expect(printed).not.toContain('2014-04-');

    expect(result.notListed).toBe(expected.notListed);
    const line = result.lines.find((l) => /not listed/i.test(l));
    expect(line).toBeDefined();
    expect(line).toMatch(new RegExp(`\\b${expected.notListed}\\b`));
  });
});

describe('what the output must not hold (Requirements 14.7, 14.8, 14.10)', () => {
  it('the output holds no bank name, no row of the table beyond its number, and no figure of the research', async () => {
    const expected = expectedCounts(TEST_POSTCODES, CENTRES, OFFICES, ROW_CERTS, 10);
    const result = await run.runReport(makeOptions());
    const printed = result.lines.join('\n');

    // No bank name and no cell of a row (14.10).
    for (const cert of CERTS) {
      expect(printed).not.toContain(`Madeup Institution ${cert}`);
      expect(printed).not.toContain(`Page Name ${cert}`);
      expect(printed).not.toContain(`Made-up Account ${cert}`);
      expect(printed).not.toContain(`inst${cert}.example`);
      expect(printed).not.toContain(`fee words ${cert}`);
      expect(printed).not.toContain(`deposit words ${cert}`);
    }
    expect(printed).not.toContain('Test Street');

    // Every number printed is one the run computed or one of its own inputs (14.7, 14.8).
    // The test holds no figure of the research: it allows only what it derived itself.
    const allowed = new Set<string>([
      String(expected.postcodes), String(expected.pairs), String(expected.notListed),
      String(TEST_POSTCODES.length), '10', '5', String(ROW_CERTS.length),
    ]);
    const stripped = printed
      .replace(/\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?Z?)?/g, ' ') // dates
      .replace(new RegExp(TEST_POSTCODES.join('|'), 'g'), ' '); // a postcode may be named
    const numbers = stripped.match(/\d+(\.\d+)?/g) ?? [];
    for (const n of numbers) expect(allowed.has(n), `unexpected number ${n} in the output`).toBe(true);
  });
});

describe('the Test_Postcodes file (Requirement 14.9)', () => {
  it('the report reads `docs/research/postcodes-nevada.json` and never writes it', async () => {
    // A made-up copy of that file's shape at a temporary path; the real file is never touched.
    // The shape is the one Daniel read (see the header comment).
    const subset = ['00001', '00002', '00004'];
    const path = put('postcodes-nevada.json', postcodesFileText(subset));
    const before = { text: readFileSync(path, 'utf8'), mtime: statSync(path).mtimeMs };

    const expected = expectedCounts(subset, CENTRES, OFFICES, ROW_CERTS, 10);
    const result = await run.runReport(makeOptions({ testPostcodesPath: path }));

    // It read it: the counts follow the file's own list, not another list.
    expect(result.counts).toEqual({ postcodes: expected.postcodes, pairs: expected.pairs });
    expect(result.notListed).toBe(expected.notListed);
    // It did not write it.
    expect(readFileSync(path, 'utf8')).toBe(before.text);
    expect(statSync(path).mtimeMs).toBe(before.mtime);
  });
});

describe('a rejected Test_Postcode', () => {
  it('a postcode of four digits: the report rejects with the sentence for the caller to say, not the kind', async () => {
    const options = makeOptions({}, ['0001']);
    await expect(run.runReport(options)).rejects.toThrow('was rejected: a five-digit postcode is needed');
  });
});

describe('a missing copy or note (Requirements 15.11, 10.4, 10.5, 10.6, 10.7)', () => {
  const cases: Array<{ name: string; key: keyof Options; file: string; req: string }> = [
    { name: 'Offices_Copy', key: 'officesPath', file: 'data/cache/fdic-offices.json', req: '10.4' },
    { name: 'note of the Offices_Copy', key: 'officesNotePath', file: 'data/cache/fdic-offices.note.json', req: '10.5' },
    { name: 'Gazetteer_Copy', key: 'gazetteerPath', file: 'data/cache/census-gazetteer.txt', req: '10.6' },
    { name: 'note of the Gazetteer_Copy', key: 'gazetteerNotePath', file: 'data/cache/census-gazetteer.note.json', req: '10.7' },
  ];

  for (const c of cases) {
    it(`a missing ${c.name}: the report names the missing file, prints no Report_Count (${c.req})`, async () => {
      const options = makeOptions({ [c.key]: join(dir, `absent-${counter++}`) } as Partial<Options>);
      const result = await run.runReport(options);

      expect(result.counts).toBeNull();
      expect(result.missing).toBe(c.file);
      const printed = result.lines.join('\n');
      expect(printed).toContain(c.file);
      expect(printed).not.toMatch(/postcodes=|pairs=/);
    });
  }
});

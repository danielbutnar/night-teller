// Feature: postcode-answer, Property 12: The Report_Counts do not depend on the order of the Test_Postcodes.
// Validates: Requirement 14.12.
//
// Made-up inputs only, written to a temporary folder. No file of data/, no keys file, no docs/research
// file and no real log is read or written. The builders follow tests/postcode-report-counts.test.ts.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import fc from 'fast-check';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';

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
interface ReportResult {
  counts: { postcodes: number; pairs: number } | null;
  notListed: number | null;
  lines: string[];
  missing: string | null;
}
interface RunModule {
  runReport(options: Options): Promise<ReportResult>;
}

const POOL = ['00001', '00002', '00003', '00004', '00005', '00006', '00007', '00008'];
const CERTS = [1, 2, 3, 4, 5, 6];

interface MadeOffice { cert: number; uni: number; lat: number; lon: number; serv: number }
interface Scenario {
  centres: Record<string, { lat: number; lon: number }>;
  offices: MadeOffice[];
  rowCerts: number[];
  drawn: string[];
  permuted: string[];
}

const arbScenario: fc.Arbitrary<Scenario> = fc
  .record({
    centreFlags: fc.array(fc.boolean(), { minLength: POOL.length, maxLength: POOL.length }),
    centrePos: fc.array(
      fc.record({ lat: fc.integer({ min: 0, max: 40 }), lon: fc.integer({ min: 0, max: 40 }) }),
      { minLength: POOL.length, maxLength: POOL.length },
    ),
    offices: fc.array(
      fc.record({
        cert: fc.constantFrom(...CERTS),
        lat: fc.integer({ min: 0, max: 40 }),
        lon: fc.integer({ min: 0, max: 40 }),
        serv: fc.constantFrom(11, 12, 13, 21),
      }),
      { maxLength: 25 },
    ),
    rowCerts: fc.subarray(CERTS, { minLength: 1 }),
    drawn: fc.array(fc.constantFrom(...POOL), { maxLength: 12 }),
  })
  .chain((s) =>
    fc
      .shuffledSubarray(s.drawn, { minLength: s.drawn.length, maxLength: s.drawn.length })
      .map((permuted): Scenario => {
        const centres: Scenario['centres'] = {};
        POOL.forEach((z, i) => {
          // keep at least the first postcode so the gazetteer is never empty
          if (s.centreFlags[i] || i === 0) {
            centres[z] = { lat: 36 + s.centrePos[i].lat * 0.01, lon: -115 + s.centrePos[i].lon * 0.01 };
          }
        });
        const offices = s.offices.map((o, i) => ({
          cert: o.cert, uni: 1000 + i, lat: 36 + o.lat * 0.01, lon: -115 + o.lon * 0.01, serv: o.serv,
        }));
        return { centres, offices, rowCerts: s.rowCerts, drawn: s.drawn, permuted };
      }),
  );

const ACCOUNT_HEADER = [
  'row', 'bank_name_on_page', 'legal_name_on_page', 'account_name', 'page_address', 'monthly_fee',
  'fee_waived_how', 'opening_deposit', 'overdraft_rule', 'page_says_meets_standards',
  'who_may_open_on_page', 'date_read',
].join(',');

function accountsCsv(certs: number[]): string {
  const rows = certs.map((cert, i) =>
    [
      i + 1, `Page Name ${cert}`, '', `Made-up Account ${cert}`, `https://inst${cert}.example/account${cert}`,
      `fee words ${cert}`, '', `deposit words ${cert}`, '', '', '', `2014-04-${10 + i}`,
    ].join(','),
  );
  return `${[ACCOUNT_HEADER, ...rows].join('\n')}\n`;
}

function gazetteerText(centres: Scenario['centres']): string {
  const header = 'GEOID|GEOIDFQ|ALAND|AWATER|ALAND_SQMI|AWATER_SQMI|INTPTLAT|INTPTLONG';
  const body = Object.entries(centres).map(([z, c]) => `${z}|8600000US${z}|1|1|1|1|${c.lat}|${c.lon}`);
  return `${[header, ...body].join('\n')}\n`;
}

function officesJson(offices: MadeOffice[]): string {
  return JSON.stringify(
    offices.map((o) => ({
      CERT: o.cert, UNINUM: String(o.uni), LATITUDE: o.lat, LONGITUDE: o.lon,
      ADDRESS: `${o.uni} Test Street`, CITY: 'Testville', ZIP: '00001', SERVTYPE: o.serv, STNAME: 'Nevada',
    })),
  );
}

function postcodesFileText(postcodes: string[]): string {
  return JSON.stringify({
    seed: 1, state: 'Madeupstate', weighting: 'made-up', universe: postcodes.length, centres: postcodes.length,
    drawn: postcodes.map((zcta, i) => ({
      code: `Q${i + 1}`, zcta, lat: 36.5, lon: -115.5, pop10: 1000 + i, place: `Madeup Place ${i}`, how: 'made-up',
    })),
  });
}

let run: RunModule;
let dir: string;
let counter = 0;

beforeAll(async () => {
  const url = pathToFileURL(join(process.cwd(), 'tests', 'acceptance', 'postcode-answer', 'run.mjs')).href;
  run = (await import(/* @vite-ignore */ url)) as RunModule;
  dir = mkdtempSync(join(tmpdir(), 'postcode-report-property-'));
});

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

function put(name: string, text: string): string {
  const path = join(dir, `${counter++}-${name}`);
  writeFileSync(path, text, 'utf8');
  return path;
}

describe('the Report_Counts and the order of the Test_Postcodes', () => {
  it('the Report_Counts and the not-listed number are equal for any order of the Test_Postcodes', async () => {
    await fc.assert(
      fc.asyncProperty(arbScenario, async (s) => {
        const base = {
          accountsPath: put('accounts.csv', accountsCsv(s.rowCerts)),
          tradeNamesPath: put('trade-names.csv', 'page_name,register_legal_name,where_read\n'),
          registerPath: put(
            'register.json',
            JSON.stringify(CERTS.map((c) => ({ NAME: `Madeup Institution ${c}`, CERT: c, WEBADDR: `https://inst${c}.example` }))),
          ),
          registerNotePath: put('register.note.json', JSON.stringify({ requestedAt: '2011-11-11T11:11:11Z' })),
          officesPath: put('offices.json', officesJson(s.offices)),
          officesNotePath: put(
            'offices.note.json',
            JSON.stringify({ requestedAt: '2012-12-12T12:12:12Z', recordsReceived: s.offices.length }),
          ),
          gazetteerPath: put('gazetteer.txt', gazetteerText(s.centres)),
          gazetteerNotePath: put(
            'gazetteer.note.json',
            JSON.stringify({ requestedAt: '2013-01-13T13:13:13Z', rowsReceived: Object.keys(s.centres).length }),
          ),
          logPath: join(dir, 'no-such-log.md'),
        };
        const first = await run.runReport({ ...base, testPostcodesPath: put('first.json', postcodesFileText(s.drawn)) });
        const second = await run.runReport({ ...base, testPostcodesPath: put('second.json', postcodesFileText(s.permuted)) });
        expect(first.counts).not.toBeNull();
        expect(second.counts).toEqual(first.counts);
        expect(second.notListed).toEqual(first.notListed);
      }),
      { numRuns: 100 },
    );
  }, 300_000);
});

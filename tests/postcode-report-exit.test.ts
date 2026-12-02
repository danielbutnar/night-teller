// Tests of the exit code and the writes of the Postcode_Report run as its own script
// (Requirements 15.7, 15.8, 15.11, 16.3, 16.5, 16.10, 16.11, 16.12, 16.13).
//
// run.mjs is started as a child process (node tests/acceptance/postcode-answer/run.mjs) with a
// made-up folder of files in a temporary directory. The folder is passed through the environment
// variable POSTCODE_REPORT_DIR, set by this test only. The design names no variable, so this file
// chooses it; task 17.7 (`main`) must read it:
//   POSTCODE_REPORT_DIR  a folder holding exactly these file names:
//     accounts.csv, trade-names.csv, register.json, register.note.json, offices.json,
//     offices.note.json, gazetteer.txt, gazetteer.note.json, postcodes.json, log.md
//   When the variable is not set, `main` uses the real paths. A file the folder lacks is a missing
//   file for `runReport` (the report names it and prints no count).
//
// `main` and the top-level guard are written in task 17.7. Until then the script prints nothing and
// these tests fail; that is expected for task 17.6.
//
// Not touched: the real accept-result.json, docs/kiro/log.md, data/ and the keys file. ACCEPT_KEYS
// is removed from the child's environment. `npm run accept` is not run; the last test checks only
// what the report itself does (it never exits non-zero).

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ENV_NAME = 'POSTCODE_REPORT_DIR';
const RUN = join(process.cwd(), 'tests', 'acceptance', 'postcode-answer', 'run.mjs');

// ---- made-up files --------------------------------------------------------------------------

const ACCOUNT_HEADER = [
  'row', 'bank_name_on_page', 'legal_name_on_page', 'account_name', 'page_address', 'monthly_fee',
  'fee_waived_how', 'opening_deposit', 'overdraft_rule', 'page_says_meets_standards',
  'who_may_open_on_page', 'date_read',
].join(',');
const ACCOUNT_ROW = '1,Page Name 1,,Made-up Account 1,https://inst1.example/a,fee words,,deposit words,,,,2014-04-11';
const GAZETTEER =
  'GEOID|GEOIDFQ|ALAND|AWATER|ALAND_SQMI|AWATER_SQMI|INTPTLAT|INTPTLONG\n00001|8600000US00001|1|1|1|1|36.0|-115.0\n';

function goodFiles(): Record<string, string> {
  return {
    'accounts.csv': `${ACCOUNT_HEADER}\n${ACCOUNT_ROW}\n`,
    'trade-names.csv': 'page_name,register_legal_name,where_read\n',
    'register.json': JSON.stringify([{ NAME: 'Madeup Institution 1', CERT: 1, WEBADDR: 'https://inst1.example' }]),
    'register.note.json': JSON.stringify({ requestedAt: '2011-11-11T11:11:11Z' }),
    'offices.json': JSON.stringify([
      { CERT: 1, UNINUM: '101', LATITUDE: 36.01, LONGITUDE: -115, ADDRESS: '1 Test Street', CITY: 'Testville', ZIP: '00001', SERVTYPE: 11, STNAME: 'Nevada' },
    ]),
    'offices.note.json': JSON.stringify({ requestedAt: '2012-12-12T12:12:12Z', recordsReceived: 1 }),
    'gazetteer.txt': GAZETTEER,
    'gazetteer.note.json': JSON.stringify({ requestedAt: '2013-01-13T13:13:13Z', rowsReceived: 1 }),
    'postcodes.json': JSON.stringify({
      seed: 1, state: 'Madeupstate', weighting: 'made-up', universe: 1, centres: 1,
      drawn: [{ code: 'Q01', zcta: '00001', lat: 36, lon: -115, pop10: 1, place: 'Madeup', how: 'made-up' }],
    }),
    // A recorded run far above anything the made-up files give, and no Change_Line: a defect.
    'log.md': 'postcode-answer run: postcodes=99 pairs=99\n',
  };
}

// ---- harness --------------------------------------------------------------------------------

let root: string;
let counter = 0;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'postcode-report-exit-'));
});
afterAll(() => {
  if (root) rmSync(root, { recursive: true, force: true });
});

function makeFolder(files: Record<string, string>, omit: string[] = []): string {
  const dir = join(root, `data-${counter++}`);
  mkdirSync(dir);
  for (const [name, text] of Object.entries(files)) {
    if (!omit.includes(name)) writeFileSync(join(dir, name), text, 'utf8');
  }
  return dir;
}

function runChild(dir: string, cwd: string) {
  const env: NodeJS.ProcessEnv = { ...process.env, [ENV_NAME]: dir };
  delete env.ACCEPT_KEYS;
  delete env.HOOK_LOG;
  const result = spawnSync(process.execPath, [RUN], { cwd, env, encoding: 'utf8', timeout: 90_000 });
  return { status: result.status, output: `${result.stdout ?? ''}\n${result.stderr ?? ''}`, error: result.error };
}

function freshCwd(): string {
  const cwd = join(root, `cwd-${counter++}`);
  mkdirSync(cwd);
  return cwd;
}

// Name, size, mtime and content of every file of a temporary folder (never of the real repository).
function snapshot(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const s = statSync(path);
    out[name] = `${s.size}:${s.mtimeMs}:${s.isFile() ? readFileSync(path, 'utf8') : 'dir'}`;
  }
  return out;
}

// Existence and mtime only; the content is never read.
function stamp(path: string): string {
  return existsSync(path) ? `exists:${statSync(path).mtimeMs}` : 'absent';
}

// ---- tests ----------------------------------------------------------------------------------

describe('the Postcode_Report as a script: exit code and writes', () => {
  it('the exit code is zero when the report states a defect (15.7, 16.10, 16.11)', () => {
    const run = runChild(makeFolder(goodFiles()), freshCwd());
    expect(run.error).toBeUndefined();
    // The defect must really be stated, or the test would not be about a defect.
    expect(run.output).toContain('DEFECT');
    expect(run.status).toBe(0);
  }, 90_000);

  it('the exit code is zero when a copy is missing (15.11, 16.11)', () => {
    const run = runChild(makeFolder(goodFiles(), ['offices.json']), freshCwd());
    expect(run.error).toBeUndefined();
    expect(run.output).toContain('data/cache/fdic-offices.json');
    expect(run.output).not.toMatch(/postcodes=|pairs=/);
    expect(run.status).toBe(0);
  }, 90_000);

  it('the exit code is zero when an internal rejected promise occurs, and the error\'s message is printed (16.12)', () => {
    // A Test_Postcodes file without a `drawn` array makes runReport reject with its own message.
    const files = { ...goodFiles(), 'postcodes.json': JSON.stringify({ drawn: 5 }) };
    const run = runChild(makeFolder(files), freshCwd());
    expect(run.error).toBeUndefined();
    expect(run.output).toContain('expected an object with a `drawn` array');
    expect(run.status).toBe(0);
  }, 90_000);

  it('the report writes no accept-result.json and no log (16.3, 15.8)', () => {
    const scenarios: Array<Record<string, string>> = [
      goodFiles(),
      { ...goodFiles(), 'log.md': '' },
      { ...goodFiles(), 'postcodes.json': JSON.stringify({ drawn: 5 }) },
    ];
    const realStamps = () => [
      stamp(join(process.cwd(), 'accept-result.json')),
      stamp(join(process.cwd(), 'docs', 'kiro', 'log.md')),
    ];
    const realBefore = realStamps();
    for (const files of scenarios) {
      const dir = makeFolder(files);
      const cwd = freshCwd();
      const dirBefore = snapshot(dir);
      const cwdBefore = snapshot(cwd);

      const run = runChild(dir, cwd);
      expect(run.error).toBeUndefined();
      expect(run.output.trim().length).toBeGreaterThan(0); // the script really ran

      expect(snapshot(dir)).toEqual(dirBefore); // the log and every input unchanged, nothing added
      expect(snapshot(cwd)).toEqual(cwdBefore); // no accept-result.json (or any file) written in the cwd
      expect(existsSync(join(dir, 'accept-result.json'))).toBe(false);
    }
    expect(realStamps()).toEqual(realBefore);
  }, 90_000);

  it('the exit code of `npm run accept`\'s first runner decides: the report\'s own exit code is never non-zero (16.5, 16.13)', () => {
    // `npm run accept` is not run here. `&&` hands the shell the first runner's code when it fails
    // and the report's code when it passes, so the chain's code is the first runner's own only if
    // the report itself exits 0 whatever it finds. Every kind of run is tried.
    const scenarios: Array<[string, Record<string, string>, string[]]> = [
      ['clean run', { ...goodFiles(), 'log.md': 'postcode-answer run: postcodes=0 pairs=0\n' }, []],
      ['defect', goodFiles(), []],
      ['unreadable log', goodFiles(), ['log.md']],
      ['missing copy', goodFiles(), ['gazetteer.txt']],
      ['missing note', goodFiles(), ['gazetteer.note.json']],
      ['rejected promise', { ...goodFiles(), 'postcodes.json': 'not json at all' }, []],
    ];
    for (const [name, files, omit] of scenarios) {
      const run = runChild(makeFolder(files, omit), freshCwd());
      expect(run.error, name).toBeUndefined();
      expect(run.status, name).toBe(0);
    }

    // And the script's text has no way out with another code.
    const source = readFileSync(RUN, 'utf8');
    for (const m of source.matchAll(/process\.exit\(\s*([^)]*)\)/g)) expect(m[1].trim()).toBe('0');
    expect(source).not.toMatch(/process\.exitCode\s*=\s*(?!0\b)/);
  }, 90_000);
});

// Source hygiene for the bus-reach spec (task 15.1).
// Reads files of src/, tests/, docs/, scripts/ by walking those folders only. It never opens data/
// and never reads the keys file. A failure names a file and a line number, never the line's text.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeTimetable, writeGtfsEntries } from './timetable-writer.js';

const ROOT = process.cwd();
const SELF = 'tests/source-hygiene-bus-reach.test.ts';
const rel = (p: string) => relative(ROOT, p).replace(/\\/g, '/');

function walk(dir: string, keep: (p: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p, keep));
    else if (keep(p)) out.push(p);
  }
  return out;
}
const TEXT = /\.(ts|mjs|js|json|md|txt|csv|html|yml)$/;

// Patterns are built from parts so that this file does not hold what it looks for.
const j = (...parts: string[]) => parts.join('');
const NET_PATTERN = new RegExp(
  [
    j('\\bfet', 'ch\\b'),
    j('\\bXMLHttp', 'Request\\b'),
    j('(?:from|require\\()\\s*[\'"](?:node:)?(?:ht', 'tps?|n', 'et)[\'"]'),
    j('import\\s*\\(\\s*[\'"](?:node:)?(?:ht', 'tps?|n', 'et)[\'"]'),
  ].join('|'),
);
const FS_PATTERN = new RegExp(j('(?:from|require\\()\\s*[\'"](?:node:)?f', 's(?:/promises)?[\'"]'));
const TIMETABLE_PATH = new RegExp(j('google', '_transit|timetables[\\\\/]+rtc', 'snv'));
const NPM_RUN = new RegExp(j('npm\\s+(?:test\\b|run\\s+(?:build|test)\\b)'));

// GTFS header: a comma-separated line of which three or more whole cells are GTFS column names.
const COLUMN_NAMES = new Set(
  [
    ['stop', 'id'], ['stop', 'name'], ['stop', 'lat'], ['stop', 'lon'], ['trip', 'id'], ['route', 'id'],
    ['service', 'id'], ['arrival', 'time'], ['departure', 'time'], ['stop', 'sequence'], ['trip', 'headsign'],
    ['route', 'short', 'name'], ['route', 'long', 'name'], ['route', 'type'], ['start', 'date'], ['end', 'date'],
  ].map((p) => p.join('_')),
);
// GTFS rows: a stop time row (id, time, time, id, number) and a stop row (a latitude and longitude pair).
const STOP_TIME_ROW = /^[^,\s]+,\s?\d{1,2}:\d\d:\d\d,\s?\d{1,2}:\d\d:\d\d,[^,\s]+,\d+(?:,|$)/;
const STOP_ROW = /^[^,]*,[^,]*,[^,]*,-?\d{1,3}\.\d{4,},-?\d{1,3}\.\d{4,}(?:,|$)/;

function gtfsShaped(line: string): boolean {
  const cells = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
  if (cells.filter((c) => COLUMN_NAMES.has(c)).length >= 3) return true;
  return STOP_TIME_ROW.test(line) || STOP_ROW.test(line);
}

function scan(text: string, pattern: RegExp): number[] {
  const hits: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => { if (pattern.test(line)) hits.push(i + 1); });
  return hits;
}
/* A file runs npm only where a child-process call names the command; text in an expectation or a comment does not count. */
const CHILD_CALL = new RegExp(j('\\b(?:exec|execSync|execFile|execFileSync|spawn|spawnSync)\\s*\\(', '[^;]{0,200}'), 'g');
const NPM_ARGS = /['"]npm['"]\s*,\s*\[\s*['"](?:test|run['"]\s*,\s*['"](?:build|test))['"]/;
function scanNpmRuns(text: string): number[] {
  const blank = (m: string) => m.replace(/[^\n]/g, ' ');
  const code = text.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(^|\s)\/{2}[^\n]*/g, blank);
  const hits = new Set<number>();
  for (const m of code.matchAll(CHILD_CALL)) {
    if (NPM_RUN.test(m[0]) || NPM_ARGS.test(m[0])) hits.add(code.slice(0, m.index).split('\n').length);
  }
  return [...hits];
}
function scanGtfs(text: string): number[] {
  const hits: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => { if (gtfsShaped(line)) hits.push(i + 1); });
  return hits;
}
// The made-up headers of tests/timetable-writer.ts: the first line of each file it writes, for a made-up Timetable
// that has every optional file. Only a line whose header is exactly one of these is exempt.
const MADE_UP_HEADERS: string[] = (() => {
  const base = makeTimetable();
  const withAll = makeTimetable({
    feedVersion: 'made-up',
    calendar: { ...base.calendar, added: new Map([['SV1', new Set(['2026-01-05'])]]), removed: new Map() },
  });
  const decoder = new TextDecoder();
  return [...writeGtfsEntries(withAll).values()].map((bytes) => decoder.decode(bytes).split('\n')[0]);
})();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MADE_UP_HEADER_RE = new RegExp(`(?<![\\w,])(?:${MADE_UP_HEADERS.map(escapeRe).join('|')})(?![\\w,])`, 'g');
function scanGtfsExceptMadeUpHeaders(text: string): number[] {
  const hits: number[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (gtfsShaped(line.replace(MADE_UP_HEADER_RE, ''))) hits.push(i + 1);
  });
  return hits;
}
function scanFiles(files: string[], f: (text: string) => number[]): string[] {
  const found: string[] = [];
  for (const p of files) for (const n of f(readFileSync(p, 'utf8'))) found.push(`${rel(p)}:${n}`);
  return found;
}
function inTempFile(name: string, text: string, f: (text: string) => number[]): number[] {
  const dir = mkdtempSync(join(tmpdir(), 'bus-reach-hygiene-'));
  try {
    const p = join(dir, name);
    writeFileSync(p, text, 'utf8');
    return f(readFileSync(p, 'utf8'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('source hygiene of bus-reach', () => {
  it('bus-reach Req 1.3, 1.10: no file under `src/timetable/` or `scripts/trips.mjs` uses `fetch`, `http`, `https`, `node:net` or `XMLHttpRequest`', () => {
    const files = walk(join(ROOT, 'src', 'timetable'), (p) => /\.(ts|mjs)$/.test(p));
    expect(files.length).toBeGreaterThan(0);
    const trips = join(ROOT, 'scripts', 'trips.mjs');
    if (existsSync(trips)) files.push(trips);
    expect(scanFiles(files, (t) => scan(t, NET_PATTERN))).toEqual([]);
  });
  it('bus-reach Req 1.3, 1.10: the network check fails on made-up strings', () => {
    const planted = [
      j('const r = await fet', 'ch(u);'),
      j("import h from 'node:ht", "tps';"),
      j("import { x } from 'ht", "tp';"),
      j("import n from 'node:n", "et';"),
      j('new XMLHttp', 'Request();'),
    ];
    for (const s of planted) expect(inTempFile('a.ts', s, (t) => scan(t, NET_PATTERN))).toEqual([1]);
    expect(inTempFile('a.ts', "import { inflateRawSync } from 'node:zlib';", (t) => scan(t, NET_PATTERN))).toEqual([]);
  });

  it('bus-reach Req 12.7: no file under `src/` imports `node:fs`, and only `scripts/trips.mjs` and `tests/acceptance/bus-reach/run.mjs` name the Timetable_File\'s path', () => {
    const srcFiles = walk(join(ROOT, 'src'), (p) => /\.ts$/.test(p));
    expect(srcFiles.length).toBeGreaterThan(0);
    expect(scanFiles(srcFiles, (t) => scan(t, FS_PATTERN))).toEqual([]);

    const allowed = new Set(['scripts/trips.mjs', 'tests/acceptance/bus-reach/run.mjs']);
    const scriptsTop = existsSync(join(ROOT, 'scripts'))
      ? readdirSync(join(ROOT, 'scripts')).filter((f) => /\.mjs$/.test(f)).map((f) => join(ROOT, 'scripts', f))
      : [];
    const hooks = walk(join(ROOT, 'scripts', 'hooks'), (p) => TEXT.test(p));
    const acceptance = walk(join(ROOT, 'tests', 'acceptance', 'bus-reach'), (p) => TEXT.test(p));
    const files = [...srcFiles, ...scriptsTop, ...hooks, ...acceptance].filter((p) => !allowed.has(rel(p)));
    expect(scanFiles(files, (t) => scan(t, TIMETABLE_PATH))).toEqual([]);
  });
  it('bus-reach Req 12.7: the file and path checks fail on made-up strings', () => {
    expect(inTempFile('a.ts', j("import { readFileSync } from 'node:f", "s';"), (t) => scan(t, FS_PATTERN))).toEqual([1]);
    expect(inTempFile('a.ts', j("const fs = require('f", "s');"), (t) => scan(t, FS_PATTERN))).toEqual([1]);
    expect(inTempFile('a.ts', "import { inflateRawSync } from 'node:zlib';", (t) => scan(t, FS_PATTERN))).toEqual([]);
    expect(inTempFile('a.ts', j('const p = "data/timetables/rtc', 'snv/x.zip";'), (t) => scan(t, TIMETABLE_PATH))).toEqual([1]);
    expect(inTempFile('a.ts', j('const p = "google', '_transit.zip";'), (t) => scan(t, TIMETABLE_PATH))).toEqual([1]);
  });

  it('bus-reach Req 12.8: no `*.test.ts` file other than this one names the Timetable_File\'s path or runs `npm test` or `npm run build`, except the one build already in `tests/page-build.test.ts`', () => {
    const files = walk(join(ROOT, 'tests'), (p) => /\.test\.ts$/.test(p)).filter((p) => rel(p) !== SELF);
    expect(files.length).toBeGreaterThan(0);
    // tests/page-build.test.ts is exempt from the path rule: its regex and planted string test that the path never reaches the built page.
    // tests/checks-workflow.test.ts is exempt from the path rule: its line 18 is a guard regex that forbids the timetable's name in checks.yml (Req 12.6).
    const pathFiles = files.filter((p) => rel(p) !== 'tests/page-build.test.ts' && rel(p) !== 'tests/checks-workflow.test.ts');
    expect(scanFiles(pathFiles, (t) => scan(t, TIMETABLE_PATH))).toEqual([]);
    // tests/acceptance/account-join/wiring.test.ts is exempt from the npm check: its line 4 is a comment in a locked folder that names npm test and runs nothing.
    const npmFiles = files.filter((p) => rel(p) !== 'tests/acceptance/account-join/wiring.test.ts');
    const npmHits = scanFiles(npmFiles, scanNpmRuns).filter((h) => !h.startsWith('tests/page-build.test.ts:'));
    expect(npmHits).toEqual([]);
    // The one build already there: it must not have grown into more than one build line.
    const build = join(ROOT, 'tests', 'page-build.test.ts');
    if (existsSync(build)) expect(scanNpmRuns(readFileSync(build, 'utf8')).length).toBeLessThanOrEqual(1);
  });
  it('bus-reach Req 12.8: the npm and path checks fail on made-up strings', () => {
    expect(inTempFile('a.test.ts', j('execSync("npm ', 'test");'), scanNpmRuns)).toEqual([1]);
    expect(inTempFile('a.test.ts', j('execSync("npm run ', 'build");'), scanNpmRuns)).toEqual([1]);
    expect(inTempFile('a.test.ts', 'const note = "npm run check";', scanNpmRuns)).toEqual([]);
    expect(inTempFile('a.test.ts', j('const p = "x/google', '_transit.zip";'), (t) => scan(t, TIMETABLE_PATH))).toEqual([1]);
  });

  it('bus-reach Req 12.8: a made-up file that runs npm test through execSync fails the check', () => {
    const src = j('import { execSync } from "node:child_process";\nexecSync("npm ', 'test");');
    expect(inTempFile('b.test.ts', src, scanNpmRuns)).toEqual([2]);
  });
  it('bus-reach Req 12.8: a made-up file with the npm text only, in an expectation and a comment, passes the check', () => {
    const src = j('expect(runs).toContain("npm ', 'test");\n/* npm run ', 'build */');
    expect(inTempFile('b.test.ts', src, scanNpmRuns)).toEqual([]);
  });

  it('bus-reach Req 12.9, 1.6, 12.1: the committed files of `src/`, `tests/` and `docs/` hold no line in the shape of a GTFS file\'s header or row', () => {
    const files = [
      ...walk(join(ROOT, 'src'), (p) => TEXT.test(p)),
      ...walk(join(ROOT, 'tests'), (p) => TEXT.test(p)),
      ...walk(join(ROOT, 'docs'), (p) => TEXT.test(p)),
    ];
    expect(files.length).toBeGreaterThan(0);
    expect(scanFiles(files, scanGtfsExceptMadeUpHeaders)).toEqual([]);
  });
  it('bus-reach Req 12.9, 1.6, 12.1: only the made-up headers of `tests/timetable-writer.ts` are exempt; any other header of that shape still fails', () => {
    expect(MADE_UP_HEADERS.length).toBeGreaterThan(0);
    for (const h of MADE_UP_HEADERS) {
      expect(inTempFile('a.md', `${h}\n`, scanGtfsExceptMadeUpHeaders)).toEqual([]);
      expect(inTempFile('a.md', `see \`${h}\` here\n`, scanGtfsExceptMadeUpHeaders)).toEqual([]);
      if (gtfsShaped(h)) expect(inTempFile('a.md', `${h},extra_col\n`, scanGtfsExceptMadeUpHeaders)).toEqual([1]);
    }
    const other = ['stop', 'id'].join('_') + ',' + ['stop', 'name'].join('_') + ',' + ['stop', 'lat'].join('_') + ',' + ['stop', 'desc'].join('_');
    expect(inTempFile('a.md', `${other}\n`, scanGtfsExceptMadeUpHeaders)).toEqual([1]);
    const other2 = ['route', 'id'].join('_') + ',' + ['service', 'id'].join('_') + ',' + ['trip', 'id'].join('_');
    expect(inTempFile('a.md', `${other2}\n`, scanGtfsExceptMadeUpHeaders)).toEqual([1]);
    expect(inTempFile('a.md', `${MADE_UP_HEADERS[0]}\n${other2}\n`, scanGtfsExceptMadeUpHeaders)).toEqual([2]);
  });
  it('bus-reach Req 12.9, 1.6, 12.1: the GTFS shape check fails on a made-up header and made-up rows in a temp file', () => {
    const header = ['trip', 'id'].join('_') + ',' + ['arrival', 'time'].join('_') + ',' + ['departure', 'time'].join('_') + ',' + ['stop', 'id'].join('_') + ',' + ['stop', 'sequence'].join('_');
    const timeRow = 'zz9,07:15:00,07:15:30,qq4,3';
    const stopRow = 'qq4,Made Up Stop,Nowhere,12.34567,-98.76543';
    expect(inTempFile('stop_times.txt', `${header}\n${timeRow}\n`, scanGtfs)).toEqual([1, 2]);
    expect(inTempFile('stops.txt', `plain line\n${stopRow}\n`, scanGtfs)).toEqual([2]);
    expect(inTempFile('notes.md', 'A sentence, with commas, and a time 07:15:00 in it.\n', scanGtfs)).toEqual([]);
  });
});

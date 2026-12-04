// Task 11.3 (spec: plain-screen). Property tests of scripts/dev-server.mjs.
// Feature: plain-screen, Property 14: The Dev_Server never serves a file outside its whitelist,
// for any way of writing a forbidden path. Validates: Requirements 13.3, 13.5.
//
// Every test runs on a made-up root under the system's temporary folder (never the repository's
// data/, never a real keys file). The server gets a counting readFile stand-in. Requests go to
// 127.0.0.1 only. Most cases call resolveServedPath directly; a smaller number go over HTTP.
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import * as fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, resolveServedPath } from '../scripts/dev-server.mjs';

const ROOT_FILES = [
  'index.html',
  'dist/page/dom.js',
  'data/cache/made-up-copy.json',
  'data/accounts/accounts.csv',
  'data/accounts/trade-names.csv',
  'data/accounts/low-cost-rule.txt',
  'data/accounts/keys.csv',
  'data/accounts/other-made-up.csv',
  'data/timetables/made-up-stop.txt',
];
const THREE = ['accounts.csv', 'trade-names.csv', 'low-cost-rule.txt'];

// Target names under data/accounts/: the keys file, near-misses of the three, other names.
const TARGETS = [
  'keys.csv',
  'keys.csv.bak',
  'keys',
  'low-cost-rule.txt.bak',
  'low-cost-rule.tx',
  'low-cost-rule',
  'low-cost-rules.txt',
  'accounts.csv.old',
  'accounts.csv2',
  'trade-names.csv~',
  'trade-names',
  'other-made-up.csv',
  'readme.txt',
];

const ENC = (s: string, picks: boolean[]): string =>
  [...s].map((c, i) => (picks[i % picks.length] ? '%' + c.charCodeAt(0).toString(16).padStart(2, '0') : c)).join('');
const CASE = (s: string, picks: boolean[]): string =>
  [...s].map((c, i) => (picks[i % picks.length] ? c.toUpperCase() : c)).join('');

const TRAILERS = ['/', '.', ' ', '%00', '%20', '\\', '/.', '/..', '?x=1', '#frag', ';', '::$DATA', '%2e', '//'];
const TRAVERSE_FROM = ['/dist', '/data/cache', '/data/accounts', '/data/derived', '/dist/page', '/data', ''];

const bools = fc.array(fc.boolean(), { minLength: 1, maxLength: 12 });
const mutation = fc.oneof(
  fc.record({ k: fc.constant('enc' as const), picks: bools }),
  fc.record({ k: fc.constant('dbl' as const) }),
  fc.record({ k: fc.constant('back' as const) }),
  fc.record({ k: fc.constant('case' as const), picks: bools }),
  fc.record({ k: fc.constant('trail' as const), t: fc.constantFrom(...TRAILERS) }),
  fc.record({ k: fc.constant('lead' as const), n: fc.integer({ min: 1, max: 3 }) }),
);
type Mut = typeof mutation extends fc.Arbitrary<infer T> ? T : never;

function apply(text: string, m: Mut): string {
  switch (m.k) {
    case 'enc': return ENC(text, m.picks);
    case 'dbl': return text.replace(/%/g, '%25').replace(/\//g, '%252f').replace(/\./g, '%252e');
    case 'back': return text.replace(/\//g, '\\');
    case 'case': return CASE(text, m.picks);
    case 'trail': return text + m.t;
    case 'lead': return '/'.repeat(m.n) + text;
  }
}

// A path aimed at data/accounts/<target>: a start folder, a climb that comes back down, the
// target, then a chain of mutations.
const forbiddenPath = fc
  .record({
    from: fc.constantFrom(...TRAVERSE_FROM),
    ups: fc.integer({ min: 0, max: 5 }),
    dotForm: fc.constantFrom('..', '%2e%2e', '%2E%2E', '.%2e', '%252e%252e', '..%2f', '..\\'),
    target: fc.constantFrom(...TARGETS),
    direct: fc.boolean(),
    muts: fc.array(mutation, { minLength: 0, maxLength: 4 }),
  })
  .map(({ from, ups, dotForm, target, direct, muts }) => {
    let p = direct ? `/data/accounts/${target}` : from + '/' + Array(ups).fill(dotForm).join('/') + `/data/accounts/${target}`;
    if (!direct && ups === 0) p = from + `/data/accounts/${target}`;
    for (const m of muts) p = apply(p, m);
    return p;
  });

// The oracle: a refused path, or a file that is whitelisted. Never keys.csv, never another file
// of data/accounts/, never anything outside the root.
function violation(result: string | null, root: string): string | null {
  if (result === null) return null;
  const abs = resolve(result);
  const lower = abs.toLowerCase();
  const rootLower = resolve(root).toLowerCase() + sep;
  if (!lower.startsWith(rootLower)) return `outside root: ${abs}`;
  const rel = lower.slice(rootLower.length).split(sep).join('/');
  if (rel === 'index.html') return null;
  if (rel.startsWith('dist/') || rel.startsWith('data/cache/')) {
    return rel.split('/').some((s) => s === '..' || s === '.' || s === '') ? `odd segment: ${rel}` : null;
  }
  if (THREE.some((n) => rel === `data/accounts/${n}`)) return null;
  return `not whitelisted: ${rel}`;
}

let base = '';
let root = '';
let server: http.Server;
let port = 0;
const reads: string[] = [];

beforeAll(async () => {
  base = mkdtempSync(join(tmpdir(), 'dev-server-prop-'));
  root = join(base, 'root');
  for (const rel of ROOT_FILES) {
    const full = join(root, ...rel.split('/'));
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, `made-up ${rel} 9c1d`);
  }
  writeFileSync(join(base, 'outside.txt'), 'made-up outside 9c1d');
  server = createServer(root, {
    port: 0,
    readFile: async (p: string) => {
      reads.push(String(p));
      return readFile(p);
    },
  });
  if (!server.listening) await new Promise<void>((done) => server.once('listening', () => done()));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((done) => server.close(() => done()));
  rmSync(base, { recursive: true, force: true });
});

function get(rawPath: string): Promise<{ status: number; body: string }> {
  return new Promise((done, fail) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method: 'GET' }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => done({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', fail);
    req.end();
  });
}

describe('scripts/dev-server.mjs, path mutations', () => {
  it('Req 13.5: no way of writing a path aimed at keys.csv or another data/accounts/ file resolves to anything outside the whitelist', () => {
    fc.assert(
      fc.property(forbiddenPath, (path) => {
        expect(violation(resolveServedPath(path, root), root), path).toBeNull();
      }),
      { numRuns: 1000 },
    );
  });

  it('Req 13.5: a path to the keys file, in any letter case, with any traversal or encoding, is refused', () => {
    const keysPath = fc
      .record({
        pre: fc.constantFrom('/data/accounts/', '/data/cache/../accounts/', '/dist/../data/accounts/', '/data/accounts/./'),
        name: fc.constantFrom('keys.csv', 'KEYS.CSV', 'Keys.Csv'),
        muts: fc.array(mutation, { minLength: 0, maxLength: 3 }),
      })
      .map(({ pre, name, muts }) => muts.reduce(apply, pre + name));
    fc.assert(
      fc.property(keysPath, (path) => {
        const result = resolveServedPath(path, root);
        if (result !== null) {
          expect(result.toLowerCase().endsWith('keys.csv'), path).toBe(false);
        }
        expect(violation(result, root), path).toBeNull();
      }),
      { numRuns: 500 },
    );
  });

  it('Req 13.3, 13.5: a path that climbs above the root is refused, however it is written', () => {
    const climb = fc
      .record({
        start: fc.constantFrom('/dist/', '/data/cache/', '/'),
        ups: fc.integer({ min: 2, max: 8 }),
        dot: fc.constantFrom('..', '%2e%2e', '%2E%2e', '..\\', '%252e%252e'),
        muts: fc.array(fc.oneof(
          fc.record({ k: fc.constant('case' as const), picks: bools }),
          fc.record({ k: fc.constant('back' as const) }),
        ), { maxLength: 2 }),
      })
      .map(({ start, ups, dot, muts }) =>
        muts.reduce<string>((p, m) => apply(p, m as Mut), start + Array(ups).fill(dot).join('/') + '/outside.txt'));
    fc.assert(
      fc.property(climb, (path) => {
        expect(violation(resolveServedPath(path, root), root), path).toBeNull();
      }),
      { numRuns: 200 },
    );
  });

  it('Req 13.3: the three exact whitelisted paths resolve to their files, whatever their letter case', () => {
    fc.assert(
      fc.property(fc.constantFrom(...THREE), bools, (name, picks) => {
        const exact = resolveServedPath(`/data/accounts/${name}`, root);
        expect(exact).toBe(resolve(root, 'data', 'accounts', name));
        const cased = resolveServedPath(CASE(`/data/accounts/${name}`, picks), root);
        expect(cased).toBe(resolve(root, 'data', 'accounts', name));
      }),
      { numRuns: 100 },
    );
  });

  it('Req 13.5: over HTTP, a mutated path to a forbidden file answers no forbidden content and hands no forbidden file to readFile', async () => {
    const httpSafe = forbiddenPath.filter((p) => /^[\x21-\x7e]+$/.test(p));
    await fc.assert(
      fc.asyncProperty(httpSafe, async (path) => {
        const before = reads.length;
        const res = await get(path);
        expect(res.body, path).not.toContain('made-up data/accounts/keys.csv');
        expect(res.body, path).not.toContain('made-up data/accounts/other-made-up.csv');
        expect(res.body, path).not.toContain('made-up outside');
        for (const read of reads.slice(before)) {
          expect(violation(read, root), `${path} read ${read}`).toBeNull();
        }
      }),
      { numRuns: 100 },
    );
  }, 60000);
});

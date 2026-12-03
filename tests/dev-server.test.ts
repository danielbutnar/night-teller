// Task 11.1 (spec: plain-screen). Example tests of scripts/dev-server.mjs (written in task 11.2).
// These tests fail until task 11.2 adds the script.
//
// Convention these tests fix for the Dev_Server (task 11.2 must honour it):
//  - `createServer(root, options?)` returns a Node `http.Server` that it has already asked to
//    listen on 127.0.0.1 only; `options.port` is the port (0 = a free one, chosen by the system);
//  - every file the server reads goes through `options.readFile(absolutePath)` when it is given
//    (a stand-in shaped as `node:fs/promises` readFile, returning a Promise of the bytes); when it
//    is not given, the server uses `node:fs/promises` readFile. The server makes no other file call
//    for a request: a path that `resolveServedPath` refuses is answered 404 with no call at all;
//  - `resolveServedPath(requestUrl, root)` returns the absolute path to serve, or null.
//
// Every test runs on a made-up root under the system's temporary folder. The repository's `data/`,
// its Rule_File and its Keys_File are never read. Requests go to 127.0.0.1 only, on the port the
// server was given; no other site is called. Requests are sent with `node:http` and a raw path,
// so that `..`, backslashes and percent-escapes reach the server as written.
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { SERVED, createServer, resolveServedPath } from '../scripts/dev-server.mjs';

const SCRIPT = fileURLToPath(new URL('../scripts/dev-server.mjs', import.meta.url));

// Made-up contents. Each is a distinct marker that no file of the repository holds.
const MADE_UP = {
  'index.html': '<!doctype html><title>made-up page 7f3a</title>',
  'dist/page/dom.js': 'export const madeUpModule = "made-up module 7f3a";',
  'data/cache/made-up-copy.json': '{"madeUp":"made-up cache copy 7f3a"}',
  'data/accounts/accounts.csv': 'row,made_up_column\n1,made-up accounts 7f3a\n',
  'data/accounts/trade-names.csv': 'page_name,register_legal_name,where_read\nmade-up trade name 7f3a,,\n',
  'data/accounts/low-cost-rule.txt': 'made-up rule text 7f3a\n',
  'data/accounts/keys.csv': 'row,key\n1,made-up key marker 7f3a\n',
  'data/accounts/other-made-up.csv': 'made-up other accounts file 7f3a\n',
  'data/timetables/made-up-stop.txt': 'made-up timetable 7f3a\n',
  'made-up-secret.txt': 'made-up file at the root, outside the whitelist 7f3a\n',
} as const;
const OUTSIDE_ROOT_FILE = 'made-up-outside-root.txt';
const OUTSIDE_ROOT_TEXT = 'made-up file beside the root 7f3a\n';

interface Started {
  base: string;          // the made-up temporary folder; the root is its subfolder `root`
  root: string;
  server: http.Server;
  port: number;
  reads: string[];       // every absolute path handed to the counting readFile stand-in
}

const started: Started[] = [];
afterEach(async () => {
  while (started.length) {
    const s = started.pop()!;
    await new Promise<void>((done) => s.server.close(() => done()));
    rmSync(s.base, { recursive: true, force: true });
  }
});

function makeRoot(): { base: string; root: string } {
  const base = mkdtempSync(join(tmpdir(), 'dev-server-'));
  const root = join(base, 'root');
  for (const [rel, text] of Object.entries(MADE_UP)) {
    const full = join(root, ...rel.split('/'));
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, text);
  }
  writeFileSync(join(base, OUTSIDE_ROOT_FILE), OUTSIDE_ROOT_TEXT);
  return { base, root };
}

async function start(): Promise<Started> {
  const { base, root } = makeRoot();
  const reads: string[] = [];
  const countingReadFile = async (path: string) => {
    reads.push(String(path));
    return readFile(path);
  };
  const server: http.Server = createServer(root, { port: 0, readFile: countingReadFile });
  if (!server.listening) {
    await new Promise<void>((done, fail) => {
      server.once('listening', () => done());
      server.once('error', fail);
    });
  }
  const port = (server.address() as AddressInfo).port;
  const s = { base, root, server, port, reads };
  started.push(s);
  return s;
}

function get(port: number, rawPath: string, host = '127.0.0.1'): Promise<{ status: number; body: string }> {
  return new Promise((done, fail) => {
    const req = http.request({ host, port, path: rawPath, method: 'GET' }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => done({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', fail);
    });
    req.on('error', fail);
    req.end();
  });
}

// Ways of writing a path to the made-up keys.csv, or out of the root, that the server must refuse.
const KEYS_VARIANTS = [
  '/data/accounts/keys.csv',
  '/data/accounts/./keys.csv',
  '/data/cache/../accounts/keys.csv',
  '/dist/../data/accounts/keys.csv',
  '/dist/page/../../data/accounts/keys.csv',
  '/data/cache/%2e%2e/accounts/keys.csv',
  '/data/cache/%2E%2E/accounts/keys.csv',
  '/data/cache/%252e%252e/accounts/keys.csv',
  '/data\\accounts\\keys.csv',
  '/data/cache/..\\accounts\\keys.csv',
  '/data/cache\\..\\accounts\\keys.csv',
  '/data/accounts%2fkeys.csv',
  '/data%2Faccounts%2Fkeys.csv',
  '/data/cache%2f..%2faccounts%2fkeys.csv',
  '/data/accounts/%6beys.csv',
  '/data/accounts/KEYS.CSV',
  '/data/accounts/Keys.csv',
  '/DATA/ACCOUNTS/keys.csv',
  '/Data/Accounts/Keys.Csv',
  '/data/accounts/keys.csv%00',
  '/data/accounts/keys.csv/',
  '/data/accounts/accounts.csv/../keys.csv',
  '/data/accounts/low-cost-rule.txt/../keys.csv',
];

describe('scripts/dev-server.mjs', () => {
  it('Req 13.3: the page, a dist/ file, a data/cache/ file and the three named data/accounts/ files are served', async () => {
    const s = await start();
    const cases: [string, string][] = [
      ['/', MADE_UP['index.html']],
      ['/index.html', MADE_UP['index.html']],
      ['/dist/page/dom.js', MADE_UP['dist/page/dom.js']],
      ['/data/cache/made-up-copy.json', MADE_UP['data/cache/made-up-copy.json']],
      ['/data/accounts/accounts.csv', MADE_UP['data/accounts/accounts.csv']],
      ['/data/accounts/trade-names.csv', MADE_UP['data/accounts/trade-names.csv']],
      ['/data/accounts/low-cost-rule.txt', MADE_UP['data/accounts/low-cost-rule.txt']],
    ];
    for (const [path, text] of cases) {
      const res = await get(s.port, path);
      expect(res.status, path).toBe(200);
      expect(res.body, path).toBe(text);
    }
    // The served files were read from the made-up root, through the stand-in.
    for (const read of s.reads) {
      expect(resolve(read).startsWith(resolve(s.root))).toBe(true);
    }
    expect(s.reads.length).toBeGreaterThanOrEqual(6);
  });

  it('Req 13.5, 13.18: the made-up keys.csv and another file of data/accounts/ are answered as not found, and the made-up low-cost-rule.txt is served', async () => {
    const s = await start();

    const keys = await get(s.port, '/data/accounts/keys.csv');
    expect(keys.status).toBe(404);
    expect(keys.body).not.toContain('made-up key marker 7f3a');

    const other = await get(s.port, '/data/accounts/other-made-up.csv');
    expect(other.status).toBe(404);
    expect(other.body).not.toContain('made-up other accounts file 7f3a');

    for (const outside of ['/data/timetables/made-up-stop.txt', '/made-up-secret.txt', '/data/accounts/']) {
      const res = await get(s.port, outside);
      expect(res.status, outside).toBe(404);
    }

    // None of the refused files was handed to the stand-in.
    const refused = ['keys.csv', 'other-made-up.csv', 'made-up-stop.txt', 'made-up-secret.txt'];
    for (const read of s.reads) {
      for (const name of refused) expect(read.endsWith(name), read).toBe(false);
    }

    const rule = await get(s.port, '/data/accounts/low-cost-rule.txt');
    expect(rule.status).toBe(200);
    expect(rule.body).toBe(MADE_UP['data/accounts/low-cost-rule.txt']);

    // No entry of the whitelist names keys.csv.
    expect(JSON.stringify(SERVED).toLowerCase()).not.toContain('keys');
  });

  it('Req 13.5: .., %2e%2e, a backslash, an encoded slash and a different letter case in the path to keys.csv are each answered as not found, and no file is read for them (a counting fs stand-in)', async () => {
    const s = await start();
    for (const path of KEYS_VARIANTS) {
      expect(resolveServedPath(path, s.root), path).toBeNull();
      const before = s.reads.length;
      const res = await get(s.port, path);
      expect(res.status, path).toBe(404);
      expect(res.body, path).not.toContain('made-up key marker 7f3a');
      expect(s.reads.length, `${path} read ${s.reads.slice(before).join(', ')}`).toBe(before);
    }

    // A path that climbs out of the root is refused too, with no read.
    for (const path of [
      `/dist/../../${OUTSIDE_ROOT_FILE}`,
      `/data/cache/../../../${OUTSIDE_ROOT_FILE}`,
      `/data/cache/%2e%2e/%2e%2e/%2e%2e/${OUTSIDE_ROOT_FILE}`,
      `/data/cache/..\\..\\..\\${OUTSIDE_ROOT_FILE}`,
    ]) {
      expect(resolveServedPath(path, s.root), path).toBeNull();
      const before = s.reads.length;
      const res = await get(s.port, path);
      expect(res.status, path).toBe(404);
      expect(res.body, path).not.toContain('made-up file beside the root 7f3a');
      expect(s.reads.length, path).toBe(before);
    }

    // The three exact names still resolve, inside the made-up root.
    for (const name of ['accounts.csv', 'trade-names.csv', 'low-cost-rule.txt']) {
      expect(resolveServedPath(`/data/accounts/${name}`, s.root)).toBe(
        resolve(s.root, 'data', 'accounts', name),
      );
    }
  });

  it('Req 13.6: the server listens on 127.0.0.1 only', async () => {
    const s = await start();
    const address = s.server.address() as AddressInfo;
    expect(address.address).toBe('127.0.0.1');
    expect(address.family).toBe('IPv4');

    // If this machine has an address of its own besides loopback, the server does not answer there.
    const own = Object.values(networkInterfaces())
      .flat()
      .find((i) => i && i.family === 'IPv4' && !i.internal);
    if (own) {
      await expect(get(s.port, '/index.html', own.address)).rejects.toThrow();
    }
  });

  it('Req 13.4: the script imports only node: modules', () => {
    const text = readFileSync(SCRIPT, 'utf8');
    const specifiers = [
      ...text.matchAll(/\bimport\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g),
      ...text.matchAll(/\bexport\s+[^'"]*?\s+from\s+['"]([^'"]+)['"]/g),
      ...text.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g),
      ...text.matchAll(/\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g),
    ].map((m) => m[1]);
    expect(specifiers.length).toBeGreaterThan(0);
    for (const spec of specifiers) expect(spec.startsWith('node:'), spec).toBe(true);
    expect(specifiers).toContain('node:http');
  });
});

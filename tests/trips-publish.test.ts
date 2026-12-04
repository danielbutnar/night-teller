// Task 11.1 (spec: bus-reach). The served-file part: the Dev_Server serves the Trips_File and
// nothing else under /data/derived/. No file of data/derived/ is read: the root is made up and
// the server gets a counting readFile stand-in that touches no disk.
import { readFileSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SERVED, createServer, resolveServedPath } from '../scripts/dev-server.mjs';

const ROOT = resolve('made-up-root-for-trips-publish');
const TRIPS_URL = '/data/derived/trips.json';
const TRIPS_FILE = 'data/derived/trips.json';

type Entry = { urlPath?: string; filePath?: string; prefix?: string; root?: string };

const reads: string[] = [];
let server: http.Server;
let port = 0;

beforeAll(async () => {
  server = createServer(ROOT, {
    port: 0,
    readFile: async (p: string) => {
      reads.push(String(p));
      return Buffer.from('made-up');
    },
  });
  if (!server.listening) await new Promise<void>((done) => server.once('listening', () => done()));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise<void>((done) => server.close(() => done()));
});

function get(rawPath: string): Promise<number> {
  return new Promise((done, fail) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method: 'GET' }, (res) => {
      res.resume();
      res.on('end', () => done(res.statusCode ?? 0));
    });
    req.on('error', fail);
    req.end();
  });
}

describe('scripts/dev-server.mjs, the Trips_File', () => {
  it('bus-reach Req 14.1, 14.7: `SERVED` holds exactly one entry for `/data/derived/trips.json`, whose file is `data/derived/trips.json`', () => {
    const entries = (SERVED as Entry[]).filter(
      (e) => (e.urlPath ?? e.prefix ?? '').toLowerCase().startsWith('/data/derived'),
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].urlPath).toBe(TRIPS_URL);
    expect(entries[0].filePath).toBe(TRIPS_FILE);
  });

  it('bus-reach Req 14.2, 14.7: the Trips_File path is served, and another file under `/data/derived/`, a path that climbs out of it, a path that differs only by encoded characters, and the folder path itself are not served and make no file call', async () => {
    expect(resolveServedPath(TRIPS_URL, ROOT)).toBe(resolve(ROOT, 'data', 'derived', 'trips.json'));
    expect(await get(TRIPS_URL)).toBe(200);
    expect(reads).toEqual([resolve(ROOT, 'data', 'derived', 'trips.json')]);

    const refused = [
      '/data/derived/other.json',
      '/data/derived/trips.json.bak',
      '/data/derived/sub/trips.json',
      '/data/derived/../accounts/keys.csv',
      '/data/derived/../../package.json',
      '/data/derived/trips.json/../../../package.json',
      '/data/derived/trips%2ejson',
      '/data/derived/trips%2Ejson',
      '/data/derived/%74rips.json',
      '/data/derived%2Ftrips.json',
      '/data/derived/trips%2ejson.bak',
      '/data/derived/%6fther.json',
      '/data/derived%2ftrips.json.bak',
      '/data/derived/%2e%2e/accounts/keys.csv',
      '/data/derived',
      '/data/derived/',
    ];
    const before = reads.length;
    for (const path of refused) {
      expect(resolveServedPath(path, ROOT), path).toBeNull();
      expect(await get(path), path).toBe(404);
    }
    expect(reads.length).toBe(before);
  });

  it('bus-reach Req 7.14, 12.1: `/data/timetables/x` is not served', async () => {
    const before = reads.length;
    expect(resolveServedPath('/data/timetables/x', ROOT)).toBeNull();
    expect(await get('/data/timetables/x')).toBe(404);
    expect(reads.length).toBe(before);
  });
});

// Task 16.3 (spec: bus-reach). The workflow part: .github/workflows/pages.yml is read as text and
// never run. No file of data/derived/ is read.
const PAGES = '.github/workflows/pages.yml';
const SRC = 'data/derived/trips.json';
const DEST = '_site/data/derived/trips.json';

function stepBody(text: string, name: string): string[] {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /^\s*- name:/.test(l) && l.includes(name));
  if (start < 0) return [];
  const indent = lines[start].search(/\S/);
  const body: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim() !== '' && l.search(/\S/) <= indent && /^\s*- /.test(l)) break;
    body.push(l);
  }
  return body;
}

const commandLines = (body: string[]) => body.filter((l) => l.trim() !== '' && !l.trim().startsWith('#'));
const existsTest = /(\[\s+-[efs]\s+["']?data\/derived\/trips\.json["']?\s+\]|test\s+-[efs]\s+["']?data\/derived\/trips\.json["']?)/;

describe('.github/workflows/pages.yml, the Trips_File', () => {
  const text = readFileSync(PAGES, 'utf8');

  it('bus-reach Req 14.3, 14.4, 14.8: a step copies `data/derived/trips.json` to `_site/data/derived/trips.json` only when that file exists', () => {
    const body = commandLines(stepBody(text, 'Assemble the site folder'));
    expect(body.length, 'step "Assemble the site folder" not found').toBeGreaterThan(0);
    const copies = body
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => /\bcp\b/.test(l) && l.includes(SRC) && l.includes(DEST));
    expect(copies.length, 'no cp of the Trips_File to the Site_Folder').toBeGreaterThan(0);
    for (const { l, i } of copies) {
      let guarded = existsTest.test(l) && l.includes('&&');
      if (!guarded) {
        for (let j = i - 1; j >= 0; j--) {
          if (/^\s*fi\b/.test(body[j])) break;
          if (/^\s*if\b/.test(body[j])) {
            guarded = existsTest.test(body[j]);
            break;
          }
        }
      }
      expect(guarded, `unguarded copy: ${l.trim()}`).toBe(true);
    }
  });

  it('bus-reach Req 14.5, 14.8: no command copies the whole of `data/derived/`', () => {
    const body = commandLines(stepBody(text, 'Assemble the site folder'));
    expect(body.length, 'step "Assemble the site folder" not found').toBeGreaterThan(0);
    for (const l of body) {
      if (!/\b(cp|rsync|mv|ln|tar|zip|install)\b/.test(l)) continue;
      const tokens = l.trim().split(/\s+/).map((t) => t.replace(/^["']|["']$/g, ''));
      for (const t of tokens) {
        if (t.includes('data/derived')) {
          expect(/^(\.\/)?(_site\/)?data\/derived\/trips\.json$/.test(t), `whole-folder reference: ${l.trim()}`).toBe(true);
        }
        // a copy of a parent of data/derived/ takes the folder with it
        expect(/^(\.\/)?(data\/?|data\/\*|\.\/?|\*)$/.test(t), `parent folder copied: ${l.trim()}`).toBe(false);
      }
    }
  });

  it('bus-reach Req 14.6, 14.8: the check of the Site_Folder fails on any file under `_site/data/derived/` other than `trips.json` and names the files found', () => {
    const body = commandLines(stepBody(text, 'Check the site folder'));
    expect(body.length, 'step "Check the site folder" not found').toBeGreaterThan(0);
    const joined = body.join('\n');
    const findIdx = body.findIndex((l) => /\bfind\b/.test(l) && l.includes('_site/data/derived'));
    expect(findIdx, 'no find over _site/data/derived').toBeGreaterThanOrEqual(0);
    expect(/-type f/.test(body[findIdx])).toBe(true);
    expect(joined).toMatch(/trips\.json/);
    const echoIdx = body.findIndex(
      (l, i) => i > findIdx && /echo/.test(l) && l.includes('data/derived') && /\$\{?\w+/.test(l) && l.includes('>&2'),
    );
    expect(echoIdx, 'no message on stderr that names the files found').toBeGreaterThan(findIdx);
    expect(body.slice(echoIdx + 1, echoIdx + 3).some((l) => /exit 1/.test(l))).toBe(true);
  });
});

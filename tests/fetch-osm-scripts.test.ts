import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import * as fsp from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEMONSTRATION_POSTCODES,
  FILE_DIR,
  OVERPASS_URL,
  TRIPS_FILE_ABSENT_MESSAGE,
  postcodesFromArgs,
  realInputs,
  runKind,
  saveBoth,
} from '../scripts/osm-fetch.mjs';

// Made-up `fetchFn`, made-up service answers and a temporary folder inside node_modules, which git ignores.
// No network and no run of any script's `main`.

const CENTRE = { lat: 36.1, lon: -115.2 };
const NOW = new Date('2026-12-05T10:15:00.000Z');
const SQUARE = [{ lat: 36.1, lon: -115.2 }, { lat: 36.1, lon: -115.199 }, { lat: 36.101, lon: -115.199 }, { lat: 36.1, lon: -115.2 }];

const answerFor = (kind: string) => ({
  elements: [{ type: 'way', id: 1, tags: kind === 'streets' ? { highway: 'primary', name: 'Made Up Avenue' } : { building: 'yes' }, geometry: SQUARE }],
});

let root = '';

beforeEach(() => {
  mkdirSync(join(process.cwd(), 'node_modules'), { recursive: true });
  root = mkdtempSync(join(process.cwd(), 'node_modules', '.osm-test-'));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const deps = (fetchFn: unknown, extra: Record<string, unknown> = {}) => ({
  fetchFn,
  now: NOW,
  root,
  loadInputs: async () => ({ centre: CENTRE, points: [] }),
  ...extra,
});

function allFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true }).map(String).sort();
}

describe('the requests of the scripts', () => {
  it('Req 18.3: four requests in all, one for each file, one after the other, with at most one in flight', async () => {
    let inFlight = 0;
    let most = 0;
    const urls: string[] = [];
    const queries: string[] = [];
    const fetchFn = async (url: string, init: { body: string }) => {
      inFlight++;
      most = Math.max(most, inFlight);
      urls.push(url);
      queries.push(decodeURIComponent(init.body));
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      const kind = init.body.includes('building') ? 'buildings' : 'streets';
      return { status: 200, json: async () => answerFor(kind) };
    };
    await runKind('streets', [...DEMONSTRATION_POSTCODES], deps(fetchFn));
    await runKind('buildings', [...DEMONSTRATION_POSTCODES], deps(fetchFn));
    expect(urls).toHaveLength(4);
    expect(new Set(urls)).toEqual(new Set([OVERPASS_URL]));
    expect(most).toBe(1);
    // one request for each file: two of streets, two of buildings
    expect(queries.filter((q) => q.includes('"highway"'))).toHaveLength(2);
    expect(queries.filter((q) => q.includes('way["building"]'))).toHaveLength(2);
    expect(allFiles(root)).toEqual([
      'data',
      join('data', 'buildings'),
      join('data', 'buildings', 'buildings-89115.json'),
      join('data', 'buildings', 'buildings-89115.note.json'),
      join('data', 'buildings', 'buildings-89169.json'),
      join('data', 'buildings', 'buildings-89169.note.json'),
      join('data', 'streets'),
      join('data', 'streets', 'streets-89115.json'),
      join('data', 'streets', 'streets-89115.note.json'),
      join('data', 'streets', 'streets-89169.json'),
      join('data', 'streets', 'streets-89169.note.json'),
    ].sort());
  });

  it('Req 18.3, 18.12: a postcode argument narrows the run to that postcode, and a postcode that is not a demonstration postcode is refused', () => {
    expect(postcodesFromArgs([])).toEqual(['89169', '89115']);
    expect(postcodesFromArgs(['89115'])).toEqual(['89115']);
    expect(() => postcodesFromArgs(['60601'])).toThrowError(/demonstration postcodes/);
  });
});

describe('a failure saves nothing', () => {
  const finals = () => [join(root, FILE_DIR.streets, 'streets-89169.json'), join(root, FILE_DIR.streets, 'streets-89169.note.json')];

  function putEarlierFiles(): Map<string, string> {
    mkdirSync(join(root, FILE_DIR.streets), { recursive: true });
    const earlier = new Map<string, string>();
    for (const f of finals()) {
      writeFileSync(f, `earlier ${f}`);
      earlier.set(f, `earlier ${f}`);
    }
    return earlier;
  }

  function expectEarlierKept(earlier: Map<string, string>): void {
    expect(allFiles(join(root, FILE_DIR.streets))).toEqual(['streets-89169.json', 'streets-89169.note.json']);
    for (const [f, text] of earlier) expect(readFileSync(f, 'utf8')).toBe(text);
  }

  const failures: Array<[string, () => unknown]> = [
    ['a request that fails', () => async () => { throw new Error('network down'); }],
    ['a non-200 answer', () => async () => ({ status: 429, statusText: 'Too Many Requests', json: async () => ({}) })],
    ['an answer in a shape not known', () => async () => ({ status: 200, json: async () => ({ unexpected: true }) })],
    ['an answer that is not JSON', () => async () => ({ status: 200, json: async () => { throw new SyntaxError('bad'); } })],
    ['an empty area', () => async () => ({ status: 200, json: async () => ({ elements: [] }) })],
    ['an area with only parks', () => async () => ({ status: 200, json: async () => ({ elements: [{ type: 'way', tags: { leisure: 'park' }, geometry: [...SQUARE, { lat: 36.1, lon: -115.2 }] }] }) })],
  ];

  for (const [name, make] of failures) {
    it(`Req 18.10: for ${name}, no file is created and no earlier file is changed`, async () => {
      // with no earlier files
      await expect(runKind('streets', ['89169'], deps(make()))).rejects.toThrow();
      expect(allFiles(root)).toEqual([]);
      // with earlier files
      const earlier = putEarlierFiles();
      await expect(runKind('streets', ['89169'], deps(make()))).rejects.toThrow();
      expectEarlierKept(earlier);
    });
  }

  it('Req 18.10: a failure of the second request saves nothing for the first postcode either', async () => {
    let n = 0;
    const fetchFn = async () => {
      n++;
      if (n === 2) throw new Error('network down');
      return { status: 200, json: async () => answerFor('streets') };
    };
    await expect(runKind('streets', ['89169', '89115'], deps(fetchFn))).rejects.toThrow();
    expect(allFiles(root)).toEqual([]);
  });

  // A file system that fails at the nth call of one operation.
  const failing = (op: 'mkdir' | 'writeFile' | 'rename', nth: number) => {
    let calls = 0;
    const wrap = (name: string, fn: (...a: never[]) => Promise<unknown>) => async (...args: never[]) => {
      if (name === op) {
        calls++;
        if (calls === nth) throw new Error(`disk failed at ${op} ${nth}`);
      }
      return fn(...args);
    };
    return {
      mkdir: wrap('mkdir', fsp.mkdir as never),
      writeFile: wrap('writeFile', fsp.writeFile as never),
      readFile: fsp.readFile,
      rename: wrap('rename', fsp.rename as never),
      rm: fsp.rm,
    };
  };

  const writeSteps: Array<['mkdir' | 'writeFile' | 'rename', number]> = [['mkdir', 1], ['writeFile', 1], ['writeFile', 2], ['rename', 1], ['rename', 2]];
  for (const [op, nth] of writeSteps) {
    it(`Req 18.10: a failed ${op} (call ${nth}) leaves no new file and every earlier file as it was; the two files of a pair are renamed only when both are ready`, async () => {
      const ok = async () => ({ status: 200, json: async () => answerFor('streets') });
      // with no earlier files
      await expect(runKind('streets', ['89169'], deps(ok, { fsApi: failing(op, nth) }))).rejects.toThrowError(/Nothing was saved/);
      expect(allFiles(join(root, FILE_DIR.streets)).filter((f) => !f.endsWith('.tmp'))).toEqual([]);
      expect(allFiles(join(root, FILE_DIR.streets))).toEqual([]);
      // with earlier files
      const earlier = putEarlierFiles();
      await expect(runKind('streets', ['89169'], deps(ok, { fsApi: failing(op, nth) }))).rejects.toThrow();
      expectEarlierKept(earlier);
    });
  }

  it('Req 18.10: a good save writes both files with the date asked in the note', async () => {
    const ok = async () => ({ status: 200, json: async () => answerFor('streets') });
    await runKind('streets', ['89169'], deps(ok));
    const note = JSON.parse(readFileSync(join(root, FILE_DIR.streets, 'streets-89169.note.json'), 'utf8'));
    expect(note.requestedAt).toBe('2026-12-05T10:15:00.000Z');
    expect(note.requestsMade).toBe(1);
    expect(note.addressAsked).toBe(OVERPASS_URL);
    // saveBoth alone, with no earlier file
    await saveBoth(join(root, 'x'), 'streets-1', { text: 'a', note: 'b' });
    expect(readFileSync(join(root, 'x', 'streets-1.json'), 'utf8')).toBe('a');
  });
});

describe('the Trips_File', () => {
  it('Req 18.8: with the Trips_File absent the script stops and says so, before any request', async () => {
    const fetchFn = vi.fn();
    // the real inputs look for the Trips_File first; this root has none
    await expect(runKind('streets', ['89169'], { fetchFn, now: NOW, root, loadInputs: (p: string) => realInputs(root, p) })).rejects.toThrowError(/Trips_File.*absent/);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(TRIPS_FILE_ABSENT_MESSAGE).toMatch(/absent/);
    expect(allFiles(root)).toEqual([]);
  });
});

describe('the package scripts', () => {
  it('Req 18.12: `package.json` holds `fetch:streets` and `fetch:buildings` and no new package', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['fetch:streets']).toBe('node scripts/fetch-streets.mjs');
    expect(pkg.scripts['fetch:buildings']).toBe('node scripts/fetch-buildings.mjs');
    expect(Object.keys(pkg.devDependencies).sort()).toEqual(['@types/node', 'fast-check', 'typescript', 'vitest']);
    expect(pkg.dependencies).toBeUndefined();
  });

  it('Req 18.12, 18.13: importing the two scripts runs no `main` and makes no request', async () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const exit = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    try {
      const streets = await import('../scripts/fetch-streets.mjs');
      const buildings = await import('../scripts/fetch-buildings.mjs');
      expect(typeof streets.main).toBe('function');
      expect(typeof buildings.main).toBe('function');
      expect(streets.KIND).toBe('streets');
      expect(buildings.KIND).toBe('buildings');
      expect(spy).not.toHaveBeenCalled();
      expect(exit).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
      exit.mockRestore();
    }
  });
});

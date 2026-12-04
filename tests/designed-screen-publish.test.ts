// Example tests of serving and publishing the three new folders (designed-screen Requirement 20). The Dev_Server's `SERVED` list
// and `resolveServedPath` are imported; `.github/workflows/pages.yml` is read as text. The workflow is never run and the
// Dev_Server is never started. Expected values are written here, never read from the code's output.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveServedPath, SERVED } from '../scripts/dev-server.mjs';

const workflow = readFileSync('.github/workflows/pages.yml', 'utf8');
const lines = workflow.split(/\r?\n/);
const ROOT = resolve('/made-up-root');

// The entries that stood before this spec, written out here.
const BEFORE = [
  { urlPath: '/', filePath: 'index.html' },
  { urlPath: '/index.html', filePath: 'index.html' },
  { prefix: '/dist/', root: 'dist' },
  { prefix: '/data/cache/', root: 'data/cache' },
  { urlPath: '/data/accounts/accounts.csv', filePath: 'data/accounts/accounts.csv' },
  { urlPath: '/data/accounts/trade-names.csv', filePath: 'data/accounts/trade-names.csv' },
  { urlPath: '/data/accounts/low-cost-rule.txt', filePath: 'data/accounts/low-cost-rule.txt' },
  { urlPath: '/data/derived/trips.json', filePath: 'data/derived/trips.json', raw: true },
];
const NEW_FOLDERS = ['streets', 'buildings', 'fonts'];

describe('the Dev_Server', () => {
  it('Req 20.1, 20.7: SERVED holds `/data/streets/`, `/data/buildings/` and `/data/fonts/` as prefix entries of the form of `/data/cache/`, and no other new entry', () => {
    for (const folder of NEW_FOLDERS) {
      const entry = SERVED.find((e: { prefix?: string }) => e.prefix === `/data/${folder}/`);
      expect(entry, folder).toEqual({ prefix: `/data/${folder}/`, root: `data/${folder}` });
    }
    const cache = SERVED.find((e: { prefix?: string }) => e.prefix === '/data/cache/');
    expect(Object.keys(cache!).sort()).toEqual(['prefix', 'root']);
    expect(SERVED).toHaveLength(BEFORE.length + 3);
  });

  it('Req 20.2, 20.7: a path inside each folder resolves; a path that climbs out, an encoded one, the folder path and any path under `data/timetables/` do not', () => {
    const inside: Array<[string, string]> = [
      ['/data/streets/streets-89169.json', 'data/streets/streets-89169.json'],
      ['/data/streets/streets-89169.note.json', 'data/streets/streets-89169.note.json'],
      ['/data/buildings/buildings-89115.json', 'data/buildings/buildings-89115.json'],
      ['/data/fonts/Barlow-Regular.woff2', 'data/fonts/Barlow-Regular.woff2'],
    ];
    for (const [url, file] of inside) expect(resolveServedPath(url, ROOT), url).toBe(resolve(ROOT, ...file.split('/')));
    const refused = [
      '/data/streets/../accounts/keys.csv',
      '/data/streets/..%2faccounts/keys.csv',
      '/data/streets/%2e%2e/accounts/keys.csv',
      '/data/streets/%252e%252e/accounts/keys.csv',
      '/data/fonts/..\\accounts\\keys.csv',
      '/data/buildings/../../package.json',
      '/data/streets/',
      '/data/streets',
      '/data/buildings/',
      '/data/fonts/',
      '/data/timetables/gtfs.zip',
      '/data/timetables/',
      '/data/streets/../timetables/gtfs.zip',
      '/data/accounts/keys.csv',
      '/data/derived/other.json',
    ];
    for (const url of refused) expect(resolveServedPath(url, ROOT), url).toBeNull();
    // A folder that is not one of the three is not served.
    expect(resolveServedPath('/data/other/file.json', ROOT)).toBeNull();
  });

  it('Req 20.6: the existing SERVED entries are unchanged', () => {
    for (const before of BEFORE) expect(SERVED).toContainEqual(before);
    expect(SERVED.slice(0, BEFORE.length)).toEqual(BEFORE);
  });
});

describe('the Pages_Workflow', () => {
  const assemble = workflow.slice(workflow.indexOf('name: Assemble the site folder'), workflow.indexOf('name: Check the site folder'));
  const check = workflow.slice(workflow.indexOf('name: Check the site folder'), workflow.indexOf('upload-pages-artifact'));

  it('Req 20.3, 20.5, 20.8: `pages.yml` holds three guarded copy lines, no line copies `data/` as a whole, and none names `data/timetables/` as a source', () => {
    expect(assemble.length).toBeGreaterThan(100);
    for (const folder of NEW_FOLDERS) {
      const copies = lines.filter((l) => l.includes(`data/${folder}`) && /\bcp\b/.test(l));
      expect(copies, folder).toHaveLength(1);
      // A test that the folder is in the repository comes first, so that a clone without it still builds.
      expect(copies[0], folder).toMatch(new RegExp(`if \\[ -d data/${folder} \\]; then .*cp -r data/${folder}/\\. _site/data/${folder}/; fi`));
      expect(copies[0], folder).toContain(`mkdir -p _site/data/${folder}`);
    }
    // No line copies the whole of `data/`, and none copies from the timetables.
    for (const l of lines.filter((x) => /\bcp\b/.test(x))) {
      expect(l, l).not.toMatch(/\bcp\b[^#]*\bdata\/?(\s|$)/);
      expect(l, l).not.toMatch(/\bcp\b[^#]*data\/timetables/);
      expect(l, l).not.toMatch(/\bcp\b[^#]*data\/derived\/?(\s|$)/);
    }
    expect(lines.filter((l) => /\bcp\b/.test(l) && l.includes('timetables'))).toEqual([]);
  });

  it('Req 20.4, 20.8: the site check fails on a file of the wrong extension in a copied folder and when `_site/data/timetables` is present', () => {
    expect(check).toMatch(/\[ -e _site\/data\/timetables \]/);
    // One find for each folder, for every file that is not of its kind, and an exit when one is found.
    for (const [folder, kinds] of [['streets', ['*.json']], ['buildings', ['*.json']], ['fonts', ['*.woff2', '*.txt']]] as const) {
      const find = lines.find((l) => l.includes(`find _site/data/${folder}`));
      expect(find, folder).toBeDefined();
      for (const k of kinds) expect(find, folder).toContain(`! -name '${k}'`);
      expect(find, folder).toContain('-type f');
      expect(check, folder).toContain(`_site/data/${folder}`);
    }
    // The check names the folders in its message and stops with a failing status.
    const stopsOnBad = (check.match(/exit 1/g) ?? []).length;
    expect(stopsOnBad).toBeGreaterThanOrEqual(5);
  });

  it('Req 20.6: the existing lines of the workflow are unchanged', () => {
    for (const line of [
      '          cp index.html _site/index.html',
      '          cp -r dist _site/dist',
      '          cp -r data/cache _site/data/cache',
      '          cp data/accounts/accounts.csv _site/data/accounts/accounts.csv',
      '          cp data/accounts/trade-names.csv _site/data/accounts/trade-names.csv',
      '          cp data/accounts/low-cost-rule.txt _site/data/accounts/low-cost-rule.txt',
      '          if [ -e _site/data/timetables ] || [ -e _site/data/accounts/keys.csv ]; then',
      '          expected="_site/data/accounts/accounts.csv _site/data/accounts/low-cost-rule.txt _site/data/accounts/trade-names.csv "',
      '          if [ "$bytes" -ge 1000000000 ]; then',
    ]) {
      expect(lines, line).toContain(line);
    }
    // Any line of the workflow for `data/derived/trips.json` is the one file and never the folder.
    for (const l of lines.filter((x) => x.includes('data/derived'))) expect(l, l).toMatch(/data\/derived\/trips\.json/);
  });
});

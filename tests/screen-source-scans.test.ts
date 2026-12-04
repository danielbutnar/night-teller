// Source scans of the designed screen (designed-screen Requirements 1.13, 5.3, 5.9, 9.6, 14.4, 18.17, 23.8, 23.9). The files
// of `src/`, the scripts and `index.html` are read as text. The two tables of names (`accounts.csv`, `trade-names.csv`) are read
// through the project's own parsers, for the one scan of Requirement 23.8; a failure names the file and the row and never
// prints a cell. Expected values are written here.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseAccountsTable } from '../src/accounts/read-accounts-table.js';
import { parseTradeNamesTable } from '../src/accounts/trade-names-table.js';

const root = process.cwd();

function filesUnder(dir: string, ext: RegExp): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(root, dir))) {
    const rel = `${dir}/${name}`;
    if (statSync(join(root, rel)).isDirectory()) out.push(...filesUnder(rel, ext));
    else if (ext.test(name)) out.push(rel);
  }
  return out;
}

// Comments out: the scans read code and strings, as the page-build scan does.
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'`\\])\/\/.*$/gm, '$1');
}

const read = (rel: string): string => readFileSync(join(root, rel), 'utf8');
const srcFiles = filesUnder('src', /\.ts$/);

describe('the two address templates and the network', () => {
  it('Req 5.3, 5.9: the two address templates are in `src/page/maps-links.ts` only, and the built output holds none before a press', () => {
    expect(srcFiles).toContain('src/page/maps-links.ts');
    const holders = srcFiles.filter((f) => /google\.com\/maps|maps\.google|goo\.gl\/maps/i.test(stripComments(read(f))));
    expect(holders).toEqual(['src/page/maps-links.ts']);
    const templates = stripComments(read('src/page/maps-links.ts')).match(/https:\/\/www\.google\.com\/maps[^'"`]*/g) ?? [];
    expect(templates).toHaveLength(2);
    // The page's own text and the script that builds the page hold no such address, and no file of scripts/ does either.
    expect(read('index.html')).not.toMatch(/google/i);
    for (const f of filesUnder('scripts', /\.mjs$/)) expect(read(f), f).not.toMatch(/google\.com\/maps/i);
    // The scan finds a planted address.
    expect(/google\.com\/maps/i.test("const u = 'https://www.google.com/maps/dir/';")).toBe(true);
  });

  it('Req 9.6, 14.4, 18.17: no network call in `src/` other than `dom.ts`\'s handing of `fetch` to `startPage`; no file of `src/picture/` names `fetch`', () => {
    const network = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/;
    const withNetwork = srcFiles.filter((f) => network.test(stripComments(read(f))));
    // The files of the other specs that are the loaders of their own nodes are not in src/page or src/picture.
    expect(withNetwork.filter((f) => f.startsWith('src/picture/'))).toEqual([]);
    expect(withNetwork.filter((f) => f.startsWith('src/page/') && f !== 'src/page/dom.ts')).toEqual([]);
    // In dom.ts the word `fetch` is a type, a parameter or the one value handed to `startPage`; every call goes through `fetchFn`.
    const dom = stripComments(read('src/page/dom.ts'));
    expect(dom).not.toMatch(/(?<![\w.])fetch\s*\(/);
    const bare = [...dom.matchAll(/(?<![\w.])fetch(?![\w])/g)].map((m) => dom.slice(Math.max(0, m.index! - 8), m.index! + 8));
    for (const around of bare) expect(around, around).toMatch(/typeof fetch|, fetch,/);
    expect(dom).not.toMatch(/XMLHttpRequest|WebSocket|sendBeacon|navigator\./);
    // The scan finds a planted call.
    expect(network.test(stripComments('const r = await fetch(url);'))).toBe(true);
    expect(network.test(stripComments('// fetch is not called here'))).toBe(false);
  });
});

describe('colours and names', () => {
  it('Req 1.13: no raw colour literal in `index.html`', () => {
    const html = stripComments(read('index.html').replace(/<!--[\s\S]*?-->/g, ''));
    expect(html).not.toMatch(/(?<![\w&])#[0-9a-f]{6}\b|(?<![\w&])#[0-9a-f]{3}\b(?![\w-])/i);
    expect(html).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\s*\(/i);
    // The scan finds a planted literal.
    expect(/(?<![\w&])#[0-9a-f]{6}\b/i.test('a { color: #123abc }')).toBe(true);
  });

  it('Req 23.8, 23.9: no bank name from the name columns of `accounts.csv` or `trade-names.csv` appears in any file of `src/`, `scripts/` or `index.html`', () => {
    expect(existsSync(join(root, 'data/accounts/accounts.csv')), 'data/accounts/accounts.csv is missing').toBe(true);
    expect(existsSync(join(root, 'data/accounts/trade-names.csv')), 'data/accounts/trade-names.csv is missing').toBe(true);
    const accounts = parseAccountsTable(read('data/accounts/accounts.csv'));
    const trade = parseTradeNamesTable(read('data/accounts/trade-names.csv'));
    // Each name with the place it came from, to say where a fault is without printing the name.
    const names: Array<{ where: string; name: string }> = [];
    accounts.rows.forEach((r) => {
      names.push({ where: `accounts.csv row ${r.row}, bank_name_on_page`, name: r.bankNameOnPage });
      names.push({ where: `accounts.csv row ${r.row}, legal_name_on_page`, name: r.legalNameOnPage });
    });
    trade.forEach((e, i) => {
      names.push({ where: `trade-names.csv line ${i + 2}, page_name`, name: e.pageName });
      names.push({ where: `trade-names.csv line ${i + 2}, register_legal_name`, name: e.registerLegalName });
    });
    const usable = names.filter((n) => n.name.trim().length >= 4);
    expect(usable.length).toBeGreaterThan(0);
    const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const files = [...srcFiles, ...filesUnder('scripts', /\.mjs$/), 'index.html'];
    const faults: string[] = [];
    for (const f of files) {
      const text = f === 'index.html' ? read(f) : stripComments(read(f));
      for (const n of usable) {
        if (new RegExp(`(?<![\\w])${escape(n.name.trim())}(?![\\w])`, 'i').test(text)) faults.push(`${f} holds a name from ${n.where}`);
      }
    }
    expect(faults).toEqual([]);
  });
});

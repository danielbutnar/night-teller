// Name and fact hygiene for the files of the plain-screen spec (task 14.1).
// Extends account-join Requirement 7 to src/page/*.ts, scripts/dev-server.mjs and index.html.
// It reads the two name tables and the named files only. It never opens the keys file and
// never searches data/ or the project root. A failure names a file and a row number, never a cell's text.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { buildViewModel, type ViewModel } from '../src/page/view-model.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { makeListed, makeListedAnswer, makeRow, PAGE_DATES } from './page-generators.js';
import { makePage } from './page-fake-dom.js';

const ROOT = process.cwd();
const read = (p: string) => readFileSync(p, 'utf8');

const pageDir = join(ROOT, 'src', 'page');
const pageFiles = [
  ...(existsSync(pageDir) ? readdirSync(pageDir).filter((f) => f.endsWith('.ts')).map((f) => join(pageDir, f)) : []),
  join(ROOT, 'scripts', 'dev-server.mjs'),
  join(ROOT, 'index.html'),
];
const label = (p: string) => p.slice(ROOT.length + 1).replace(/\\/g, '/');

// Minimal CSV reader: double-quoted cells, "" as an escaped quote (as in tests/source-hygiene.test.ts).
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

// Same reasoning as tests/source-hygiene.test.ts: a value of 5 characters or more is matched as a
// substring in any capitals; a shorter one ("BMO", "Citi") sits inside ordinary words and identifiers,
// so it is matched only as a whole word; a lone character is skipped.
const MIN_NAME_LENGTH = 5;
const MIN_WORD_LENGTH = 2;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function holdsName(text: string, name: string): boolean {
  if (name.length >= MIN_NAME_LENGTH) return text.includes(name);
  return new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(name)}(?![\\p{L}\\p{N}_])`, 'u').test(text);
}

// Each entry: the table's file name, the 1-based data row, and the lower-cased value.
function nameEntries(csvPath: string, columns: string[]): Array<{ table: string; rowNo: number; value: string }> {
  const rows = parseCsv(read(csvPath));
  const header = (rows[0] ?? []).map((h) => h.trim());
  const idx = columns.map((c) => header.indexOf(c));
  expect(idx.every((i) => i >= 0), `${label(csvPath)} lacks a column this test reads`).toBe(true);
  const out: Array<{ table: string; rowNo: number; value: string }> = [];
  rows.slice(1).forEach((r, n) => {
    for (const i of idx) {
      const v = (r[i] ?? '').trim();
      if (v.length >= MIN_WORD_LENGTH) out.push({ table: label(csvPath), rowNo: n + 1, value: v.toLowerCase() });
    }
  });
  return out;
}

describe('source hygiene: plain-screen files', () => {
  // Requirements 11.7, 11.8
  it('Req 11.7, 11.8: no string of the name columns of accounts.csv or trade-names.csv appears in src/page/*.ts, scripts/dev-server.mjs or index.html', () => {
    const entries = [
      ...nameEntries(join(ROOT, 'data', 'accounts', 'accounts.csv'), [
        'bank_name_on_page',
        'legal_name_on_page',
        'account_name',
      ]),
      ...nameEntries(join(ROOT, 'data', 'accounts', 'trade-names.csv'), ['page_name', 'register_legal_name']),
    ];
    expect(pageFiles.length).toBeGreaterThanOrEqual(3);
    for (const f of pageFiles) expect(existsSync(f), `${label(f)} is missing`).toBe(true);
    const hits = new Set<string>();
    for (const file of pageFiles) {
      const text = read(file).toLowerCase();
      for (const e of entries) {
        if (holdsName(text, e.value)) hits.add(`${label(file)} holds a name from ${e.table}, row ${e.rowNo}`);
      }
    }
    expect([...hits]).toEqual([]);
  });

  // Requirements 11.7, 11.8 (the helper behaves as the account-join test's does)
  it('Req 11.7: a short name is caught only as a whole word, in any capitals', () => {
    expect(holdsName('const bank = "bmo";', 'bmo')).toBe(true);
    expect(holdsName('git submodule update', 'bmo')).toBe(false);
  });

  // Requirements 12.4, 12.5
  // Changed 4 December 2026 for bus-reach Requirement 7, criterion 14: the one path data/derived/trips.json may be
  // named, and only in src/page/dom.ts. Any other path under data/derived/ still fails.
  it('Req 12.4, 12.5: no file of src/page/ names the keys file, data/timetables/ or any path of data/derived/ but data/derived/trips.json, which only src/page/dom.ts names', () => {
    // Built from parts so that this file does not name the keys file itself.
    const keysFile = ['keys', '\\.', 'csv'].join('');
    const timetables = ['data', '[\\\\/]', 'timetables'].join('');
    const derived = ['data', '[\\\\/]', 'derived'].join('');
    const tripsFile = ['data', '/', 'derived', '/', 'trips', '\\.', 'json', '(?![\\w.\\-/\\\\])'].join('');
    const patterns: Array<[string, RegExp]> = [
      ['the keys file', new RegExp(keysFile, 'i')],
      ['the timetables folder', new RegExp(timetables, 'i')],
      ['the derived folder', new RegExp(derived, 'i')],
    ];
    const files = pageFiles.filter((f) => label(f).startsWith('src/page/'));
    expect(files.length).toBeGreaterThan(0);
    const hits: string[] = [];
    let namingTripsFile = 0;
    for (const f of files) {
      const text = read(f);
      // The allowed path is taken out before the derived folder is looked for; any other path is still found.
      const withoutTrips = text.replace(new RegExp(tripsFile, 'g'), () => {
        if (label(f) !== 'src/page/dom.ts') hits.push(`${label(f)} names the Trips_File`);
        else namingTripsFile++;
        return '';
      });
      for (const [what, re] of patterns) if (re.test(withoutTrips)) hits.push(`${label(f)} names ${what}`);
    }
    // dom.ts names the Trips_File once, so that the Page makes exactly one request to it.
    expect(namingTripsFile).toBe(1);
    expect(hits).toEqual([]);
  });

  it('Req 12.4, 12.5: the check finds another path under data/derived/ and the Trips_File named outside src/page/dom.ts', () => {
    const derived = ['data', '[\\\\/]', 'derived'].join('');
    const tripsFile = ['data', '/', 'derived', '/', 'trips', '\\.', 'json', '(?![\\w.\\-/\\\\])'].join('');
    const strip = (t: string) => t.replace(new RegExp(tripsFile, 'g'), '');
    for (const planted of ['data/derived/other.json', 'data/derived/trips.json.bak', 'data/derived/', 'data/derived/trips.json/x', 'data\\derived\\trips.json']) {
      expect(new RegExp(derived, 'i').test(strip(`const p = '${planted}';`)), planted).toBe(true);
    }
    expect(new RegExp(derived, 'i').test(strip("const p = 'data/derived/trips.json';"))).toBe(false);
  });

  // Requirements 12.10, 14.8
  it('Req 12.10: only src/page/dom.ts names fetch; there it is handed to startPage and never called or read as a property; no file of src/ names XMLHttpRequest, WebSocket, EventSource or sendBeacon', () => {
    // Removes // and /* */ comments, leaving string and template literals as they are.
    const stripComments = (s: string): string => {
      let out = '';
      let i = 0;
      while (i < s.length) {
        const c = s[i] as string;
        const n = s[i + 1];
        if (c === '/' && n === '/') {
          while (i < s.length && s[i] !== '\n') i++;
        } else if (c === '/' && n === '*') {
          const end = s.indexOf('*/', i + 2);
          i = end < 0 ? s.length : end + 2;
        } else if (c === '"' || c === "'" || c === '`') {
          let j = i + 1;
          while (j < s.length && s[j] !== c) j += s[j] === '\\' ? 2 : 1;
          out += s.slice(i, j + 1);
          i = j + 1;
        } else {
          out += c;
          i++;
        }
      }
      return out;
    };
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
      );
    const files = walk(join(ROOT, 'src'));
    expect(files.length).toBeGreaterThan(0);
    const domFile = 'src/page/dom.ts';
    expect(files.map(label)).toContain(domFile);

    const hits: string[] = [];
    for (const f of files) {
      const code = stripComments(read(f));
      const other = code.match(/\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/g) ?? [];
      if (other.length > 0) hits.push(`${label(f)} names ${[...new Set(other)].join(', ')}`);
      // `typeof fetch` is a type and is allowed.
      const bare = code.replace(/\btypeof\s+fetch\b/g, '');
      const names = bare.match(/(?<![\w$])fetch(?![\w$])/g) ?? [];
      if (label(f) !== domFile) {
        if (names.length > 0) hits.push(`${label(f)} names fetch`);
        continue;
      }
      // In dom.ts every other mention of fetch must be a bare argument of a startPage( call.
      let handed = 0;
      for (const m of bare.matchAll(/\bstartPage\(([^()]*)\)/g)) {
        handed += (m[1] as string).split(',').filter((a) => a.trim() === 'fetch').length;
      }
      if (names.length !== 1 || handed !== 1) {
        hits.push(`${domFile} names fetch ${names.length} time(s) outside \`typeof fetch\` and hands it bare to startPage ${handed} time(s); it must be exactly 1 and 1`);
      }
    }
    expect(hits).toEqual([]);
  });

  // Requirement 11.6
  describe('Req 11.6: every run of digits in what the page renders comes from the made-up inputs or is a computed distance', () => {
    const POSTCODE = '00417';
    const REACH = '8';
    const RULE_TEXT = 'made-up rule text, 3 lines, 2 of them short';
    const dates = { ...PAGE_DATES, registerReadAt: 'register read 2031-04-05' };

    function inputsOf(rows: AccountRow[], extra: string[]): string[] {
      const cells: string[] = [];
      for (const r of rows) {
        cells.push(
          r.bankNameOnPage, r.accountName, r.pageAddress, r.monthlyFee, r.feeWaivedHow, r.openingDeposit,
          r.overdraftRule, r.whoMayOpenOnPage, r.dateRead,
        );
      }
      return [...cells, ...extra, dates.registerReadAt, dates.officesReadAt, dates.gazetteerReadAt, POSTCODE, REACH, RULE_TEXT];
    }

    function digitRuns(text: string): string[] {
      return text.match(/\d+/g) ?? [];
    }

    function renderedText(vm: ViewModel): string {
      const { doc, root } = makePage();
      render(doc as never, root as never, vm);
      return root.textContent;
    }

    it('a listed page: each run of digits sits in one made-up input or is a distance the test computes', () => {
      const rows = [
        makeRow(1, { monthlyFee: 'fee 12.50 a month', openingDeposit: '$25 at opening' }),
        makeRow(2, { dateRead: '2030-01-09' }),
        makeRow(3),
      ];
      const kms = [0.04, 3.456, 9.95];
      const listed = rows.map((r, i) => makeListed(r, kms[i] as number));
      const answer = { ...makeListedAnswer(listed), sourceDates: dates };
      const vm = buildViewModel(answer, rows, RULE_TEXT, 'made-up postcode message', 'made-up reach message');
      const text = renderedText(vm);

      // The distances and the branch addresses are computed or copied here, apart from the view model.
      const distances = kms.map((k) => (Math.round(k * 10 + 1e-9) / 10).toFixed(1));
      const branchTexts = listed.flatMap((l) => [l.nearestOffice.address, l.nearestOffice.city, l.nearestOffice.zip]);
      const inputs = inputsOf(rows, branchTexts);

      const runs = digitRuns(text);
      expect(runs.length).toBeGreaterThan(0);
      const strays = runs.filter((run) => !inputs.some((s) => s.includes(run)) && !distances.some((d) => d.includes(run)));
      expect(strays).toEqual([]);
    });

    it('a statement, a rejected message and a load-error message: digits come only from the made-up texts', () => {
      const texts = ['made-up statement 77 none', 'made-up rejected 5', 'made-up load error 9'];
      const views: ViewModel[] = [
        { kind: 'statement', statement: texts[0] as string, sourceDates: { ...dates }, showDisclaimer: false },
        { kind: 'rejected', message: texts[1] as string, showDisclaimer: false },
        { kind: 'load-error', message: texts[2] as string, showDisclaimer: false },
      ];
      for (const vm of views) {
        const allowed = [...texts, dates.registerReadAt, dates.officesReadAt, dates.gazetteerReadAt];
        const strays = digitRuns(renderedText(vm)).filter((run) => !allowed.some((s) => s.includes(run)));
        expect(strays).toEqual([]);
      }
    });

    it('the check catches a figure the page was not given', () => {
      const vm: ViewModel = { kind: 'rejected', message: 'made-up message', showDisclaimer: false };
      const stray = digitRuns(renderedText(vm).concat(' 4242')).filter((run) => !'made-up message'.includes(run));
      expect(stray).toEqual(['4242']);
    });
  });
});

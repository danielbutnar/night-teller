import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// Reads only: the two name tables, src/, scripts/ and the acceptance folder.
// It never opens the keys file and never searches data/ or the project root.

const ROOT = process.cwd();

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

const rel = (p: string) => relative(ROOT, p).split(sep).join('/');
const read = (p: string) => readFileSync(p, 'utf8');

// Minimal CSV reader: double-quoted cells, "" as an escaped quote.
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

function columnValues(csvPath: string, columns: string[]): string[] {
  const rows = parseCsv(read(csvPath));
  if (rows.length === 0) return [];
  const header = rows[0].map((h) => h.trim());
  const idx = columns.map((c) => header.indexOf(c));
  expect(idx.every((i) => i >= 0), `${csvPath} lacks a column of ${columns.join(', ')}`).toBe(true);
  const values: string[] = [];
  for (const r of rows.slice(1)) for (const i of idx) values.push((r[i] ?? '').trim());
  return values;
}

// A cell value of 5 characters or more is matched as a substring, in any capitals.
// A shorter value ("BMO", "Citi") occurs inside ordinary words and identifiers, so
// it is matched only as a whole word, in any capitals. A lone character is skipped.
const MIN_NAME_LENGTH = 5;
const MIN_WORD_LENGTH = 2;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// True when `text` (lower case) holds `name` (lower case) in the way its length requires.
function holdsName(text: string, name: string): boolean {
  if (name.length >= MIN_NAME_LENGTH) return text.includes(name);
  const word = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(name)}(?![\\p{L}\\p{N}_])`, 'u');
  return word.test(text);
}

const srcFiles = listFiles(join(ROOT, 'src'));
const scriptFiles = listFiles(join(ROOT, 'scripts'));

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

describe('source hygiene', () => {
  // Requirements 7.1, 7.2, 7.3, 7.4
  it('name test: no string of accounts.csv or trade-names.csv appears in a file of src/ or scripts/', () => {
    const names = [
      ...columnValues(join(ROOT, 'data', 'accounts', 'accounts.csv'), [
        'bank_name_on_page',
        'legal_name_on_page',
        'account_name',
      ]),
      ...columnValues(join(ROOT, 'data', 'accounts', 'trade-names.csv'), [
        'page_name',
        'register_legal_name',
      ]),
    ]
      .filter((v) => v.length >= MIN_WORD_LENGTH)
      .map((v) => v.toLowerCase());
    expect(srcFiles.length).toBeGreaterThan(0);
    const hits: string[] = [];
    for (const file of [...srcFiles, ...scriptFiles]) {
      const text = read(file).toLowerCase();
      for (const name of new Set(names)) {
        if (holdsName(text, name)) hits.push(`${rel(file)} holds a name of length ${name.length}`);
      }
    }
    expect(hits).toEqual([]);
  });

  // Requirements 7.1, 7.2
  it('name test helper: a text that holds BMO as a word is caught, in any capitals', () => {
    expect(holdsName('const bank = "bmo";', 'bmo')).toBe(true);
    expect(holdsName('// see BMO, then go'.toLowerCase(), 'bmo')).toBe(true);
  });

  // Requirements 7.1, 7.2
  it('name test helper: the word submodule, which holds the letters bmo, is not caught', () => {
    expect(holdsName('git submodule update'.toLowerCase(), 'bmo')).toBe(false);
  });

  // Requirements 12.3, 12.4, 2.2
  it('no file of src/ imports a write or network function (writeFile, appendFile, createWriteStream, fetch, http, https, net)', () => {
    const writeNames = /\b(writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream)\b/;
    const fetchCall = /\bfetch\s*\(/;
    const networkModule = /(?:from\s*|require\s*\(\s*|import\s*\(\s*|import\s+)['"](?:node:)?(?:http|https|net)['"]/;
    const hits: string[] = [];
    for (const file of srcFiles) {
      const code = stripComments(read(file));
      if (writeNames.test(code)) hits.push(`${rel(file)}: write function`);
      if (fetchCall.test(code)) hits.push(`${rel(file)}: fetch`);
      if (networkModule.test(code)) hits.push(`${rel(file)}: network module`);
    }
    expect(hits).toEqual([]);
  });

  // Requirements 8.1, 8.2
  it('src/join/join.ts imports no file-system module', () => {
    const file = join(ROOT, 'src', 'join', 'join.ts');
    expect(existsSync(file)).toBe(true);
    const code = stripComments(read(file));
    const fsModule = /['"](?:node:)?fs(?:\/promises)?['"]/;
    expect(fsModule.test(code)).toBe(false);
  });

  // Requirements 8.1, 9.10
  it('no file names the keys file outside the allowed ones', () => {
    // Built from parts so this file does not name the keys file itself.
    const pattern = new RegExp(['keys', '\\.', 'csv'].join(''), 'i');
    const acceptanceDir = join(ROOT, 'tests', ['accep', 'tance'].join(''));
    const allowedScript = (f: string) => rel(f) === 'scripts/accept.mjs' || rel(f).startsWith('scripts/hooks/');
    const hits = [
      ...srcFiles,
      ...listFiles(acceptanceDir),
      ...scriptFiles.filter((f) => !allowedScript(f)),
    ].filter((f) => pattern.test(read(f))).map(rel);
    expect(hits).toEqual([]);
  });

  // Requirements 8.1, 9.10
  it('scripts/accept.mjs does name the keys file, so the check above cannot pass by finding the name nowhere', () => {
    const pattern = new RegExp(['keys', '\\.', 'csv'].join(''), 'i');
    const runner = join(ROOT, 'scripts', 'accept.mjs');
    expect(existsSync(runner)).toBe(true);
    expect(pattern.test(read(runner))).toBe(true);
  });
});

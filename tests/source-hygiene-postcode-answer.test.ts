import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// Feature: postcode-answer, source hygiene for the files this spec adds.
// Extends tests/source-hygiene.test.ts without editing it.
// Reads only: the two name tables and the named files and folders.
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

// Same rule and reasoning as tests/source-hygiene.test.ts: a cell value of 5
// characters or more is matched as a substring, in any capitals. A shorter value
// ("BMO", "Citi") occurs inside ordinary words and identifiers, so it is matched
// only as a whole word, in any capitals. A lone character is skipped.
const MIN_NAME_LENGTH = 5;
const MIN_WORD_LENGTH = 2;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function holdsName(text: string, name: string): boolean {
  if (name.length >= MIN_NAME_LENGTH) return text.includes(name);
  const word = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(name)}(?![\\p{L}\\p{N}_])`, 'u');
  return word.test(text);
}

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

const NEW_SRC_DIRS = ['offices', 'gazetteer', 'distance', 'answer'].map((d) => join(ROOT, 'src', d));
const newSrcFiles = NEW_SRC_DIRS.flatMap(listFiles);

const NAMED_FILES = [
  join(ROOT, 'scripts', 'fetch-offices.mjs'),
  join(ROOT, 'scripts', 'fetch-gazetteer.mjs'),
  // tests/acceptance/postcode-answer/run.mjs is written by task 17 and may not exist yet.
  // It is checked only when it exists; a missing file is skipped here by an existence check.
  join(ROOT, 'tests', 'acceptance', 'postcode-answer', 'run.mjs'),
];
const existingNamedFiles = NAMED_FILES.filter((f) => existsSync(f));

describe('source hygiene of the postcode-answer files', () => {
  // Requirements 9.4, 9.5
  it('no string of the name columns of accounts.csv or trade-names.csv appears in the new src/ folders, the two fetch scripts or run.mjs', () => {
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
    expect(newSrcFiles.length).toBeGreaterThan(0);
    expect(existingNamedFiles.length).toBeGreaterThan(0);
    const hits: string[] = [];
    for (const file of [...newSrcFiles, ...existingNamedFiles]) {
      const text = read(file).toLowerCase();
      for (const name of new Set(names)) {
        if (holdsName(text, name)) hits.push(`${rel(file)} holds a name of length ${name.length}`);
      }
    }
    expect(hits).toEqual([]);
  });

  // Requirements 10.1, 10.9
  it('no file of src/offices, src/gazetteer, src/distance or src/answer imports a write or network function (writeFile, appendFile, createWriteStream, fetch, http, https, net)', () => {
    const writeNames = /\b(writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream)\b/;
    const fetchCall = /\bfetch\s*\(/;
    const networkModule = /(?:from\s*|require\s*\(\s*|import\s*\(\s*|import\s+)['"](?:node:)?(?:http|https|net)['"]/;
    expect(newSrcFiles.length).toBeGreaterThan(0);
    const hits: string[] = [];
    for (const file of newSrcFiles) {
      const code = stripComments(read(file));
      if (writeNames.test(code)) hits.push(`${rel(file)}: write function`);
      if (fetchCall.test(code)) hits.push(`${rel(file)}: fetch`);
      if (networkModule.test(code)) hits.push(`${rel(file)}: network module`);
    }
    expect(hits).toEqual([]);
  });

  // Requirements 10.3, 14.11
  it('no file of src/ or of tests/acceptance/postcode-answer/ names the keys file', () => {
    // Built from parts so this file does not name the keys file itself.
    const pattern = new RegExp(['keys', '\\.', 'csv'].join(''), 'i');
    const files = [
      ...listFiles(join(ROOT, 'src')),
      ...listFiles(join(ROOT, 'tests', ['accep', 'tance'].join(''), 'postcode-answer')),
    ];
    expect(files.length).toBeGreaterThan(0);
    const hits = files.filter((f) => pattern.test(read(f))).map(rel);
    expect(hits).toEqual([]);
  });
});

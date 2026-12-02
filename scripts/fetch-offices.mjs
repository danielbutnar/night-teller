// Downloads the FDIC register's Nevada offices into data/cache/.
// Asks only https://api.fdic.gov/banks/locations. No key. One request at a time.
// On any refusal or error it stops, saves nothing and tries nothing else.
// Optional first argument: the folder to write into (default: data/cache/ of this repository).
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE_URL = 'https://api.fdic.gov/banks/locations';
export const FIELDS = ['CERT', 'UNINUM', 'LATITUDE', 'LONGITUDE', 'ADDRESS', 'CITY', 'ZIP', 'SERVTYPE', 'STNAME'];
export const PAGE_LIMIT = 10000;
export const STATE_NAME = 'Nevada';
export const DATA_FILE = 'fdic-offices.json';
export const NOTE_FILE = 'fdic-offices.note.json';

export function buildUrl(offset, limit = PAGE_LIMIT) {
  const params = new URLSearchParams({
    filters: `STNAME:"${STATE_NAME}"`,
    fields: FIELDS.join(','),
    sort_by: 'UNINUM',
    sort_order: 'ASC',
    limit: String(limit),
    offset: String(offset),
  });
  return `${BASE_URL}?${params}`;
}

// Turns one answer ({ meta: { total }, data: [{ data: {...} }] }) into
// { total, records }. Throws if the shape is not that.
export function parseAnswer(answer) {
  const total = answer?.meta?.total;
  if (!Number.isInteger(total) || total < 0 || !Array.isArray(answer?.data)) {
    throw new Error('The service answered in a shape this script does not know.');
  }
  const records = answer.data.map((row) => {
    const d = row?.data;
    if (d === null || typeof d !== 'object') {
      throw new Error('The service answered with a row this script does not know.');
    }
    return Object.fromEntries(FIELDS.map((f) => [f, d[f] ?? null]));
  });
  return { total, records };
}

// Throws when a field this script asks for is empty (null or "") in every record
// of the whole download. That means the service does not have a field of that name.
export function assertNoEmptyField(records) {
  if (records.length === 0) return;
  const empty = FIELDS.filter((f) => records.every((r) => r[f] === null || r[f] === undefined || r[f] === ''));
  if (empty.length > 0) {
    throw new Error(
      `The service sent no value for ${empty.join(', ')} in any of ${records.length} records. Check the field name${empty.length > 1 ? 's' : ''} asked for.`,
    );
  }
}

// Throws, naming the first record that does not carry the state value asked for.
export function assertStateValue(records) {
  const bad = records.find((r) => r.STNAME !== STATE_NAME);
  if (bad) {
    throw new Error(
      `Office ${bad.UNINUM} carries the state value ${JSON.stringify(bad.STNAME)}, not ${JSON.stringify(STATE_NAME)}. Check the state filter.`,
    );
  }
}

// Asks page after page, one at a time, until all records are received.
// fetchFn(url) must resolve to a fetch Response. Any status other than 200 throws.
export async function fetchAll(fetchFn) {
  const records = [];
  const urls = [];
  let total = Infinity;
  while (records.length < total) {
    const url = buildUrl(records.length);
    urls.push(url);
    const res = await fetchFn(url);
    if (res.status !== 200) {
      throw new Error(`The service refused or failed: HTTP ${res.status} ${res.statusText ?? ''}`.trim());
    }
    const page = parseAnswer(await res.json());
    total = page.total;
    if (page.records.length === 0 && records.length < total) {
      throw new Error(`The service reported ${total} offices but sent ${records.length}, then an empty page.`);
    }
    records.push(...page.records);
  }
  assertNoEmptyField(records);
  assertStateValue(records);
  return { records, total, urls };
}

export async function saveCopy(dir, { records, urls }, now = new Date()) {
  await mkdir(dir, { recursive: true });
  const note = {
    addressAsked: urls[0],
    requestsMade: urls.length,
    requestedAt: now.toISOString(),
    recordsReceived: records.length,
  };
  await writeFile(join(dir, DATA_FILE), JSON.stringify(records, null, 2) + '\n');
  await writeFile(join(dir, NOTE_FILE), JSON.stringify(note, null, 2) + '\n');
  return note;
}

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dir = process.argv[2] ? resolve(process.argv[2]) : join(root, 'data', 'cache');
  const now = new Date();
  const result = await fetchAll((url) => fetch(url, { headers: { accept: 'application/json' } }));
  const note = await saveCopy(dir, result, now);
  console.log(`Saved ${note.recordsReceived} offices to ${join(dir, DATA_FILE)}.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`fetch:offices stopped. ${err.message}`);
    process.exit(1);
  });
}

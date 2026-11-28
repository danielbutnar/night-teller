// Downloads the FDIC register's active institutions into data/cache/.
// Asks only https://api.fdic.gov/banks/institutions. No key. One request at a time.
// On any refusal or error it stops and tries nothing else.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BASE_URL = 'https://api.fdic.gov/banks/institutions';
export const FIELDS = ['NAME', 'CERT', 'WEBADDR', 'CITY', 'STALP'];
export const PAGE_SIZE = 10000;
export const DATA_FILE = 'fdic-institutions.json';
export const NOTE_FILE = 'fdic-institutions.note.json';

export function buildUrl(offset, limit = PAGE_SIZE) {
  const params = new URLSearchParams({
    filters: 'ACTIVE:1',
    fields: FIELDS.join(','),
    sort_by: 'CERT',
    sort_order: 'ASC',
    limit: String(limit),
    offset: String(offset),
    format: 'json',
  });
  return `${BASE_URL}?${params}`;
}

// Turns one answer ({ meta: { total }, data: [{ data: {...} }] }) into
// { total, records }. Throws if the shape is not that.
export function parseAnswer(answer) {
  const total = answer?.meta?.total;
  if (!Number.isInteger(total) || total < 0 || !Array.isArray(answer?.data)) {
    throw new Error('The register answered in a shape this script does not know.');
  }
  const records = answer.data.map((row) => {
    const d = row?.data;
    if (d === null || typeof d !== 'object') {
      throw new Error('The register answered with a row this script does not know.');
    }
    return {
      NAME: d.NAME ?? null,
      CERT: d.CERT ?? null,
      WEBADDR: d.WEBADDR ?? null,
      CITY: d.CITY ?? null,
      STALP: d.STALP ?? null,
    };
  });
  return { total, records };
}

// Throws when a field this script asks for is empty (null or "") in every row of
// the whole download. That means the register does not have a field of that name.
export function assertNoEmptyField(records) {
  if (records.length === 0) return;
  const empty = FIELDS.filter((f) => records.every((r) => r[f] === null || r[f] === undefined || r[f] === ''));
  if (empty.length > 0) {
    throw new Error(
      `The register sent no value for ${empty.join(', ')} in any of ${records.length} rows. Check the field name${empty.length > 1 ? 's' : ''} asked for.`,
    );
  }
}

// Asks page after page, one at a time, until all institutions are received.
// fetchFn(url) must resolve to a fetch Response. Any non-2xx answer throws.
export async function fetchAll(fetchFn) {
  const records = [];
  const urls = [];
  let total = Infinity;
  while (records.length < total) {
    const url = buildUrl(records.length);
    urls.push(url);
    const res = await fetchFn(url);
    if (!res.ok) {
      throw new Error(`The register refused or failed: HTTP ${res.status} ${res.statusText ?? ''}`.trim());
    }
    const page = parseAnswer(await res.json());
    total = page.total;
    if (page.records.length === 0 && records.length < total) {
      throw new Error(
        `The register reported ${total} institutions but sent ${records.length}, then an empty page.`,
      );
    }
    records.push(...page.records);
  }
  assertNoEmptyField(records);
  return { records, total, urls };
}

export async function saveCopy(dir, { records, urls }, now = new Date()) {
  await mkdir(dir, { recursive: true });
  const note = {
    addressAsked: urls[0],
    requestsMade: urls.length,
    requestedAt: now.toISOString(),
    institutionsReceived: records.length,
  };
  await writeFile(join(dir, DATA_FILE), JSON.stringify(records, null, 2) + '\n');
  await writeFile(join(dir, NOTE_FILE), JSON.stringify(note, null, 2) + '\n');
  return note;
}

async function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const now = new Date();
  const result = await fetchAll((url) => fetch(url, { headers: { accept: 'application/json' } }));
  const note = await saveCopy(join(root, 'data', 'cache'), result, now);
  console.log(`Saved ${note.institutionsReceived} institutions to data/cache/${DATA_FILE}.`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`fetch:register stopped. ${err.message}`);
    process.exit(1);
  });
}

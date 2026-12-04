// Downloads the Nevada branch events of the FDIC register's history (closings are among them) into data/cache/.
// Asks only https://api.fdic.gov/banks/history. No key. One request at a time.
// On any refusal or error it stops, saves nothing and tries nothing else.
// Writes data/cache/fdic-closings.json and its note. Never touches the institutions copy.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
export const BASE_URL = 'https://api.fdic.gov/banks/history';
// Field names as the register's history definitions give them (api.fdic.gov/banks/docs/history_properties.yaml).
export const FIELDS = [
  'TRANSNUM', 'CERT', 'INSTNAME', 'CHANGECODE', 'CHANGECODE_DESC', 'ORG_ROLE_CDE',
  'PROCDATE', 'EFFDATE', 'ENDDATE', 'UNINUM',
  'OFF_NUM', 'OFF_NAME', 'OFF_PADDR', 'OFF_PCITY', 'OFF_PSTALP', 'OFF_PZIP5',
  'OFF_LATITUDE', 'OFF_LONGITUDE',
  'FRM_CERT', 'FRM_INSTNAME', 'FRM_OFF_NUM', 'FRM_OFF_NAME',
  'FRM_OFF_PADDR', 'FRM_OFF_PCITY', 'FRM_OFF_PSTALP', 'FRM_OFF_PZIP5',
];
export const STATE = 'NV';
export const PAGE_SIZE = 10000;
export const DATA_FILE = 'fdic-closings.json';
export const NOTE_FILE = 'fdic-closings.note.json';
// No filter on the event code: the documentation does not say which code is a closing.
// The saved copy keeps CHANGECODE and CHANGECODE_DESC so the closing code can be read from real rows.
export function buildUrl(offset, limit = PAGE_SIZE) {
  const params = new URLSearchParams({
    filters: `(OFF_PSTALP:"${STATE}" OR FRM_OFF_PSTALP:"${STATE}")`,
    fields: FIELDS.join(','),
    sort_by: 'TRANSNUM',
    sort_order: 'ASC',
    limit: String(limit),
    offset: String(offset),
  });
  return `${BASE_URL}?${params}`;
}
// Turns one answer ({ meta: { total }, data: [{ data: {...} }] }) into { total, records }.
// Throws if the shape is not that.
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
    return Object.fromEntries(FIELDS.map((f) => [f, d[f] ?? null]));
  });
  return { total, records };
}
// Asks page after page, one at a time, until all records are received.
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
      throw new Error(`The register reported ${total} records but sent ${records.length}, then an empty page.`);
    }
    records.push(...page.records);
  }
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
  const now = new Date();
  const result = await fetchAll((url) => fetch(url, { headers: { accept: 'application/json' } }));
  const note = await saveCopy(join(root, 'data', 'cache'), result, now);
  console.log(`Saved ${note.recordsReceived} history records to data/cache/${DATA_FILE}.`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`fetch:closings stopped. ${err.message}`);
    process.exit(1);
  });
}

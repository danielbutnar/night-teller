// Downloads the Census ZIP gazetteer (one zip holding one text file) into data/cache/.
// The address is not written here from memory: SOURCE_URL stays a placeholder until
// Daniel copies it from the Census page. While it is unset, main stops and asks nothing.
// One request, no key. On any refusal or error it stops, saves nothing and tries nothing else.
// The zip is read with Node's own zlib. No package.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, inflateRawSync } from 'node:zlib';

export const SOURCE_URL =
  'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2026_Gazetteer/2026_Gaz_zcta_national.zip';
export const DATA_FILE = 'census-gazetteer.txt';
export const NOTE_FILE = 'census-gazetteer.note.json';

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_END = 0x06054b50;
const SIG_ZIP64_LOCATOR = 0x07064b50;
const SIG_ZIP64_END = 0x06064b50;

// Takes the one file out of a zip held in memory. Returns { name, bytes }.
// Throws, saying which, on: no end record (cut short), a ZIP64 record, more than one
// file, an encrypted file, a method other than stored (0) or deflate (8), or a size
// or checksum that does not match.
export function unzipSingleFile(zip) {
  const buf = Buffer.from(zip);
  let end = -1;
  for (let i = buf.length - 22; i >= 0 && i >= buf.length - 22 - 65535; i--) {
    if (buf.readUInt32LE(i) === SIG_END) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('The zip has no end record; it arrived cut short or is not a zip.');
  if (
    (end >= 20 && buf.readUInt32LE(end - 20) === SIG_ZIP64_LOCATOR) ||
    buf.readUInt16LE(end + 10) === 0xffff ||
    buf.readUInt32LE(end + 16) === 0xffffffff ||
    buf.includes(Buffer.from(new Uint32Array([SIG_ZIP64_END]).buffer))
  ) {
    throw new Error('The zip has a ZIP64 record; this script does not read ZIP64.');
  }
  const count = buf.readUInt16LE(end + 10);
  if (count > 1) throw new Error(`The zip holds more than one file (${count}); this script reads one.`);
  if (count === 0) throw new Error('The zip holds no file.');
  const cd = buf.readUInt32LE(end + 16);
  if (cd + 46 > buf.length || buf.readUInt32LE(cd) !== SIG_CENTRAL) {
    throw new Error('The zip central directory is damaged or cut short.');
  }
  const flags = buf.readUInt16LE(cd + 8);
  const method = buf.readUInt16LE(cd + 10);
  const crc = buf.readUInt32LE(cd + 16);
  const compSize = buf.readUInt32LE(cd + 20);
  const size = buf.readUInt32LE(cd + 24);
  const nameLen = buf.readUInt16LE(cd + 28);
  const localOffset = buf.readUInt32LE(cd + 42);
  const name = buf.toString('utf8', cd + 46, cd + 46 + nameLen);
  if (flags & 1) throw new Error('The zip file is encrypted; this script does not read it.');
  if (method !== 0 && method !== 8) {
    throw new Error(`The zip uses compression method ${method}; this script reads only stored (0) or deflate (8).`);
  }
  if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== SIG_LOCAL) {
    throw new Error('The zip local header is damaged or cut short.');
  }
  const start = localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
  if (start + compSize > buf.length) throw new Error('The zip data is cut short.');
  const raw = buf.subarray(start, start + compSize);
  const bytes = method === 0 ? Buffer.from(raw) : inflateRawSync(raw);
  if (bytes.length !== size) throw new Error('The zip file size does not match its record.');
  if (crc32(bytes) !== crc) throw new Error('The zip file checksum does not match its record.');
  return { name, bytes };
}

// Counts data rows: lines after the header with as many fields as the header.
// The delimiter is a tab when the header has one, else a pipe.
export function parseAnswer(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  if (lines.length === 0) return { rows: 0 };
  const delim = lines[0].includes('\t') ? '\t' : '|';
  const width = lines[0].split(delim).length;
  return { rows: lines.slice(1).filter((l) => l.split(delim).length === width).length };
}

// Asks the given address once. fetchFn(url) must resolve to a fetch Response.
// Any non-2xx answer throws. Returns { text, name, urls }.
export async function fetchAll(fetchFn, url) {
  const urls = [url];
  const res = await fetchFn(url);
  if (!res.ok) {
    throw new Error(`The Census refused or failed: HTTP ${res.status} ${res.statusText ?? ''}`.trim());
  }
  const zip = Buffer.from(await res.arrayBuffer());
  const { name, bytes } = unzipSingleFile(zip);
  return { text: bytes.toString('utf8'), name, urls };
}

export async function saveCopy(dir, { text, name, urls }, now = new Date()) {
  await mkdir(dir, { recursive: true });
  const note = {
    addressAsked: urls[0],
    zipAddress: urls[0],
    fileInsideZip: name,
    requestedAt: now.toISOString(),
    rowsReceived: parseAnswer(text).rows,
  };
  await writeFile(join(dir, DATA_FILE), Buffer.from(text, 'utf8'));
  await writeFile(join(dir, NOTE_FILE), JSON.stringify(note, null, 2) + '\n');
  return note;
}

export async function main({
  sourceUrl = SOURCE_URL,
  fetchFn = (url) => fetch(url),
  dir = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'data', 'cache'),
  now = new Date(),
} = {}) {
  if (!sourceUrl || sourceUrl.startsWith('ADDRESS_TBD')) {
    throw new Error('The source address is not set. Daniel copies it from the Census page into SOURCE_URL.');
  }
  const result = await fetchAll(fetchFn, sourceUrl);
  const note = await saveCopy(dir, result, now);
  console.log(`Saved ${note.rowsReceived} rows to data/cache/${DATA_FILE}.`);
  return note;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`fetch:gazetteer stopped. ${err.message}`);
    process.exit(1);
  });
}

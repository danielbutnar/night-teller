// Pure parsers for the saved Census gazetteer file and its note. No file access, no network.
// The file is pipe-delimited with a header row; the columns used are GEOID, INTPTLAT, INTPTLONG.

export const GAZETTEER_FILE = 'data/cache/census-gazetteer.txt';
export const GAZETTEER_NOTE_FILE = 'data/cache/census-gazetteer.note.json';

const COLUMNS = ['GEOID', 'INTPTLAT', 'INTPTLONG'] as const;

export interface GazetteerReadResult {
  centres: Map<string, { lat: number; lon: number }>;
  leftOut: number;
}

export interface GazetteerNote {
  requestedAt: string;
  rowsReceived: number;
}

function finiteNumber(v: string): number | undefined {
  const t = v.trim();
  if (t === '') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export function parseGazetteer(text: string): GazetteerReadResult {
  const lines = text.split('\n').map((l) => l.replace(/\r$/, ''));
  const headerLine = lines.find((l) => l.trim() !== '');
  if (headerLine === undefined) {
    throw new Error(`${GAZETTEER_FILE}: the file has no header line`);
  }
  const header = headerLine.split('|').map((c) => c.trim());
  const index: Record<string, number> = {};
  for (const column of COLUMNS) {
    const i = header.indexOf(column);
    if (i < 0) {
      throw new Error(`${GAZETTEER_FILE}: the header lacks column ${column}`);
    }
    index[column] = i;
  }

  const rows = lines
    .slice(lines.indexOf(headerLine) + 1)
    .filter((l) => l.trim() !== '')
    .map((l) => l.split('|'));

  if (rows.length > 0) {
    for (const column of COLUMNS) {
      if (rows.every((r) => (r[index[column]] ?? '').trim() === '')) {
        throw new Error(`${GAZETTEER_FILE}: column ${column} is empty in every row`);
      }
    }
  }

  // Duplicates are checked on every five-digit postcode before any row is left out.
  const listed = new Set<string>();
  for (const r of rows) {
    const id = (r[index.GEOID] ?? '').trim();
    if (!/^\d{5}$/.test(id)) continue;
    if (listed.has(id)) {
      throw new Error(`${GAZETTEER_FILE}: postcode ${id} stands on more than one row`);
    }
    listed.add(id);
  }

  const centres = new Map<string, { lat: number; lon: number }>();
  let leftOut = 0;
  for (const r of rows) {
    const geoid = (r[index.GEOID] ?? '').trim();
    const lat = finiteNumber(r[index.INTPTLAT] ?? '');
    const lon = finiteNumber(r[index.INTPTLONG] ?? '');
    if (!/^\d{5}$/.test(geoid) || lat === undefined || lon === undefined) {
      leftOut += 1;
      continue;
    }
    centres.set(geoid, { lat, lon });
  }
  return { centres, leftOut };
}

export function parseGazetteerNote(json: string): GazetteerNote {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error(`${GAZETTEER_NOTE_FILE}: not valid JSON`);
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error(`${GAZETTEER_NOTE_FILE}: expected an object`);
  }
  const o = data as Record<string, unknown>;
  if (typeof o.requestedAt !== 'string') {
    throw new Error(`${GAZETTEER_NOTE_FILE}: lacks requestedAt`);
  }
  if (typeof o.rowsReceived !== 'number') {
    throw new Error(`${GAZETTEER_NOTE_FILE}: lacks rowsReceived`);
  }
  return { requestedAt: o.requestedAt, rowsReceived: o.rowsReceived };
}

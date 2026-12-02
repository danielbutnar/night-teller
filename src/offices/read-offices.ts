// Pure parsers for the saved FDIC offices file and its note. No file access, no network.

export const OFFICES_FILE = 'data/cache/fdic-offices.json';
export const OFFICES_NOTE_FILE = 'data/cache/fdic-offices.note.json';

// Decision B: only SERVTYPE 11 and 12 count as full-service offices.
export const COUNTED_SERVTYPES = [11, 12];

const REQUESTED_FIELDS = ['CERT', 'UNINUM', 'LATITUDE', 'LONGITUDE', 'ADDRESS', 'CITY', 'ZIP', 'SERVTYPE'];

export interface Office {
  cert: number;
  officeNumber: number;
  lat: number;
  lon: number;
  address: { street: string; city: string; zip: string };
  openFullService: boolean;
}

export interface OfficesReadResult {
  offices: Office[];
  leftOut: number;
}

export interface OfficesNote {
  requestedAt: string;
  recordsReceived: number;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function parseJson(text: string, file: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${file}: not valid JSON`);
  }
}

function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || v === '';
}

function wholeNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isInteger(v) ? v : undefined;
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number(v.trim());
  return undefined;
}

function finiteNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return undefined;
}

function text(v: unknown): string {
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
}

export function parseOffices(json: string): OfficesReadResult {
  const data = parseJson(json, OFFICES_FILE);
  if (!Array.isArray(data)) {
    throw new Error(`${OFFICES_FILE}: expected an array of offices`);
  }
  data.forEach((item, i) => {
    if (!isObject(item)) throw new Error(`${OFFICES_FILE}: element ${i} is not an object`);
  });
  const records = data as Record<string, unknown>[];

  if (records.length > 0) {
    for (const field of REQUESTED_FIELDS) {
      if (records.every((r) => isEmpty(r[field]))) {
        throw new Error(`${OFFICES_FILE}: field ${field} is empty in every record`);
      }
    }
  }

  // Duplicates are checked on every whole-number UNINUM before any record is left out.
  const seen = new Set<number>();
  for (const r of records) {
    const n = wholeNumber(r.UNINUM);
    if (n === undefined) continue;
    if (seen.has(n)) {
      throw new Error(`${OFFICES_FILE}: Office_Number ${n} stands on more than one record`);
    }
    seen.add(n);
  }

  const offices: Office[] = [];
  let leftOut = 0;
  for (const r of records) {
    const cert = wholeNumber(r.CERT);
    const officeNumber = wholeNumber(r.UNINUM);
    const lat = finiteNumber(r.LATITUDE);
    const lon = finiteNumber(r.LONGITUDE);
    const servType = wholeNumber(r.SERVTYPE);
    if (
      cert === undefined ||
      officeNumber === undefined ||
      lat === undefined ||
      lon === undefined ||
      servType === undefined ||
      isEmpty(r.ADDRESS) ||
      isEmpty(r.CITY) ||
      isEmpty(r.ZIP)
    ) {
      leftOut += 1;
      continue;
    }
    offices.push({
      cert,
      officeNumber,
      lat,
      lon,
      address: { street: text(r.ADDRESS), city: text(r.CITY), zip: text(r.ZIP) },
      openFullService: COUNTED_SERVTYPES.includes(servType),
    });
  }
  return { offices, leftOut };
}

export function parseOfficesNote(json: string): OfficesNote {
  const data = parseJson(json, OFFICES_NOTE_FILE);
  if (!isObject(data)) {
    throw new Error(`${OFFICES_NOTE_FILE}: expected an object`);
  }
  if (typeof data.requestedAt !== 'string') {
    throw new Error(`${OFFICES_NOTE_FILE}: lacks requestedAt`);
  }
  if (typeof data.recordsReceived !== 'number') {
    throw new Error(`${OFFICES_NOTE_FILE}: lacks recordsReceived`);
  }
  return { requestedAt: data.requestedAt, recordsReceived: data.recordsReceived };
}

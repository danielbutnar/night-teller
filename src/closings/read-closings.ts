// Pure parsers for the saved FDIC closings copy and its note. No file access, no network, no key.

export const CLOSINGS_FILE = 'data/cache/fdic-closings.json';
export const CLOSINGS_NOTE_FILE = 'data/cache/fdic-closings.note.json';
export const CLOSING_CODE = 721;

export interface ClosingEvent {
  cert: number;
  instName: string;
  transNum: number;
  uninum: number;
  closingDate: string; // the first ten characters of EFFDATE, YYYY-MM-DD, as written
  closingYear: number; // the first four characters of closingDate
  offAddr: string;
  offCity: string;
  offZip: string;
  offLat: number | undefined; // finite number, else undefined (Position_Not_Recorded)
  offLon: number | undefined;
}

export interface ClosingsReadResult {
  events: ClosingEvent[];
  latestYear: number | undefined;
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

// True when the text is a calendar date written YYYY-MM-DD.
function isCalendarDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m === null) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1] as number;
  return d <= days;
}

export function parseClosings(json: string): ClosingsReadResult {
  const data = parseJson(json, CLOSINGS_FILE);
  if (!Array.isArray(data)) {
    throw new Error(`${CLOSINGS_FILE}: expected an array of records`);
  }
  data.forEach((item, i) => {
    if (!isObject(item)) throw new Error(`${CLOSINGS_FILE}: record ${i} is not an object`);
  });
  const records = data as Record<string, unknown>[];

  // Only a Closing_Event is checked: records of other codes may hold a null CERT in the real file.
  const checked = records.flatMap((r, i) => {
    if (r.CHANGECODE !== CLOSING_CODE) return [];
    const cert = wholeNumber(r.CERT);
    if (cert === undefined) throw new Error(`${CLOSINGS_FILE}: record ${i} has no whole-number CERT`);
    const eff = typeof r.EFFDATE === 'string' ? r.EFFDATE.slice(0, 10) : '';
    if (!isCalendarDate(eff)) {
      throw new Error(`${CLOSINGS_FILE}: record ${i} has an EFFDATE that does not start with a date written YYYY-MM-DD`);
    }
    return [{ r, cert, eff }];
  });

  const byKey = new Map<string, ClosingEvent>();
  for (const { r, cert, eff } of checked) {
    const transNum = wholeNumber(r.TRANSNUM) ?? 0;
    const uninum = wholeNumber(r.UNINUM) ?? 0;
    const key = `${uninum}|${eff}`;
    const existing = byKey.get(key);
    if (existing !== undefined && existing.transNum <= transNum) continue;
    byKey.set(key, {
      cert,
      instName: text(r.INSTNAME),
      transNum,
      uninum,
      closingDate: eff,
      closingYear: Number(eff.slice(0, 4)),
      offAddr: text(r.OFF_PADDR),
      offCity: text(r.OFF_PCITY),
      offZip: text(r.OFF_PZIP5),
      offLat: finiteNumber(r.OFF_LATITUDE),
      offLon: finiteNumber(r.OFF_LONGITUDE),
    });
  }
  const events = [...byKey.values()];
  let latestYear: number | undefined;
  for (const e of events) if (latestYear === undefined || e.closingYear > latestYear) latestYear = e.closingYear;
  return { events, latestYear };
}

export function parseClosingsNote(json: string): { requestedAt: string } {
  const data = parseJson(json, CLOSINGS_NOTE_FILE);
  if (!isObject(data)) throw new Error(`${CLOSINGS_NOTE_FILE}: expected an object`);
  if (typeof data.requestedAt !== 'string') throw new Error(`${CLOSINGS_NOTE_FILE}: lacks requestedAt`);
  return { requestedAt: data.requestedAt };
}

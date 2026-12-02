// Register readers (spec: account-join, Requirement 2). Pure parsers: no file, no network.
// CITY and STALP are dropped here (2.3).

export const REGISTER_FILE = 'data/cache/fdic-institutions.json';
export const NOTE_FILE = 'data/cache/fdic-institutions.note.json';

export interface Institution {
  name: string;
  cert: number;
  webAddr: string;
}

export interface RegisterNote {
  requestedAt: string;
}

function parseJson(json: string, file: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    throw new Error(`${file}: not valid JSON`);
  }
}

export function parseRegister(json: string): Institution[] {
  const data = parseJson(json, REGISTER_FILE);
  if (!Array.isArray(data)) throw new Error(`${REGISTER_FILE}: not an array`);
  return data.map((o: unknown, i: number): Institution => {
    if (typeof o !== 'object' || o === null || Array.isArray(o)) {
      throw new Error(`${REGISTER_FILE}: element ${i} is not an object`);
    }
    const r = o as Record<string, unknown>;
    for (const f of ['NAME', 'CERT', 'WEBADDR']) {
      if (!(f in r)) throw new Error(`${REGISTER_FILE}: element ${i} lacks ${f}`);
    }
    if (typeof r.NAME !== 'string') throw new Error(`${REGISTER_FILE}: element ${i} has no text NAME`);
    const cert = typeof r.CERT === 'string' && /^\d+$/.test(r.CERT) ? Number(r.CERT) : r.CERT;
    if (typeof cert !== 'number' || !Number.isFinite(cert)) {
      throw new Error(`${REGISTER_FILE}: element ${i} has no numeric CERT`);
    }
    const web = r.WEBADDR;
    if (web !== null && typeof web !== 'string') throw new Error(`${REGISTER_FILE}: element ${i} has a bad WEBADDR`);
    return { name: r.NAME, cert, webAddr: web ?? '' };
  });
}

export function parseRegisterNote(json: string): RegisterNote {
  const data = parseJson(json, NOTE_FILE);
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error(`${NOTE_FILE}: not an object`);
  }
  const at = (data as Record<string, unknown>).requestedAt;
  if (typeof at !== 'string') throw new Error(`${NOTE_FILE}: requestedAt is missing`);
  return { requestedAt: at };
}

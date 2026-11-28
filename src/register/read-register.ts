// Pure parsers for the saved FDIC register and its note. No file access, no network.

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

export function parseRegister(json: string): Institution[] {
  const data = parseJson(json, REGISTER_FILE);
  if (!Array.isArray(data)) {
    throw new Error(`${REGISTER_FILE}: expected an array of institutions`);
  }
  return data.map((item, i) => {
    if (!isObject(item)) {
      throw new Error(`${REGISTER_FILE}: element ${i} is not an object`);
    }
    const { NAME, CERT, WEBADDR } = item;
    if (typeof NAME !== 'string') throw new Error(`${REGISTER_FILE}: element ${i} lacks NAME`);
    if (typeof CERT !== 'number') throw new Error(`${REGISTER_FILE}: element ${i} lacks CERT`);
    if (WEBADDR !== null && typeof WEBADDR !== 'string') throw new Error(`${REGISTER_FILE}: element ${i} lacks WEBADDR`);
    return { name: NAME, cert: CERT, webAddr: WEBADDR ?? '' };
  });
}

export function parseRegisterNote(json: string): RegisterNote {
  const data = parseJson(json, NOTE_FILE);
  if (!isObject(data)) {
    throw new Error(`${NOTE_FILE}: expected an object`);
  }
  if (typeof data.requestedAt !== 'string') {
    throw new Error(`${NOTE_FILE}: lacks requestedAt`);
  }
  return { requestedAt: data.requestedAt };
}

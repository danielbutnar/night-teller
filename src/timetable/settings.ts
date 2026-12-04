export interface TripsSettings {
  serviceDay: string;
  startTime: string;
  startSeconds: number;
  reachKm: number;
}

const FILE = 'data/trips-settings.json';

function fault(what: string): Error {
  return new Error(`${FILE}: ${what}`);
}

/** Reads the text of data/trips-settings.json. The caller reads the file; this function never touches the disk. */
export function parseTripsSettings(text: string | undefined): TripsSettings {
  if (text === undefined) throw fault('file missing');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw fault('not valid JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw fault('must hold a JSON object');
  const { serviceDay, startTime, reachKm } = raw as Record<string, unknown>;

  if (typeof serviceDay !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(serviceDay)) {
    throw fault('serviceDay must be YYYY-MM-DD');
  }
  const [y, mo, d] = serviceDay.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) {
    throw fault('serviceDay is not a real calendar day');
  }

  const m = typeof startTime === 'string' ? /^(\d{2}):(\d{2})$/.exec(startTime) : null;
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw fault('startTime must be HH:MM');

  if (typeof reachKm !== 'number' || !Number.isFinite(reachKm) || reachKm <= 0) {
    throw fault('reachKm must be a number greater than 0');
  }

  return {
    serviceDay,
    startTime: startTime as string,
    startSeconds: Number(m[1]) * 3600 + Number(m[2]) * 60,
    reachKm,
  };
}

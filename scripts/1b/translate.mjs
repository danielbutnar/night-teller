// The translation shared by both adapters of experiment 1b: a generated case into the register
// records, the join result and the positions that each arm's code reads. It holds no rule of the
// feature: every event of the case becomes one record, whatever its code, its bank or its distance.

export const POSTCODE = '89169';
export const CENTRE = { lat: 36.17, lon: -115.14 };
/** One model step of dist is this many degrees of latitude (about 1.1 km), due north of the centre. */
const STEP_DEGREES = 0.01;

/** A translation fault: the translation broke the model's order of a distance and the reach. It is not a mismatch. */
export class TranslationFault extends Error {
  constructor(message) {
    super(message);
    this.name = 'TranslationFault';
  }
}

export function positionOf(dist) {
  return { lat: CENTRE.lat + dist * STEP_DEGREES, lon: CENTRE.lon };
}

const two = (n) => String(n).padStart(2, '0');

/** The EFFDATE of an event, as the runner scripts/1b/Run.lean writes it. */
export function effdateOf(e) {
  return `${String(e.y).padStart(4, '0')}-${two(e.m)}-${two(e.d)}T00:00:00`;
}

/** One register record for each event of the case, in the case's order. */
export function recordsFor(c) {
  return c.events.map((e, i) => {
    const p = positionOf(e.dist);
    return {
      CERT: e.bank,
      INSTNAME: `institution ${e.bank}`,
      UNINUM: e.id,
      TRANSNUM: i + 1,
      CHANGECODE: e.code,
      EFFDATE: effdateOf(e),
      OFF_PADDR: `street ${e.id}`,
      OFF_PCITY: 'city',
      OFF_PZIP5: POSTCODE,
      OFF_LATITUDE: p.lat,
      OFF_LONGITUDE: p.lon,
    };
  });
}

/** One row of the table for each bank of the case, tied to that bank. */
export function joinFor(c) {
  const rows = c.banks.map((_, i) => ({ row: i + 1 }));
  const joinResults = new Map(
    c.banks.map((cert, i) => [i + 1, { outcome: 'tied', institution: { cert }, addressMissing: false }]),
  );
  return { rows, joinResults };
}

/**
 * Asserts that each event's distance keeps the model's side of the reach: dist below the reach
 * gives a distance within the arm's reach test, dist above it gives one beyond it.
 * Cases with a dist equal to the reach are excluded before this is called.
 */
export function translationCheck(c, reachKm, distanceKm, allowance) {
  for (const e of c.events) {
    const km = distanceKm(CENTRE, positionOf(e.dist));
    const within = km <= reachKm * (1 + allowance);
    if (within !== e.dist < c.reach) {
      throw new TranslationFault(`translation fault: dist ${e.dist}, reach ${c.reach}; case ${JSON.stringify(c)}`);
    }
  }
}

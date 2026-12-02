import { describe, expect, it } from 'vitest';
import { parseOffices, parseOfficesNote } from '../src/offices/read-offices.js';

const OFFICES_FILE = 'data/cache/fdic-offices.json';
const NOTE_FILE = 'data/cache/fdic-offices.note.json';

// Made-up offices. No bank name or figure from the project's tables.
let counter = 0;
const made = (over: Record<string, unknown> = {}): Record<string, unknown> => {
  counter += 1;
  return {
    CERT: String(90000 + counter),
    UNINUM: String(700000 + counter),
    LATITUDE: 36.1 + counter / 1000,
    LONGITUDE: -115.1 - counter / 1000,
    ADDRESS: `${counter} Example Street`,
    CITY: 'Testville',
    ZIP: '89000',
    SERVTYPE: 11,
    STNAME: 'Testland',
    ...over,
  };
};

const without = (o: Record<string, unknown>, ...fields: string[]): Record<string, unknown> => {
  const copy = { ...o };
  for (const f of fields) delete copy[f];
  return copy;
};

function message(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    return (e as Error).message;
  }
  return '';
}

const parse = (records: unknown[]) => parseOffices(JSON.stringify(records));

describe('parseOffices', () => {
  // Requirements 13.1, 4.3, 9.3
  it('reads CERT, UNINUM, LATITUDE, LONGITUDE, ADDRESS, CITY, ZIP and SERVTYPE of well-formed records, CERT and UNINUM as whole numbers', () => {
    const a = made({ CERT: '90100', UNINUM: '800100', LATITUDE: 36.25, LONGITUDE: -115.5, ADDRESS: '1 Alpha Road', CITY: 'Alphaville', ZIP: '89101', SERVTYPE: 12 });
    const b = made({ CERT: 90200, UNINUM: 800200, LATITUDE: 36.5, LONGITUDE: -115.75, ADDRESS: '2 Beta Road', CITY: 'Betaville', ZIP: '89102', SERVTYPE: 11 });
    const out = parse([a, b]);
    expect(out.leftOut).toBe(0);
    expect(out.offices).toHaveLength(2);
    const [oa, ob] = out.offices;
    expect(oa.cert).toBe(90100);
    expect(oa.officeNumber).toBe(800100);
    expect(typeof oa.cert).toBe('number');
    expect(typeof oa.officeNumber).toBe('number');
    expect(oa.lat).toBe(36.25);
    expect(oa.lon).toBe(-115.5);
    expect(oa.openFullService).toBe(true);
    const addr = JSON.stringify(oa.address);
    expect(addr).toContain('1 Alpha Road');
    expect(addr).toContain('Alphaville');
    expect(addr).toContain('89101');
    expect(ob.cert).toBe(90200);
    expect(ob.officeNumber).toBe(800200);
    expect(ob.lat).toBe(36.5);
    expect(ob.lon).toBe(-115.75);
    expect(JSON.stringify(ob.address)).toContain('2 Beta Road');
  });

  // Requirements 4.5, 4.6, 4.7, 4.11, 10.8, 10.12
  it.each([
    ['LATITUDE'],
    ['LONGITUDE'],
    ['CERT'],
    ['UNINUM'],
    ['SERVTYPE'],
  ])('a record lacking %s alone is left out and counted once', (field) => {
    const good = made();
    const bad = made({ [field]: null });
    const out = parse([good, bad, made()]);
    expect(out.offices).toHaveLength(2);
    expect(out.leftOut).toBe(1);
    expect(out.offices.map((o) => o.officeNumber)).not.toContain(Number(bad.UNINUM));
  });

  // Requirements 4.5, 4.6, 4.7, 4.11, 10.8, 10.12
  it('a record whose field is absent (not null) is left out and counted once', () => {
    const out = parse([made(), without(made(), 'SERVTYPE'), made()]);
    expect(out.offices).toHaveLength(2);
    expect(out.leftOut).toBe(1);
  });

  // Requirements 4.10, 10.12
  it('a record lacking position, CERT, Office_Number and SERVTYPE together is counted once', () => {
    const bad = made({ LATITUDE: null, LONGITUDE: null, CERT: null, UNINUM: null, SERVTYPE: null });
    const out = parse([made(), bad, made()]);
    expect(out.offices).toHaveLength(2);
    expect(out.leftOut).toBe(1);
  });

  // Requirements 4.10, 10.12
  it('several different bad records are each counted once', () => {
    const out = parse([
      made(),
      made({ LATITUDE: null }),
      made({ CERT: null, SERVTYPE: null }),
      made({ UNINUM: null, LONGITUDE: null }),
      made(),
    ]);
    expect(out.offices).toHaveLength(2);
    expect(out.leftOut).toBe(3);
  });

  // Requirements 4.6, 4.7
  it.each([
    ['CERT', 12.5],
    ['CERT', '12.5'],
    ['CERT', 'abc'],
    ['UNINUM', 12.5],
    ['UNINUM', '12.5'],
    ['UNINUM', 'abc'],
  ])('a %s of %j that is not a whole number leaves the record out', (field, value) => {
    const out = parse([made(), made({ [field]: value }), made()]);
    expect(out.offices).toHaveLength(2);
    expect(out.leftOut).toBe(1);
  });

  // Requirements 4.1, 4.2, 4.11
  it.each([13, 14, 16, 21])('a SERVTYPE of %i is kept with openFullService false', (code) => {
    const out = parse([made({ SERVTYPE: 11 }), made({ SERVTYPE: code })]);
    expect(out.leftOut).toBe(0);
    expect(out.offices).toHaveLength(2);
    expect(out.offices[1].openFullService).toBe(false);
  });

  // Requirements 4.1, 4.3
  it.each([11, 12])('a SERVTYPE of %i gives openFullService true', (code) => {
    const out = parse([made({ SERVTYPE: code }), made({ SERVTYPE: 21 })]);
    expect(out.offices[0].openFullService).toBe(true);
  });

  // Requirement 13.2
  it.each(['CERT', 'UNINUM', 'LATITUDE', 'LONGITUDE', 'ADDRESS', 'CITY', 'ZIP', 'SERVTYPE'])(
    'throws naming %s when it is null in every record',
    (field) => {
      const msg = message(() => parse([made({ [field]: null }), made({ [field]: null })]));
      expect(msg).toContain(field);
      expect(msg).toContain(OFFICES_FILE);
    },
  );

  // Requirement 13.2
  it('throws naming the field when it is empty text in every record', () => {
    const msg = message(() => parse([made({ CITY: '' }), made({ CITY: '' })]));
    expect(msg).toContain('CITY');
  });

  // Requirement 13.9
  it('throws naming the number when one Office_Number stands on two records', () => {
    const msg = message(() => parse([made({ UNINUM: '77001' }), made(), made({ UNINUM: '77001' })]));
    expect(msg).toContain('77001');
    expect(msg).toContain(OFFICES_FILE);
  });

  // Requirement 13.9
  it('throws naming the number when one Office_Number stands on two records, one of them lacking CERT', () => {
    const msg = message(() =>
      parse([made({ UNINUM: '77002' }), made(), made({ UNINUM: '77002', CERT: null })]),
    );
    expect(msg).toContain('77002');
    expect(msg).toContain(OFFICES_FILE);
  });

  // Requirements 9.3, 10.8, 10.12
  it.each(['ADDRESS', 'CITY', 'ZIP'])(
    'a record lacking %s while other records carry it is left out and counted once',
    (field) => {
      const bad = made({ [field]: null });
      const out = parse([made(), bad, made(), without(made(), field)]);
      expect(out.offices).toHaveLength(2);
      expect(out.leftOut).toBe(2);
      expect(out.offices.map((o) => o.officeNumber)).not.toContain(Number(bad.UNINUM));
    },
  );

  // Requirements 10.4
  it('throws naming the offices file when the text is not valid JSON', () => {
    expect(message(() => parseOffices('{not json'))).toContain(OFFICES_FILE);
  });

  // Requirement 10.4
  it('throws naming the offices file when the JSON is not an array', () => {
    expect(message(() => parseOffices(JSON.stringify({ CERT: 1 })))).toContain(OFFICES_FILE);
  });

  // Requirement 10.4
  it('throws naming the offices file when an element is not an object', () => {
    expect(message(() => parse([made(), 7]))).toContain(OFFICES_FILE);
  });
});

describe('parseOfficesNote', () => {
  // Requirements 10.5, 8.2
  it('returns requestedAt and recordsReceived', () => {
    const note = { requestedAt: '2026-01-02T03:04:05.000Z', recordsReceived: 3, address: 'x' };
    const out = parseOfficesNote(JSON.stringify(note));
    expect(out.requestedAt).toBe('2026-01-02T03:04:05.000Z');
    expect(out.recordsReceived).toBe(3);
  });

  // Requirement 10.5
  it('throws naming the note file when the text is not valid JSON', () => {
    expect(message(() => parseOfficesNote('nope'))).toContain(NOTE_FILE);
  });

  // Requirement 10.5
  it('throws naming the note file when the JSON is not an object', () => {
    expect(message(() => parseOfficesNote('[]'))).toContain(NOTE_FILE);
  });

  // Requirement 10.5
  it('throws naming the note file when requestedAt is missing', () => {
    expect(message(() => parseOfficesNote(JSON.stringify({ recordsReceived: 1 })))).toContain(NOTE_FILE);
  });

  // Requirement 10.5
  it('throws naming the note file when recordsReceived is missing', () => {
    expect(message(() => parseOfficesNote(JSON.stringify({ requestedAt: '2026-01-02T03:04:05.000Z' })))).toContain(NOTE_FILE);
  });

  // Requirement 10.5
  it('throws naming the note file when recordsReceived is not a number', () => {
    const note = { requestedAt: '2026-01-02T03:04:05.000Z', recordsReceived: 'many' };
    expect(message(() => parseOfficesNote(JSON.stringify(note)))).toContain(NOTE_FILE);
  });
});

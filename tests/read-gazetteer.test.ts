import { describe, expect, it } from 'vitest';
import { parseGazetteer, parseGazetteerNote } from '../src/gazetteer/read-gazetteer.js';

const GAZETTEER_FILE = 'data/cache/census-gazetteer.txt';
const NOTE_FILE = 'data/cache/census-gazetteer.note.json';

const HEADER = 'GEOID|GEOIDFQ|ALAND|AWATER|ALAND_SQMI|AWATER_SQMI|INTPTLAT|INTPTLONG';

// Made-up rows. The coordinates are invented, not any real postcode's.
const row = (geoid: string, lat: string, lon: string) =>
  [geoid, `860Z200US${geoid}`, '1000', '10', '0.4', '0.0', lat, lon].join('|');

const file = (...rows: string[]) => [HEADER, ...rows].join('\n') + '\n';

function message(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    return (e as Error).message;
  }
  return '';
}

describe('parseGazetteer', () => {
  // Requirements 2.1, 2.6
  it('reads well-formed rows to postcode -> position and keeps a leading zero', () => {
    const out = parseGazetteer(file(row('00501', '40.5', '-73.25'), row('89101', '36.125', '-115.5')));
    expect(out.leftOut).toBe(0);
    expect(out.centres.size).toBe(2);
    expect(out.centres.get('00501')).toEqual({ lat: 40.5, lon: -73.25 });
    expect(out.centres.get('89101')).toEqual({ lat: 36.125, lon: -115.5 });
    expect(out.centres.has('501')).toBe(false);
  });

  // Requirements 10.8, 10.12, 13.4
  it('leaves out a row with no postcode and counts it once', () => {
    const out = parseGazetteer(file(row('89101', '36.1', '-115.5'), row('', '36.2', '-115.4')));
    expect(out.centres.size).toBe(1);
    expect(out.leftOut).toBe(1);
  });

  // Requirements 10.8, 10.12
  it('leaves out a row with no position and counts it once', () => {
    const out = parseGazetteer(file(row('89101', '36.1', '-115.5'), row('89102', '', '-115.4')));
    expect([...out.centres.keys()]).toEqual(['89101']);
    expect(out.leftOut).toBe(1);
  });

  // Requirements 10.12
  it('counts a row lacking postcode and position once, not twice', () => {
    const out = parseGazetteer(file(row('89101', '36.1', '-115.5'), row('', '', '')));
    expect(out.centres.size).toBe(1);
    expect(out.leftOut).toBe(1);
  });

  // Requirements 10.8, 13.2
  it.each(['GEOID', 'INTPTLAT', 'INTPTLONG'])(
    'throws naming the column when %s is empty in every row',
    (column) => {
      const make = (geoid: string, lat: string, lon: string) =>
        row(
          column === 'GEOID' ? '' : geoid,
          column === 'INTPTLAT' ? '' : lat,
          column === 'INTPTLONG' ? '' : lon,
        );
      const text = file(make('89101', '36.1', '-115.5'), make('89102', '36.2', '-115.4'));
      const msg = message(() => parseGazetteer(text));
      expect(msg).toContain(column);
      expect(msg).toContain(GAZETTEER_FILE);
    },
  );

  // Requirement 13.5
  it('throws naming the postcode when it stands on two rows', () => {
    const text = file(row('89101', '36.1', '-115.5'), row('89102', '36.2', '-115.4'), row('89101', '36.3', '-115.3'));
    const msg = message(() => parseGazetteer(text));
    expect(msg).toContain('89101');
    expect(msg).toContain(GAZETTEER_FILE);
  });

  // Requirement 13.5
  it('throws naming the postcode when it stands on two rows, one of them without a latitude', () => {
    const text = file(row('89101', '36.1', '-115.5'), row('89102', '36.2', '-115.4'), row('89101', '', '-115.3'));
    const msg = message(() => parseGazetteer(text));
    expect(msg).toContain('89101');
    expect(msg).toContain(GAZETTEER_FILE);
  });

  // Requirement 13.1, 13.2
  it.each(['GEOID', 'INTPTLAT', 'INTPTLONG'])(
    'throws naming the column and the file when the header lacks %s',
    (column) => {
      const header = HEADER.split('|')
        .filter((c) => c !== column)
        .join('|');
      const text = `${header}\n89101|x|1|1|1|1|36.1|-115.5\n`;
      const msg = message(() => parseGazetteer(text));
      expect(msg).toContain(column);
      expect(msg).toContain(GAZETTEER_FILE);
    },
  );
});

describe('parseGazetteerNote', () => {
  // Requirements 8.3, 13.x
  it('returns requestedAt and rowsReceived', () => {
    const note = { requestedAt: '2026-01-02T03:04:05.000Z', rowsReceived: 12 };
    expect(parseGazetteerNote(JSON.stringify(note))).toMatchObject({
      requestedAt: '2026-01-02T03:04:05.000Z',
      rowsReceived: 12,
    });
  });

  // Requirement 10.7
  it('throws naming the note file when the text is not valid JSON', () => {
    expect(message(() => parseGazetteerNote('nope'))).toContain(NOTE_FILE);
  });

  // Requirement 10.7
  it('throws naming the note file when the JSON is not an object', () => {
    expect(message(() => parseGazetteerNote('[]'))).toContain(NOTE_FILE);
  });

  // Requirement 10.7
  it('throws naming the note file when requestedAt is missing', () => {
    expect(message(() => parseGazetteerNote(JSON.stringify({ rowsReceived: 1 })))).toContain(NOTE_FILE);
  });

  // Requirement 10.7
  it('throws naming the note file when rowsReceived is missing', () => {
    expect(
      message(() => parseGazetteerNote(JSON.stringify({ requestedAt: '2026-01-02T03:04:05.000Z' }))),
    ).toContain(NOTE_FILE);
  });
});

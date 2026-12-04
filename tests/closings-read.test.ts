import { describe, expect, it } from 'vitest';
import {
  CLOSINGS_FILE,
  CLOSINGS_NOTE_FILE,
  parseClosings,
  parseClosingsNote,
} from '../src/closings/read-closings.js';

// A made-up record of the saved file's shape.
function rec(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    TRANSNUM: 10,
    CERT: 111,
    INSTNAME: 'Made Up Bank',
    CHANGECODE: 721,
    ORG_ROLE_CDE: 'BR',
    EFFDATE: '2020-05-17T00:00:00',
    UNINUM: 5001,
    OFF_PADDR: '1 TEST STREET',
    OFF_PCITY: 'TESTVILLE',
    OFF_PZIP5: '89000',
    OFF_LATITUDE: 36.1,
    OFF_LONGITUDE: -115.2,
    FRM_CERT: null,
    FRM_INSTNAME: null,
    ...over,
  };
}
const read = (records: unknown[]) => parseClosings(JSON.stringify(records));

describe('closings reader', () => {
  it('Requirement 1.1 and 1.10: an empty array gives no event and no latest year', () => {
    expect(read([])).toEqual({ events: [], latestYear: undefined });
  });

  it('Requirement 1.1 and 1.10: one record is returned once with its fields as the file holds them', () => {
    const r = read([rec()]);
    expect(r.events).toEqual([
      {
        cert: 111,
        instName: 'Made Up Bank',
        transNum: 10,
        uninum: 5001,
        closingDate: '2020-05-17',
        closingYear: 2020,
        offAddr: '1 TEST STREET',
        offCity: 'TESTVILLE',
        offZip: '89000',
        offLat: 36.1,
        offLon: -115.2,
      },
    ]);
    expect(r.latestYear).toBe(2020);
  });

  it('Requirement 1.8 and 1.10: a time of day near midnight does not move the date', () => {
    const r = read([
      rec({ UNINUM: 1, EFFDATE: '2019-01-01T00:00:00' }),
      rec({ UNINUM: 2, EFFDATE: '2018-12-31T23:59:59' }),
    ]);
    const byUninum = (n: number) => r.events.find((e) => e.uninum === n);
    expect(byUninum(1)?.closingDate).toBe('2019-01-01');
    expect(byUninum(1)?.closingYear).toBe(2019);
    expect(byUninum(2)?.closingDate).toBe('2018-12-31');
    expect(byUninum(2)?.closingYear).toBe(2018);
  });

  it('Requirement 1.1 and 1.10: a null OFF_LATITUDE gives an event with no position', () => {
    const r = read([rec({ OFF_LATITUDE: null })]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]?.offLat).toBeUndefined();
    expect(r.events[0]?.offLon).toBe(-115.2);
  });

  it('Requirement 1.1 and 1.10: a null FRM_CERT does not stop the record being read', () => {
    expect(read([rec({ FRM_CERT: null })]).events).toHaveLength(1);
  });

  it('Requirement 1.1, 1.2 and 1.10: records of other codes are left out and do not set the latest year', () => {
    const r = read([
      rec({ UNINUM: 1, EFFDATE: '2021-03-01T00:00:00' }),
      rec({ UNINUM: 2, CHANGECODE: 713, EFFDATE: '2025-03-01T00:00:00' }),
      rec({ UNINUM: 3, CHANGECODE: 711, EFFDATE: '2024-03-01T00:00:00' }),
    ]);
    expect(r.events.map((e) => e.uninum)).toEqual([1]);
    expect(r.latestYear).toBe(2021);
  });

  it('Requirement 1.1 and 1.10: two records of one UNINUM and one date count once, with the smaller TRANSNUM', () => {
    const r = read([
      rec({ TRANSNUM: 30, UNINUM: 7 }),
      rec({ TRANSNUM: 20, UNINUM: 7, EFFDATE: '2020-05-17T12:00:00' }),
    ]);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]?.transNum).toBe(20);
  });

  it('Requirement 1.1 and 1.10: two records of one UNINUM on different dates are two events', () => {
    const r = read([
      rec({ TRANSNUM: 30, UNINUM: 7, EFFDATE: '2018-01-01T00:00:00' }),
      rec({ TRANSNUM: 20, UNINUM: 7, EFFDATE: '2020-05-17T00:00:00' }),
    ]);
    expect(r.events).toHaveLength(2);
    expect(r.latestYear).toBe(2020);
  });

  it('Requirement 1.4: text that is not JSON fails naming the closings file', () => {
    expect(() => parseClosings('{nope')).toThrow(CLOSINGS_FILE);
  });

  it('Requirement 1.4: JSON that is not an array of objects fails naming the closings file', () => {
    expect(() => parseClosings('{}')).toThrow(CLOSINGS_FILE);
    expect(() => parseClosings('[1]')).toThrow(CLOSINGS_FILE);
  });

  it('Requirement 1.5: a record with no whole-number CERT fails naming the file and its position', () => {
    const records = [rec({ UNINUM: 1 }), rec({ UNINUM: 2, CERT: 'abc' })];
    expect(() => read(records)).toThrow(CLOSINGS_FILE);
    expect(() => read(records)).toThrow(/1/);
  });

  it('Requirement 1.5: a record whose EFFDATE is not a calendar date fails naming the file and its position', () => {
    for (const bad of ['2019-02-30T00:00:00', 'soon', null, '19-01-01']) {
      const records = [rec({ UNINUM: 1 }), rec({ UNINUM: 2 }), rec({ UNINUM: 3, EFFDATE: bad })];
      expect(() => read(records)).toThrow(CLOSINGS_FILE);
      expect(() => read(records)).toThrow(/record 2\b/);
    }
  });

  it('Requirement 1.1 and 1.5: a record of another code with no CERT is not a Closing_Event and does not fail the read', () => {
    expect(read([rec({ CHANGECODE: 712, CERT: null, EFFDATE: 'x' })]).events).toEqual([]);
  });

  it('Requirement 1.3: the note gives its requestedAt', () => {
    expect(parseClosingsNote('{"requestedAt":"2026-01-02T03:04:05.000Z","recordsReceived":3}')).toEqual({
      requestedAt: '2026-01-02T03:04:05.000Z',
    });
  });

  it('Requirement 1.6: a note that is not JSON fails naming the note file', () => {
    expect(() => parseClosingsNote('nope')).toThrow(CLOSINGS_NOTE_FILE);
  });

  it('Requirement 1.6: a note with no text requestedAt fails naming the note file', () => {
    expect(() => parseClosingsNote('{}')).toThrow(CLOSINGS_NOTE_FILE);
    expect(() => parseClosingsNote('{"requestedAt":5}')).toThrow(CLOSINGS_NOTE_FILE);
  });
});

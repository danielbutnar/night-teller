import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { distanceKm } from '../src/distance/great-circle.js';
import { computeAnswer } from '../src/answer/answer.js';
import { joinAccounts } from '../src/join/join.js';
import {
  CENTRE,
  POSTCODE,
  SOURCE_DATES,
  LEFT_OUT,
  makeGazetteer,
  inst,
  row,
  office,
  compute,
} from './answer-generators.js';

afterEach(() => vi.unstubAllGlobals());

describe('postcode not in the gazetteer', () => {
  it('returns postcode-not-in-gazetteer with the gazetteer date, all three source dates and the left-out counts', () => {
    // Requirements 2.2, 2.3, 2.4, 8.6, 8.7
    const r = compute([row(1, 1)], [inst(1)], [office(1, 101, 0.01)], 10, '00002');
    expect(r.kind).toBe('postcode-not-in-gazetteer');
    if (r.kind !== 'postcode-not-in-gazetteer') return;
    expect(r.statement).toContain(SOURCE_DATES.gazetteerReadAt);
    expect(r.sourceDates).toEqual(SOURCE_DATES);
    expect(r.leftOut).toEqual(LEFT_OUT);
  });

  it('takes the centre from the gazetteer only: a neighbouring postcode is never used', () => {
    // Requirements 2.3, 2.4. The office is next to 00003 and far from 00001; asking for 00002 (absent) uses neither.
    const far = { lat: 40, lon: -110 };
    const gaz = makeGazetteer([
      ['00001', CENTRE],
      ['00003', far],
    ]);
    const o = office(1, 101, 0.01); // near 00001
    expect(compute([row(1, 1)], [inst(1)], [o], 10, '00002', gaz).kind).toBe('postcode-not-in-gazetteer');
    expect(compute([row(1, 1)], [inst(1)], [o], 10, '00003', gaz).kind).toBe('none-nearby');
    expect(compute([row(1, 1)], [inst(1)], [o], 10, '00001', gaz).kind).toBe('listed');
  });
});

describe('none nearby', () => {
  it('is returned when no candidate is in reach', () => {
    // Requirement 7.1
    expect(compute([row(1, 1)], [inst(1)], [office(1, 101, 1)], 10).kind).toBe('none-nearby');
  });
  it('is returned when the table holds no Tied_Row', () => {
    // Requirement 7.6
    expect(compute([], [inst(1)], [office(1, 101, 0.01)]).kind).toBe('none-nearby');
  });
});

describe('a listed answer', () => {
  it('carries the Nearest_Office address, city, zip and position and the row\'s own cells', () => {
    // Requirements 5.7, 9.3, 8.4
    const rows = [row(1, 1, { bankNameOnPage: 'Page Name One', accountName: 'Account One', dateRead: '2004-05-06' })];
    const r = compute(rows, [inst(1)], [office(1, 101, 0.01)]);
    if (r.kind !== 'listed') throw new Error('expected a list');
    expect(r.listed).toHaveLength(1);
    const l = r.listed[0]!;
    expect(l.nearestOffice).toEqual({
      officeNumber: 101,
      address: '101 Test Street',
      city: 'Testville',
      zip: '00001',
      lat: CENTRE.lat + 0.01,
      lon: CENTRE.lon,
    });
    expect(l.bankNameOnPage).toBe('Page Name One');
    expect(l.accountName).toBe('Account One');
    expect(l.pageAddress).toBe(rows[0]!.pageAddress);
    expect(l.dateRead).toBe('2004-05-06');
  });

  it('lists only the five smallest ranks when more than five institutions qualify', () => {
    // Requirement 1.4
    const certs = [1, 2, 3, 4, 5, 6, 7, 8];
    const r = compute(
      certs.map((c) => row(c, c)),
      certs.map(inst),
      [...certs].reverse().map((c) => office(c, 100 + c, c * 0.01)),
    );
    if (r.kind !== 'listed') throw new Error('expected a list');
    expect(r.listed.map((l) => l.cert)).toEqual([1, 2, 3, 4, 5]);
  });

  it('puts the smaller CERT first when two institutions are equally near', () => {
    // Requirements 6.2, 6.7
    const r = compute(
      [row(1, 9), row(2, 4)],
      [inst(9), inst(4)],
      [office(9, 101, 0.02), office(4, 102, 0.02)],
    );
    if (r.kind !== 'listed') throw new Error('expected a list');
    expect(r.listed.map((l) => l.cert)).toEqual([4, 9]);
  });

  it('takes the smaller Office_Number as Nearest_Office when two offices of one institution are equally near', () => {
    // Requirements 6.6, 6.7
    const r = compute([row(1, 1)], [inst(1)], [office(1, 205, 0.02), office(1, 105, 0.02)]);
    if (r.kind !== 'listed') throw new Error('expected a list');
    expect(r.listed[0]!.nearestOffice.officeNumber).toBe(105);
  });

  it('lists the lowest-numbered row when an institution has two Tied_Rows', () => {
    // Requirements 5.4, 5.5
    const r = compute([row(8, 1), row(3, 1)], [inst(1)], [office(1, 101, 0.01)]);
    if (r.kind !== 'listed') throw new Error('expected a list');
    expect(r.listed.map((l) => l.row)).toEqual([3]);
  });

  it('counts an office at exactly the Reach as in reach', () => {
    // Requirement 3.5: the reach is computed by distanceKm from the same two points
    const o = office(1, 101, 0.03);
    const reach = distanceKm(CENTRE, o);
    expect(compute([row(1, 1)], [inst(1)], [o], reach).kind).toBe('listed');
  });

  it('does not list an institution with offices but no Tied_Row', () => {
    // Requirements 5.1, 5.2
    const r = compute([row(1, 1)], [inst(1), inst(2)], [office(1, 101, 0.02), office(2, 102, 0.01)]);
    if (r.kind !== 'listed') throw new Error('expected a list');
    expect(r.listed.map((l) => l.cert)).toEqual([1]);
  });

  it('never counts an office that is not open full service', () => {
    // Requirements 4.1, 4.2, 4.9
    const only = compute([row(1, 1)], [inst(1)], [office(1, 101, 0.01, false)]);
    expect(only.kind).toBe('none-nearby');
    const both = compute([row(1, 1)], [inst(1)], [office(1, 101, 0.01, false), office(1, 102, 0.05, true)]);
    if (both.kind !== 'listed') throw new Error('expected a list');
    expect(both.listed[0]!.nearestOffice.officeNumber).toBe(102);
  });

  it('shows the Distance as the Bank_Distance in kilometres, with no walking or door-to-door text', () => {
    // Requirement 9.2
    const o = office(1, 101, 0.02);
    const r = compute([row(1, 1)], [inst(1)], [o]);
    if (r.kind !== 'listed') throw new Error('expected a list');
    expect(r.listed[0]!.bankDistanceKm).toBe(distanceKm(CENTRE, o));
    expect(JSON.stringify(r)).not.toMatch(/walking|door to door/i);
    const none = compute([row(1, 1)], [inst(1)], [office(1, 101, 1)]);
    expect(JSON.stringify(none)).not.toMatch(/walking|door to door/i);
  });
  it('lists an office exactly at the Reach despite rounding, and not one beyond it by 1e-9', () => {
    // Requirement 3.5. The office lies 0.03 degrees north; 36 + 0.03 is not exactly 0.03 from 36 in floating point.
    const reachKm = 3 * 0.01 * (Math.PI / 180) * 6371;
    const rows = [row(1, 1)];
    const offices = [office(1, 101, 0.03)];
    expect(compute(rows, [inst(1)], offices, reachKm).kind).toBe('listed');
    expect(compute(rows, [inst(1)], offices, reachKm * (1 - 1e-9)).kind).toBe('none-nearby');
  });
});

describe('purity', () => {
  it('writes no file and calls no network function while computing', () => {
    // Requirements 10.1, 10.9, 10.11
    const spy = vi.fn(() => {
      throw new Error('network called');
    });
    vi.stubGlobal('fetch', spy);
    const rows = [row(1, 1)];
    const joinResults = joinAccounts(rows, [inst(1)], []);
    const offices = [office(1, 101, 0.01)];
    const before = JSON.stringify([rows, offices]);
    const r = computeAnswer(POSTCODE, 10, makeGazetteer(), joinResults, offices, rows, SOURCE_DATES, LEFT_OUT);
    expect(r.kind).toBe('listed');
    expect(spy).not.toHaveBeenCalled();
    expect(JSON.stringify([rows, offices])).toBe(before);
    const source = readFileSync('src/answer/answer.ts', 'utf8');
    expect(source).not.toMatch(/from 'node:|from "node:|require\(|\bfetch\(|writeFile|appendFile|createWriteStream/);
  });
});

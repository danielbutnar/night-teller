import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { closingWorldArb, runClosed, CENTRE, ZIP_IN, type RawRecord } from './closings-generators.js';

// Feature: closed-branches, Property 5: Irrelevant records never change the closed branches
// Validates: Requirements 1.1, 2.4, 2.5, 12.6

const extra = (over: RawRecord): RawRecord => ({
  TRANSNUM: 9000,
  CERT: 1,
  INSTNAME: 'Made Up Extra',
  CHANGECODE: 721,
  EFFDATE: '2023-01-01T00:00:00',
  UNINUM: 777777,
  OFF_PADDR: '1 EXTRA ROAD',
  OFF_PCITY: 'TESTVILLE',
  OFF_PZIP5: ZIP_IN,
  OFF_LATITUDE: CENTRE.lat + 0.01,
  OFF_LONGITUDE: CENTRE.lon,
  FRM_CERT: null,
  ...over,
});

describe('irrelevant records', () => {
  it('Requirement 12.6 (Property 5): a record of another code, or a code-721 record of a CERT no row ties, leaves the list unchanged', () => {
    fc.assert(
      fc.property(closingWorldArb, fc.constantFrom(0, 1, 2, 3), fc.constantFrom(713, 711, 712, 100), (w, which, code) => {
        const reach = w.reaches[which % w.reaches.length] as number;
        const base = runClosed(w, reach, w.records).closed;
        const otherCode = runClosed(w, reach, [...w.records, extra({ CHANGECODE: code })]).closed;
        expect(otherCode.list).toEqual(base.list);
        expect(otherCode.summary).toEqual(base.summary);
        const untied = runClosed(w, reach, [...w.records, extra({ CERT: 99999, FRM_CERT: 1 })]).closed;
        expect(untied.list).toEqual(base.list);
      }),
      { numRuns: 300 },
    );
  });

  it('Requirement 1.1 (Property 5): a record identical by UNINUM and date to one already present changes nothing', () => {
    fc.assert(
      fc.property(closingWorldArb, fc.constantFrom(0, 1, 2, 3), fc.nat(50), (w, which, pick) => {
        const reach = w.reaches[which % w.reaches.length] as number;
        const base = runClosed(w, reach, w.records).closed;
        const closings = w.records.filter((r) => r.CHANGECODE === 721);
        const source = closings[pick % Math.max(1, closings.length)];
        if (source === undefined) return;
        const withDup = [...w.records, { ...source, TRANSNUM: (source.TRANSNUM as number) + 100000, INSTNAME: 'Changed' }];
        const again = runClosed(w, reach, withDup).closed;
        expect(again.list).toEqual(base.list);
        expect(again.summary).toEqual(base.summary);
      }),
      { numRuns: 300 },
    );
  });

  it('Requirement 2.4 (Property 5): changing any FRM_ field changes neither the list nor the summary', () => {
    fc.assert(
      fc.property(closingWorldArb, fc.constantFrom(0, 1, 2, 3), fc.integer({ min: 1, max: 99999 }), (w, which, frm) => {
        const reach = w.reaches[which % w.reaches.length] as number;
        const base = runClosed(w, reach, w.records).closed;
        const changed = w.records.map((r) => ({
          ...r,
          FRM_CERT: frm,
          FRM_INSTNAME: `Other ${frm}`,
          FRM_OFF_PADDR: 'ELSEWHERE',
        }));
        const again = runClosed(w, reach, changed).closed;
        expect(again.list).toEqual(base.list);
        expect(again.summary).toEqual(base.summary);
      }),
      { numRuns: 300 },
    );
  });
});

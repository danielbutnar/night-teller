import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { closingWorldArb, runClosed } from './closings-generators.js';

// Feature: closed-branches, Property 6: The summary conserves and splits the total by year
// Validates: Requirements 4.1, 4.3, 4.4, 4.5, 4.7, 4.9, 12.5

describe('closed summary', () => {
  it('Requirement 4.9 and 12.5 (Property 6): before plus the year counts is the total, with every year kept in order', () => {
    fc.assert(
      fc.property(closingWorldArb, fc.constantFrom(0, 1, 2, 3), (w, which) => {
        const reach = w.reaches[which % w.reaches.length] as number;
        const { closed } = runClosed(w, reach, w.records);
        const s = closed.summary;
        expect(s.closedTotal).toBe(closed.list.length);
        expect(s.beforeCount + s.yearCounts.reduce((n, y) => n + y.count, 0)).toBe(s.closedTotal);

        // Latest year, by a separate calculation: the first four characters of EFFDATE of every code-721 record.
        const years = w.records.filter((r) => r.CHANGECODE === 721).map((r) => Number(String(r.EFFDATE).slice(0, 4)));
        const latest = years.length === 0 ? undefined : Math.max(...years);
        const expectedYears: number[] = [];
        if (latest !== undefined) for (let y = 2019; y <= latest; y++) expectedYears.push(y);
        expect(s.yearCounts.map((y) => y.year)).toEqual(expectedYears);

        for (const y of s.yearCounts) {
          expect(y.count).toBe(closed.list.filter((b) => Number(b.closing.closingDate.slice(0, 4)) === y.year).length);
        }
        expect(s.beforeCount).toBe(closed.list.filter((b) => Number(b.closing.closingDate.slice(0, 4)) < 2019).length);
      }),
      { numRuns: 300 },
    );
  });
});

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';
import { distanceKm } from '../src/distance/great-circle.js';
import {
  CASE_COUNT,
  ROOT,
  TranslationFault,
  boundaryTags,
  buildReport,
  caseArbitrary,
  caseToFixtures,
  codeRowIds,
  compareAll,
  compareResults,
  encodeCase,
  joinedFilePath,
  parseLeanLine,
  translationCheck,
} from '../scripts/lean-diff.mjs';

// Feature: proved-rules, tasks 7.1 to 7.3 and 9.1: tests of the differential test's own plumbing.
// Validates: Requirements 9.1, 9.2, 9.4, 9.5, 9.6, 9.8, 9.10, 9.11, 9.12, 9.13, 9.14, 11.1
// No test here runs Lean.

type Case = {
  offices: { cert: number; officeNumber: number; openFullService: boolean; dist: number }[];
  rows: { cert: number; rowId: number }[];
  reach: number;
};

const office = (cert: number, officeNumber: number, dist: number, openFullService = true) => ({
  cert,
  officeNumber,
  openFullService,
  dist,
});

describe('encoding, comparison and report', () => {
  it('encodeCase writes one line of integers, lists length-prefixed', () => {
    const c: Case = {
      offices: [office(7, 1, 3)],
      rows: [
        { cert: 7, rowId: 5 },
        { cert: 8, rowId: 6 },
      ],
      reach: 4,
    };
    // one office (cert 7, number 1, open 1, dist 3), two rows (7,5) (8,6), reach 4
    expect(encodeCase(c)).toBe('1 7 1 1 3 2 7 5 8 6 4');
  });

  it('encodeCase keeps several rows of one cert', () => {
    const c: Case = {
      offices: [],
      rows: [
        { cert: 7, rowId: 9 },
        { cert: 7, rowId: 2 },
        { cert: 7, rowId: 4 },
      ],
      reach: 1,
    };
    expect(encodeCase(c)).toBe('0 3 7 9 7 2 7 4 1');
  });

  it('buildReport has exactly the fields cases, agree, firstMismatch', () => {
    const report = buildReport([{ case: {}, agree: true, lean: [1], code: [1] }]);
    expect(Object.keys(report).sort()).toEqual(['agree', 'cases', 'firstMismatch']);
    expect(report).toEqual({ cases: 1, agree: 1, firstMismatch: null });
  });

  it('buildReport records the first disagreement and none after it', () => {
    const outcomes = [
      { case: 'a', agree: true, lean: [1], code: [1] },
      { case: 'b', agree: false, lean: [2], code: [3] },
      { case: 'c', agree: false, lean: [4], code: [5] },
      { case: 'd', agree: true, lean: [], code: [] },
    ];
    expect(buildReport(outcomes)).toEqual({
      cases: 2,
      agree: 1,
      firstMismatch: { case: 'b', lean: [2], code: [3] },
    });
  });

  it('compareResults needs the same rowIds in the same order', () => {
    expect(compareResults([1, 2], [1, 2])).toBe(true);
    expect(compareResults([], [])).toBe(true);
    expect(compareResults([2, 1], [1, 2])).toBe(false);
    expect(compareResults([1], [1, 2])).toBe(false);
    expect(compareResults(null, [])).toBe(false);
  });

  it('a malformed answer line counts as a disagreement', () => {
    expect(parseLeanLine('ERR')).toBeNull();
    expect(parseLeanLine('1 x')).toBeNull();
    expect(parseLeanLine('')).toEqual([]);
    expect(parseLeanLine('3 4\r')).toEqual([3, 4]);
    const c: Case = { offices: [], rows: [], reach: 1 };
    const { outcomes } = compareAll([c], ['ERR']);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0].agree).toBe(false);
    expect(buildReport(outcomes)).toMatchObject({ cases: 1, agree: 0 });
    // A run that gave no line at all is a disagreement too.
    expect(compareAll([c], [null]).outcomes[0].agree).toBe(false);
  });
});

describe('the generator', () => {
  const samples = fc.sample(caseArbitrary, { numRuns: 1000, seed: 7 }) as Case[];

  it('caseArbitrary reaches every boundary case within 1000 samples', () => {
    const seen = new Set<string>();
    for (const c of samples) {
      for (const [tag, on] of Object.entries(boundaryTags(c))) if (on) seen.add(tag);
    }
    for (const tag of [
      'noCandidates',
      'exactlyFive',
      'exactlySix',
      'distEqualsReach',
      'closedOffice',
      'twoOfficesOneCert',
    ]) {
      expect(seen.has(tag), tag).toBe(true);
    }
  });

  it('caseArbitrary produces cases with several rows of one cert', () => {
    expect(samples.some((c) => boundaryTags(c).severalRowsOneCert)).toBe(true);
  });

  it('every sampled case has distinct row ids', () => {
    for (const c of samples) {
      expect(new Set(c.rows.map((r) => r.rowId)).size).toBe(c.rows.length);
    }
  });
});

describe('the translation', () => {
  const two: Case = {
    offices: [office(1, 1, 1), office(2, 1, 2), office(3, 1, 2)],
    rows: [{ cert: 1, rowId: 1 }],
    reach: 2,
  };

  it('a smaller dist gives a strictly smaller distanceKm', () => {
    const fx = caseToFixtures(two);
    const km = fx.offices.map((o: { lat: number; lon: number }) => distanceKm(fx.centre, o));
    expect(km[0]).toBeLessThan(km[1]);
  });

  it('equal dist gives identical coordinates', () => {
    const fx = caseToFixtures(two);
    expect(fx.offices[1].lat).toBe(fx.offices[2].lat);
    expect(fx.offices[1].lon).toBe(fx.offices[2].lon);
  });

  it('reach equal to the dist of an office is the value distanceKm returns for that office', () => {
    const fx = caseToFixtures(two);
    expect(fx.reachKm).toBe(distanceKm(fx.centre, fx.offices[1]));
  });

  it('translationCheck passes on the boundary cases', () => {
    const boundary: Case[] = [
      two,
      { offices: [], rows: [], reach: 1 },
      { offices: [office(1, 1, 0), office(1, 2, 0, false)], rows: [{ cert: 1, rowId: 3 }], reach: 6 },
    ];
    for (const c of boundary) expect(() => translationCheck(c, caseToFixtures(c))).not.toThrow();
    const sampled = fc.sample(caseArbitrary, { numRuns: 300, seed: 11 }) as Case[];
    for (const c of sampled) expect(() => translationCheck(c, caseToFixtures(c))).not.toThrow();
  });

  it('translationCheck fails on a deliberately order-breaking translation and raises a translation fault, not a mismatch', () => {
    const fx = caseToFixtures(two);
    const swapped = { ...fx, offices: [...fx.offices] };
    swapped.offices[0] = { ...fx.offices[0], lat: fx.offices[1].lat };
    swapped.offices[1] = { ...fx.offices[1], lat: fx.offices[0].lat };
    expect(() => translationCheck(two, swapped)).toThrow(TranslationFault);
    try {
      translationCheck(two, swapped);
    } catch (error) {
      expect((error as Error).name).toBe('TranslationFault');
      expect((error as Error).message).toContain('translation fault');
    }
  });

  it('translationCheck fails when the reach breaks the order against an office', () => {
    const fx = caseToFixtures(two);
    const broken = { ...fx, reachKm: 0 };
    expect(() => translationCheck(two, broken)).toThrow(TranslationFault);
  });

  it('fixtures keep several rows of one cert', () => {
    const c: Case = {
      offices: [office(4, 1, 1)],
      rows: [
        { cert: 4, rowId: 9 },
        { cert: 4, rowId: 2 },
      ],
      reach: 3,
    };
    const fx = caseToFixtures(c);
    expect(fx.rows).toHaveLength(2);
    const certs = [...fx.joinResults.values()].map((j: { institution: { cert: number } }) => j.institution.cert);
    expect(certs).toEqual([4, 4]);
    // step 4 of the source keeps the lower row number
    expect(codeRowIds(fx)).toEqual([2]);
  });
});

describe('the run', () => {
  const good: Case = { offices: [office(1, 1, 1)], rows: [{ cert: 1, rowId: 4 }], reach: 2 };
  const bad: Case = { offices: [office(1, 1, Number.NaN)], rows: [{ cert: 1, rowId: 5 }], reach: 2 };

  it('the joined file path is under data/derived', () => {
    const rel = relative(ROOT, joinedFilePath());
    expect(rel.split(sep).slice(0, 2)).toEqual(['data', 'derived']);
  });

  it('a translation fault stops the run and is not counted in cases or agree', () => {
    const result = compareAll([good, bad, good], ['4', '5', '4']) as {
      outcomes: { agree: boolean }[];
      fault?: { message: string };
    };
    expect(result.fault).toBeDefined();
    expect(result.outcomes).toHaveLength(1);
    expect(buildReport(result.outcomes)).toEqual({ cases: 1, agree: 1, firstMismatch: null });
  });

  it('a translation fault is not recorded as firstMismatch', () => {
    const result = compareAll([bad], ['not an answer']);
    expect(result.fault).toBeDefined();
    expect(buildReport(result.outcomes).firstMismatch).toBeNull();
  });

  it('translationCheck runs before the comparison of each case', () => {
    // The answer line for the bad case is wrong as well, but the case is a fault, never a mismatch.
    const result = compareAll([bad], ['99']);
    expect(result.outcomes).toHaveLength(0);
    expect(result.fault?.message).toContain('translation fault');
  });

  it('the case count configured is at least 1000', () => {
    expect(CASE_COUNT).toBeGreaterThanOrEqual(1000);
  });

  it('the script text names no path under data/accounts and no network call', () => {
    const text = readFileSync(resolve(ROOT, 'scripts', 'lean-diff.mjs'), 'utf8');
    expect(text).not.toContain('data/accounts');
    expect(text).not.toContain('data\\accounts');
    expect(text).not.toMatch(/\bfetch\s*\(|https?:\/\/|node:https?|node:net|node:dgram/);
  });
});

describe('the report of the run', () => {
  const file = resolve(ROOT, 'docs', 'kiro', 'evidence', 'lean-diff.json');
  const present = existsSync(file);

  // Skipped only when the file is absent; the task then reports "not run".
  it.skipIf(!present)(
    'docs/kiro/evidence/lean-diff.json, when present, has exactly the fields cases, agree and firstMismatch, with cases at least 1000',
    () => {
      const report = JSON.parse(readFileSync(file, 'utf8'));
      expect(Object.keys(report).sort()).toEqual(['agree', 'cases', 'firstMismatch']);
      expect(report.cases).toBeGreaterThanOrEqual(1000);
    },
  );
});

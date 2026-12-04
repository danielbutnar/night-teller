import { describe, expect, it } from 'vitest';
import { buildClosedView } from '../src/closings/view-model.js';
import type { ClosedBranch, ClosedResult } from '../src/closings/compute-closings.js';

function branch(over: Partial<ClosedBranch['closing']> = {}, notRecorded = false): ClosedBranch {
  return {
    closing: {
      cert: 1,
      instName: 'Made Up Name',
      transNum: 7,
      uninum: 8,
      closingDate: '2020-06-15',
      closingYear: 2020,
      offAddr: '1 MADE UP ROAD',
      offCity: 'TESTVILLE',
      offZip: '00002',
      offLat: 36.1,
      offLon: -115,
      ...over,
    },
    distanceKm: 11.1,
    positionNotRecorded: notRecorded,
  };
}

function result(list: ClosedBranch[]): ClosedResult {
  return {
    list,
    summary: {
      closedTotal: list.length,
      beforeCount: 0,
      yearCounts: [
        { year: 2019, count: 0 },
        { year: 2020, count: list.length },
      ],
    },
    unplacedCount: 3,
  };
}

const base = {
  answerKind: 'located' as const,
  closingsUsable: true,
  requestedAt: 'made-up-date-0001',
  notLoadedPath: null,
  postcodeAsTyped: '00001',
  reachAsTyped: '12.5',
};

describe('closed view model', () => {
  it('Requirement 8.1: a Located_Answer with usable closings gives the shown kind with the list, summary and date label', () => {
    const v = buildClosedView({ ...base, result: result([branch()]) });
    expect(v.kind).toBe('shown');
    if (v.kind !== 'shown') return;
    expect(v.branches).toHaveLength(1);
    expect(v.noneClosedStatement).toBeNull();
    expect(v.summary.closedTotalLine).toContain('1');
    expect(v.summary.beforeLine).toContain('before 2019');
    expect(v.summary.yearLines).toEqual([
      { year: 2019, count: 0 },
      { year: 2020, count: 1 },
    ]);
  });

  it('Requirement 8.2: an empty list gives the None_Closed_Statement with the Reach and Postcode as typed and a Closed_Total of 0', () => {
    const v = buildClosedView({ ...base, result: result([]) });
    expect(v.kind).toBe('shown');
    if (v.kind !== 'shown') return;
    expect(v.noneClosedStatement).toContain('12.5');
    expect(v.noneClosedStatement).toContain('00001');
    expect(v.summary.closedTotalLine).toContain('0');
    expect(v.branches).toEqual([]);
  });

  it('Requirement 8.3: the None_Closed_Statement does not say that no bank has a closed branch or that the history is complete', () => {
    const v = buildClosedView({ ...base, result: result([]) });
    if (v.kind !== 'shown') throw new Error('expected shown');
    const s = (v.noneClosedStatement ?? '').toLowerCase();
    expect(s).not.toMatch(/no bank/);
    expect(s).not.toMatch(/complete|every|all banks|all closings/);
    expect(s).not.toMatch(/\bclosed\b/);
    expect(s).toMatch(/saved fdic/);
  });

  it('Requirement 8.4: the Closings_Date_Label carries a distinct made-up requestedAt unchanged', () => {
    const v = buildClosedView({ ...base, requestedAt: 'zz-9 made up', result: result([]) });
    if (v.kind !== 'shown') throw new Error('expected shown');
    expect(v.dateLabel).toBe('FDIC branch history, read on zz-9 made up');
  });

  it('Requirement 9.3: the Closings_Not_Loaded_Statement names the first failing closings file in loader order', () => {
    const v = buildClosedView({
      ...base,
      closingsUsable: false,
      result: null,
      requestedAt: null,
      notLoadedPath: 'data/cache/fdic-closings.json',
    });
    expect(v).toEqual({
      kind: 'not-loaded',
      message: 'FDIC branch history not loaded; no closings are shown. File: data/cache/fdic-closings.json',
    });
  });

  it('Requirement 9.4 and 8.5: a non-Located_Answer gives hidden, loaded or not', () => {
    expect(buildClosedView({ ...base, answerKind: 'not-located', result: null })).toEqual({ kind: 'hidden' });
    expect(
      buildClosedView({ ...base, answerKind: 'not-located', closingsUsable: false, result: null, notLoadedPath: 'x' }),
    ).toEqual({ kind: 'hidden' });
  });

  it('Requirement 11.5: a branch view carries only the name, address, date and position flag, with no distance and no forbidden field', () => {
    const v = buildClosedView({ ...base, result: result([branch({}, true)]) });
    if (v.kind !== 'shown') throw new Error('expected shown');
    const b = v.branches[0];
    expect(Object.keys(b ?? {}).sort()).toEqual(['addressLine', 'closingDate', 'instName', 'offZip', 'positionNotRecorded']);
    expect(b).toEqual({
      instName: 'Made Up Name',
      addressLine: '1 MADE UP ROAD, TESTVILLE 00002',
      offZip: '00002',
      closingDate: '2020-06-15',
      positionNotRecorded: true,
    });
    expect(JSON.stringify(v)).not.toMatch(/11\.1|transNum|uninum|FRM_|CHANGECODE|unplaced/i);
  });

  it('Requirement 11.7: the Unplaced_Count is not in the view', () => {
    const v = buildClosedView({ ...base, result: result([]) });
    expect(JSON.stringify(v)).not.toMatch(/\b3\b/);
  });
});

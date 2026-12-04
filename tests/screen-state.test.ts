// Example tests of the screen state and its reducer (designed-screen Requirements 2 and 6). Made-up values only.
import { describe, expect, it } from 'vitest';
import { firstState, reduce, type ScreenState } from '../src/page/screen-state.js';

const ROWS = [11, 22, 33];

// A state that differs from the first state in every field, so a change of one field is seen.
const BUSY: ScreenState = {
  postcode: '89115',
  reachRaw: '4',
  rowKeys: ROWS,
  way: 'foot',
  limitMinutes: 45,
  openRowKey: 22,
  view: 'wider-area',
  yearPick: 2021,
};

describe('the first state', () => {
  it("Req 2.5: the first state has the limit 30, the way `bus`, the view `this-trip`, the year `all` and the Trips_Record's reach (not 10) as its reach text", () => {
    const state = firstState(7);
    expect(state.limitMinutes).toBe(30);
    expect(state.way).toBe('bus');
    expect(state.view).toBe('this-trip');
    expect(state.yearPick).toBe('all');
    expect(state.reachRaw).toBe('7');
    expect(state.reachRaw).not.toBe('10');
    expect(state.openRowKey).toBeNull();
    expect(state.rowKeys).toEqual([]);
    expect(state.postcode).toBe('');
  });

  it('Req 2.13: a Trips_Record reach of 12.5 is the reach text as the number is written', () => {
    expect(firstState(12.5).reachRaw).toBe('12.5');
  });
});

describe('reduce', () => {
  it('Req 2.7: `new-answer` sets the postcode and reach text, opens the nearest row, sets `this-trip` and `all`', () => {
    const next = reduce(BUSY, { type: 'new-answer', postcode: '89169', reachRaw: '9', rowKeys: [5, 6, 7] });
    expect(next.postcode).toBe('89169');
    expect(next.reachRaw).toBe('9');
    expect(next.rowKeys).toEqual([5, 6, 7]);
    expect(next.openRowKey).toBe(5);
    expect(next.view).toBe('this-trip');
    expect(next.yearPick).toBe('all');
    // The way and the limit are the person's choices and stay.
    expect(next.way).toBe('foot');
    expect(next.limitMinutes).toBe(45);
  });

  it('Req 2.7: `new-answer` with no row opens none', () => {
    expect(reduce(BUSY, { type: 'new-answer', postcode: '89169', reachRaw: '9', rowKeys: [] }).openRowKey).toBeNull();
  });

  it('Req 2.8: `set-way` changes only the way and `set-limit` only the limit', () => {
    expect(reduce(BUSY, { type: 'set-way', way: 'bus' })).toEqual({ ...BUSY, way: 'bus' });
    expect(reduce(BUSY, { type: 'set-limit', minutes: 15 })).toEqual({ ...BUSY, limitMinutes: 15 });
  });

  it('Req 2.9, 6.4: `open-row` and `badge-pressed` open the row and leave the view, the way, the limit and the year as they were', () => {
    for (const type of ['open-row', 'badge-pressed'] as const) {
      const next = reduce(BUSY, { type, rowKey: 33 });
      expect(next).toEqual({ ...BUSY, openRowKey: 33 });
      expect(next.view).toBe('wider-area');
      expect(next.way).toBe('foot');
      expect(next.limitMinutes).toBe(45);
      expect(next.yearPick).toBe(2021);
    }
  });

  it('Req 2.10: `pick-year` sets the year and sets the view to `wider-area`', () => {
    const first = firstState(10);
    for (const year of ['before-2019', 2019, 2026, 'all'] as const) {
      const next = reduce(first, { type: 'pick-year', year });
      expect(next.yearPick).toBe(year);
      expect(next.view).toBe('wider-area');
    }
    expect(reduce(first, { type: 'pick-year', year: 2022 })).toEqual({ ...first, yearPick: 2022, view: 'wider-area' });
  });

  it('Req 2.6: `set-view` changes only the view', () => {
    expect(reduce(BUSY, { type: 'set-view', view: 'this-trip' })).toEqual({ ...BUSY, view: 'this-trip' });
  });

  it('Req 6.5: `badge-pressed` for a row key that no row holds changes no state', () => {
    expect(reduce(BUSY, { type: 'badge-pressed', rowKey: 99 })).toEqual(BUSY);
    expect(reduce(firstState(10), { type: 'badge-pressed', rowKey: 1 })).toEqual(firstState(10));
  });

  it('Req 6.8: `open-row` for a row key that no row holds changes no state either', () => {
    expect(reduce(BUSY, { type: 'open-row', rowKey: 0 })).toEqual(BUSY);
  });

  it('Req 2.7: the reducer does not change the state it was given', () => {
    const copy = structuredClone(BUSY);
    reduce(BUSY, { type: 'new-answer', postcode: '1', reachRaw: '2', rowKeys: [1] });
    reduce(BUSY, { type: 'pick-year', year: 2020 });
    expect(BUSY).toEqual(copy);
  });
});

// Feature: designed-screen, Property 14: The reducer.
// Validates: Requirements 2.7, 2.8, 2.9, 2.10, 2.11, 2.14, 6.4, 6.5.
// For any state and action: `pick-year` sets `wider-area`; `badge-pressed` and `open-row` change neither the view, the way,
// the limit nor the year; `set-way` and `set-limit` change only their field; applying the same action twice gives the same
// state as once. Made-up values only.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { reduce, type ScreenAction, type ScreenState } from '../src/page/screen-state.js';

const keyArb = fc.integer({ min: 0, max: 12 });
const yearArb = fc.oneof(fc.constant('all' as const), fc.constant('before-2019' as const), fc.integer({ min: 2019, max: 2030 }));
const wayArb = fc.constantFrom('foot' as const, 'bus' as const);
const viewArb = fc.constantFrom('this-trip' as const, 'wider-area' as const);
const limitArb = fc.constantFrom(15 as const, 30 as const, 45 as const);

// Awkward on purpose: no rows, one row, several rows, an open row that the keys do not hold.
const stateArb: fc.Arbitrary<ScreenState> = fc.record({
  postcode: fc.oneof(fc.constant(''), fc.stringMatching(/^[0-9]{5}$/)),
  reachRaw: fc.oneof(fc.constant(''), fc.constant('10'), fc.string({ maxLength: 6 })),
  rowKeys: fc.oneof(fc.constant([] as number[]), fc.uniqueArray(keyArb, { minLength: 1, maxLength: 1 }), fc.uniqueArray(keyArb, { maxLength: 8 })),
  way: wayArb,
  limitMinutes: limitArb,
  openRowKey: fc.oneof(fc.constant(null), keyArb),
  view: viewArb,
  yearPick: yearArb,
});

const actionArb: fc.Arbitrary<ScreenAction> = fc.oneof(
  fc.record({ type: fc.constant('new-answer' as const), postcode: fc.stringMatching(/^[0-9]{5}$/), reachRaw: fc.string({ maxLength: 6 }), rowKeys: fc.uniqueArray(keyArb, { maxLength: 8 }) }),
  fc.record({ type: fc.constant('set-way' as const), way: wayArb }),
  fc.record({ type: fc.constant('set-limit' as const), minutes: limitArb }),
  fc.record({ type: fc.constant('open-row' as const), rowKey: keyArb }),
  fc.record({ type: fc.constant('badge-pressed' as const), rowKey: keyArb }),
  fc.record({ type: fc.constant('set-view' as const), view: viewArb }),
  fc.record({ type: fc.constant('pick-year' as const), year: yearArb }),
);

describe('Property 14: the reducer', () => {
  it('Req 2.11: applying the same action twice gives the same state as once', () => {
    fc.assert(
      fc.property(stateArb, actionArb, (state, action) => {
        const once = reduce(state, action);
        expect(reduce(once, action)).toEqual(once);
      }),
      { numRuns: 1000 },
    );
  });

  it('Req 2.10: `pick-year` sets the year and `wider-area`, and leaves the rest', () => {
    fc.assert(
      fc.property(stateArb, yearArb, (state, year) => {
        const next = reduce(state, { type: 'pick-year', year });
        expect(next).toEqual({ ...state, yearPick: year, view: 'wider-area' });
      }),
      { numRuns: 200 },
    );
  });

  it('Req 2.9, 6.4: `badge-pressed` and `open-row` change neither the view, the way, the limit nor the year', () => {
    fc.assert(
      fc.property(stateArb, keyArb, fc.constantFrom('open-row' as const, 'badge-pressed' as const), (state, rowKey, type) => {
        const next = reduce(state, { type, rowKey });
        expect(next.view).toBe(state.view);
        expect(next.way).toBe(state.way);
        expect(next.limitMinutes).toBe(state.limitMinutes);
        expect(next.yearPick).toBe(state.yearPick);
        expect(next.postcode).toBe(state.postcode);
        expect(next.reachRaw).toBe(state.reachRaw);
        // 6.5: the row opens only when the answer holds it; otherwise nothing changes.
        expect(next.openRowKey).toBe(state.rowKeys.includes(rowKey) ? rowKey : state.openRowKey);
      }),
      { numRuns: 200 },
    );
  });

  it('Req 2.8: `set-way` and `set-limit` change only their own field', () => {
    fc.assert(
      fc.property(stateArb, wayArb, limitArb, (state, way, minutes) => {
        expect(reduce(state, { type: 'set-way', way })).toEqual({ ...state, way });
        expect(reduce(state, { type: 'set-limit', minutes })).toEqual({ ...state, limitMinutes: minutes });
      }),
      { numRuns: 200 },
    );
  });

  it('Req 2.7: `new-answer` opens the first row key (or none), sets `this-trip` and `all`, and leaves the way and the limit', () => {
    fc.assert(
      fc.property(stateArb, actionArb.filter((a) => a.type === 'new-answer'), (state, action) => {
        if (action.type !== 'new-answer') return;
        const next = reduce(state, action);
        expect(next.openRowKey).toBe(action.rowKeys.length > 0 ? action.rowKeys[0] : null);
        expect(next.view).toBe('this-trip');
        expect(next.yearPick).toBe('all');
        expect(next.way).toBe(state.way);
        expect(next.limitMinutes).toBe(state.limitMinutes);
        expect(next.postcode).toBe(action.postcode);
        expect(next.reachRaw).toBe(action.reachRaw);
      }),
      { numRuns: 200 },
    );
  });
});

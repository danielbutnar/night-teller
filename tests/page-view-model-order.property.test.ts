// Feature: plain-screen, Property 1: The page shows exactly the Answer's listed accounts, in its order.
// Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 5.2.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel } from '../src/page/view-model.js';
import { INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE } from '../src/answer/answer.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { makeListed, makeListedAnswer, rowArb } from './page-generators.js';

// A table of 1 to 8 rows (in a shuffled order), and a listed Answer over any shuffled subset of them
// (none, one, or all), with distances in no particular order. Rows left out of the Answer must not appear.
const caseArb = fc
  .integer({ min: 1, max: 8 })
  .chain((count) =>
    fc.tuple(
      fc.tuple(...Array.from({ length: count }, (_, i) => rowArb(i + 1))),
      fc.double({ min: 0, max: 50, noNaN: true }),
    ),
  )
  .chain(([rows, _seed]) =>
    fc.tuple(
      fc.shuffledSubarray(rows, { minLength: rows.length, maxLength: rows.length }),
      fc.shuffledSubarray(rows, { minLength: 0, maxLength: rows.length }),
      fc.array(fc.double({ min: 0, max: 50, noNaN: true }), { minLength: rows.length, maxLength: rows.length }),
    ),
  )
  .map(([tableOrder, listedRows, kms]) => ({ tableOrder, listedRows, kms }));

describe('Property 1: the view model lists exactly the Answer\'s accounts, in its order', () => {
  it('Req 2.2, 2.3, 2.4, 2.5, 2.6, 5.2: same accounts, same order, no extra, none left out, whatever the table order', () => {
    fc.assert(
      fc.property(caseArb, ({ tableOrder, listedRows, kms }) => {
        const listed = listedRows.map((r: AccountRow, i: number) => makeListed(r, kms[i]));
        const vm = buildViewModel(makeListedAnswer(listed), tableOrder, 'RULE', INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        // Expected, from the inputs alone: the Answer's listed branch addresses, in order.
        const expectedStreets = listedRows.map((r: AccountRow) => `${r.row} Madeup Street`);
        expect(vm.accounts.map((a) => a.branchAddress.street)).toEqual(expectedStreets);
        const expectedCities = listedRows.map((r: AccountRow) => `Madeup City ${r.row}`);
        expect(vm.accounts.map((a) => a.branchAddress.city)).toEqual(expectedCities);
        expect(vm.accounts).toHaveLength(listedRows.length);
      }),
      { numRuns: 1000 },
    );
  });

  it('Req 2.2, 2.4, 5.2: each shown account carries the cells of the row the Answer names, not of a neighbour', () => {
    fc.assert(
      fc.property(caseArb, ({ tableOrder, listedRows, kms }) => {
        const listed = listedRows.map((r: AccountRow, i: number) => makeListed(r, kms[i]));
        const vm = buildViewModel(makeListedAnswer(listed), tableOrder, 'RULE', INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
        if (vm.kind !== 'listed') throw new Error('expected a listed view');
        listedRows.forEach((r: AccountRow, i: number) => {
          const blank = (s: string): boolean => /^\s*$/.test(s);
          const shown = vm.accounts[i];
          if (!blank(r.pageAddress)) expect(shown.pageAddress.text).toBe(r.pageAddress);
          if (!blank(r.accountName)) expect(shown.accountName.text).toBe(r.accountName);
          if (!blank(r.bankNameOnPage)) expect(shown.bankName.text).toBe(r.bankNameOnPage);
        });
      }),
      { numRuns: 1000 },
    );
  });
});

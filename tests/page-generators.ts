// Shared builders and generators for the page's view-model tests (spec: plain-screen). Not a test file.
// Everything is made up: no bank name, no real postcode, no real figure.
import fc from 'fast-check';
import type { Answer, ListedAccount, SourceDates, LeftOutCounts } from '../src/answer/answer.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';

export const PAGE_DATES: SourceDates = {
  registerReadAt: 'REGISTER-DATE-A1',
  officesReadAt: 'OFFICES-DATE-B2',
  gazetteerReadAt: 'GAZETTEER-DATE-C3',
};
export const PAGE_LEFT_OUT: LeftOutCounts = { offices: 7919, gazetteerRows: 4243 };

// A row in which every cell holds a distinct made-up text.
export function makeRow(n: number, overrides: Partial<AccountRow> = {}): AccountRow {
  return {
    row: n,
    bankNameOnPage: `Madeup Bank ${n}`,
    legalNameOnPage: `LEGAL-NAME-MARK-${n}`,
    accountName: `Madeup Account ${n}`,
    pageAddress: `madeup-page-${n}.example/terms`,
    monthlyFee: `fee text ${n}`,
    feeWaivedHow: `waived text ${n}`,
    openingDeposit: `deposit text ${n}`,
    overdraftRule: `overdraft text ${n}`,
    pageSaysMeetsStandards: `MEETS-MARK-${n}`,
    whoMayOpenOnPage: `who text ${n}`,
    dateRead: `date-read-${n}`,
    ...overrides,
  };
}

export function makeListed(r: AccountRow, km: number, extra: Partial<ListedAccount['nearestOffice']> = {}): ListedAccount {
  return {
    row: r.row,
    cert: 424200 + r.row,
    bankDistanceKm: km,
    nearestOffice: {
      officeNumber: 987000 + r.row,
      address: `${r.row} Madeup Street`,
      city: `Madeup City ${r.row}`,
      zip: `0000${r.row % 10}`,
      lat: 36.123456 + r.row,
      lon: -115.654321 - r.row,
      ...extra,
    },
    bankNameOnPage: r.bankNameOnPage,
    accountName: r.accountName,
    pageAddress: r.pageAddress,
    dateRead: r.dateRead,
  };
}

export function makeListedAnswer(listed: ListedAccount[]): Answer {
  return { kind: 'listed', listed, sourceDates: PAGE_DATES, leftOut: PAGE_LEFT_OUT };
}

// Cell texts: empty, whitespace only, ordinary, and awkward (spaces at the ends, markup, dollars).
export const wsOnlyArb = fc.array(fc.constantFrom(' ', '\t', '\n', '\r\n'), { minLength: 1, maxLength: 5 }).map((a) => a.join(''));
export const contentCellArb = fc
  .tuple(fc.string({ maxLength: 8 }), fc.constantFrom('x', 'Y', '$5 or $0', '<b>&', 'free'), fc.string({ maxLength: 8 }))
  .map(([a, b, c]) => a + b + c);
export const anyCellArb = fc.oneof(fc.constant(''), wsOnlyArb, contentCellArb);

export const rowArb = (n: number): fc.Arbitrary<AccountRow> =>
  fc
    .record({
      bankNameOnPage: anyCellArb,
      accountName: anyCellArb,
      pageAddress: anyCellArb,
      monthlyFee: anyCellArb,
      feeWaivedHow: anyCellArb,
      openingDeposit: anyCellArb,
      overdraftRule: anyCellArb,
      whoMayOpenOnPage: anyCellArb,
      dateRead: anyCellArb,
    })
    .map((o) => makeRow(n, o));

// One to five rows with generated cells, and a listed Answer over them with generated distances.
export const listedCaseArb: fc.Arbitrary<{ rows: AccountRow[]; answer: Answer }> = fc
  .integer({ min: 1, max: 5 })
  .chain((count) =>
    fc.tuple(
      fc.tuple(...Array.from({ length: count }, (_, i) => rowArb(i + 1))),
      fc.array(fc.double({ min: 0, max: 50, noNaN: true }), { minLength: count, maxLength: count }),
    ),
  )
  .map(([rows, kms]) => ({
    rows,
    answer: makeListedAnswer(rows.map((r, i) => makeListed(r, kms[i]))),
  }));

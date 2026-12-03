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

// Hostile text: URL-shaped, angle brackets and ampersands, script-shaped. Always holds a non-blank character.
export const hostileArb: fc.Arbitrary<string> = fc
  .tuple(
    fc.string({ maxLength: 6 }),
    fc.constantFrom(
      'https://madeup.example/a?b=1&c=2',
      'http://madeup.example',
      'www.madeup.example/terms',
      'madeup.example/terms',
      'ftp://madeup.example/x',
      'javascript:alert(1)',
      '//madeup.example/x',
      '<a href="https://madeup.example">x</a>',
      '<img src=x onerror=alert(1)>',
      '<iframe src="https://madeup.example"></iframe>',
      '<link rel="stylesheet" href="https://madeup.example/s.css">',
      '<script>alert(1)</script>',
      '<script src="https://madeup.example/s.js"></script>',
      '</div><b>',
      '&lt;b&gt;',
      '&amp;',
      '&#60;script&#62;',
      '<',
      '>',
      '&',
      '<<&>>',
    ),
    fc.string({ maxLength: 6 }),
  )
  .map(([a, b, c]) => a + b + c);

// Cell texts: empty, whitespace only, ordinary, and awkward (spaces at the ends, markup, dollars).
export const wsOnlyArb = fc.array(fc.constantFrom(' ', '\t', '\n', '\r\n'), { minLength: 1, maxLength: 5 }).map((a) => a.join(''));
export const contentCellArb = fc
  .tuple(fc.string({ maxLength: 8 }), fc.constantFrom('x', 'Y', '$5 or $0', '<b>&', 'free'), fc.string({ maxLength: 8 }))
  .map(([a, b, c]) => a + b + c);
export const anyCellArb = fc.oneof(fc.constant(''), wsOnlyArb, contentCellArb);

// The Standards_Cell: "yes", "no", end spaces, doubled spaces and mixed case on purpose (account-terms Req 1.6, 2.5).
export const standardsCellArb = fc.oneof(
  fc.constantFrom('yes', 'no', '  yes  ', ' no ', 'Yes,  but  NO', 'mIxEd   CaSe  text '),
  anyCellArb,
);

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
      pageSaysMeetsStandards: standardsCellArb,
      whoMayOpenOnPage: anyCellArb,
      dateRead: anyCellArb,
    })
    .map((o) => makeRow(n, o));

const blankArb = fc.oneof(fc.constant(''), wsOnlyArb);
const nonBlankArb = contentCellArb.filter((s) => s.trim() !== '');

// An Unread_Row (Req 3.6): page_address empty, date_read empty, both empty, or one whitespace-only.
// Every other cell keeps makeRow's distinct made-up text.
export const unreadRowArb = (n: number): fc.Arbitrary<AccountRow> =>
  fc
    .oneof(
      fc.record({ pageAddress: fc.constant(''), dateRead: nonBlankArb }),
      fc.record({ pageAddress: nonBlankArb, dateRead: fc.constant('') }),
      fc.record({ pageAddress: fc.constant(''), dateRead: fc.constant('') }),
      fc.record({ pageAddress: wsOnlyArb, dateRead: nonBlankArb }),
      fc.record({ pageAddress: nonBlankArb, dateRead: wsOnlyArb }),
    )
    .map((o) => makeRow(n, o));

// A normal row: page_address and date_read both non-blank; the other cells may be anything.
export const normalRowArb = (n: number): fc.Arbitrary<AccountRow> =>
  fc
    .record({
      bankNameOnPage: anyCellArb,
      accountName: anyCellArb,
      pageAddress: nonBlankArb,
      monthlyFee: anyCellArb,
      feeWaivedHow: anyCellArb,
      openingDeposit: anyCellArb,
      overdraftRule: anyCellArb,
      pageSaysMeetsStandards: standardsCellArb,
      whoMayOpenOnPage: anyCellArb,
      dateRead: nonBlankArb,
    })
    .map((o) => makeRow(n, o));

// The six terms cells of an account whose terms.unread is false; undefined for an Unread_Row.
// Typed structurally because `terms` is added to ListedAccountView by task 3.6.
interface ShownCellLike {
  label: string;
  text: string;
}
export interface NormalTerms {
  monthlyFee: ShownCellLike;
  feeWaivedHow: ShownCellLike;
  openingDeposit: ShownCellLike;
  overdraftRule: ShownCellLike;
  whoMayOpen: ShownCellLike;
  standards: ShownCellLike;
}
export function normalTerms(view: object): NormalTerms | undefined {
  const terms = (view as { terms?: { unread: boolean } & Partial<NormalTerms> }).terms;
  if (terms === undefined || terms.unread) return undefined;
  const { monthlyFee, feeWaivedHow, openingDeposit, overdraftRule, whoMayOpen, standards } = terms;
  if (!monthlyFee || !feeWaivedHow || !openingDeposit || !overdraftRule || !whoMayOpen || !standards) return undefined;
  return { monthlyFee, feeWaivedHow, openingDeposit, overdraftRule, whoMayOpen, standards };
}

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

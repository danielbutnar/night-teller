// Shared builders for the answer's tests (spec: postcode-answer). Not a test file.
// Everything is made up: no bank name, no real postcode, no real figure.
import { computeAnswer } from '../src/answer/answer.js';
import type { LeftOutCounts, SourceDates } from '../src/answer/answer.js';
import { joinAccounts } from '../src/join/join.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import type { Institution } from '../src/register/read-register.js';
import type { Office } from '../src/offices/read-offices.js';
import type { GazetteerReadResult } from '../src/gazetteer/read-gazetteer.js';

export const CENTRE = { lat: 36, lon: -115 };
export const POSTCODE = '00001';
export const SOURCE_DATES: SourceDates = {
  registerReadAt: '2001-01-01T01:01:01Z',
  officesReadAt: '2002-02-02T02:02:02Z',
  gazetteerReadAt: '2003-03-03T03:03:03Z',
};
export const LEFT_OUT: LeftOutCounts = { offices: 4, gazetteerRows: 5 };

export function makeGazetteer(entries: Array<[string, { lat: number; lon: number }]> = [[POSTCODE, CENTRE]]): GazetteerReadResult {
  return { centres: new Map(entries), leftOut: 0 };
}

export function inst(cert: number): Institution {
  return { name: `Madeup Institution ${cert}`, cert, webAddr: `https://inst${cert}.example` };
}

// A row whose page address lies on institution `cert`'s made-up domain, so the join ties it there.
export function row(n: number, cert: number, overrides: Partial<AccountRow> = {}): AccountRow {
  return {
    row: n,
    bankNameOnPage: `Page Name ${n}`,
    legalNameOnPage: '',
    accountName: `Made-up Account ${n}`,
    pageAddress: `https://inst${cert}.example/account${n}`,
    monthlyFee: `fee words ${n}`,
    feeWaivedHow: '',
    openingDeposit: `deposit words ${n}`,
    overdraftRule: '',
    pageSaysMeetsStandards: '',
    whoMayOpenOnPage: '',
    dateRead: `2004-04-${String(10 + (n % 18)).padStart(2, '0')}`,
    ...overrides,
  };
}

// An office `degrees` of latitude north of the centre.
export function office(cert: number, officeNumber: number, degrees: number, openFullService = true): Office {
  return {
    cert,
    officeNumber,
    lat: CENTRE.lat + degrees,
    lon: CENTRE.lon,
    address: { street: `${officeNumber} Test Street`, city: 'Testville', zip: '00001' },
    openFullService,
  };
}

export function compute(
  rows: AccountRow[],
  institutions: Institution[],
  offices: Office[],
  reach = 10,
  postcode = POSTCODE,
  gazetteer: GazetteerReadResult = makeGazetteer(),
) {
  const joinResults = joinAccounts(rows, institutions, []);
  return computeAnswer(postcode, reach, gazetteer, joinResults, offices, rows, SOURCE_DATES, LEFT_OUT);
}

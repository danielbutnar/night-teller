// Acceptance tests of the answer (spec: postcode-answer, task 11.1).
// Every input is made up and built here as values: made-up institutions, trade names,
// accounts rows, offices and a gazetteer. This file opens no file, makes no network call,
// and holds no bank name, row or figure of the real tables.
// It fails until `computeAnswer` exists in src/answer/answer.ts (task 13). That is expected.
import { describe, expect, it } from 'vitest';
import { computeAnswer } from '../../../src/answer/answer.js';
import { joinAccounts } from '../../../src/join/join.js';
import type { AccountRow } from '../../../src/accounts/read-accounts-table.js';
import type { Institution } from '../../../src/register/read-register.js';
import type { Office } from '../../../src/offices/read-offices.js';
import type { GazetteerReadResult } from '../../../src/gazetteer/read-gazetteer.js';

const KM_PER_DEGREE = (Math.PI / 180) * 6371; // along a meridian, written here apart from the code
const CENTRE = { lat: 36, lon: -115 };
const POSTCODE = '00001';
const SOURCE_DATES = {
  registerReadAt: '2001-01-01T01:01:01Z',
  officesReadAt: '2002-02-02T02:02:02Z',
  gazetteerReadAt: '2003-03-03T03:03:03Z',
};
const LEFT_OUT = { offices: 0, gazetteerRows: 0 };

const gazetteer: GazetteerReadResult = {
  centres: new Map([[POSTCODE, CENTRE]]),
  leftOut: 0,
};

function inst(cert: number): Institution {
  return { name: `Madeup Institution ${cert}`, cert, webAddr: `https://inst${cert}.example` };
}

function row(n: number, cert: number, overrides: Partial<AccountRow> = {}): AccountRow {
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
    dateRead: `2004-04-${String(10 + n).padStart(2, '0')}`,
    ...overrides,
  };
}

// An office `degrees` of latitude north of the centre.
function office(cert: number, officeNumber: number, degrees: number, openFullService = true): Office {
  return {
    cert,
    officeNumber,
    lat: CENTRE.lat + degrees,
    lon: CENTRE.lon,
    address: { street: `${officeNumber} Test Street`, city: 'Testville', zip: '00001' },
    openFullService,
  };
}

function answer(
  rows: AccountRow[],
  institutions: Institution[],
  offices: Office[],
  reach = 10,
  postcode = POSTCODE,
) {
  const joinResults = joinAccounts(rows, institutions, []);
  return computeAnswer(postcode, reach, gazetteer, joinResults, offices, rows, SOURCE_DATES, LEFT_OUT);
}

describe('a listed answer', () => {
  // Seven institutions, certs 1 to 7. Institution c has an office c * 0.01 degrees away (about 1.1 km each step),
  // all within 10 km. Institution 3 has a second row with a higher row number.
  const institutions = [7, 6, 5, 4, 3, 2, 1].map(inst);
  const rows = [
    ...[1, 2, 3, 4, 5, 6, 7].map((c) => row(c, c)),
    row(30, 3, { accountName: 'Second Account Of Three' }),
  ];
  const offices = [7, 6, 5, 4, 3, 2, 1].map((c) => office(c, 100 + c, c * 0.01));

  it('lists at most five accounts, each a different institution, nearest first, each a row of the table', () => {
    const result = answer(rows, institutions, offices);
    expect(result.kind).toBe('listed');
    if (result.kind !== 'listed') return;
    expect(result.listed.map((l) => l.cert)).toEqual([1, 2, 3, 4, 5]); // Req 1.1, 1.2, 1.3, 1.4
    expect(new Set(result.listed.map((l) => l.cert)).size).toBe(result.listed.length);
    for (let i = 1; i < result.listed.length; i++) {
      expect(result.listed[i]!.bankDistanceKm).toBeGreaterThan(result.listed[i - 1]!.bankDistanceKm);
    }
    for (const l of result.listed) {
      const source = rows.find((r) => r.row === l.row);
      expect(source).toBeDefined(); // Req 5.6
    }
  });

  it('measures the distance as the straight line, in kilometres, with no factor', () => {
    const result = answer(rows, institutions, offices);
    if (result.kind !== 'listed') throw new Error('expected a list');
    result.listed.forEach((l, i) => {
      expect(Math.abs(l.bankDistanceKm - (i + 1) * 0.01 * KM_PER_DEGREE)).toBeLessThan(0.001); // Req 3.1, 3.2
    });
  });

  it('carries the row\'s own cells and the Nearest_Office\'s own address and position', () => {
    const result = answer(rows, institutions, offices);
    if (result.kind !== 'listed') throw new Error('expected a list');
    const first = result.listed[0]!;
    const src = rows.find((r) => r.row === 1)!;
    expect(first.row).toBe(1);
    expect(first.bankNameOnPage).toBe(src.bankNameOnPage); // Req 5.7
    expect(first.accountName).toBe(src.accountName);
    expect(first.pageAddress).toBe(src.pageAddress);
    expect(first.dateRead).toBe(src.dateRead); // Req 8.4
    expect(first.nearestOffice).toMatchObject({
      officeNumber: 101,
      address: '101 Test Street',
      city: 'Testville',
      zip: '00001',
      lat: CENTRE.lat + 0.01,
      lon: CENTRE.lon,
    });
  });

  it('lists the lowest-numbered row of an institution that has two', () => {
    const result = answer(rows, institutions, offices);
    if (result.kind !== 'listed') throw new Error('expected a list');
    const three = result.listed.find((l) => l.cert === 3)!;
    expect(three.row).toBe(3); // Req 5.4
  });

  it('carries all three source dates', () => {
    const result = answer(rows, institutions, offices);
    if (result.kind !== 'listed') throw new Error('expected a list');
    expect(result.sourceDates).toEqual(SOURCE_DATES); // Req 8.1, 8.2, 8.3
    expect(result.leftOut).toEqual(LEFT_OUT);
  });
});

describe('none nearby', () => {
  it('says so when no account is within the Reach, says the app holds Nevada only, and carries the source dates', () => {
    const institutions = [inst(1)];
    const rows = [row(1, 1)];
    const offices = [office(1, 101, 1)]; // about 111 km away
    const result = answer(rows, institutions, offices, 10);
    expect(result.kind).toBe('none-nearby');
    if (result.kind !== 'none-nearby') return;
    expect(result.statement).toContain('Nevada only'); // Req 7.2
    expect(result.statement).not.toMatch(/\bevery\b|all banks/i); // Req 7.4
    expect(result.sourceDates).toEqual(SOURCE_DATES); // Req 7.3, 8.7
  });

  it('says so when the table holds no tied row', () => {
    const result = answer([], [inst(1)], [office(1, 101, 0.01)]);
    expect(result.kind).toBe('none-nearby'); // Req 7.6
  });

  it('counts an office exactly at the Reach as within it, and one beyond as out', () => {
    const reach = 3 * 0.01 * KM_PER_DEGREE; // the exact unrounded distance of the office below
    const inReach = answer([row(1, 1)], [inst(1)], [office(1, 101, 0.03)], reach);
    const justShort = answer([row(1, 1)], [inst(1)], [office(1, 101, 0.03)], reach * (1 - 1e-9));
    expect(inReach.kind).toBe('listed'); // Req 3.5
    expect(justShort.kind).toBe('none-nearby');
  });
});

describe('a postcode not in the gazetteer', () => {
  it('lists no account and the statement carries the gazetteer\'s date and the other source dates', () => {
    const result = answer([row(1, 1)], [inst(1)], [office(1, 101, 0.01)], 10, '00002');
    expect(result.kind).toBe('postcode-not-in-gazetteer');
    if (result.kind !== 'postcode-not-in-gazetteer') return;
    expect(result.statement).toContain(SOURCE_DATES.gazetteerReadAt); // Req 2.2, 8.6
    expect(result.sourceDates).toEqual(SOURCE_DATES); // Req 8.7
    expect('listed' in result).toBe(false);
  });
});

describe('offices that never count', () => {
  it('ignores an office that is not open full service', () => {
    const result = answer([row(1, 1)], [inst(1)], [office(1, 101, 0.01, false)]);
    expect(result.kind).toBe('none-nearby'); // Req 4.1, 4.2
  });

  it('measures from the open full-service office when the institution also has a nearer one that does not count', () => {
    const offices = [office(1, 101, 0.01, false), office(1, 102, 0.04, true)];
    const result = answer([row(1, 1)], [inst(1)], offices);
    if (result.kind !== 'listed') throw new Error('expected a list');
    expect(result.listed[0]!.nearestOffice.officeNumber).toBe(102);
    expect(Math.abs(result.listed[0]!.bankDistanceKm - 0.04 * KM_PER_DEGREE)).toBeLessThan(0.001);
  });
});

describe('rows the join did not tie', () => {
  it('never lists an untied row', () => {
    const institutions = [inst(1), inst(2)];
    const tied = row(1, 1);
    const untied = row(2, 2, { pageAddress: 'https://nowhere.example/page', bankNameOnPage: 'No Such Page Name' });
    const joinResults = joinAccounts([tied, untied], institutions, []);
    expect(joinResults.get(2)!.outcome).toBe('untied'); // the made-up row is untied, as intended
    const offices = [office(1, 101, 0.02), office(2, 102, 0.01)]; // institution 2 is nearer
    const result = computeAnswer(POSTCODE, 10, gazetteer, joinResults, offices, [tied, untied], SOURCE_DATES, LEFT_OUT);
    if (result.kind !== 'listed') throw new Error('expected a list');
    expect(result.listed.map((l) => l.row)).toEqual([1]); // Req 5.2
  });

  it('never lists a row that is absent from the rows given (a row the reader rejected)', () => {
    const institutions = [inst(1), inst(2)];
    const kept = row(1, 1);
    const result = answer([kept], institutions, [office(1, 101, 0.02), office(2, 102, 0.01)]);
    if (result.kind !== 'listed') throw new Error('expected a list');
    expect(result.listed.map((l) => l.row)).toEqual([1]); // Req 5.3
  });
});

describe('the request is checked before any answer', () => {
  const rows = [row(1, 1)];
  const institutions = [inst(1)];
  const offices = [office(1, 101, 0.01)];

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'rejects the Reach %s',
    (reach) => {
      expect(answer(rows, institutions, offices, reach)).toEqual({ kind: 'invalid-reach' }); // Req 1.6
    },
  );

  it.each([' 00001', '00001 ', '00001\n', '0001', '000011', '0000a', '', '٠٠٠٠١'])(
    'rejects the postcode text %j with no trimming or normalising',
    (text) => {
      expect(answer(rows, institutions, offices, 10, text)).toEqual({ kind: 'invalid-postcode' }); // Req 2.5, 2.8
    },
  );

  it('accepts a very small positive Reach', () => {
    expect(answer(rows, institutions, offices, 1e-9).kind).toBe('none-nearby'); // Req 1.5
  });
});

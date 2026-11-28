import { describe, expect, it } from 'vitest';
import { parseAccountsTable } from '../src/accounts/read-accounts-table.js';

// Made-up table text. No bank name, no row of accounts.csv.
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,' +
  'fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,' +
  'who_may_open_on_page,date_read';

function line(cells: string[]): string {
  return cells.join(',');
}

function good(row: number, over: Partial<Record<number, string>> = {}): string {
  const cells = [
    String(row),
    `Brand ${row}`,
    `Legal Name ${row} Inc.`,
    `Account ${row}`,
    `https://www.example${row}.test/page`,
    '$0',
    'n/a',
    '$25',
    'none',
    'unknown',
    'anyone',
    '2026-11-01',
  ];
  for (const [i, v] of Object.entries(over)) cells[Number(i)] = v as string;
  return line(cells);
}

const table = (...lines: string[]) => lines.join('\n') + '\n';

describe('parseAccountsTable', () => {
  // Requirement 1.1
  it('reads quoted commas and takes the first line as column names', () => {
    const text = table(HEADER, good(1, { 3: '"Account, Plus"', 1: '"Brand, One"' }));
    const result = parseAccountsTable(text);
    expect(result.rejected).toEqual([]);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].accountName).toBe('Account, Plus');
    expect(result.rows[0].bankNameOnPage).toBe('Brand, One');
    // The header line is not a data row.
    expect(result.rows.map((r) => r.row)).toEqual([1]);
  });

  // Requirements 1.2, 1.3, 1.4
  it('rejects a row with the wrong cell count, names its row number and cells found, and keeps parsing the rest', () => {
    const short = line(['2', 'Brand 2', 'Legal Name 2']); // 3 cells
    const long = good(4) + ',extra'; // 13 cells
    const text = table(HEADER, good(1), short, good(3), long, good(5));
    const result = parseAccountsTable(text);

    expect(result.rows.map((r) => r.row)).toEqual([1, 3, 5]);
    expect(result.rejected).toHaveLength(2);
    const byRow = new Map(result.rejected.map((r) => [r.row, r]));
    expect(byRow.get(2)?.cellsFound).toBe(3);
    expect(byRow.get(2)?.cellsExpected).toBe(12);
    expect(byRow.get(4)?.cellsFound).toBe(13);
    expect(byRow.get(4)?.cellsExpected).toBe(12);
  });

  // Requirements 1.5, 1.6, 1.7, 1.8
  it('reads row number, legal name, page address and trade-name column from the named columns', () => {
    const text = table(
      HEADER,
      line([
        '42',
        'Brand Forty-Two',
        'Legal Forty-Two Corp',
        'Acct',
        'https://www.forty-two.test/x',
        'f',
        'w',
        'd',
        'o',
        'm',
        'who',
        '2026-11-02',
      ]),
    );
    const [row] = parseAccountsTable(text).rows;
    expect(row.row).toBe(42);
    expect(row.legalNameOnPage).toBe('Legal Forty-Two Corp');
    expect(row.pageAddress).toBe('https://www.forty-two.test/x');
    expect(row.bankNameOnPage).toBe('Brand Forty-Two');
    // Other columns are carried through unchanged.
    expect(row.accountName).toBe('Acct');
    expect(row.monthlyFee).toBe('f');
    expect(row.feeWaivedHow).toBe('w');
    expect(row.openingDeposit).toBe('d');
    expect(row.overdraftRule).toBe('o');
    expect(row.pageSaysMeetsStandards).toBe('m');
    expect(row.whoMayOpenOnPage).toBe('who');
    expect(row.dateRead).toBe('2026-11-02');
  });

  // Requirement 1.11
  it('a rejected row is not in rows', () => {
    const text = table(HEADER, good(1), line(['2', 'only', 'three']), good(3));
    const result = parseAccountsTable(text);
    expect(result.rows.some((r) => r.row === 2)).toBe(false);
    expect(result.rejected.some((r) => r.row === 2)).toBe(true);
  });

  // Requirement 1.13
  it('a row whose first cell is not a whole number is rejected with row: null and its line number (column names are line 1)', () => {
    const text = table(HEADER, good(1), good(2, { 0: 'abc' }), good(3), good(4, { 0: '2.5' }));
    const result = parseAccountsTable(text);

    expect(result.rows.map((r) => r.row)).toEqual([1, 3]);
    expect(result.rejected).toHaveLength(2);
    const lines = result.rejected.map((r) => r.lineNumber).sort((a, b) => a - b);
    expect(lines).toEqual([3, 5]);
    for (const r of result.rejected) {
      expect(r.row).toBeNull();
      expect(r.cellsFound).toBe(12);
    }
  });

  // Requirement 1.12 (the failing outcome itself is tested in the key checker, 9.1)
  it('a rejected row keeps its row number so the keys check can still pair it', () => {
    const text = table(HEADER, good(1), line(['7', 'Brand 7', 'Legal 7']));
    const result = parseAccountsTable(text);
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0].row).toBe(7);
    expect(result.rejected[0].lineNumber).toBe(3);
    expect(result.rejected[0].cellsFound).toBe(3);
  });
});

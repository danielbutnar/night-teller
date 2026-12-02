// Accounts table reader (spec: account-join, Requirement 1). Pure: text in, result out.
import { splitCsvCells, splitCsvLines } from './csv.js';

export interface AccountRow {
  row: number;
  bankNameOnPage: string;
  legalNameOnPage: string;
  accountName: string;
  pageAddress: string;
  monthlyFee: string;
  feeWaivedHow: string;
  openingDeposit: string;
  overdraftRule: string;
  pageSaysMeetsStandards: string;
  whoMayOpenOnPage: string;
  dateRead: string;
}

export interface RejectedRow {
  row: number | null;
  lineNumber: number;
  cellsFound: number;
  cellsExpected: number;
  cells: string[];
}

export interface ReadAccountsTableResult {
  rows: AccountRow[];
  rejected: RejectedRow[];
}

const WHOLE = /^\d+$/;

export function parseAccountsTable(csvText: string): ReadAccountsTableResult {
  const lines = splitCsvLines(csvText);
  const rows: AccountRow[] = [];
  const rejected: RejectedRow[] = [];
  const expected = splitCsvCells(lines[0] ?? '').length;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] as string;
    if (line.trim() === '') continue;
    const cells = splitCsvCells(line);
    const first = (cells[0] ?? '').trim();
    const numbered = WHOLE.test(first);
    if (cells.length !== expected || !numbered) {
      rejected.push({
        row: numbered ? Number(first) : null,
        lineNumber: i + 1,
        cellsFound: cells.length,
        cellsExpected: expected,
        cells,
      });
      continue;
    }
    const c = cells as string[];
    rows.push({
      row: Number(first),
      bankNameOnPage: c[1] as string,
      legalNameOnPage: c[2] as string,
      accountName: c[3] as string,
      pageAddress: c[4] as string,
      monthlyFee: c[5] as string,
      feeWaivedHow: c[6] as string,
      openingDeposit: c[7] as string,
      overdraftRule: c[8] as string,
      pageSaysMeetsStandards: c[9] as string,
      whoMayOpenOnPage: c[10] as string,
      dateRead: c[11] as string,
    });
  }
  return { rows, rejected };
}

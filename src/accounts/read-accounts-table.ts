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

interface Record {
  lineNumber: number;
  cells: string[];
}

// Splits CSV text into records. Handles quoted cells (commas, doubled quotes, line breaks).
// lineNumber is the file line on which the record starts; the first line is line 1.
function splitRecords(text: string): Record[] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const records: Record[] = [];
  let cells: string[] = [];
  let cell = '';
  let inQuotes = false;
  let line = 1;
  let startLine = 1;
  let touched = false; // anything seen on the current record

  const endRecord = () => {
    if (touched) {
      cells.push(cell);
      records.push({ lineNumber: startLine, cells });
    }
    cells = [];
    cell = '';
    touched = false;
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === '\n') line++;
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      if (!touched) startLine = line;
      inQuotes = true;
      touched = true;
    } else if (ch === ',') {
      if (!touched) startLine = line;
      touched = true;
      cells.push(cell);
      cell = '';
    } else if (ch === '\r') {
      // handled with the following \n, or ignored
    } else if (ch === '\n') {
      endRecord();
      line++;
    } else {
      if (!touched) startLine = line;
      touched = true;
      cell += ch;
    }
  }
  endRecord();
  return records;
}

const COLUMN_NAMES = {
  row: 'row',
  bankNameOnPage: 'bank_name_on_page',
  legalNameOnPage: 'legal_name_on_page',
  accountName: 'account_name',
  pageAddress: 'page_address',
  monthlyFee: 'monthly_fee',
  feeWaivedHow: 'fee_waived_how',
  openingDeposit: 'opening_deposit',
  overdraftRule: 'overdraft_rule',
  pageSaysMeetsStandards: 'page_says_meets_standards',
  whoMayOpenOnPage: 'who_may_open_on_page',
  dateRead: 'date_read',
} as const;

export function parseAccountsTable(csvText: string): ReadAccountsTableResult {
  const records = splitRecords(csvText);
  const result: ReadAccountsTableResult = { rows: [], rejected: [] };
  if (records.length === 0) return result;

  const header = records[0].cells.map((c) => c.trim());
  const expected = header.length;
  const index = {} as { -readonly [K in keyof typeof COLUMN_NAMES]: number };
  for (const key of Object.keys(COLUMN_NAMES) as (keyof typeof COLUMN_NAMES)[]) {
    const at = header.indexOf(COLUMN_NAMES[key]);
    if (at < 0) {
      throw new Error(`accounts table: column "${COLUMN_NAMES[key]}" missing from the column names`);
    }
    index[key] = at;
  }

  for (const rec of records.slice(1)) {
    const first = (rec.cells[0] ?? '').trim();
    const rowNumber = /^\d+$/.test(first) ? Number(first) : null;
    if (rec.cells.length !== expected || rowNumber === null) {
      result.rejected.push({
        row: rowNumber,
        lineNumber: rec.lineNumber,
        cellsFound: rec.cells.length,
        cellsExpected: expected,
        cells: rec.cells,
      });
      continue;
    }
    const c = rec.cells;
    result.rows.push({
      row: rowNumber,
      bankNameOnPage: c[index.bankNameOnPage],
      legalNameOnPage: c[index.legalNameOnPage],
      accountName: c[index.accountName],
      pageAddress: c[index.pageAddress],
      monthlyFee: c[index.monthlyFee],
      feeWaivedHow: c[index.feeWaivedHow],
      openingDeposit: c[index.openingDeposit],
      overdraftRule: c[index.overdraftRule],
      pageSaysMeetsStandards: c[index.pageSaysMeetsStandards],
      whoMayOpenOnPage: c[index.whoMayOpenOnPage],
      dateRead: c[index.dateRead],
    });
  }
  return result;
}

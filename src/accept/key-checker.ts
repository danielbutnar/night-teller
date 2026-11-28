// Key_Checker (spec: account-join, task 9.2). Pure: takes values, opens no file (9.10).
// The result never holds a Key value (10.6, 11.6) and never the text of a keys line (9.6).
import type { JoinResult } from '../join/join.js';
import type { RejectedRow } from '../accounts/read-accounts-table.js';

export interface KeyedLine { row: number; key: number | 'none'; }

export type RowCheck =
  | { row: number; status: 'right' }
  | { row: number; status: 'unchecked' }
  | { row: number; status: 'failed'; reason: 'wrong-tie'; tie: number }
  | { row: number; status: 'failed'; reason: 'untied' }
  | { row: number; status: 'failed'; reason: 'rejected'; cellsFound: number };

export interface KeyCheckResult {
  pass: boolean;
  counts: { tableRows: number; keyLines: number; compared: number; unchecked: number };
  failures: RowCheck[];
  unchecked: number[];
  rowsWithoutNumber: number[];
  runFailureReason?: string;
}

const WHOLE = /^\d+$/;

function listRows(rows: number[]): string {
  return rows.join(', ');
}

export function checkKeys(
  tableRowNumbers: number[],
  rejectedRows: RejectedRow[],
  joinResults: Map<number, JoinResult>,
  keyLines: string[],
): KeyCheckResult {
  const reasons: string[] = [];
  const tableSet = new Set(tableRowNumbers);
  const rejectedByRow = new Map<number, RejectedRow>();
  const rowsWithoutNumber: number[] = [];
  for (const r of rejectedRows) {
    if (r.row === null) rowsWithoutNumber.push(r.lineNumber);
    else rejectedByRow.set(r.row, r);
  }
  if (rowsWithoutNumber.length > 0) {
    reasons.push(`rows without a number at line(s) ${listRows(rowsWithoutNumber)} of the table`);
  }

  if (keyLines.length === 0) reasons.push('keys file is empty');

  // Parse. Row numbers compare as whole numbers (9.9).
  const parsed = new Map<number, KeyedLine>();
  const repeated = new Set<number>();
  const malformedRows = new Set<number>();
  let badRowNumberLines = 0;
  for (const line of keyLines) {
    const cells = line.split(',').map((c) => c.trim());
    const rowCell = cells[0] ?? '';
    if (!WHOLE.test(rowCell)) {
      badRowNumberLines++;
      continue;
    }
    const row = Number(rowCell);
    if (parsed.has(row) || malformedRows.has(row)) {
      repeated.add(row);
      continue;
    }
    const keyCell = cells[1] ?? '';
    const keyOk = cells.length === 2 && (keyCell === 'none' || WHOLE.test(keyCell));
    if (!keyOk) {
      malformedRows.add(row);
      continue;
    }
    parsed.set(row, { row, key: keyCell === 'none' ? 'none' : Number(keyCell) });
  }
  if (badRowNumberLines > 0) {
    reasons.push(`${badRowNumberLines} keys line(s) have a row number that is not a whole number`);
  }
  if (malformedRows.size > 0) {
    reasons.push(`malformed keys line for row(s) ${listRows([...malformedRows].sort((a, b) => a - b))}`);
  }
  if (repeated.size > 0) {
    reasons.push(`row number(s) repeated in the keys file: ${listRows([...repeated].sort((a, b) => a - b))}`);
  }

  const seen = (row: number) => parsed.has(row) || malformedRows.has(row);
  const noLine = [...tableSet].filter((r) => !seen(r)).sort((a, b) => a - b);
  if (noLine.length > 0) reasons.push(`table row(s) with no keys line: ${listRows(noLine)}`);
  const unknown = [...new Set([...parsed.keys(), ...malformedRows, ...repeated])]
    .filter((r) => !tableSet.has(r))
    .sort((a, b) => a - b);
  if (unknown.length > 0) reasons.push(`keys line(s) name row(s) the table lacks: ${listRows(unknown)}`);

  // Compare (10.1-10.7).
  const checks: RowCheck[] = [];
  for (const row of [...tableSet].sort((a, b) => a - b)) {
    const line = parsed.get(row);
    if (!line) continue;
    if (line.key === 'none') {
      checks.push({ row, status: 'unchecked' });
      continue;
    }
    const rej = rejectedByRow.get(row);
    if (rej) {
      checks.push({ row, status: 'failed', reason: 'rejected', cellsFound: rej.cellsFound });
      continue;
    }
    const jr = joinResults.get(row);
    if (jr && jr.outcome === 'tied') {
      const tie = jr.institution.cert;
      checks.push(tie === line.key
        ? { row, status: 'right' }
        : { row, status: 'failed', reason: 'wrong-tie', tie });
    } else {
      checks.push({ row, status: 'failed', reason: 'untied' });
    }
  }

  const failures = checks.filter((c) => c.status === 'failed');
  const unchecked = checks.filter((c) => c.status === 'unchecked').map((c) => c.row);
  const compared = checks.length - unchecked.length;

  if (compared === 0 && keyLines.length > 0) reasons.push('no row was compared with a key');
  if (tableRowNumbers.length !== keyLines.length) {
    reasons.push('table rows and keys lines are not equal in number');
  }

  const result: KeyCheckResult = {
    pass: reasons.length === 0 && failures.length === 0 && compared > 0,
    counts: { tableRows: tableRowNumbers.length, keyLines: keyLines.length, compared, unchecked: unchecked.length },
    failures,
    unchecked,
    rowsWithoutNumber,
  };
  if (reasons.length > 0) result.runFailureReason = reasons.join('; ');
  return result;
}

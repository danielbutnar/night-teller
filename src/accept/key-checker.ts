// Key_Checker (spec: account-join, task 9.2). Pure: takes values, opens no file (9.10).
// The result never holds a Key value (10.6, 11.6) and never a cell of a keys line (9.6, 9.14).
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
  // A blank line (empty, or only white space such as a carriage return) is neither checked nor counted.
  const keyLineCount = keyLines.filter((l) => l.trim() !== '').length;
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

  if (keyLineCount === 0) reasons.push('keys file is empty');

  // Parse. Row numbers compare as whole numbers (9.9). Every report about a line names it
  // by its number in the keys file, counting from 1, and prints none of its cells (9.6, 9.14).
  const parsed = new Map<number, KeyedLine>();
  const linesOfRow = new Map<number, number[]>();
  const badRowNumberLines: number[] = [];
  const malformedLines: number[] = [];
  const unknownLines: number[] = [];
  keyLines.forEach((line, index) => {
    const lineNo = index + 1;
    if (line.trim() === '') return;
    const cells = line.split(',').map((c) => c.trim());
    const rowCell = cells[0] ?? '';
    if (!WHOLE.test(rowCell)) {
      badRowNumberLines.push(lineNo);
      return;
    }
    const row = Number(rowCell);
    const earlier = linesOfRow.get(row);
    if (earlier) earlier.push(lineNo);
    else linesOfRow.set(row, [lineNo]);
    if (!tableSet.has(row)) unknownLines.push(lineNo);
    const keyCell = cells[1] ?? '';
    const keyOk = cells.length === 2 && (keyCell === 'none' || WHOLE.test(keyCell));
    if (!keyOk) {
      malformedLines.push(lineNo);
      return;
    }
    if (!earlier) parsed.set(row, { row, key: keyCell === 'none' ? 'none' : Number(keyCell) });
  });
  if (badRowNumberLines.length > 0) {
    reasons.push(`keys file line(s) ${listRows(badRowNumberLines)} have a row number that is not a whole number`);
  }
  if (malformedLines.length > 0) {
    reasons.push(`malformed keys file line(s) ${listRows(malformedLines)}`);
  }
  for (const lines of linesOfRow.values()) {
    if (lines.length > 1) reasons.push(`a row number stands at keys file lines ${lines.join(' and ')}`);
  }
  if (unknownLines.length > 0) {
    reasons.push(`keys file line(s) ${listRows(unknownLines)} name a row the table lacks`);
  }

  const seen = (row: number) => linesOfRow.has(row);
  const noLine = [...tableSet].filter((r) => !seen(r)).sort((a, b) => a - b);
  if (noLine.length > 0) reasons.push(`table row(s) with no keys line: ${listRows(noLine)}`);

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

  if (compared === 0 && keyLineCount > 0) reasons.push('no row was compared with a key');
  if (tableRowNumbers.length !== keyLineCount) {
    reasons.push('table rows and keys lines are not equal in number');
  }

  const result: KeyCheckResult = {
    pass: reasons.length === 0 && failures.length === 0 && compared > 0,
    counts: { tableRows: tableRowNumbers.length, keyLines: keyLineCount, compared, unchecked: unchecked.length },
    failures,
    unchecked,
    rowsWithoutNumber,
  };
  if (reasons.length > 0) result.runFailureReason = reasons.join('; ');
  return result;
}

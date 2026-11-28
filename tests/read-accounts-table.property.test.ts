import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseAccountsTable } from '../src/accounts/read-accounts-table.js';

// Freely generated tables. No real data file is read, no bank name is typed here.
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,' +
  'fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,' +
  'who_may_open_on_page,date_read';
const COLUMNS = 12;

// Free text for a cell: commas and quotes allowed (the writer quotes them), no line breaks.
const cellText = fc.string({ unit: 'grapheme-ascii', maxLength: 12 }).map((s) => s.replace(/[\r\n]/g, ' '));

function quote(cell: string): string {
  return /[",]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}

interface Spec {
  row: number; // number the line carries when numbered
  numbered: boolean;
  bad: boolean; // wrong cell count
  count: number; // cell count of the line
  cells: string[]; // cells after the first
  tag: string;
}

interface Line extends Spec {
  text: string;
  firstCell: string;
  allCells: string[];
}

const specBody = fc.record({
  numbered: fc.boolean(),
  bad: fc.boolean(),
  badCount: fc.integer({ min: 1, max: 20 }),
  rest: fc.array(cellText, { minLength: 19, maxLength: 19 }),
  tag: cellText,
});

type SpecBody = {
  numbered: boolean;
  bad: boolean;
  badCount: number;
  rest: string[];
  tag: string;
};

function buildLines(bodies: SpecBody[]): Line[] {
  return bodies.map((b, i) => {
    const row = i + 1;
    // A well-counted line is always numbered here; a bad one may or may not be.
    const numbered = b.bad ? b.numbered : true;
    const count = b.bad ? (b.badCount === COLUMNS ? COLUMNS + 1 : b.badCount) : COLUMNS;
    const firstCell = numbered ? String(row) : `x${b.tag}`;
    const allCells = [firstCell, ...b.rest.slice(0, count - 1)];
    return {
      row,
      numbered,
      bad: b.bad,
      count,
      cells: allCells.slice(1),
      tag: b.tag,
      firstCell,
      allCells,
      text: allCells.map(quote).join(','),
    };
  });
}

const tableBodies = fc.array(specBody, { minLength: 0, maxLength: 15 });
const toText = (lines: string[]) => [HEADER, ...lines].join('\n') + '\n';

const cellsKey = (cells: string[]) => JSON.stringify(cells);

describe('parseAccountsTable properties', () => {
  // Feature: account-join, Property 1: Malformed rows are rejected, named, and never tied
  // Validates: Requirements 1.2, 1.3, 1.4, 1.9, 1.11
  it('rejects exactly the lines with a wrong cell count, names each, keeps parsing, ties none', () => {
    fc.assert(
      fc.property(tableBodies, (bodies) => {
        const lines = buildLines(bodies);
        const result = parseAccountsTable(toText(lines.map((l) => l.text)));

        const good = lines.filter((l) => !l.bad);
        const bad = lines.filter((l) => l.bad);

        // Parsing continued past every rejected line: all good lines are rows, in order.
        expect(result.rows.map((r) => r.row)).toEqual(good.map((l) => l.row));

        // Exactly the bad lines are rejected, each named with its cell count.
        expect(result.rejected).toHaveLength(bad.length);
        for (const l of bad) {
          const found = result.rejected.find(
            (r) => r.lineNumber === l.row + 1, // header is line 1; no line breaks inside cells
          );
          expect(found).toBeDefined();
          expect(found!.row).toBe(l.numbered ? l.row : null);
          expect(found!.cellsFound).toBe(l.count);
          expect(found!.cellsExpected).toBe(COLUMNS);
          expect(found!.cells).toEqual(l.allCells);
        }

        // A rejected row is never among the rows that can be tied.
        const accepted = new Set(result.rows.map((r) => r.row));
        for (const r of result.rejected) {
          if (r.row !== null) expect(accepted.has(r.row)).toBe(false);
        }
      }),
      { numRuns: 100 },
    );
  });

  // Feature: account-join, Property 2: Parsing does not depend on row order
  // Validates: Requirements 1.10
  it('parses the same rows and rejected rows whatever the order of the data lines', () => {
    const shuffled = tableBodies
      .map(buildLines)
      .chain((lines) =>
        fc.tuple(
          fc.constant(lines),
          fc.shuffledSubarray(lines, { minLength: lines.length, maxLength: lines.length }),
        ),
      );

    fc.assert(
      fc.property(shuffled, ([original, permuted]) => {
        const a = parseAccountsTable(toText(original.map((l) => l.text)));
        const b = parseAccountsTable(toText(permuted.map((l) => l.text)));

        const byRow = <T extends { row: number }>(xs: T[]) => [...xs].sort((x, y) => x.row - y.row);
        expect(byRow(b.rows)).toEqual(byRow(a.rows));

        const numbered = <T extends { row: number | null }>(xs: T[]) =>
          xs
            .filter((r) => r.row !== null)
            .map((r) => ({ row: r.row, found: (r as any).cellsFound, cells: (r as any).cells }))
            .sort((x, y) => (x.row as number) - (y.row as number));
        expect(numbered(b.rejected)).toEqual(numbered(a.rejected));

        // Rows without a number: compared by their cells, sorted; line numbers move with the order.
        const unnumbered = (xs: typeof a.rejected) =>
          xs
            .filter((r) => r.row === null)
            .map((r) => cellsKey(r.cells))
            .sort();
        expect(unnumbered(b.rejected)).toEqual(unnumbered(a.rejected));
      }),
      { numRuns: 1000 },
    );
  });
});

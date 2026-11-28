// Property tests for the Key_Checker (spec: account-join, task 9.3).
// Freely generated tables, join results and keys lines. No keys.csv is opened; no register is read.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { checkKeys } from '../src/accept/key-checker.js';
import type { JoinResult } from '../src/join/join.js';
import type { Institution } from '../src/register/read-register.js';
import type { RejectedRow } from '../src/accounts/read-accounts-table.js';

const RUNS = 200;

function inst(cert: number): Institution {
  return { name: `Placeholder Institution ${cert}`, cert, webAddr: '' };
}

type Kind = 'tied' | 'untied' | 'absent' | 'rejected';
interface Spec {
  row: number;
  kind: Kind;
  cert: number;          // the Tie's CERT when kind is 'tied'; small, so never confused with a 9-digit key
  cellsFound: number;    // for rejected rows; never 12 (the expected count in this test)
  keyNone: boolean;
  keyRight: boolean;     // when not none: use the Tie's CERT if tied, else a 9-digit key
  bigKey: number;        // 9-digit key for every row that is not "right"
  pad: number;           // leading zeros on the row number
}

const specArb: fc.Arbitrary<Spec> = fc.record({
  row: fc.integer({ min: 1, max: 80 }),
  kind: fc.constantFrom<Kind>('tied', 'untied', 'absent', 'rejected'),
  cert: fc.integer({ min: 1, max: 99999 }),
  cellsFound: fc.integer({ min: 0, max: 11 }),
  keyNone: fc.boolean(),
  keyRight: fc.boolean(),
  bigKey: fc.integer({ min: 100000000, max: 999999999 }),
  pad: fc.integer({ min: 0, max: 3 }),
});

// Table of unique row numbers, possibly empty or a single row.
const tableArb = fc.uniqueArray(specArb, { selector: (s) => s.row, minLength: 0, maxLength: 14 });

const blankArb = fc.constantFrom('', '   ', '\r', ' \t');

function build(specs: Spec[]) {
  const rowNumbers = specs.map((s) => s.row);
  const rejectedRows: RejectedRow[] = specs
    .filter((s) => s.kind === 'rejected')
    .map((s) => ({
      row: s.row, lineNumber: s.row + 1, cellsFound: s.cellsFound, cellsExpected: 12,
      cells: Array(s.cellsFound).fill('x'),
    }));
  const joinResults = new Map<number, JoinResult>();
  for (const s of specs) {
    if (s.kind === 'tied') {
      joinResults.set(s.row, { outcome: 'tied', institution: inst(s.cert), addressMissing: false });
    } else if (s.kind === 'untied') {
      joinResults.set(s.row, { outcome: 'untied', fitting: [inst(s.cert), inst(s.cert + 1)], addressMissing: false });
    }
  }
  return { rowNumbers, rejectedRows, joinResults };
}

function keyOf(s: Spec): number | 'none' {
  if (s.keyNone) return 'none';
  return s.kind === 'tied' && s.keyRight ? s.cert : s.bigKey;
}

function lineOf(s: Spec): string {
  return `${String(s.row).padStart(String(s.row).length + s.pad, '0')},${keyOf(s)}`;
}

// Insert blank lines at given positions (they still take a line number, and are neither checked nor counted).
function withBlanks(lines: string[], blanks: Array<[number, string]>): string[] {
  const out = [...lines];
  for (const [pos, b] of blanks) out.splice(pos % (out.length + 1), 0, b);
  return out;
}

describe('checkKeys properties', () => {
  // Feature: account-join, Property 11: Reported counts always reconcile
  // Validates: Requirements 9.9, 11.4, 11.7
  it('Property 11: with one well-formed line per row, table rows = key lines and compared + unchecked = table rows', () => {
    fc.assert(
      fc.property(
        tableArb,
        fc.array(fc.tuple(fc.nat(100), blankArb), { maxLength: 4 }),
        fc.boolean(),
        (specs, blanks, shuffleSeed) => {
          const { rowNumbers, rejectedRows, joinResults } = build(specs);
          let lines = specs.map(lineOf);
          if (shuffleSeed) lines = [...lines].reverse();
          lines = withBlanks(lines, blanks);
          const r = checkKeys(rowNumbers, rejectedRows, joinResults, lines);
          expect(r.counts.tableRows).toBe(specs.length);
          expect(r.counts.keyLines).toBe(r.counts.tableRows);
          expect(r.counts.compared + r.counts.unchecked).toBe(r.counts.tableRows);
          expect(r.counts.unchecked).toBe(specs.filter((s) => s.keyNone).length);
        },
      ),
      { numRuns: RUNS },
    );
  });

  // Feature: account-join, Property 12: Every keyed row is classified exactly once, and no Key appears in the output
  // Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7
  it('Property 12: each keyed row gets exactly one classification, none rows are unchecked, no Key is in the output', () => {
    fc.assert(
      fc.property(tableArb, (specs) => {
        const { rowNumbers, rejectedRows, joinResults } = build(specs);
        const r = checkKeys(rowNumbers, rejectedRows, joinResults, specs.map(lineOf));

        const failedRows = r.failures.map((f) => f.row);
        expect(new Set(failedRows).size).toBe(failedRows.length); // never two statuses for a row
        expect(failedRows.every((n) => !r.unchecked.includes(n))).toBe(true);

        let expectedRight = 0;
        const expectedUnchecked: number[] = [];
        for (const s of specs) {
          const key = keyOf(s);
          const failure = r.failures.find((f) => f.row === s.row);
          if (key === 'none') {
            expectedUnchecked.push(s.row);
            expect(failure).toBeUndefined();
          } else if (s.kind === 'rejected') {
            expect(failure).toMatchObject({ status: 'failed', reason: 'rejected', cellsFound: s.cellsFound });
          } else if (s.kind === 'tied' && s.cert === key) {
            expectedRight++;
            expect(failure).toBeUndefined();
          } else if (s.kind === 'tied') {
            expect(failure).toMatchObject({ status: 'failed', reason: 'wrong-tie', tie: s.cert });
          } else {
            expect(failure).toMatchObject({ status: 'failed', reason: 'untied' });
            expect(JSON.stringify(failure)).not.toMatch(/fitting|institution|name/i);
          }
        }
        expect([...r.unchecked].sort((a, b) => a - b)).toEqual(expectedUnchecked.sort((a, b) => a - b));
        expect(r.counts.compared).toBe(expectedRight + r.failures.length);

        // No Key in the output: every 9-digit key (always a key that did not match a Tie) is absent.
        const out = JSON.stringify(r);
        for (const s of specs) {
          const key = keyOf(s);
          if (key !== 'none' && key !== s.cert) expect(out).not.toContain(String(key));
        }
      }),
      { numRuns: RUNS },
    );
  });

  // Feature: account-join, Property 13: A passing key check means every row was paired and compared
  // Validates: Requirements 9.2, 9.3, 9.4, 9.7, 9.8, 9.13, 11.4, 11.7
  it('Property 13: if the check passes, every row has exactly one line, every line names a row, and at least one row was compared', () => {
    type Mutation = 'drop' | 'unknown' | 'duplicate' | 'malformed' | 'noNumberRow' | 'allNone';
    const mutationsArb = fc.array(
      fc.tuple(
        fc.constantFrom<Mutation>('drop', 'unknown', 'duplicate', 'malformed', 'noNumberRow', 'allNone'),
        fc.nat(100),
      ),
      { maxLength: 2 },
    );
    let passes = 0;
    let failsRuns = 0;
    fc.assert(
      fc.property(
        tableArb,
        fc.boolean(), // whether to mutate at all; unmutated runs let passes occur
        mutationsArb,
        fc.array(fc.tuple(fc.nat(100), blankArb), { maxLength: 3 }),
        (specs, mutate, mutations, blanks) => {
          const { rowNumbers, rejectedRows, joinResults } = build(specs);
          let tableRows = specs;
          let lines = specs.map(lineOf);
          let nullRows = 0;
          if (mutate) {
            for (const [m, at] of mutations) {
              if (m === 'allNone') lines = lines.map((l) => `${l.split(',')[0]},none`);
              else if (m === 'drop' && lines.length > 0) lines.splice(at % lines.length, 1);
              else if (m === 'unknown') lines.push('9999,none');
              else if (m === 'duplicate' && lines.length > 0) lines.push(lines[at % lines.length]!);
              else if (m === 'malformed') lines.push(at % 2 ? 'x' : `${at},abc,${at}`);
              else if (m === 'noNumberRow') {
                nullRows++;
                rejectedRows.push({ row: null, lineNumber: 2 + at, cellsFound: 3, cellsExpected: 12, cells: ['a', 'b', 'c'] });
              }
            }
          }
          lines = withBlanks(lines, blanks);
          const r = checkKeys(rowNumbers, rejectedRows, joinResults, lines);
          if (!r.pass) { failsRuns++; return; }
          passes++;

          // Independent reading of the lines.
          const nonBlank = lines.filter((l) => l.trim() !== '');
          const seenRows: number[] = [];
          let compared = 0;
          let none = 0;
          for (const l of nonBlank) {
            const cells = l.split(',').map((c) => c.trim());
            expect(cells.length).toBe(2);
            expect(cells[0]).toMatch(/^\d+$/);
            seenRows.push(Number(cells[0]));
            if (cells[1] === 'none') none++;
            else { expect(cells[1]).toMatch(/^\d+$/); compared++; }
          }
          expect(nullRows).toBe(0);
          expect(r.rowsWithoutNumber).toEqual([]);
          expect(nonBlank.length).toBeGreaterThan(0); // 9.2
          expect([...seenRows].sort((a, b) => a - b)).toEqual(tableRows.map((s) => s.row).sort((a, b) => a - b)); // 9.3, 9.4, 9.7
          expect(compared).toBeGreaterThanOrEqual(1); // 9.8
          expect(compared + none).toBe(tableRows.length); // 11.4, 11.7
          expect(r.counts.tableRows).toBe(tableRows.length);
          expect(r.counts.keyLines).toBe(nonBlank.length);
          expect(r.counts.compared + r.counts.unchecked).toBe(r.counts.tableRows);
        },
      ),
      { numRuns: 500 },
    );
    // A run in which nothing passes (or nothing fails) would prove nothing.
    expect(passes).toBeGreaterThan(0);
    expect(failsRuns).toBeGreaterThan(0);
  });
});

// Example tests for the Key_Checker (spec: account-join, task 9.1).
// Made-up tables, made-up join results and made-up keys lines. No keys.csv is opened.
// checkKeys is task 9.2; until it exists this suite fails to load, as expected.
import { describe, it, expect } from 'vitest';
import { checkKeys } from '../src/accept/key-checker.js';
import type { JoinResult } from '../src/join/join.js';
import type { Institution } from '../src/register/read-register.js';
import type { RejectedRow } from '../src/accounts/read-accounts-table.js';

// Made-up institutions. Names and CERTs are placeholders, not facts about any bank.
function inst(cert: number): Institution {
  return { name: `Placeholder Institution ${cert}`, cert, webAddr: '' };
}
function tied(cert: number): JoinResult {
  return { outcome: 'tied', institution: inst(cert), addressMissing: false };
}
function untied(...certs: number[]): JoinResult {
  return { outcome: 'untied', fitting: certs.map(inst), addressMissing: false };
}
function rejected(row: number | null, lineNumber: number, cellsFound: number): RejectedRow {
  return { row, lineNumber, cellsFound, cellsExpected: 12, cells: Array(cellsFound).fill('x') };
}
function joins(entries: Array<[number, JoinResult]>): Map<number, JoinResult> {
  return new Map(entries);
}
const none: RejectedRow[] = [];

// A clean base case: rows 1..3, ties 100, 200, 300, keys that agree.
const baseRows = [1, 2, 3];
const baseJoins = () => joins([[1, tied(100)], [2, tied(200)], [3, tied(300)]]);
const baseLines = ['1,100', '2,200', '3,300'];

describe('checkKeys: the keys file as a whole', () => {
  it('base case passes', () => {
    const r = checkKeys(baseRows, none, baseJoins(), baseLines);
    expect(r.pass).toBe(true);
    expect(r.failures).toEqual([]);
  });

  it('empty keys file fails (9.2)', () => {
    const r = checkKeys(baseRows, none, baseJoins(), []);
    expect(r.pass).toBe(false);
  });

  it('a table row with no line fails and reports the row number (9.3)', () => {
    const r = checkKeys([1, 2, 31], none, joins([[1, tied(100)], [2, tied(200)], [31, tied(300)]]), ['1,100', '2,200']);
    expect(r.pass).toBe(false);
    expect(r.runFailureReason).toMatch(/\b31\b/);
  });

  it('a line naming a row the table lacks fails and reports the line number, not the row number (9.4)', () => {
    const r = checkKeys(baseRows, none, baseJoins(), [...baseLines, '47,100']);
    expect(r.pass).toBe(false);
    expect(r.runFailureReason).toMatch(/\b4\b/);
    expect(r.runFailureReason).not.toMatch(/\b47\b/);
  });

  it('a keys file with its two columns swapped and nine-digit made-up keys fails and prints no key (9.14)', () => {
    const swapped = ['123456789,1', '234567891,2', '345678912,3'];
    const r = checkKeys(baseRows, none, baseJoins(), swapped);
    expect(r.pass).toBe(false);
    const out = JSON.stringify(r);
    for (const key of ['123456789', '234567891', '345678912']) {
      expect(out).not.toContain(key);
      expect(r.runFailureReason ?? '').not.toContain(key);
    }
  });

  it('a line that holds only a nine-digit key fails and prints no key (9.6, 9.14)', () => {
    const r = checkKeys(baseRows, none, baseJoins(), [...baseLines, '987654321']);
    expect(r.pass).toBe(false);
    expect(r.runFailureReason ?? '').toMatch(/\b4\b/);
    expect(r.runFailureReason ?? '').toMatch(/malformed/i);
    expect(JSON.stringify(r)).not.toContain('987654321');
    expect(r.runFailureReason ?? '').not.toContain('987654321');
  });

  it('a row number that is not a whole number fails (9.5)', () => {
    for (const bad of ['1.5,100', 'abc,100', '-2,100', ' ,100']) {
      const r = checkKeys(baseRows, none, baseJoins(), ['1,100', '2,200', '3,300', bad]);
      expect(r.pass, bad).toBe(false);
    }
  });

  it('a bad key or wrong cell count fails, names the line by its line number as malformed, and prints none of its cells (9.6)', () => {
    // The bad line stands third in the file and names row 2, so line number and row number differ.
    const cases = ['2,zzqx9', '2,100,extra', '2'];
    for (const bad of cases) {
      const lines = ['1,100', '3,300', bad];
      const r = checkKeys(baseRows, none, baseJoins(), lines);
      expect(r.pass, bad).toBe(false);
      const reason = r.runFailureReason ?? '';
      expect(reason, bad).toMatch(/\b3\b/);
      expect(reason, bad).toMatch(/malformed/i);
      const out = JSON.stringify(r);
      for (const cell of bad.split(',')) {
        // Short cells such as the row number 2 are checked as whole numbers in the reason.
        expect(reason, bad).not.toMatch(new RegExp(`\\b${cell}\\b`));
        if (cell.length >= 5 || /[a-z]/.test(cell)) expect(out, bad).not.toContain(cell);
      }
      expect(reason, bad).not.toContain(bad);
    }
  });

  it('a blank line in the middle and a line break at the end change nothing: same pass, same counts (11.4)', () => {
    const plain = checkKeys(baseRows, none, baseJoins(), baseLines);
    const r = checkKeys(baseRows, none, baseJoins(), ['1,100', '', '2,200', '3,300', '']);
    expect(r.pass).toBe(true);
    expect(r.counts).toEqual(plain.counts);
    expect(r.failures).toEqual([]);
    const spaced = checkKeys(baseRows, none, baseJoins(), ['1,100', '   \t', '2,200', '3,300']);
    expect(spaced.pass).toBe(true);
    expect(spaced.counts).toEqual(plain.counts);
  });

  it('the same file with Windows line ends passes the same (11.4)', () => {
    const plain = checkKeys(baseRows, none, baseJoins(), baseLines);
    const r = checkKeys(baseRows, none, baseJoins(), ['1,100\r', '\r', '2,200\r', '3,300\r', '']);
    expect(r.pass).toBe(true);
    expect(r.counts).toEqual(plain.counts);
    expect(r.failures).toEqual([]);
  });

  it('a malformed line after a blank line is named by its line number in the file (9.6)', () => {
    const r = checkKeys(baseRows, none, baseJoins(), ['1,100', '', '2,zzqx9', '3,300']);
    expect(r.pass).toBe(false);
    const reason = r.runFailureReason ?? '';
    expect(reason).toMatch(/malformed/i);
    expect(reason).toMatch(/\b3\b/);
    expect(reason).not.toMatch(/\b4\b/);
    expect(reason).not.toMatch(/\b2\b/);
    expect(JSON.stringify(r)).not.toContain('zzqx9');
  });

  it('a row number repeated fails and reports the numbers of both lines, not the row number (9.7)', () => {
    const rows = [11, 12, 13];
    const jr = joins([[11, tied(100)], [12, tied(200)], [13, tied(300)]]);
    const r = checkKeys(rows, none, jr, ['11,100', '12,200', '13,300', '12,200']);
    expect(r.pass).toBe(false);
    expect(r.runFailureReason).toMatch(/\b2\b/);
    expect(r.runFailureReason).toMatch(/\b4\b/);
    expect(r.runFailureReason).not.toMatch(/\b12\b/);
  });

  it('no row compared with a Key fails (9.8)', () => {
    const r = checkKeys(baseRows, none, baseJoins(), ['1,none', '2,none', '3,none']);
    expect(r.pass).toBe(false);
    expect(r.counts.compared).toBe(0);
  });

  it('row numbers compare as whole numbers: 07 equals 7 (9.9)', () => {
    const r = checkKeys([7], none, joins([[7, tied(100)]]), ['07,100']);
    expect(r.pass).toBe(true);
    expect(r.counts.compared).toBe(1);
    // and a repeat written differently is still a repeat
    const dup = checkKeys([7], none, joins([[7, tied(100)]]), ['07,100', '7,100']);
    expect(dup.pass).toBe(false);
  });

  it('the checker has no file access: its signature takes only values (9.10)', () => {
    expect(checkKeys.length).toBe(4);
    // Called with plain values only; nothing else is passed or opened.
    const r = checkKeys(baseRows, none, baseJoins(), baseLines);
    expect(typeof r.pass).toBe('boolean');
  });

  it('a rejected row without a number fails the run, reported by line number as a row without a number (9.13, 1.13)', () => {
    const r = checkKeys(baseRows, [rejected(null, 6, 5)], baseJoins(), baseLines);
    expect(r.pass).toBe(false);
    expect(r.rowsWithoutNumber).toEqual([6]);
  });
});

describe('checkKeys: comparing each keyed row', () => {
  it('a Tie equal to the Key is right (10.1)', () => {
    const r = checkKeys([1], none, joins([[1, tied(100)]]), ['1,100']);
    expect(r.pass).toBe(true);
    expect(r.failures).toEqual([]);
    expect(r.counts.compared).toBe(1);
  });

  it('a Tie different from the Key fails, named by the Tie and never by the Key (10.2)', () => {
    const r = checkKeys([1, 2], none, joins([[1, tied(555333)], [2, tied(200)]]), ['1,888111', '2,200']);
    expect(r.pass).toBe(false);
    expect(r.failures).toEqual([{ row: 1, status: 'failed', reason: 'wrong-tie', tie: 555333 }]);
    expect(JSON.stringify(r)).not.toContain('888111');
  });

  it('an Untied keyed row fails, named Untied, without the institutions that fit (10.3, 10.6)', () => {
    const r = checkKeys([1, 2], none, joins([[1, untied(444999, 444998)], [2, tied(200)]]), ['1,888111', '2,200']);
    expect(r.pass).toBe(false);
    expect(r.failures).toEqual([{ row: 1, status: 'failed', reason: 'untied' }]);
    const out = JSON.stringify(r);
    expect(out).not.toContain('444999');
    expect(out).not.toContain('444998');
    expect(out).not.toContain('Placeholder Institution');
  });

  it('a `none` line is unchecked, not failed (10.4, 10.5)', () => {
    const r = checkKeys(baseRows, none, joins([[1, tied(100)], [2, untied(9)], [3, tied(777)]]), ['1,100', '2,none', '3,none']);
    expect(r.pass).toBe(true);
    expect(r.unchecked).toEqual([2, 3]);
    expect(r.failures).toEqual([]);
    expect(r.counts.unchecked).toBe(2);
    expect(r.counts.compared).toBe(1);
  });

  it('a rejected row that carries a Key fails as rejected with cells found, and is not treated as missing (10.7, 1.12)', () => {
    const r = checkKeys([1, 2], [rejected(2, 3, 9)], joins([[1, tied(100)]]), ['1,100', '2,888111']);
    expect(r.pass).toBe(false);
    expect(r.failures).toEqual([{ row: 2, status: 'failed', reason: 'rejected', cellsFound: 9 }]);
    expect(r.runFailureReason ?? '').not.toMatch(/no line|missing/i);
    expect(r.counts.tableRows).toBe(2);
    expect(JSON.stringify(r)).not.toContain('888111');
  });
});

describe('checkKeys: counts and the pass line', () => {
  it('reports table rows, key lines, compared and unchecked (11.4)', () => {
    const r = checkKeys(baseRows, none, baseJoins(), ['1,100', '2,none', '3,300']);
    expect(r.counts).toEqual({ tableRows: 3, keyLines: 3, compared: 2, unchecked: 1 });
    expect(r.pass).toBe(true);
  });

  it('key lines is a plain count of the lines given, malformed or not (11.4)', () => {
    const r = checkKeys(baseRows, none, baseJoins(), ['1,100', '2,bad', '3,300']);
    expect(r.counts.keyLines).toBe(3);
    expect(r.pass).toBe(false);
  });

  it('unequal table-row and key-line counts fail (11.7)', () => {
    const more = checkKeys(baseRows, none, baseJoins(), [...baseLines, '99,100']);
    expect(more.counts.tableRows).toBe(3);
    expect(more.counts.keyLines).toBe(4);
    expect(more.pass).toBe(false);
    const fewer = checkKeys(baseRows, none, baseJoins(), ['1,100', '2,200']);
    expect(fewer.counts.tableRows).toBe(3);
    expect(fewer.counts.keyLines).toBe(2);
    expect(fewer.pass).toBe(false);
  });

  it('a pass needs at least one compared row (11.1, 13.3)', () => {
    const r = checkKeys([1], none, joins([[1, tied(100)]]), ['1,none']);
    expect(r.pass).toBe(false);
    const ok = checkKeys([1, 2], none, joins([[1, tied(100)], [2, tied(2)]]), ['1,100', '2,none']);
    expect(ok.pass).toBe(true);
  });

  it('no Key value appears anywhere in the result (10.6, 11.6)', () => {
    const r = checkKeys(
      [1, 2, 3, 4, 5],
      [rejected(5, 9, 4)],
      joins([[1, tied(555333)], [2, untied(444999)], [3, tied(300)], [4, tied(4)]]),
      ['1,888111', '2,888112', '3,300', '4,none', '5,888113'],
    );
    const out = JSON.stringify(r);
    for (const key of ['888111', '888112', '888113']) expect(out).not.toContain(key);
  });
});

describe('checkKeys: made-up inputs only (9.11, 10.8)', () => {
  it('every case above is built in this file from values; no keys file is read', () => {
    // The arguments are arrays, a Map and strings made here. No path, no handle.
    const r = checkKeys([1], none, joins([[1, tied(1)]]), ['1,1']);
    expect(r.pass).toBe(true);
  });
});

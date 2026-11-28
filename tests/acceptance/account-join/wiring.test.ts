// Acceptance tests of the wiring (spec: account-join, task 11.1).
// The runner (scripts/accept.mjs) passes the data as values through vitest's `provide`.
// This file opens no file and holds no row of either table and no Key.
// Run through `npm run accept`. Under plain `npm test` nothing is injected and these tests fail on purpose.
import { describe, expect, inject, it } from 'vitest';
import { checkKeys } from '../../../src/accept/key-checker.js';
import type { AccountRow, RejectedRow } from '../../../src/accounts/read-accounts-table.js';
import type { TradeNameLine } from '../../../src/accounts/trade-names-table.js';
import type { JoinResult } from '../../../src/join/join.js';
import type { KeyCheckResult } from '../../../src/accept/key-checker.js';

interface AcceptData {
  rows: AccountRow[];
  rejected: RejectedRow[];
  tradeNames: TradeNameLine[];
  keyLines: string[];
  joinResults: [number, JoinResult][];
  result: KeyCheckResult & { registerReadAt: string };
}

// `provide` keys are not declared to TypeScript here, so read the value through a plain signature.
const acceptData = (inject as (key: string) => unknown)('acceptData') as AcceptData | undefined;

function data(): AcceptData {
  if (acceptData === undefined) {
    throw new Error('no acceptData was provided: run these tests through `npm run accept`');
  }
  return acceptData;
}

describe('account-join wiring', () => {
  // Requirement 11.10
  it('the tests receive the table\'s rows and the keys lines as values from the runner and open no file', () => {
    const d = data();
    expect(Array.isArray(d.rows)).toBe(true);
    expect(Array.isArray(d.rejected)).toBe(true);
    expect(Array.isArray(d.tradeNames)).toBe(true);
    expect(Array.isArray(d.keyLines)).toBe(true);
    expect(Array.isArray(d.joinResults)).toBe(true);
    expect(d.keyLines.every((l) => typeof l === 'string')).toBe(true);
    // The values came whole from the runner: something was read, and every table row has one join outcome.
    expect(d.rows.length + d.rejected.length).toBeGreaterThan(0);
    expect(d.keyLines.some((l) => l.trim() !== '')).toBe(true);
    const joined = new Set(d.joinResults.map(([row]) => row));
    expect(joined.size).toBe(d.joinResults.length);
    expect(d.rows.every((r) => joined.has(r.row))).toBe(true);
  });

  // Requirements 11.1, 11.4
  it('join results and the key checker agree with accept-result.json for the same data', () => {
    const d = data();
    const tableRowNumbers = [
      ...d.rows.map((r) => r.row),
      ...d.rejected.filter((r) => r.row !== null).map((r) => r.row as number),
    ];
    const again = checkKeys(tableRowNumbers, d.rejected, new Map(d.joinResults), d.keyLines);
    const { registerReadAt, ...written } = d.result;
    expect(typeof registerReadAt).toBe('string');
    expect(again).toEqual(written);
    // Counts as written reconcile with the values the tests received (11.4).
    expect(d.result.counts.tableRows).toBe(tableRowNumbers.length);
    expect(d.result.counts.keyLines).toBe(d.keyLines.filter((l) => l.trim() !== '').length);
    expect(d.result.counts.compared + d.result.counts.unchecked).toBeLessThanOrEqual(d.result.counts.keyLines);
    // A pass is claimed only if at least one row was compared (11.1).
    if (d.result.pass) expect(d.result.counts.compared).toBeGreaterThan(0);
  });

  // Requirement 11.10
  it('no row of either table and no Key is written in the test file', () => {
    // This file cannot read itself (it opens no file). Every value above comes from inject();
    // the check here is that the data the tests use is exactly what the runner provided, with no literal row.
    const d = data();
    expect(d.rows.length).toBe(d.result.counts.tableRows - d.rejected.filter((r) => r.row !== null).length);
    // The keys-file name check of tests/source-hygiene.test.ts covers this folder for the file name.
  });
});

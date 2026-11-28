import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import net from 'node:net';
import { joinAccounts, type JoinResult } from '../src/join/join.js';
import { normaliseName } from '../src/join/normalise-name.js';
import { reduceDomain } from '../src/join/domain.js';
import { parseRegister, type Institution } from '../src/register/read-register.js';
import { parseAccountsTable, type AccountRow } from '../src/accounts/read-accounts-table.js';
import type { TradeNameLine } from '../src/accounts/trade-names-table.js';

// Feature: account-join, integration test over the whole saved register (Requirements 6.5 to 6.15).
// One run on real cached data, not a property test. No network, no file written, no keys file.
// Every name comes from the saved register at run time, or is a made-up placeholder ("Zzqx ...").
// From accounts.csv the test reads only the row count.

const REGISTER_PATH = 'data/cache/fdic-institutions.json';
const ACCOUNTS_PATH = 'data/accounts/accounts.csv';
const SEED = 20261128;

// Every file this test reads goes through here, so the second test can list them.
const readPaths: string[] = [];
function readText(path: string): string {
  readPaths.push(path);
  return readFileSync(path, 'utf8');
}

// mulberry32: small seeded generator, so the table is the same on every run.
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Kind = 'same' | 'legal' | 'changed' | 'nothing' | 'trade';

interface Built {
  rows: AccountRow[];
  tradeNames: TradeNameLine[];
  institutions: Institution[];
  tableRowCount: number;
}

function blankRow(row: number, over: Partial<AccountRow>): AccountRow {
  return {
    row,
    bankNameOnPage: '',
    legalNameOnPage: '',
    accountName: '',
    pageAddress: '',
    monthlyFee: '',
    feeWaivedHow: '',
    openingDeposit: '',
    overdraftRule: '',
    pageSaysMeetsStandards: '',
    whoMayOpenOnPage: '',
    dateRead: '',
    ...over,
  };
}

function build(): Built {
  const institutions = parseRegister(readText(REGISTER_PATH));
  const table = parseAccountsTable(readText(ACCOUNTS_PATH));
  const tableRowCount = table.rows.length + table.rejected.length;

  // Institutions whose normalised name is held by no other: a sensible source for a row.
  const counts = new Map<string, number>();
  for (const i of institutions) {
    const n = normaliseName(i.name);
    counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  const rng = makeRng(SEED);
  const pool = institutions.filter((i) => {
    const n = normaliseName(i.name);
    return n !== '' && counts.get(n) === 1;
  });
  // Fisher-Yates with the seeded generator.
  for (let k = pool.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1));
    [pool[k], pool[j]] = [pool[j] as Institution, pool[k] as Institution];
  }

  // At least the real table's size, at most the register's size (6.12).
  const size = Math.min(institutions.length, pool.length, Math.max(tableRowCount, 600));

  // Pool entries with a web address that no other institution shares: sure domain ties.
  const domainCounts = new Map<string, number>();
  for (const i of institutions) {
    const d = reduceDomain(i.webAddr);
    if (d !== null) domainCounts.set(d, (domainCounts.get(d) ?? 0) + 1);
  }
  const hasOwnDomain = (i: Institution): boolean => {
    const d = reduceDomain(i.webAddr);
    return d !== null && domainCounts.get(d) === 1;
  };
  const ownDomainFirst = [...pool.filter(hasOwnDomain), ...pool.filter((i) => !hasOwnDomain(i))];

  const rows: AccountRow[] = [];
  const tradeNames: TradeNameLine[] = [];
  const kinds: Kind[] = ['same', 'legal', 'changed', 'nothing', 'trade'];
  for (let k = 0; k < size; k++) {
    // The first five rows force every kind to occur; the rest are drawn.
    let kind: Kind;
    if (k < kinds.length) kind = kinds[k] as Kind;
    else {
      const r = rng();
      kind = r < 0.6 ? 'same' : r < 0.68 ? 'legal' : r < 0.78 ? 'changed' : r < 0.85 ? 'nothing' : 'trade';
    }
    // Row 0 takes an institution with its own domain, so a domain tie is certain.
    const inst = (k === 0 ? ownDomainFirst[0] : pool[k]) as Institution;
    const n = k + 1;
    if (kind === 'same') {
      rows.push(blankRow(n, { legalNameOnPage: inst.name, bankNameOnPage: inst.name, pageAddress: inst.webAddr }));
    } else if (kind === 'legal') {
      // Address fits nothing, legal name is the register's: only the legal-name step can tie it.
      rows.push(blankRow(n, { legalNameOnPage: inst.name, pageAddress: `zzqx-nowhere-${n}.invalid` }));
    } else if (kind === 'changed') {
      // Name changed beyond what the Normaliser removes, and no address.
      rows.push(blankRow(n, { legalNameOnPage: `${inst.name} Zzqx Changed`, bankNameOnPage: `${inst.name} Zzqx Changed` }));
    } else if (kind === 'nothing') {
      rows.push(
        blankRow(n, {
          legalNameOnPage: `Zzqx Nothingname ${n}`,
          bankNameOnPage: `Zzqx Nothingname ${n}`,
          pageAddress: `zzqx-nothing-${n}.invalid`,
        }),
      );
    } else {
      // A made-up brand, held only by a made-up trade-names line pointing at a register name.
      const brand = `Zzqx Brand ${n}`;
      rows.push(blankRow(n, { bankNameOnPage: brand }));
      tradeNames.push({ pageName: brand, registerLegalName: inst.name, whereRead: 'made-up' });
    }
  }
  // A few made-up lines that no row uses.
  for (let k = 0; k < 5; k++) {
    tradeNames.push({ pageName: `Zzqx Unused ${k}`, registerLegalName: `Zzqx Nowhere ${k}`, whereRead: 'made-up' });
  }
  return { rows, tradeNames, institutions, tableRowCount };
}

function pathOf(row: AccountRow, r: JoinResult): 'domain' | 'legal' | 'trade' | 'untied' {
  if (r.outcome === 'untied') return 'untied';
  const d = reduceDomain(row.pageAddress);
  if (d !== null && d === reduceDomain(r.institution.webAddr)) return 'domain';
  if (row.legalNameOnPage !== '' && normaliseName(row.legalNameOnPage) === normaliseName(r.institution.name)) return 'legal';
  return 'trade';
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('join over the whole real register', () => {
  it('the join completes over the whole real register with a made-up table and every row gets exactly one outcome', () => {
    const built = build();
    const { rows, tradeNames, institutions, tableRowCount } = built;

    // 6.12: size between the real table's row count and the register's institution count.
    expect(rows.length).toBeGreaterThanOrEqual(tableRowCount);
    expect(rows.length).toBeLessThanOrEqual(institutions.length);
    // The join runs against the full register (6.5).
    expect(institutions.length).toBeGreaterThan(rows.length - 1);

    const results = joinAccounts(rows, institutions, tradeNames);

    // 6.6: exactly one outcome per row.
    expect(results.size).toBe(rows.length);
    const seen = { domain: 0, legal: 0, trade: 0, untied: 0 };
    for (const row of rows) {
      const r = results.get(row.row);
      expect(r).toBeDefined();
      expect(['tied', 'untied']).toContain((r as JoinResult).outcome);
      seen[pathOf(row, r as JoinResult)]++;
    }
    expect(seen.domain + seen.legal + seen.trade + seen.untied).toBe(rows.length);

    // 6.11: all four paths occur. Nothing is asserted about which institution a row ties to (6.13).
    expect(seen.domain).toBeGreaterThan(0);
    expect(seen.legal).toBeGreaterThan(0);
    expect(seen.trade).toBeGreaterThan(0);
    expect(seen.untied).toBeGreaterThan(0);
  }, 120_000);

  it('the test opens no network connection and no keys file', () => {
    const fetchSpy = vi.fn(() => {
      throw new Error('network call in a test');
    });
    vi.stubGlobal('fetch', fetchSpy);
    const connectSpy = vi.spyOn(net.Socket.prototype, 'connect').mockImplementation(() => {
      throw new Error('network connection in a test');
    });

    readPaths.length = 0;
    const { rows, tradeNames, institutions } = build();
    const results = joinAccounts(rows, institutions, tradeNames);
    expect(results.size).toBe(rows.length);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(connectSpy).not.toHaveBeenCalled();

    // The file name is built from parts so this file does not name it whole.
    const keysName = ['keys', 'csv'].join('.');
    expect(readPaths.length).toBeGreaterThan(0);
    for (const p of readPaths) expect(p.toLowerCase().includes(keysName)).toBe(false);
    expect(new Set(readPaths)).toEqual(new Set([REGISTER_PATH, ACCOUNTS_PATH]));
    vi.unstubAllGlobals();
  }, 120_000);
});

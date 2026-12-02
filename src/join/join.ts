// The join (spec: account-join, Requirements 4 and 5). Pure. No file, no network, no keys.
import type { AccountRow } from '../accounts/read-accounts-table.js';
import type { TradeNameLine } from '../accounts/trade-names-table.js';
import type { Institution } from '../register/read-register.js';
import { reduceDomain } from './domain.js';
import { normaliseName } from './normalise-name.js';

export type JoinResult =
  | { outcome: 'tied'; institution: Institution; addressMissing: boolean }
  | { outcome: 'untied'; fitting: Institution[]; addressMissing: boolean };

function byCert(a: Institution, b: Institution): number {
  return a.cert - b.cert || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) ||
    (a.webAddr < b.webAddr ? -1 : a.webAddr > b.webAddr ? 1 : 0);
}

export function joinRow(
  row: AccountRow,
  institutions: Institution[],
  tradeNames: TradeNameLine[],
): JoinResult {
  const pageDomain = reduceDomain(row.pageAddress);
  const addressMissing = row.pageAddress.trim() === '';
  let candidates = institutions;
  let narrowed = false; // true once a step has fitted at least one institution

  // Returns a final result, or null to go on.
  const step = (fits: Institution[]): JoinResult | null => {
    if (fits.length === 1) {
      return { outcome: 'tied', institution: fits[0] as Institution, addressMissing };
    }
    if (fits.length === 0) {
      if (narrowed) {
        return { outcome: 'untied', fitting: [...candidates].sort(byCert), addressMissing };
      }
      return null;
    }
    candidates = fits;
    narrowed = true;
    return null;
  };

  const runName = (target: string): JoinResult | null => {
    const n = normaliseName(target);
    return step(n === '' ? [] : candidates.filter((i) => normaliseName(i.name) === n));
  };

  if (pageDomain !== null) {
    const done = step(candidates.filter((i) => reduceDomain(i.webAddr) === pageDomain));
    if (done) return done;
  }
  if (row.legalNameOnPage.trim() !== '') {
    const done = runName(row.legalNameOnPage);
    if (done) return done;
  }
  const lines = tradeNames.filter((t) => t.pageName === row.bankNameOnPage);
  if (lines.length > 0) {
    const targets = new Set(lines.map((l) => normaliseName(l.registerLegalName)).filter((n) => n !== ''));
    const done = step(candidates.filter((i) => targets.has(normaliseName(i.name))));
    if (done) return done;
  }
  return {
    outcome: 'untied',
    fitting: narrowed ? [...candidates].sort(byCert) : [],
    addressMissing,
  };
}

export function joinAccounts(
  rows: AccountRow[],
  institutions: Institution[],
  tradeNames: TradeNameLine[],
): Map<number, JoinResult> {
  const out = new Map<number, JoinResult>();
  for (const r of rows) out.set(r.row, joinRow(r, institutions, tradeNames));
  return out;
}

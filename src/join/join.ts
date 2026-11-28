// The account join (spec: account-join, Requirements 4, 5, 8). Pure: no file access,
// no network, no keys. Three steps in fixed order: domain, legal name, trade name.
import type { AccountRow } from '../accounts/read-accounts-table.js';
import type { TradeNameLine } from '../accounts/trade-names-table.js';
import type { Institution } from '../register/read-register.js';
import { normaliseName } from './normalise-name.js';
import { reduceDomain } from './domain.js';

export type JoinResult =
  | { outcome: 'tied'; institution: Institution; addressMissing: boolean }
  | { outcome: 'untied'; fitting: Institution[]; addressMissing: boolean };

function compareInstitutions(a: Institution, b: Institution): number {
  if (a.cert !== b.cert) return a.cert - b.cert;
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  if (a.webAddr !== b.webAddr) return a.webAddr < b.webAddr ? -1 : 1;
  return 0;
}

function fitsByName(name: string, institutions: Institution[]): Institution[] {
  const wanted = normaliseName(name);
  if (wanted === '') return [];
  return institutions.filter((i) => normaliseName(i.name) === wanted);
}

export function joinRow(
  row: AccountRow,
  institutions: Institution[],
  tradeNames: TradeNameLine[],
): JoinResult {
  const domain = reduceDomain(row.pageAddress);
  const addressMissing = row.pageAddress.trim() === '';

  const settle = (fits: Institution[]): JoinResult | null => {
    if (fits.length === 0) return null;
    if (fits.length === 1) return { outcome: 'tied', institution: fits[0] as Institution, addressMissing };
    return { outcome: 'untied', fitting: [...fits].sort(compareInstitutions), addressMissing };
  };

  // Step 1: domain (skipped when the row has no usable page address).
  if (domain !== null) {
    const hit = settle(institutions.filter((i) => reduceDomain(i.webAddr) === domain));
    if (hit) return hit;
  }

  // Step 2: legal name (skipped when empty).
  if (row.legalNameOnPage !== '') {
    const hit = settle(fitsByName(row.legalNameOnPage, institutions));
    if (hit) return hit;
  }

  // Step 3: trade name. The page's bank name must equal a page_name exactly.
  if (row.bankNameOnPage !== '') {
    const fits = new Set<Institution>();
    for (const line of tradeNames) {
      if (line.pageName !== row.bankNameOnPage) continue;
      for (const i of fitsByName(line.registerLegalName, institutions)) fits.add(i);
    }
    const hit = settle([...fits]);
    if (hit) return hit;
  }

  return { outcome: 'untied', fitting: [], addressMissing };
}

export function joinAccounts(
  rows: AccountRow[],
  institutions: Institution[],
  tradeNames: TradeNameLine[],
): Map<number, JoinResult> {
  const results = new Map<number, JoinResult>();
  for (const r of rows) results.set(r.row, joinRow(r, institutions, tradeNames));
  return results;
}

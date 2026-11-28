// The account join (spec: account-join, Requirements 4, 5, 8). Pure: no file access,
// no network, no keys. Three steps in fixed order: domain, legal name, trade name.
// Each step looks among the candidates: the whole register until a step fits at least one
// institution, then the institutions that fit. One fit ties the row. Two or more fits become
// the candidates of the next step. A step that fits none of candidates already narrowed to
// two or more ends the row, Untied, naming them.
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

function fitsByName(name: string, scope: Institution[]): Institution[] {
  const wanted = normaliseName(name);
  if (wanted === '') return [];
  return scope.filter((i) => normaliseName(i.name) === wanted);
}

export function joinRow(
  row: AccountRow,
  institutions: Institution[],
  tradeNames: TradeNameLine[],
): JoinResult {
  const domain = reduceDomain(row.pageAddress);
  const addressMissing = row.pageAddress.trim() === '';

  const untied = (fits: Institution[]): JoinResult => ({
    outcome: 'untied',
    fitting: [...fits].sort(compareInstitutions),
    addressMissing,
  });

  // A step is null when it is skipped. Otherwise it returns the candidates that fit it.
  const steps: Array<((scope: Institution[]) => Institution[]) | null> = [
    // Step 1: domain (skipped when the row has no usable page address).
    domain === null ? null : (scope) => scope.filter((i) => reduceDomain(i.webAddr) === domain),
    // Step 2: legal name (skipped when empty).
    row.legalNameOnPage === '' ? null : (scope) => fitsByName(row.legalNameOnPage, scope),
    // Step 3: trade name. The page's bank name must equal a page_name exactly.
    row.bankNameOnPage === ''
      ? null
      : (scope) => {
          const fits = new Set<Institution>();
          for (const line of tradeNames) {
            if (line.pageName !== row.bankNameOnPage) continue;
            for (const i of fitsByName(line.registerLegalName, scope)) fits.add(i);
          }
          return [...fits];
        },
  ];

  let candidates: Institution[] | null = null; // null: still the whole register
  for (const step of steps) {
    if (step === null) continue;
    const fits = step(candidates ?? institutions);
    if (fits.length === 0) {
      if (candidates !== null) break; // fits none of those already narrowed: they are named
      continue; // nothing has fitted yet: the next step looks at the whole register
    }
    if (fits.length === 1) return { outcome: 'tied', institution: fits[0] as Institution, addressMissing };
    candidates = fits;
  }

  return untied(candidates ?? []);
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

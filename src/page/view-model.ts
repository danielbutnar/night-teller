// The page's view model (spec: plain-screen). Pure and DOM-free: no file, no network, no document.
import type { Answer, RejectedRequest } from '../answer/answer.js';
import type { AccountRow } from '../accounts/read-accounts-table.js';
import { RULE_HEADING } from './rule.js';

export const EMPTY_CELL_TEXT = "not stated on the bank's page";
export const DISCLAIMER = 'This app is not endorsed by, sponsored by or affiliated with any bank it names.';
export const WHO_HEADING = "Who may open it, as the bank's page says";
// Heading of the Standards_Cell (account-terms). Run: seen in the Walk and the Hand_Check, 3 December 2026.
export const STANDARDS_HEADING =
  "Does the bank's page say this low-cost account meets the national account standards?";
// Text shown in place of the terms cells of an Unread_Row (account-terms). Not run: not seen in a browser.
export const TERMS_NOT_READ_TEXT = "terms not read; see the bank's page";
export const DISTANCE_SENTENCE =
  'Each distance is a straight line from the centre of the postcode in the Census gazetteer to the branch.';

export interface ShownCell {
  label: string;
  text: string;
}

export interface ListedAccountView {
  bankName: ShownCell;
  accountName: ShownCell;
  branchAddress: { street: string; city: string; zip: string };
  bankDistanceKm: string;
  // Spec account-terms tasks 3.6 and 4.3. An Unread_Row carries only the fixed text.
  // The Standards_Cell is run: seen in the Walk and the Hand_Check, 3 December 2026.
  // The Terms_Not_Read_Text is not run: not seen in a browser on real data.
  terms:
    | {
        unread: false;
        monthlyFee: ShownCell;
        feeWaivedHow: ShownCell;
        openingDeposit: ShownCell;
        overdraftRule: ShownCell;
        whoMayOpen: ShownCell;
        standards: ShownCell;
      }
    | { unread: true; termsNotReadText: string };
  pageAddress: ShownCell;
  dateRead: ShownCell;
}

export interface SourceDatesView {
  registerReadAt: string;
  officesReadAt: string;
  gazetteerReadAt: string;
}

export type ViewModel =
  | {
      kind: 'listed';
      accounts: ListedAccountView[];
      sourceDates: SourceDatesView;
      showDisclaimer: true;
      ruleHeading: typeof RULE_HEADING;
      ruleText: string;
    }
  | { kind: 'statement'; statement: string; sourceDates: SourceDatesView; showDisclaimer: false }
  | { kind: 'rejected'; message: string; showDisclaimer: false }
  | { kind: 'load-error'; message: string; showDisclaimer: false };

// An empty or whitespace-only value becomes EMPTY_CELL_TEXT; anything else is kept character for character.
export function shownCell(label: string, rawValue: string): ShownCell {
  return { label, text: /^\s*$/.test(rawValue) ? EMPTY_CELL_TEXT : rawValue };
}

// An Unread_Row: page_address or date_read is empty or whitespace only. Not run.
function isUnreadRow(row: AccountRow): boolean {
  return /^\s*$/.test(row.pageAddress) || /^\s*$/.test(row.dateRead);
}

export function buildViewModel(
  outcome: Answer | RejectedRequest,
  rows: AccountRow[],
  ruleText: string,
  invalidPostcodeMessage: string,
  invalidReachMessage: string,
): ViewModel {
  if (!('sourceDates' in outcome)) {
    const message = outcome.kind === 'invalid-postcode' ? invalidPostcodeMessage : invalidReachMessage;
    return { kind: 'rejected', message, showDisclaimer: false };
  }
  const sourceDates: SourceDatesView = {
    registerReadAt: outcome.sourceDates.registerReadAt,
    officesReadAt: outcome.sourceDates.officesReadAt,
    gazetteerReadAt: outcome.sourceDates.gazetteerReadAt,
  };
  if (outcome.kind !== 'listed') {
    return { kind: 'statement', statement: outcome.statement, sourceDates, showDisclaimer: false };
  }
  const byNumber = new Map<number, AccountRow>();
  for (const r of rows) byNumber.set(r.row, r);
  const accounts = outcome.listed.map((la): ListedAccountView => {
    const r = byNumber.get(la.row);
    if (r === undefined) {
      throw new Error(`view model: the accounts table has no row ${la.row}`);
    }
    return {
      bankName: shownCell("the bank's name, from the bank's own website", r.bankNameOnPage),
      accountName: shownCell("the low-cost account's name", r.accountName),
      branchAddress: { street: la.nearestOffice.address, city: la.nearestOffice.city, zip: la.nearestOffice.zip },
      bankDistanceKm: la.bankDistanceKm.toFixed(1),
      terms: isUnreadRow(r)
        ? { unread: true, termsNotReadText: TERMS_NOT_READ_TEXT }
        : {
            unread: false,
            monthlyFee: shownCell("monthly fee, as the bank's own website says", r.monthlyFee),
            feeWaivedHow: shownCell("how the fee is waived, as the bank's own website says", r.feeWaivedHow),
            openingDeposit: shownCell("opening deposit, as the bank's own website says", r.openingDeposit),
            overdraftRule: shownCell("overdraft rule, as the bank's own website says", r.overdraftRule),
            whoMayOpen: shownCell(WHO_HEADING, r.whoMayOpenOnPage),
            // Run: seen in the Walk and the Hand_Check, 3 December 2026. legalNameOnPage is still never read here.
            standards: shownCell(STANDARDS_HEADING, r.pageSaysMeetsStandards),
          },
      pageAddress: shownCell("the address of the low-cost account's page", r.pageAddress),
      dateRead: shownCell('the date that page was read', r.dateRead),
    };
  });
  return { kind: 'listed', accounts, sourceDates, showDisclaimer: true, ruleHeading: RULE_HEADING, ruleText };
}

// The page's view model (spec: plain-screen). Pure and DOM-free: no file, no network, no document.
import type { Answer, RejectedRequest } from '../answer/answer.js';
import type { AccountRow } from '../accounts/read-accounts-table.js';
import { RULE_HEADING } from './rule.js';
import { offerBranches } from './trips.js';
import type { Mode, TripsFileRead, TripView } from './trips.js';
import type { ClosedView } from '../closings/view-model.js';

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
      closings?: ClosedView; // spec: closed-branches; set by answerFor for a Located_Answer only
    }
  | {
      kind: 'statement';
      statement: string;
      sourceDates: SourceDatesView;
      showDisclaimer: false;
      closings?: ClosedView; // spec: closed-branches; set by answerFor for a Located_Answer only
    }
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

// ---- Trips section (spec: bus-reach, Requirements 7.7 to 7.13, 9, 13.5). Status: not run. ----
// Nothing below has been seen in a browser or on a real Trips_File in this repository.

export const WALK_OFFER_WORDS = 'No bus is faster.';
// Shown when the Trips_File is absent or unusable (Requirement 8). Not run.
export const TRIP_ABSENT_TEXT =
  'The trip is not shown here: the file of computed trips could not be used. See the README for how it is made.';
export const AGENCY_NAME = 'Regional Transportation Commission of Southern Nevada (RTC)';
export const AGENCY_LINK_HREF = 'https://www.rtcsnv.com/';
export const AGENCY_LINE = 'This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.';

export const NO_TRIPS_SENTENCE = (reachKm: number): string =>
  `No trip is computed for this postcode: trips are computed only where a stop of the timetable lies within ${reachKm} km of the postcode's centre, and only to the low-cost accounts within ${reachKm} km.`;

// The line of bus-reach that stays under the Headline whenever it applies; null when no account lacks a trip.
export function noTripLineText(noTripCount: number): string | null {
  if (noTripCount <= 0) return null;
  return `${noTripCount} ${noTripCount === 1 ? 'has' : 'have'} no trip computed here.`;
}

// The Count_Sentence and the Smallest_Minutes sentence of bus-reach are removed: the Headline of the screen model takes
// their place (changed 4 December 2026 by the spec `designed-screen`, Requirement 22, criterion 4).

export interface TripOfferView {
  bankName: ShownCell;
  trip: TripView | null;
  isWalkOffer: boolean;
  // Carried from the Trips_Record and computed in no other way (Requirement 13.5).
  dayAndTime: { serviceDay: string; startTime: string };
}

export type TripsSection =
  | { kind: 'absent'; text: typeof TRIP_ABSENT_TEXT }
  | { kind: 'none-for-postcode'; sentence: string }
  | {
      kind: 'offered';
      // The No_Trip_Line, or null when every account in reach has a trip.
      noTripLine: string | null;
      offers: TripOfferView[];
      // The Agency_Credit is shown once, and only when at least one trip is shown.
      showAgencyCredit: boolean;
      walkOfferWords: typeof WALK_OFFER_WORDS;
      agencyName: typeof AGENCY_NAME;
      agencyLinkHref: typeof AGENCY_LINK_HREF;
      agencyLine: typeof AGENCY_LINE;
    };

// `certsInReach` and `bankNames` come from the Answer; this function decides nothing about what is in reach.
export function buildTripsSection(
  tripsRead: TripsFileRead,
  postcode: string,
  certsInReach: number[],
  bankNames: Map<number, ShownCell>,
  mode: Mode,
  chosenMinutes: number,
): TripsSection {
  if (!tripsRead.ok) return { kind: 'absent', text: TRIP_ABSENT_TEXT };
  const branchTrips = tripsRead.byPostcode.get(postcode);
  if (branchTrips === undefined || branchTrips.length === 0) {
    return { kind: 'none-for-postcode', sentence: NO_TRIPS_SENTENCE(tripsRead.record.reachKm) };
  }
  const result = offerBranches(branchTrips, certsInReach, mode, chosenMinutes);
  const dayAndTime = { serviceDay: tripsRead.record.serviceDay, startTime: tripsRead.record.startTime };
  const offers = result.offered.map(
    (o): TripOfferView => ({
      bankName: bankNames.get(o.cert) ?? shownCell("the bank's name, from the bank's own website", ''),
      trip: o.trip,
      isWalkOffer: o.isWalkOffer,
      dayAndTime,
    }),
  );
  return {
    kind: 'offered',
    noTripLine: noTripLineText(result.noTripComputed),
    offers,
    showAgencyCredit: offers.length > 0,
    walkOfferWords: WALK_OFFER_WORDS,
    agencyName: AGENCY_NAME,
    agencyLinkHref: AGENCY_LINK_HREF,
    agencyLine: AGENCY_LINE,
  };
}

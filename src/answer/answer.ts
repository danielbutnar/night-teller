// The postcode answer (spec: postcode-answer). Pure: no file access, no network, no keys.
// Task 12.2: types and request validation. The rest of computeAnswer is task 13.
import type { AccountRow } from '../accounts/read-accounts-table.js';
import type { GazetteerReadResult } from '../gazetteer/read-gazetteer.js';
import type { JoinResult } from '../join/join.js';
import type { Office } from '../offices/read-offices.js';
import { distanceKm } from '../distance/great-circle.js';

export interface Centre {
  lat: number;
  lon: number;
}

export interface SourceDates {
  registerReadAt: string;
  officesReadAt: string;
  gazetteerReadAt: string;
}

export interface LeftOutCounts {
  offices: number;
  gazetteerRows: number;
}

export interface ListedAccount {
  row: number;
  cert: number;
  bankDistanceKm: number;
  nearestOffice: {
    officeNumber: number;
    address: string;
    city: string;
    zip: string;
    lat: number;
    lon: number;
  };
  bankNameOnPage: string;
  accountName: string;
  pageAddress: string;
  dateRead: string;
}

export type Answer =
  | {
      kind: 'listed';
      listed: ListedAccount[];
      sourceDates: SourceDates;
      leftOut: LeftOutCounts;
    }
  | {
      kind: 'none-nearby';
      statement: string;
      sourceDates: SourceDates;
      leftOut: LeftOutCounts;
    }
  | {
      kind: 'postcode-not-in-gazetteer';
      statement: string;
      sourceDates: SourceDates;
      leftOut: LeftOutCounts;
    };

export type RejectedRequest = {
  kind: 'invalid-reach' | 'invalid-postcode';
};

export const INVALID_REACH_MESSAGE = 'the Reach must be a number greater than zero';
export const INVALID_POSTCODE_MESSAGE = 'a five-digit postcode is needed';

export function validateReach(reach: unknown): reach is number {
  return typeof reach === 'number' && Number.isFinite(reach) && reach > 0;
}

export function validatePostcodeText(text: string): boolean {
  return typeof text === 'string' && /^[0-9]{5}$/.test(text);
}

// Absorbs floating-point rounding at the boundary, so that an office exactly at the Reach counts.
export const REACH_ROUNDING_ALLOWANCE = 1e-12;
// The key of a branch the saved closings record as closed: its CERT and its office number (UNINUM).
export function closedOfficeKey(cert: number, officeNumber: number): string {
  return `${cert}:${officeNumber}`;
}
export function computeAnswer(
  postcodeText: string,
  reach: number,
  gazetteer: GazetteerReadResult,
  joinResults: Map<number, JoinResult>,
  offices: Office[],
  rows: AccountRow[],
  sourceDates: SourceDates,
  leftOut: LeftOutCounts,
  closedOffices: ReadonlySet<string> = new Set(),
): Answer | RejectedRequest {
  // Step 1: the postcode text is checked first, then the Reach.
  if (!validatePostcodeText(postcodeText)) {
    return { kind: 'invalid-postcode' };
  }
  if (!validateReach(reach)) {
    return { kind: 'invalid-reach' };
  }

  // Step 2: the Centre comes from the gazetteer only, by the exact five-character text.
  const centre = gazetteer.centres.get(postcodeText);
  if (centre === undefined) {
    return {
      kind: 'postcode-not-in-gazetteer',
      statement: `${postcodeText} is not in the Census gazetteer this app holds (read ${sourceDates.gazetteerReadAt})`,
      sourceDates,
      leftOut,
    };
  }

  // Step 3: the Nearest_Office of each institution, among open full-service offices only.
  const nearest = new Map<number, { office: Office; km: number }>();
  for (const o of offices) {
    if (!o.openFullService) continue;
    if (closedOffices.has(closedOfficeKey(o.cert, o.officeNumber))) continue;
    const km = distanceKm(centre, o);
    const best = nearest.get(o.cert);
    if (best === undefined || km < best.km || (km === best.km && o.officeNumber < best.office.officeNumber)) {
      nearest.set(o.cert, { office: o, km });
    }
  }

  // Step 4: the Candidate_Account of each institution: its lowest-numbered Tied_Row.
  const rowByNumber = new Map<number, AccountRow>();
  for (const r of rows) rowByNumber.set(r.row, r);
  const candidateRow = new Map<number, AccountRow>();
  for (const [rowNumber, result] of joinResults) {
    if (result.outcome !== 'tied') continue;
    const r = rowByNumber.get(rowNumber);
    if (r === undefined) continue;
    const cert = result.institution.cert;
    const current = candidateRow.get(cert);
    if (current === undefined || r.row < current.row) candidateRow.set(cert, r);
  }

  // Step 5: keep those with a Nearest_Office within the Reach (unrounded; at most the Reach times (1 + REACH_ROUNDING_ALLOWANCE), so exactly at the Reach counts).
  const candidates: ListedAccount[] = [];
  for (const [cert, r] of candidateRow) {
    const n = nearest.get(cert);
    if (n === undefined || n.km > reach * (1 + REACH_ROUNDING_ALLOWANCE)) continue;
    candidates.push({
      row: r.row,
      cert,
      bankDistanceKm: n.km,
      nearestOffice: {
        officeNumber: n.office.officeNumber,
        address: n.office.address.street,
        city: n.office.address.city,
        zip: n.office.address.zip,
        lat: n.office.lat,
        lon: n.office.lon,
      },
      bankNameOnPage: r.bankNameOnPage,
      accountName: r.accountName,
      pageAddress: r.pageAddress,
      dateRead: r.dateRead,
    });
  }

  // Step 6: nearest first, then smaller CERT; the first five.
  candidates.sort((a, b) => a.bankDistanceKm - b.bankDistanceKm || a.cert - b.cert);
  const listed = candidates.slice(0, 5);

  // Steps 7 and 8.
  if (listed.length === 0) {
    return {
      kind: 'none-nearby',
      statement: `no low-cost account of the table is at a bank with an open full-service branch within ${reach} km of ${postcodeText}, and this app holds the branches in Nevada only`,
      sourceDates,
      leftOut,
    };
  }
  return { kind: 'listed', listed, sourceDates, leftOut };
}

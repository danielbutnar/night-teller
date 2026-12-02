// The postcode answer (spec: postcode-answer). Pure: no file access, no network, no keys.
// Task 12.2: types and request validation. The rest of computeAnswer is task 13.
import type { AccountRow } from '../accounts/read-accounts-table.js';
import type { GazetteerReadResult } from '../gazetteer/read-gazetteer.js';
import type { JoinResult } from '../join/join.js';
import type { Office } from '../offices/read-offices.js';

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
  message: string;
};

export const INVALID_REACH_MESSAGE = 'the Reach must be a number greater than zero';
export const INVALID_POSTCODE_MESSAGE = 'a five-digit postcode is needed';

export function validateReach(reach: unknown): reach is number {
  return typeof reach === 'number' && Number.isFinite(reach) && reach > 0;
}

export function validatePostcodeText(text: string): boolean {
  return typeof text === 'string' && /^[0-9]{5}$/.test(text);
}

export function computeAnswer(
  postcodeText: string,
  reach: number,
  _gazetteer: GazetteerReadResult,
  _joinResults: Map<number, JoinResult>,
  _offices: Office[],
  _rows: AccountRow[],
  _sourceDates: SourceDates,
  _leftOut: LeftOutCounts,
): Answer | RejectedRequest {
  if (!validatePostcodeText(postcodeText)) {
    return { kind: 'invalid-postcode', message: INVALID_POSTCODE_MESSAGE };
  }
  if (!validateReach(reach)) {
    return { kind: 'invalid-reach', message: INVALID_REACH_MESSAGE };
  }
  throw new Error('not implemented: task 13');
}

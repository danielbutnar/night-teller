// The closed branches' view model (spec: closed-branches). Pure and DOM-free: no file, no network, no document.
// No import of src/page/.
import type { ClosedResult } from './compute-closings.js';

export interface ClosedBranchView {
  instName: string;
  addressLine: string; // shown inside the struck-out element
  offZip: string; // the event's own OFF_PZIP5, for the Position_Note
  closingDate: string; // YYYY-MM-DD, shown inside the struck-out element
  positionNotRecorded: boolean;
}

export interface ClosedSummaryView {
  closedTotalLine: string;
  beforeLine: string;
  yearLines: Array<{ year: number; count: number }>; // ascending
}

export type ClosedView =
  | {
      kind: 'shown';
      branches: ClosedBranchView[];
      summary: ClosedSummaryView;
      dateLabel: string;
      noneClosedStatement: string | null;
    }
  | { kind: 'not-loaded'; message: string }
  | { kind: 'hidden' };

// System_Text. The word "closed" stands only in the Closed_Label (Requirement 11.1).
export const CLOSED_LABEL_WORDS = 'closed in the FDIC register on';
export const POSITION_NOTE_WORDS = 'position not recorded; placed at the centre of postcode';
export const DATE_LABEL_WORDS = 'FDIC branch history, read on';
export const NOT_LOADED_WORDS = 'FDIC branch history not loaded; no closings are shown. File:';
export const BEFORE_WORDS = 'before 2019';

export function closedLabel(closingDate: string): string {
  return `${CLOSED_LABEL_WORDS} ${closingDate}`;
}

export function positionNote(zip: string): string {
  return `${POSITION_NOTE_WORDS} ${zip}`;
}

export function noneClosedStatement(reachAsTyped: string, postcodeAsTyped: string): string {
  return `The saved FDIC branch history records no branch closing for the banks of the table within ${reachAsTyped} km of ${postcodeAsTyped}.`;
}

export function buildClosedView(args: {
  answerKind: 'located' | 'not-located';
  closingsUsable: boolean;
  result: ClosedResult | null;
  requestedAt: string | null;
  notLoadedPath: string | null;
  postcodeAsTyped: string;
  reachAsTyped: string;
}): ClosedView {
  if (args.answerKind !== 'located') return { kind: 'hidden' };
  if (!args.closingsUsable || args.result === null || args.requestedAt === null) {
    return { kind: 'not-loaded', message: `${NOT_LOADED_WORDS} ${args.notLoadedPath ?? ''}`.trimEnd() };
  }
  const { list, summary } = args.result;
  return {
    kind: 'shown',
    branches: list.map((b) => ({
      instName: b.closing.instName,
      addressLine: `${b.closing.offAddr}, ${b.closing.offCity} ${b.closing.offZip}`,
      offZip: b.closing.offZip,
      closingDate: b.closing.closingDate,
      positionNotRecorded: b.positionNotRecorded,
    })),
    summary: {
      closedTotalLine: `Branch closings within reach: ${summary.closedTotal}`,
      beforeLine: `${BEFORE_WORDS}: ${summary.beforeCount}`,
      yearLines: summary.yearCounts.map((y) => ({ year: y.year, count: y.count })),
    },
    dateLabel: `${DATE_LABEL_WORDS} ${args.requestedAt}`,
    noneClosedStatement: list.length === 0 ? noneClosedStatement(args.reachAsTyped, args.postcodeAsTyped) : null,
  };
}

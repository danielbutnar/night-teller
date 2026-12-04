// The closed input of the screen (designed-screen design, "Closed input"; Requirements 15 and 16). Pure and DOM-free.
// It reads no file. The closed branches and their counts come from the closed-branches modules (src/closings/), through
// `closedInputOf`; this module only shows them.
import type { ClosedResult } from '../closings/compute-closings.js';
import type { LatLon } from '../picture/geo.js';
import type { PictureClosed, YearPick } from '../picture/picture-types.js';

export interface ClosedBranch {
  id: string;
  bankName: string;
  position: LatLon;
  closedDate: string; // YYYY-MM-DD
  year: number;
  address?: string; // the branch address as text, for the list
}

export interface ClosedInput {
  branches: ClosedBranch[]; // the closed branches within reach (the reach in use)
  years: number[]; // 2019 to the latest year of the saved history, ascending
  // The counts as the closed-branches modules give them; when absent they are counted from the branches.
  counts?: { before: number; byYear: Array<{ year: number; count: number }> };
}

export const BEFORE_LABEL = 'before 2019';
export const EARLIEST_YEAR = 2019;

export interface StripButton {
  pick: YearPick;
  label: string;
  count: number;
  barRatio: number; // the bar's height as a share of the largest year's count
  enabled: boolean; // a button with a count of 0 cannot be pressed
  picked: boolean;
}

export interface StripModel {
  sentence: string;
  countSentence: string;
  all: StripButton | null; // null when no closed branch is within reach: the buttons are left out
  buttons: StripButton[];
}

const countOfYear = (c: ClosedInput, year: number): number =>
  c.counts?.byYear.find((y) => y.year === year)?.count ?? c.branches.filter((b) => b.year === year).length;
const countBefore = (c: ClosedInput): number => c.counts?.before ?? c.branches.filter((b) => b.year < EARLIEST_YEAR).length;

// n of the count sentence: the count on the chosen button.
export function countOfPick(c: ClosedInput, pick: YearPick): number {
  if (pick === 'all') return c.branches.length;
  if (pick === 'before-2019') return countBefore(c);
  return countOfYear(c, pick);
}

export function sentenceFor(n: number, reachKm: number): string {
  if (n === 0) return `The saved FDIC branch history records no closed branch of these banks within ${reachKm} km.`;
  if (n === 1) return `1 branch of these banks has closed within ${reachKm} km: the cross on the map. Pick a year.`;
  return `${n} branches of these banks have closed within ${reachKm} km: the crosses on the map. Pick a year.`;
}

export function countSentenceFor(m: number, n: number, pick: YearPick): string {
  if (pick === 'all') return `${m} of ${n} are in this picture.`;
  if (pick === 'before-2019') return `${m} of ${n} from before 2019 are in this picture.`;
  return `${m} of ${n} of that year are in this picture.`;
}

// `reachKm` is the reach in use; `crossesDrawn` is m, the number of crosses the picture drew.
export function stripModel(closed: ClosedInput, reachKm: number, pick: YearPick, crossesDrawn: number): StripModel | null {
  const total = closed.branches.length;
  const n = countOfPick(closed, pick);
  const base = { sentence: sentenceFor(total, reachKm), countSentence: countSentenceFor(crossesDrawn, n, pick) };
  if (total === 0) return { ...base, all: null, buttons: [] };
  const counts = [countBefore(closed), ...closed.years.map((y) => countOfYear(closed, y))];
  const most = Math.max(0, ...counts);
  const button = (p: YearPick, label: string, count: number): StripButton => ({
    pick: p,
    label,
    count,
    barRatio: most === 0 ? 0 : count / most,
    enabled: count > 0,
    picked: p === pick,
  });
  return {
    ...base,
    all: { pick: 'all', label: 'All', count: total, barRatio: 0, enabled: true, picked: pick === 'all' },
    buttons: [
      button('before-2019', BEFORE_LABEL, counts[0]!),
      ...closed.years.map((y, i) => button(y, String(y), counts[i + 1]!)),
    ],
  };
}

// What the picture is given: the closed branches within reach and n, the count on the chosen button. The picture draws those
// of the picked year itself. Null when the Closed_Input is absent.
export function pictureClosedOf(closed: ClosedInput | null, pick: YearPick): PictureClosed | null {
  if (closed === null) return null;
  return {
    branches: closed.branches.map((b) => ({ id: b.id, bankName: b.bankName, position: b.position, closedDate: b.closedDate, year: b.year })),
    countOfPick: countOfPick(closed, pick),
  };
}

export interface ClosedListItem {
  text: string;
  closedDate: string;
}

export function closedListModel(closed: ClosedInput | null): ClosedListItem[] {
  return (closed?.branches ?? []).map((b) => ({
    text: b.address === undefined ? b.bankName : `${b.bankName} ${b.address}`,
    closedDate: b.closedDate,
  }));
}

// Builds the screen's closed input from the closed-branches result. A branch with no position is left out, as the
// closed-branches modules leave out an unplaced one. Null when the closings could not be used.
export function closedInputOf(result: ClosedResult | null, centres: Map<string, LatLon>): ClosedInput | null {
  if (result === null) return null;
  const branches: ClosedBranch[] = [];
  for (const b of result.list) {
    const c = b.closing;
    const position = c.offLat !== undefined && c.offLon !== undefined ? { lat: c.offLat, lon: c.offLon } : centres.get(c.offZip);
    if (position === undefined) continue;
    branches.push({
      id: `${c.cert}-${c.uninum}-${c.closingDate}`,
      bankName: c.instName,
      position: { lat: position.lat, lon: position.lon },
      closedDate: c.closingDate,
      year: c.closingYear,
      address: `${c.offAddr}, ${c.offCity} ${c.offZip}`,
    });
  }
  return {
    branches,
    years: result.summary.yearCounts.map((y) => y.year),
    counts: { before: result.summary.beforeCount, byYear: result.summary.yearCounts.map((y) => ({ year: y.year, count: y.count })) },
  };
}

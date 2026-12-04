// The closed branches of one postcode and one Reach (spec: closed-branches). Pure, no DOM.
// It takes the Join's own result as the plain page holds it and ties nothing by a rule of its own.
import type { AccountRow } from '../accounts/read-accounts-table.js';
import type { GazetteerReadResult } from '../gazetteer/read-gazetteer.js';
import type { JoinResult } from '../join/join.js';
import { distanceKm } from '../distance/great-circle.js';
import { REACH_ROUNDING_ALLOWANCE } from '../answer/answer.js';
import type { ClosingEvent } from './read-closings.js';

export const EARLIEST_COUNTED_YEAR = 2019;

export interface ClosedBranch {
  closing: ClosingEvent;
  distanceKm: number;
  positionNotRecorded: boolean; // placed at the centre of its own OFF_PZIP5
}

export interface ClosedSummary {
  closedTotal: number;
  beforeCount: number; // closing year before the Earliest_Counted_Year
  yearCounts: Array<{ year: number; count: number }>; // Earliest_Counted_Year to the latest year, ascending, zeros kept
}

export interface ClosedResult {
  list: ClosedBranch[];
  summary: ClosedSummary;
  unplacedCount: number; // never shown
}

export function computeClosed(
  postcodeText: string,
  reach: number,
  gazetteer: GazetteerReadResult,
  joinResults: Map<number, JoinResult>,
  rows: AccountRow[],
  closings: ClosingEvent[],
  latestYear: number | undefined,
): ClosedResult {
  const rowNumbers = new Set(rows.map((r) => r.row));
  const tiedCerts = new Set<number>();
  for (const [rowNumber, result] of joinResults) {
    if (result.outcome === 'tied' && rowNumbers.has(rowNumber)) tiedCerts.add(result.institution.cert);
  }

  const centre = gazetteer.centres.get(postcodeText);
  const list: ClosedBranch[] = [];
  let unplacedCount = 0;
  for (const c of closings) {
    if (!tiedCerts.has(c.cert)) continue;
    let position: { lat: number; lon: number } | undefined;
    let positionNotRecorded = false;
    if (c.offLat !== undefined && c.offLon !== undefined) {
      position = { lat: c.offLat, lon: c.offLon };
    } else {
      positionNotRecorded = true;
      position = gazetteer.centres.get(c.offZip);
      if (position === undefined) {
        unplacedCount += 1;
        continue;
      }
    }
    if (centre === undefined) continue;
    const km = distanceKm(centre, position);
    if (km > reach * (1 + REACH_ROUNDING_ALLOWANCE)) continue;
    list.push({ closing: c, distanceKm: km, positionNotRecorded });
  }

  list.sort(
    (a, b) =>
      a.distanceKm - b.distanceKm ||
      (a.closing.closingDate < b.closing.closingDate ? -1 : a.closing.closingDate > b.closing.closingDate ? 1 : 0) ||
      a.closing.transNum - b.closing.transNum,
  );

  let beforeCount = 0;
  const counts = new Map<number, number>();
  for (const b of list) {
    const y = b.closing.closingYear;
    if (y < EARLIEST_COUNTED_YEAR) beforeCount += 1;
    else counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  const yearCounts: Array<{ year: number; count: number }> = [];
  if (latestYear !== undefined) {
    for (let y = EARLIEST_COUNTED_YEAR; y <= latestYear; y++) yearCounts.push({ year: y, count: counts.get(y) ?? 0 });
  }
  return { list, summary: { closedTotal: list.length, beforeCount, yearCounts }, unplacedCount };
}

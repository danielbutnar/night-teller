// Grading, and the one rule of the picture (designed-screen Requirement 10). Pure.
// Light means reach: a point is lit when a person can get to it within the limit, on foot from the start or, for an open
// bus trip in reach, on foot from the stop where the bus is left. These minutes only light the picture. They are never
// shown, never put in a label and never used to decide which rows are within reach.
import { walkMinutes, toMetres, type Metres } from './geo.js';
import { WELL_MARGIN_MINUTES } from './measures.js';
import type { PictureInput } from './picture-types.js';

export type Grade = 'well' | 'last5' | 'out';

// The bus's contribution, present only when all three conditions of "The one rule of the picture" hold.
export interface BusLight {
  stop: Metres;
  arriveMinutesFromStart: number;
}

const distance = (a: Metres, b: Metres): number => Math.hypot(a.east - b.east, a.north - b.north);

// The smaller of the minutes on foot from the start and the minutes by the bus then on foot from its last stop.
export function minutesTo(point: Metres, bus: BusLight | null): number {
  const foot = walkMinutes(Math.hypot(point.east, point.north));
  if (bus === null) return foot;
  return Math.min(foot, bus.arriveMinutesFromStart + walkMinutes(distance(point, bus.stop)));
}

// `well` five or more minutes under the limit, `last5` under or at the limit by less, `out` otherwise.
export function gradeOf(minutes: number, limitMinutes: number): Grade {
  if (minutes <= limitMinutes - WELL_MARGIN_MINUTES) return 'well';
  if (minutes <= limitMinutes) return 'last5';
  return 'out';
}

// Present only when the way is "On foot or by bus", the open row is a bus trip and that row is in reach.
export function busLightOf(input: PictureInput): BusLight | null {
  if (input.way !== 'bus') return null;
  const row = input.rows.find((r) => r.rowKey === input.openRowKey);
  if (!row || row.reach !== 'in' || !row.isBusTrip || input.open === null) return null;
  let last: { to: { lat: number; lon: number }; arriveMinutesFromStart: number } | null = null;
  for (const leg of input.open.legs) if (leg.kind === 'ride') last = leg;
  if (last === null) return null;
  return { stop: toMetres(last.to, input.start), arriveMinutesFromStart: last.arriveMinutesFromStart };
}

// A street piece takes the grade of the point halfway between its ends.
export function gradeStreetPiece(a: Metres, b: Metres, limitMinutes: number, bus: BusLight | null): Grade {
  const mid: Metres = { east: (a.east + b.east) / 2, north: (a.north + b.north) / 2 };
  return gradeOf(minutesTo(mid, bus), limitMinutes);
}

// A building takes the grade of the mean of its corners.
export function gradeBuilding(outline: Metres[], limitMinutes: number, bus: BusLight | null): Grade {
  if (outline.length === 0) return 'out';
  let east = 0;
  let north = 0;
  for (const p of outline) {
    east += p.east;
    north += p.north;
  }
  return gradeOf(minutesTo({ east: east / outline.length, north: north / outline.length }, bus), limitMinutes);
}

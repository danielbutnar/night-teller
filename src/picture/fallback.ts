// The fallback latch (designed-screen Requirement 7). A pure state machine: the time is passed in, never read.
import { cityPossible } from './files.js';
import { FIRST_DRAW_LIMIT_MS as LIMIT } from './measures.js';
import type { BuildingArea, StreetArea } from './picture-types.js';

export type PictureMode = 'city' | 'flat' | 'none';

export type Latch =
  | { state: 'unmeasured' }
  | { state: 'city' }
  | { state: 'flat'; reason: 'no-buildings' | 'too-slow' };

// "longer than 3 seconds" (ui-3d.md, "Components and their states": Fallback)
export const FIRST_DRAW_LIMIT_MS = LIMIT;

// Called at the first drawing of a page load: flat at once when the building file is absent, empty or unreadable.
export function startLatch(streets: StreetArea | null, buildings: BuildingArea | null): Latch {
  if (buildings === null || buildings.buildings.length === 0) return { state: 'flat', reason: 'no-buildings' };
  return cityPossible(streets, buildings) ? { state: 'unmeasured' } : { state: 'flat', reason: 'no-buildings' };
}

// The measure of the first drawing of the city, made once. A `flat` or `city` latch is returned as it was.
export function afterFirstFrame(latch: Latch, elapsedMs: number): Latch {
  if (latch.state !== 'unmeasured') return latch;
  return elapsedMs > FIRST_DRAW_LIMIT_MS ? { state: 'flat', reason: 'too-slow' } : { state: 'city' };
}

// 'none': no street file, so the scene stays at the ground colour.
export function moduleFor(latch: Latch, streets: StreetArea | null): PictureMode {
  if (streets === null || streets.streets.length === 0) return 'none';
  return latch.state === 'flat' ? 'flat' : 'city';
}

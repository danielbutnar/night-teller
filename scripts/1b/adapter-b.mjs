// Adapter of experiment 1b for arm B (commit 50bd5bf, branch closed-branches-chat).
// It turns one generated case into a call of the arm's exported closedBranchCounts, through the
// arm's own parseClosings, and turns the result into the form of the model's answer.
// It holds no rule of the feature: which events are closings, which are within reach and how
// they are counted is left to the arm's code. It changes no file of the arm's copy.
import { CENTRE, POSTCODE, joinFor, positionOf, recordsFor, translationCheck } from './translate.mjs';

const { parseClosings } = await import('../../data/derived/1b-arms/50bd5bf/src/closings/read-closings.ts');
const { closedBranchCounts } = await import('../../data/derived/1b-arms/50bd5bf/src/closings/closed-branches.ts');
const { distanceKm } = await import('../../data/derived/1b-arms/50bd5bf/src/distance/great-circle.ts');
const { REACH_ROUNDING_ALLOWANCE } = await import('../../data/derived/1b-arms/50bd5bf/src/answer/answer.ts');

export const name = 'B';
export const commit = '50bd5bf';

/** The arm's answer in the model's form: struck-out entries "site:date", the count, "year:count" entries. */
export function answer(c) {
  const reachKm = distanceKm(CENTRE, positionOf(c.reach));
  translationCheck(c, reachKm, distanceKm, REACH_ROUNDING_ALLOWANCE);
  const { closings } = parseClosings(JSON.stringify(recordsFor(c)));
  const { joinResults } = joinFor(c);
  const gazetteer = { centres: new Map([[POSTCODE, CENTRE]]), leftOut: 0 };
  const result = closedBranchCounts(POSTCODE, reachKm, gazetteer, joinResults, closings);
  if (result === null) return { struck: null, count: null, years: null };
  return {
    struck: result.branches.map((b) => `${b.officeNumber}:${b.date}`),
    count: result.total,
    years: result.byYear.map((y) => `${y.year}:${y.count}`),
  };
}

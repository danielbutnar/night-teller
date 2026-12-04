// Adapter of experiment 1b for arm A (commit 6e40308, branch closed-branches-spec).
// It turns one generated case into a call of the arm's exported computeClosed, through the
// arm's own parseClosings, and turns the result into the form of the model's answer.
// It holds no rule of the feature: which events are closings, which are within reach and how
// they are counted is left to the arm's code. It changes no file of the arm's copy.
import { CENTRE, POSTCODE, joinFor, positionOf, recordsFor, translationCheck } from './translate.mjs';

const { parseClosings } = await import('../../data/derived/1b-arms/6e40308/src/closings/read-closings.ts');
const { computeClosed, EARLIEST_COUNTED_YEAR } = await import('../../data/derived/1b-arms/6e40308/src/closings/compute-closings.ts');
const { distanceKm } = await import('../../data/derived/1b-arms/6e40308/src/distance/great-circle.ts');
const { REACH_ROUNDING_ALLOWANCE } = await import('../../data/derived/1b-arms/6e40308/src/answer/answer.ts');

export const name = 'A';
export const commit = '6e40308';

/**
 * The arm's answer: struck-out entries "site:date", the count, "year:count" entries for the years
 * the arm states one by one (from its own EARLIEST_COUNTED_YEAR on, zero counts left out), and
 * its one count of the closings before that year.
 */
export function answer(c) {
  const reachKm = distanceKm(CENTRE, positionOf(c.reach));
  translationCheck(c, reachKm, distanceKm, REACH_ROUNDING_ALLOWANCE);
  const { events, latestYear } = parseClosings(JSON.stringify(recordsFor(c)));
  const { joinResults, rows } = joinFor(c);
  const gazetteer = { centres: new Map([[POSTCODE, CENTRE]]), leftOut: 0 };
  const result = computeClosed(POSTCODE, reachKm, gazetteer, joinResults, rows, events, latestYear);
  return {
    struck: result.list.map((b) => `${b.closing.uninum}:${b.closing.closingDate}`),
    count: result.summary.closedTotal,
    years: result.summary.yearCounts.filter((y) => y.count > 0).map((y) => `${y.year}:${y.count}`),
    before: result.summary.beforeCount,
  };
}

/**
 * The model's answer in the arm's form, for the comparison of arm A only: the model's year counts
 * from the arm's EARLIEST_COUNTED_YEAR on are kept one by one, and the model's counts of the
 * earlier years are summed into one count.
 */
export function modelForm(model) {
  if (model === null) return null;
  const years = [];
  let before = 0;
  for (const entry of model.years) {
    const [year, count] = entry.split(':');
    if (Number(year) < EARLIEST_COUNTED_YEAR) before += Number(count);
    else years.push(entry);
  }
  return { struck: model.struck, count: model.count, years, before };
}

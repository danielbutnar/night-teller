// Feature: designed-screen, Property 16 (list half): The closed list.
// Validates Requirements 16.1, 16.2, 16.10.
// For any closed input, state and picture mode, the Closed_List holds each closed branch within reach exactly once, each with
// its YYYY-MM-DD date in the same `li` as its `s` element.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { allElements } from './page-fake-dom.js';
import { openWorld, type MadeUpClosing } from './screen-closed-world.js';
import { byClass } from './screen-fake-dom.js';

const closingArb = (i: number): fc.Arbitrary<MadeUpClosing> =>
  fc.record({
    cert: fc.constantFrom<70001 | 70002>(70001, 70002),
    year: fc.integer({ min: 2008, max: 2025 }),
    month: fc.integer({ min: 1, max: 12 }),
    near: fc.boolean(),
  }).map((c) => ({
    cert: c.cert,
    uninum: 900000 + i,
    date: `${c.year}-${String(c.month).padStart(2, '0')}-15`,
    addr: `${100 + i} Gone Street`,
    near: c.near,
  }));

const listArb = fc.integer({ min: 0, max: 6 }).chain((n) => fc.tuple(...Array.from({ length: n }, (_, i) => closingArb(i))));
const picks = ['all', 'before-2019', '2019', '2020', '2021', '2022', '2023', '2024', '2025'];

describe('the closed list, as a property', () => {
  it('Property 16 (list half): each closed branch within reach stands once, with its date in the same `li` as its `s`, whatever the pick, the view and the picture mode', async () => {
    await fc.assert(
      fc.asyncProperty(listArb, fc.constantFrom(...picks), fc.boolean(), async (closings, pick, withBuildings) => {
        const w = await openWorld(closings, { buildings: withBuildings });
        const press = byClass(w.answer, 'strip-button').find((b) => b.getAttribute('data-year') === pick && !b.hasAttribute('disabled'));
        press?.fire('click');
        w.drain();
        const items = allElements(w.answer).filter((e) => e.tagName === 'li' && e.className === 'closed-branch');
        const within = closings.filter((c) => c.near);
        expect(items).toHaveLength(within.length);
        for (const c of within) {
          const mine = items.filter((li) => li.textContent.includes(c.addr));
          expect(mine, c.addr).toHaveLength(1);
          const struck = allElements(mine[0]!).filter((e) => ['s', 'del', 'strike'].includes(e.tagName));
          expect(struck).toHaveLength(1);
          expect(struck[0]!.textContent).toContain(c.addr);
          expect(mine[0]!.textContent).toContain(c.date);
        }
        // the Strip, when there is a closed branch within reach, says how many are in the picture
        const sentence = byClass(w.answer, 'closed-count-sentence');
        expect(sentence).toHaveLength(1);
      }),
      { numRuns: 100 },
    );
  }, 120_000);
});

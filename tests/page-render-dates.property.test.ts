// Feature: plain-screen, Property 7: Every source date is shown, labelled, and taken only from the Answer.
// Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Answer, SourceDates } from '../src/answer/answer.js';
import { buildViewModel } from '../src/page/view-model.js';
import { render } from '../src/page/dom.js';
import { INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE } from '../src/answer/answer.js';
import { FakeDocument, FakeElement, allElements, countOccurrences, makePage } from './page-fake-dom.js';
import { makeListed, makeRow, PAGE_LEFT_OUT, PAGE_DATES } from './page-generators.js';

const RULE = 'made-up rule text';

// Awkward but made-up date texts: spaces at the ends, doubled spaces, slashes, mixed case.
const tailArb = fc.string({ maxLength: 10 });
const datesArb: fc.Arbitrary<SourceDates> = fc
  .tuple(tailArb, tailArb, tailArb)
  .map(([a, b, c]) => ({
    registerReadAt: `QR1 ${a} `,
    officesReadAt: ` QO2  ${b}`,
    gazetteerReadAt: `qg3/${c}`,
  }));

const countArb = fc.integer({ min: 1, max: 5 });
const dateReadTailArb = fc.string({ maxLength: 10 });

function renderVm(vm: ReturnType<typeof buildViewModel>): FakeElement {
  const { doc, root } = makePage();
  render(doc as unknown as Document, root as unknown as HTMLElement, vm);
  return root;
}

// The element of smallest size whose text holds `needle`.
function holders(root: FakeElement, needle: string): FakeElement[] {
  return allElements(root).filter(
    (e) => e.textContent.includes(needle) && !e.children.some((c) => c instanceof FakeElement && c.textContent.includes(needle)),
  );
}

describe('Property 7: dates are shown, labelled and taken only from the Answer', () => {
  it('Req 8.1, 8.2, 8.3, 8.4, 8.5: listed view shows each source date beside its source name and each date_read beside its account, unchanged', () => {
    fc.assert(
      fc.property(datesArb, countArb, fc.array(dateReadTailArb, { minLength: 5, maxLength: 5 }), (dates, count, tails) => {
        const rows = Array.from({ length: count }, (_, i) => makeRow(i + 1, { dateRead: `DR${i + 1}|${tails[i]}|` }));
        const answer: Answer = {
          kind: 'listed',
          listed: rows.map((r, i) => makeListed(r, i + 1)),
          sourceDates: dates,
          leftOut: PAGE_LEFT_OUT,
        };
        const root = renderVm(buildViewModel(answer, rows, RULE, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE));
        const text = root.textContent;

        // 8.1, 8.2, 8.5: each date once, verbatim, in an element that also names its source.
        const checks: Array<[string, string]> = [
          [dates.registerReadAt, 'register'],
          [dates.officesReadAt, 'offices'],
          [dates.gazetteerReadAt, 'gazetteer'],
        ];
        for (const [date, source] of checks) {
          expect(countOccurrences(text, date)).toBe(1);
          const h = holders(root, date);
          expect(h.length).toBe(1);
          expect(h[0]!.textContent.toLowerCase()).toContain(source);
        }

        // 8.3, 8.4: date_read beside its own account, verbatim, labelled.
        const items = allElements(root).filter((e) => e.tagName === 'li');
        expect(items.length).toBe(count);
        rows.forEach((r, i) => {
          const item = items[i]!;
          expect(countOccurrences(item.textContent, r.dateRead)).toBe(1);
          expect(item.textContent).toContain(`the date that page was read: ${r.dateRead}`);
          expect(countOccurrences(text, r.dateRead)).toBe(1);
        });
        // 8.4: no date from any other place (the fixed generator dates) appears.
        for (const d of Object.values(PAGE_DATES)) expect(text).not.toContain(d);
      }),
      { numRuns: 200 },
    );
  });

  it('Req 8.1, 8.2, 8.5: statement views (none nearby, postcode not in gazetteer) show the same three labelled dates and no account date', () => {
    fc.assert(
      fc.property(datesArb, fc.constantFrom('none-nearby', 'postcode-not-in-gazetteer'), (dates, kind) => {
        const answer: Answer = { kind, statement: 'made-up statement', sourceDates: dates, leftOut: PAGE_LEFT_OUT };
        const root = renderVm(buildViewModel(answer, [], RULE, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE));
        const text = root.textContent;
        const checks: Array<[string, string]> = [
          [dates.registerReadAt, 'register'],
          [dates.officesReadAt, 'offices'],
          [dates.gazetteerReadAt, 'gazetteer'],
        ];
        for (const [date, source] of checks) {
          expect(countOccurrences(text, date)).toBe(1);
          const h = holders(root, date);
          expect(h.length).toBe(1);
          expect(h[0]!.textContent.toLowerCase()).toContain(source);
        }
        expect(text).not.toContain('the date that page was read');
        for (const d of Object.values(PAGE_DATES)) expect(text).not.toContain(d);
      }),
      { numRuns: 100 },
    );
  });
});

// Keep the unused import honest: the fake document class is part of the test's environment.
void FakeDocument;

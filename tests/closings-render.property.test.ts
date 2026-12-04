import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { renderClosed } from '../src/closings/render.js';
import type { ClosedBranchView } from '../src/closings/view-model.js';
import { allElements, makePage, type FakeElement } from './page-fake-dom.js';
import { shownViewArb } from './closings-generators.js';

// Feature: closed-branches, Property 8: Every closed branch is shown struck out with its date, and nowhere else
// Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.6, 5.7, 5.8, 4.2, 4.10

function textOutsideStruck(el: FakeElement): string {
  if (el.tagName === 's') return '';
  return el.children.map((c) => ('tagName' in c ? textOutsideStruck(c as FakeElement) : c.textContent)).join('');
}

describe('closed branches rendered', () => {
  it('Requirement 5.3, 5.4, 5.6 and 4.10 (Property 8): each branch is one item with address and date struck out, nowhere else, and the total is the struck-out count', () => {
    fc.assert(
      fc.property(shownViewArb, (view) => {
        if (view.kind !== 'shown') return;
        const { doc, root } = makePage('closings');
        renderClosed(doc as unknown as Document, root as unknown as HTMLElement, view);
        const items = allElements(root).filter((e) => e.tagName === 'li' && e.className === 'closed-branch');
        expect(items).toHaveLength(view.branches.length);
        items.forEach((li, i) => {
          const b = view.branches[i] as ClosedBranchView;
          const s = allElements(li).filter((e) => e.tagName === 's');
          expect(s).toHaveLength(1);
          expect(s[0]?.textContent).toContain(b.addressLine);
          expect(s[0]?.textContent).toContain(b.closingDate);
          expect(li.textContent).toContain(b.closingDate);
        });
        const outside = textOutsideStruck(root);
        for (let i = 0; i < view.branches.length; i++) expect(outside).not.toContain(`ADDR${i}Z`);
        const struckCount = allElements(root).filter((e) => e.tagName === 's').length;
        expect(view.summary.closedTotalLine).toBe(`Branch closings within reach: ${struckCount}`);
      }),
      { numRuns: 200 },
    );
  });

  it('Requirement 5.7 (Property 8): the summary is shown as total, then "before 2019", then each year in ascending order', () => {
    fc.assert(
      fc.property(shownViewArb, (view) => {
        if (view.kind !== 'shown') return;
        const { doc, root } = makePage('closings');
        renderClosed(doc as unknown as Document, root as unknown as HTMLElement, view);
        const text = root.textContent;
        let from = text.indexOf(view.summary.closedTotalLine);
        expect(from).toBeGreaterThanOrEqual(0);
        for (const piece of [view.summary.beforeLine, ...view.summary.yearLines.map((y) => `${y.year}: ${y.count}`)]) {
          const at = text.indexOf(piece, from);
          expect(at).toBeGreaterThanOrEqual(from);
          from = at;
        }
      }),
      { numRuns: 200 },
    );
  });
});

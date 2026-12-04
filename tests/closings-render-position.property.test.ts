import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { renderClosed } from '../src/closings/render.js';
import { allElements, makePage, type FakeElement } from './page-fake-dom.js';
import { shownViewArb } from './closings-generators.js';

// Feature: closed-branches, Property 10: The Position_Note shows exactly when the position is not recorded, and no distance is shown
// Validates: Requirements 6.1, 6.2, 6.3

const NOTE = 'position not recorded; placed at the centre of postcode';

function outsideStruck(el: FakeElement): string {
  if (el.tagName === 's') return '';
  return el.children.map((c) => ('tagName' in c ? outsideStruck(c as FakeElement) : c.textContent)).join('');
}

describe('Position_Note', () => {
  it('Requirement 6.1, 6.2 and 6.3 (Property 10): the note stands outside the struck-out element exactly for a branch without a recorded position, and no distance is shown', () => {
    fc.assert(
      fc.property(shownViewArb, (view) => {
        if (view.kind !== 'shown') return;
        const { doc, root } = makePage('closings');
        renderClosed(doc as unknown as Document, root as unknown as HTMLElement, view);
        const items = allElements(root).filter((e) => e.tagName === 'li' && e.className === 'closed-branch');
        items.forEach((li, i) => {
          const b = view.branches[i];
          const hasNote = li.textContent.includes(NOTE);
          expect(hasNote).toBe(b?.positionNotRecorded === true);
          if (hasNote) {
            expect(outsideStruck(li)).toContain(`${NOTE} ${b?.offZip}`);
            for (const s of allElements(li).filter((e) => e.tagName === 's')) expect(s.textContent).not.toContain(NOTE);
          }
        });
        // Only the System's own words are scanned: the INSTNAME and the address are fields of the register.
        const system = allElements(root)
          .filter((e) => ['closed-total', 'closed-years', 'closings-date', 'position-note'].includes(e.className))
          .map((e) => e.textContent)
          .join(' ');
        expect(system).not.toMatch(/\bkm\b|minute|walking|travel time|distance/i);
      }),
      { numRuns: 200 },
    );
  });
});

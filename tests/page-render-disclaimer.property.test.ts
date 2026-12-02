// Feature: plain-screen, Property 6: The Disclaimer appears exactly once when, and only when, the page lists accounts.
// Validates: Requirements 7.1, 7.3, 9.8.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { render } from '../src/page/dom.js';
import { buildViewModel, DISCLAIMER, type ViewModel } from '../src/page/view-model.js';
import { PAGE_DATES, listedCaseArb } from './page-generators.js';
import { countOccurrences, makePage } from './page-fake-dom.js';

const textArb = fc.string({ maxLength: 40 });

function renderedText(vm: ViewModel): string {
  const { doc, root } = makePage();
  render(doc as never, root as never, vm);
  return root.textContent;
}

describe('Property 6: the Disclaimer appears once, only with a list', () => {
  it('Req 7.1, 7.3: a listed view of one to five accounts holds the Disclaimer exactly once', () => {
    fc.assert(
      fc.property(listedCaseArb, textArb, (c, rule) => {
        const vm = buildViewModel(c.answer, c.rows, rule, 'postcode message', 'reach message');
        expect(vm.kind).toBe('listed');
        expect(countOccurrences(renderedText(vm), DISCLAIMER)).toBe(1);
      }),
      { numRuns: 100 },
    );
  });

  it('Req 9.8: a statement, a rejected message and a load-error message render with no Disclaimer', () => {
    const noListArb: fc.Arbitrary<ViewModel> = fc.oneof(
      textArb.map((statement): ViewModel => ({ kind: 'statement', statement, sourceDates: { ...PAGE_DATES }, showDisclaimer: false })),
      textArb.map((message): ViewModel => ({ kind: 'rejected', message, showDisclaimer: false })),
      textArb.map((message): ViewModel => ({ kind: 'load-error', message, showDisclaimer: false })),
    );
    fc.assert(
      fc.property(noListArb, (vm) => {
        expect(countOccurrences(renderedText(vm), DISCLAIMER)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});

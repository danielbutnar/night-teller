// Feature: plain-screen, Property 16 (rendering half): The Rule_Text and its heading appear once with a list
// and nowhere else, as text only.
// **Validates: Requirements 11.10, 15.1, 15.2, 15.3, 15.4**
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { render } from '../src/page/dom.js';
import { buildViewModel, type ViewModel } from '../src/page/view-model.js';
import { RULE_HEADING } from '../src/page/rule.js';
import { PAGE_DATES, listedCaseArb } from './page-generators.js';
import { allElements, countOccurrences, makePage, FakeElement } from './page-fake-dom.js';
import { domAnchorFindings } from './page-agency-link.js';

const MARK = 'RULE-TEXT-MARK';
const POSTCODE_MSG = 'made-up postcode message';
const REACH_MSG = 'made-up reach message';

// A Rule_Text that holds a unique mark, so it is found by one search, plus awkward pieces.
const piece = fc.constantFrom(
  'free', 'no fee', 'certified', 'every account', 'door to door',
  '<b>bold</b>', '<script>alert(1)</script>', '&amp; & <', 'https://rule.example/page?x=1', 'www.rule.example',
  ' ', '  ', '\n', '\r\n', '\t', 'plain words', '$5',
);
const ruleTextArb = fc
  .tuple(fc.array(piece, { maxLength: 6 }), fc.array(piece, { maxLength: 6 }))
  .map(([a, b]) => a.join('') + MARK + b.join(''));

const otherVmArb: fc.Arbitrary<ViewModel> = fc.oneof(
  fc.string({ maxLength: 20 }).map((s): ViewModel => ({
    kind: 'statement', statement: 'S ' + s, sourceDates: { ...PAGE_DATES }, showDisclaimer: false,
  })),
  fc.string({ maxLength: 20 }).map((s): ViewModel => ({ kind: 'rejected', message: 'R ' + s, showDisclaimer: false })),
  fc.string({ maxLength: 20 }).map((s): ViewModel => ({ kind: 'load-error', message: 'L ' + s, showDisclaimer: false })),
);

function renderVm(vm: ViewModel): { root: FakeElement; text: string } {
  const { doc, root } = makePage();
  render(doc as never, root as never, vm);
  return { root, text: root.textContent };
}

describe('Property 16 (rendering half): the Rule_Text and its heading appear once, with a list, as text only', () => {
  it('bus-reach Req 9.3, 9.6, 9.11: the anchor check of this file finds a second anchor and the Agency_Link without a Trip', () => {
    const { doc, root } = makePage();
    const a = doc.createElement('a');
    a.setAttribute('href', 'https://www.rtcsnv.com/');
    root.appendChild(a);
    expect(domAnchorFindings(root, { holdsTrip: true })).toEqual([]);
    expect(domAnchorFindings(root, { holdsTrip: false })).not.toEqual([]);
    const b = doc.createElement('a');
    b.setAttribute('href', 'https://madeup.example/r');
    root.appendChild(b);
    expect(domAnchorFindings(root, { holdsTrip: true })).not.toEqual([]);
  });

  it('Req 15.1, 15.2, 15.4, 11.10: a listed view shows the heading once and the Rule_Text once, unchanged, as text with no link', () => {
    fc.assert(
      fc.property(listedCaseArb, ruleTextArb, ({ rows, answer }, ruleText) => {
        const vm = buildViewModel(answer, rows, ruleText, POSTCODE_MSG, REACH_MSG);
        // Plain checks that throw, one tree walk: per-element expect calls were too slow.
        const must = (ok: boolean, what: string): void => {
          if (!ok) throw new Error('assertion failed: ' + what);
        };
        must(vm.kind === 'listed', 'vm.kind is listed');
        const { root, text } = renderVm(vm);
        must(countOccurrences(text, RULE_HEADING) === 1, 'heading once');
        must(countOccurrences(text, ruleText) === 1, 'Rule_Text once');
        must(countOccurrences(text, MARK) === 1, 'mark once');
        const elements = allElements(root);
        const holders = elements.filter((e) => e.children.some((c) => !(c instanceof FakeElement) && c.textContent === ruleText));
        must(holders.length === 1, 'exactly one holder');
        // text only: the holder has one text node, no element child, no link, no href
        must(holders[0]!.children.length === 1, 'holder has one child');
        must(!(holders[0]!.children[0] instanceof FakeElement), 'holder child is text');
        // bus-reach Req 9.11, designed-screen Req 22.13: the anchor and href search is of the rule's own element only
        // (the page's other anchor checks cover the rest of the render). This listed view holds no Trip, so any anchor fails.
        must(domAnchorFindings(holders[0]!, { holdsTrip: false }).length === 0, 'no anchor and no href in the rule element');
        const banned = ['img', 'iframe', 'link', 'script', 'b'];
        for (const el of elements) {
          must(!banned.includes(el.tagName), 'no banned tag ' + el.tagName);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('Req 15.3: a statement, a rejected message and a load-error message show neither the heading nor the Rule_Text', () => {
    fc.assert(
      fc.property(otherVmArb, (vm) => {
        const { text } = renderVm(vm);
        expect(countOccurrences(text, RULE_HEADING)).toBe(0);
        expect(countOccurrences(text, MARK)).toBe(0);
      }),
      { numRuns: 200 },
    );
  });

  it('Req 15.3: buildViewModel with a Rule_Text for a non-listed outcome leaves it out of the rendered page', () => {
    fc.assert(
      fc.property(ruleTextArb, fc.constantFrom('postcode', 'reach'), (ruleText, which) => {
        const rejected: ViewModel = buildViewModel(
          { kind: 'rejected', reason: which === 'postcode' ? 'invalid-postcode' : 'invalid-reach' } as never,
          [], ruleText, POSTCODE_MSG, REACH_MSG,
        );
        const { text } = renderVm(rejected);
        expect(countOccurrences(text, MARK)).toBe(0);
        expect(countOccurrences(text, RULE_HEADING)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});

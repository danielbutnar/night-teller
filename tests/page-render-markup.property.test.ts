import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { render } from '../src/page/dom.js';
import { buildViewModel, type ViewModel } from '../src/page/view-model.js';
import { INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE } from '../src/page/request.js';
import { allElements, makePage, type FakeElement } from './page-fake-dom.js';
import { makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';

// Feature: plain-screen, Property 5: No Shown_Cell, statement or label is rendered as a link or as markup.
// **Validates: Requirements 6.1, 6.2, 6.4, 6.5**

const ALLOWED_TAGS = new Set(['div', 'ul', 'li', 'span', 'p', 'h2']);
const FORBIDDEN_ATTRS = ['href', 'src', 'srcset', 'action', 'formaction', 'onclick', 'onerror', 'onload', 'style'];

// Hostile text: URL-shaped, angle brackets and ampersands, script-shaped. Always holds a non-blank character.
const hostileArb: fc.Arbitrary<string> = fc
  .tuple(
    fc.string({ maxLength: 6 }),
    fc.constantFrom(
      'https://madeup.example/a?b=1&c=2',
      'http://madeup.example',
      'www.madeup.example/terms',
      'madeup.example/terms',
      'ftp://madeup.example/x',
      'javascript:alert(1)',
      '//madeup.example/x',
      '<a href="https://madeup.example">x</a>',
      '<img src=x onerror=alert(1)>',
      '<iframe src="https://madeup.example"></iframe>',
      '<link rel="stylesheet" href="https://madeup.example/s.css">',
      '<script>alert(1)</script>',
      '<script src="https://madeup.example/s.js"></script>',
      '</div><b>',
      '&lt;b&gt;',
      '&amp;',
      '&#60;script&#62;',
      '<',
      '>',
      '&',
      '<<&>>',
    ),
    fc.string({ maxLength: 6 }),
  )
  .map(([a, b, c]) => a + b + c);

function rowWith(n: number, p: string[]): AccountRow {
  return makeRow(n, {
    bankNameOnPage: p[0],
    accountName: p[1],
    pageAddress: p[2],
    monthlyFee: p[3],
    feeWaivedHow: p[4],
    openingDeposit: p[5],
    overdraftRule: p[6],
    whoMayOpenOnPage: p[7],
    dateRead: p[8],
    pageSaysMeetsStandards: p[9],
  });
}

function assertNoLinkOrMarkup(root: FakeElement): void {
  for (const el of allElements(root)) {
    if (el === root) continue;
    if (!ALLOWED_TAGS.has(el.tagName)) throw new Error(`forbidden element <${el.tagName}>`);
    for (const a of FORBIDDEN_ATTRS) {
      if (a in el.attributes || a in el) throw new Error(`forbidden attribute ${a} on <${el.tagName}>`);
    }
  }
}

function renderVm(vm: ViewModel): FakeElement {
  const { doc, root } = makePage();
  render(doc as unknown as Document, root as unknown as HTMLElement, vm);
  return root;
}

describe('render: no link and no markup (Property 5)', () => {
  it('Req 6.1, 6.2, 6.4, 6.5: hostile text in every Shown_Cell and the Rule_Text of a listed page stays plain text', () => {
    fc.assert(
      fc.property(
        fc.array(fc.array(hostileArb, { minLength: 10, maxLength: 10 }), { minLength: 1, maxLength: 5 }),
        hostileArb,
        (cellSets, ruleText) => {
          const rows = cellSets.map((p, i) => rowWith(i + 1, p));
          const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, i + 0.5)));
          const root = renderVm(buildViewModel(answer, rows, ruleText, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE));
          assertNoLinkOrMarkup(root);
          const text = root.textContent;
          for (const p of cellSets.flat()) expect(text.includes(p)).toBe(true);
          expect(text.includes(ruleText)).toBe(true);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('Req 6.2, 6.5: hostile text in a statement, a rejected message and a load-error message stays plain text', () => {
    fc.assert(
      fc.property(hostileArb, fc.constantFrom('statement', 'rejected', 'load-error'), (planted, kind) => {
        const dates = { registerReadAt: 'd1', officesReadAt: 'd2', gazetteerReadAt: 'd3' };
        const vm: ViewModel =
          kind === 'statement'
            ? { kind, statement: planted, sourceDates: dates, showDisclaimer: false }
            : { kind, message: planted, showDisclaimer: false };
        const root = renderVm(vm);
        assertNoLinkOrMarkup(root);
        expect(root.textContent.includes(planted)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });

  it('Req 6.5: hostile invalid-request messages passed to buildViewModel are rendered as plain text', () => {
    fc.assert(
      fc.property(hostileArb, hostileArb, fc.constantFrom('invalid-postcode', 'invalid-reach'), (pm, rm, kind) => {
        const vm = buildViewModel({ kind } as never, [], 'rule', pm, rm);
        const root = renderVm(vm);
        assertNoLinkOrMarkup(root);
        expect(root.textContent.includes(kind === 'invalid-postcode' ? pm : rm)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});

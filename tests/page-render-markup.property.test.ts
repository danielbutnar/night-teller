import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { render } from '../src/page/dom.js';
import { buildViewModel, type ViewModel } from '../src/page/view-model.js';
import { INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE } from '../src/page/request.js';
import { allElements, makePage, type FakeElement } from './page-fake-dom.js';
import { hostileArb, makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { domAnchorFindings } from './page-agency-link.js';

// Feature: plain-screen, Property 5: No Shown_Cell, statement or label is rendered as a link or as markup.
// **Validates: Requirements 6.1, 6.2, 6.4, 6.5**

const ALLOWED_TAGS = new Set(['div', 'ul', 'li', 'span', 'p', 'h2']);
const FORBIDDEN_ATTRS = ['href', 'src', 'srcset', 'action', 'formaction', 'onclick', 'onerror', 'onload', 'style'];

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

// bus-reach Req 9.3, 9.8: the Agency_Link is the one anchor allowed, and only where the output holds a Trip.
// The views here hold none, so any anchor still throws.
function assertNoLinkOrMarkup(root: FakeElement, holdsTrip = false): void {
  const anchorFindings = domAnchorFindings(root, { holdsTrip });
  if (anchorFindings.length > 0) throw new Error(`anchor check: ${anchorFindings.join('; ')}`);
  for (const el of allElements(root)) {
    if (el === root || el.tagName === 'a') continue;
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
  it('bus-reach Req 9.3, 9.6, 9.8, 9.10: the check lets the Agency_Link through with a Trip only, and throws on a second anchor or another href', () => {
    const { doc, root } = makePage();
    const link = doc.createElement('a');
    link.setAttribute('href', 'https://www.rtcsnv.com/');
    root.appendChild(link);
    expect(() => assertNoLinkOrMarkup(root, true)).not.toThrow();
    expect(() => assertNoLinkOrMarkup(root)).toThrow();
    const second = doc.createElement('a');
    second.setAttribute('href', 'https://madeup.example/z');
    root.appendChild(second);
    expect(() => assertNoLinkOrMarkup(root, true)).toThrow();
    const { doc: d2, root: r2 } = makePage();
    const li = d2.createElement('li');
    li.setAttribute('href', 'https://www.rtcsnv.com/');
    r2.appendChild(li);
    expect(() => assertNoLinkOrMarkup(r2, true)).toThrow();
  });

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

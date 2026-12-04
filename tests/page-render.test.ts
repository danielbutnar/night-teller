// Example tests for render(doc, root, vm) of src/page/dom.ts (spec: plain-screen, task 6.1).
// Written before task 6.2: they fail until src/page/dom.ts exists. Made-up data and a made-up document only.
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { buildViewModel, DISCLAIMER, type ViewModel, type SourceDatesView } from '../src/page/view-model.js';
import { RULE_HEADING } from '../src/page/rule.js';
import { makeRow, makeListed, makeListedAnswer, PAGE_DATES } from './page-generators.js';
import { allElements, countOccurrences, makePage, FakeElement } from './page-fake-dom.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { domAnchorFindings } from './page-agency-link.js';

const RULE_TEXT = 'RULE-TEXT-MARK  kept as written, with  doubled spaces';
const POSTCODE_MSG = 'made-up postcode message';
const REACH_MSG = 'made-up reach message';

function listedVm(rows: AccountRow[], ruleText = RULE_TEXT): ViewModel {
  const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i)));
  return buildViewModel(answer, rows, ruleText, POSTCODE_MSG, REACH_MSG);
}

function rowsOf(n: number, overrides: Partial<AccountRow> = {}): AccountRow[] {
  return Array.from({ length: n }, (_, i) => makeRow(i + 1, overrides));
}

function renderVm(vm: ViewModel): { root: FakeElement; text: string } {
  const { doc, root } = makePage();
  render(doc as never, root as never, vm);
  return { root, text: root.textContent };
}

const statementVm: ViewModel = {
  kind: 'statement',
  statement: 'STATEMENT-MARK made-up statement',
  sourceDates: { ...PAGE_DATES },
  showDisclaimer: false,
};
const rejectedVm: ViewModel = { kind: 'rejected', message: 'REJECTED-MARK made-up message', showDisclaimer: false };
const loadErrorVm: ViewModel = { kind: 'load-error', message: 'LOADERR-MARK made-up message', showDisclaimer: false };

// bus-reach Req 9.3, 9.8: the one anchor allowed is the Agency_Link, and only where the output holds a Trip.
// Every output here holds none, so any anchor still fails.
function expectNoLinksOrOutsideAddresses(root: FakeElement, holdsTrip = false): void {
  expect(domAnchorFindings(root, { holdsTrip })).toEqual([]);
  for (const el of allElements(root)) {
    if (el.tagName === 'a') continue;
    expect(['img', 'iframe', 'link', 'script', 'object', 'embed', 'form']).not.toContain(el.tagName);
    expect('href' in el).toBe(false);
    for (const [name, value] of Object.entries(el.attributes)) {
      expect(['href', 'src', 'action', 'srcset', 'data']).not.toContain(name);
      expect(value).not.toMatch(/^[a-z][a-z0-9+.-]*:/i);
      expect(value.startsWith('//')).toBe(false);
    }
  }
}

describe('render: page address and links', () => {
  it('Req 6.1, 6.4: a page_address cell shaped like a web address is plain text in an element that is not a link and holds none', () => {
    const address = 'https://bank.example/accounts/low-cost?x=1';
    const { root, text } = renderVm(listedVm(rowsOf(1, { pageAddress: address })));
    expect(countOccurrences(text, address)).toBe(1);
    const holders = allElements(root).filter((e) => e.children.some((c) => c.textContent.includes(address)));
    expect(holders.length).toBeGreaterThan(0);
    for (const h of holders) {
      for (let p: FakeElement | null = h; p; p = p.parentNode) expect(p.tagName).not.toBe('a');
      expect(allElements(h).some((e) => e.tagName === 'a' || 'href' in e)).toBe(false);
    }
  });

  it('Req 6.2, 6.3, 6.7: the rendered page holds no anchor, no href, no image, no frame and no address outside the Page\'s own origin', () => {
    const rows = rowsOf(3, { pageAddress: 'http://bank.example/terms' });
    for (const vm of [listedVm(rows), statementVm, rejectedVm, loadErrorVm]) {
      const { root } = renderVm(vm);
      expectNoLinksOrOutsideAddresses(root);
    }
  });

  it('bus-reach Req 9.3, 9.6, 9.8, 9.10: the check finds a second anchor to a made-up address, and the Agency_Link in an output with no Trip', () => {
    const { doc, root } = makePage();
    const link = doc.createElement('a');
    link.setAttribute('href', 'https://www.rtcsnv.com/');
    link.append('RTC');
    root.appendChild(link);
    // With a Trip the Agency_Link alone passes; without one it fails (Req 9.6).
    expect(() => expectNoLinksOrOutsideAddresses(root, true)).not.toThrow();
    expect(() => expectNoLinksOrOutsideAddresses(root)).toThrow();
    // A second anchor, to a made-up address, fails even with a Trip.
    const second = doc.createElement('a');
    second.setAttribute('href', 'https://madeup.example/y');
    root.appendChild(second);
    expect(() => expectNoLinksOrOutsideAddresses(root, true)).toThrow();
    // Another element holding an href fails too.
    const { doc: doc2, root: root2 } = makePage();
    const span = doc2.createElement('span');
    span.setAttribute('href', 'https://www.rtcsnv.com/');
    root2.appendChild(span);
    expect(() => expectNoLinksOrOutsideAddresses(root2, true)).toThrow();
  });

  it('Req 6.6, 11.11: the label of page_address is "the address of the low-cost account\'s page"', () => {
    const vm = listedVm(rowsOf(1));
    if (vm.kind !== 'listed') throw new Error('expected a listed view');
    expect(vm.accounts[0]?.pageAddress.label).toBe("the address of the low-cost account's page");
    const { text } = renderVm(vm);
    const row = makeRow(1);
    const labelAt = text.indexOf("the address of the low-cost account's page");
    expect(labelAt).toBeGreaterThanOrEqual(0);
    expect(text.indexOf(row.pageAddress)).toBeGreaterThan(labelAt);
  });
});

describe('render: markup is text', () => {
  it('Req 6.5, 15.4: cells with angle brackets and an ampersand, and a script-shaped cell, appear as those characters and innerHTML is never set', () => {
    const angled = '<b>bold</b> & <i>x</i> &amp; &lt;';
    const scripty = '<script>alert(1)</script>';
    const rows = [
      makeRow(1, { monthlyFee: angled, accountName: scripty }),
      makeRow(2, { openingDeposit: scripty, whoMayOpenOnPage: angled }),
    ];
    // The fake's innerHTML setter throws, so a render that sets it throws here.
    const { root, text } = renderVm(listedVm(rows));
    expect(countOccurrences(text, angled)).toBe(2);
    expect(countOccurrences(text, scripty)).toBe(2);
    const tags = allElements(root).map((e) => e.tagName);
    expect(tags).not.toContain('script');
    expect(tags).not.toContain('b');
    expect(tags).not.toContain('i');
  });

  it('Req 6.7, 6.8: the made-up innerHTML setter throws, so the test would notice a render that used it', () => {
    const { root } = makePage();
    expect(() => {
      root.innerHTML = 'x';
    }).toThrow();
  });
});

describe('render: the Disclaimer', () => {
  for (const n of [1, 5]) {
    it(`Req 7.1, 7.2, 7.3, 7.4: the Disclaimer is found exactly once, as text without a link, below the list, for ${n} account(s)`, () => {
      const rows = rowsOf(n);
      const { root, text } = renderVm(listedVm(rows));
      expect(countOccurrences(text, DISCLAIMER)).toBe(1);
      const lastRow = rows[n - 1] as AccountRow;
      const lastListedAt = Math.max(
        text.lastIndexOf(lastRow.dateRead),
        text.lastIndexOf(lastRow.pageAddress),
        text.lastIndexOf(lastRow.whoMayOpenOnPage),
      );
      expect(lastListedAt).toBeGreaterThanOrEqual(0);
      expect(text.indexOf(DISCLAIMER)).toBeGreaterThan(lastListedAt);
      const holder = allElements(root).find((e) => e.children.some((c) => c.textContent === DISCLAIMER || c.textContent.includes(DISCLAIMER)));
      expect(holder).toBeDefined();
      for (let p: FakeElement | null = holder ?? null; p; p = p.parentNode) expect(p.tagName).not.toBe('a');
      expectNoLinksOrOutsideAddresses(root);
    });
  }

  it('Req 9.8: a statement, a rejected message and a load-error message render with no Disclaimer', () => {
    for (const vm of [statementVm, rejectedVm, loadErrorVm]) {
      const { text } = renderVm(vm);
      expect(countOccurrences(text, DISCLAIMER)).toBe(0);
    }
    expect(renderVm(statementVm).text).toContain('STATEMENT-MARK');
    expect(renderVm(rejectedVm).text).toContain('REJECTED-MARK');
    expect(renderVm(loadErrorVm).text).toContain('LOADERR-MARK');
  });
});

describe('render: the Rule_Text', () => {
  it('Req 15.1, 15.3, 15.6: a made-up Rule_Text is found exactly once under the Rule_Heading with a list, and not at all with other kinds', () => {
    const { text } = renderVm(listedVm(rowsOf(2)));
    expect(countOccurrences(text, RULE_HEADING)).toBe(1);
    expect(countOccurrences(text, RULE_TEXT)).toBe(1);
    expect(text.indexOf(RULE_TEXT)).toBeGreaterThan(text.indexOf(RULE_HEADING));
    for (const vm of [statementVm, rejectedVm, loadErrorVm]) {
      const out = renderVm(vm).text;
      expect(countOccurrences(out, RULE_TEXT)).toBe(0);
      expect(countOccurrences(out, RULE_HEADING)).toBe(0);
    }
  });

  it('Req 15.4, 15.6: a Rule_Text holding markup and a web address appears as text and holds no link', () => {
    const ruleText = 'RULE-MARK <a href="https://rule.example/x">x</a> & <script>1</script> https://rule.example/y';
    const { root, text } = renderVm(listedVm(rowsOf(1), ruleText));
    expect(countOccurrences(text, ruleText)).toBe(1);
    expectNoLinksOrOutsideAddresses(root);
    expect(allElements(root).map((e) => e.tagName)).not.toContain('script');
  });
});

describe('render: dates beside source names', () => {
  const sources: Array<[keyof SourceDatesView, RegExp]> = [
    ['registerReadAt', /regist/i],
    ['officesReadAt', /office/i],
    ['gazetteerReadAt', /gazetteer/i],
  ];

  function checkDates(vm: ViewModel & { sourceDates: SourceDatesView }, root: FakeElement, text: string): void {
    for (const [key, name] of sources) {
      const date = vm.sourceDates[key];
      expect(countOccurrences(text, date)).toBe(1);
      const others = sources.filter(([k]) => k !== key).map(([k]) => vm.sourceDates[k]);
      const beside = allElements(root).filter(
        (e) =>
          e.textContent.includes(date) &&
          name.test(e.textContent) &&
          others.every((o) => !e.textContent.includes(o)) &&
          e.textContent.length < 400,
      );
      expect(beside.length).toBeGreaterThan(0);
    }
  }

  it('Req 8.1, 8.2, 8.5: the three source dates appear, each beside its source\'s name, with a list and with a statement', () => {
    const list = listedVm(rowsOf(2));
    if (list.kind !== 'listed') throw new Error('expected a listed view');
    const a = renderVm(list);
    checkDates(list, a.root, a.text);
    if (statementVm.kind !== 'statement') throw new Error('expected a statement view');
    const b = renderVm(statementVm);
    checkDates(statementVm, b.root, b.text);
  });

  it('Req 8.3: each account\'s date_read appears beside that account\'s page address and not beside another\'s', () => {
    const rows = rowsOf(3);
    const { root, text } = renderVm(listedVm(rows));
    for (const r of rows) {
      expect(countOccurrences(text, r.dateRead)).toBe(1);
      const others = rows.filter((o) => o.row !== r.row);
      const beside = allElements(root).filter(
        (e) =>
          e.textContent.includes(r.dateRead) &&
          e.textContent.includes(r.pageAddress) &&
          others.every((o) => !e.textContent.includes(o.pageAddress) && !e.textContent.includes(o.dateRead)),
      );
      expect(beside.length).toBeGreaterThan(0);
    }
    expect(text).toContain('the date that page was read');
  });
});

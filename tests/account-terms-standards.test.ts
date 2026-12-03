// Example tests for the Standards_Cell (spec: account-terms, task 3.3, Requirements 1.1 to 1.7 and 2.1 to 2.5).
// Written before the code: they fail until STANDARDS_HEADING and `terms` exist in src/page/view-model.ts.
// Made-up rows only. Expected entries come from the inputs by the small calculations below, never from the page's output.
import { describe, it, expect } from 'vitest';
import { buildViewModel, STANDARDS_HEADING } from '../src/page/view-model.js';
import { render } from '../src/page/dom.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { makeRow, makeListed, makeListedAnswer, normalTerms } from './page-generators.js';
import { allElements, countOccurrences, makePage, FakeElement } from './page-fake-dom.js';

const HEADING_LITERAL = "Does the bank's page say this low-cost account meets the national account standards?";
const NOT_STATED = "not stated on the bank's page";
const RULE = 'made-up rule text';

// Separate calculation of the Shown_Cell rule (Requirement 1.7).
const expected = (raw: string): string => (raw.trim() === '' ? NOT_STATED : raw);

function build(rows: AccountRow[], order: number[] = rows.map((_, i) => i)) {
  const answer = makeListedAnswer(order.map((i) => makeListed(rows[i], 1.5 + i)));
  const vm = buildViewModel(answer, rows, RULE, 'P', 'R');
  if (vm.kind !== 'listed') throw new Error('expected a listed view, got ' + vm.kind);
  return vm;
}

function renderVm(vm: ReturnType<typeof build>): { root: FakeElement; items: FakeElement[] } {
  const { doc, root } = makePage();
  render(doc as never, root as never, vm);
  const items = allElements(root).filter((e) => e.tagName === 'li');
  return { root, items };
}

// The cell lines of one rendered entry as [label, value] pairs.
function lines(li: FakeElement): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const el of allElements(li)) {
    if (el.className !== 'cell') continue;
    const spans = el.children.filter((c): c is FakeElement => c instanceof FakeElement);
    if (spans.length === 2) out.push([spans[0].textContent, spans[1].textContent]);
  }
  return out;
}

function standardsLine(li: FakeElement): [string, string][] {
  return lines(li).filter(([label]) => label === HEADING_LITERAL + ': ');
}

// Every string held anywhere in a value.
function allStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => allStrings(x, out));
  else if (v !== null && typeof v === 'object') Object.values(v).forEach((x) => allStrings(x, out));
  return out;
}

// The shape of a rendered tree with every text replaced by a placeholder: tags, attributes, nesting.
function shape(el: FakeElement): string {
  const attrs = Object.entries(el.attributes)
    .sort()
    .map(([k, v]) => `${k}=${v}`)
    .join(',');
  const kids = el.children.map((c) => (c instanceof FakeElement ? shape(c) : '#')).join('');
  return `<${el.tagName} ${attrs}>${kids}</${el.tagName}>`;
}

const STANDARDS_TEXTS = ['yes', 'no', '  yes  ', ' no ', 'Yes,  but  NO', 'mIxEd   CaSe  text '];

describe('account-terms: the Standards_Cell', () => {
  it("account-terms Req 1.1, 1.2: the Standards_Heading stands exactly once under each normal account, with the page address and the date read, and is exactly `Does the bank's page say this low-cost account meets the national account standards?`", () => {
    expect(STANDARDS_HEADING).toBe(HEADING_LITERAL);
    const rows = [1, 2, 3].map((n) => makeRow(n, { pageSaysMeetsStandards: `STD-TEXT-${n}` }));
    const vm = build(rows, [2, 0, 1]);
    const { items } = renderVm(vm);
    expect(items).toHaveLength(3);
    [2, 0, 1].forEach((rowIndex, i) => {
      const row = rows[rowIndex];
      const text = items[i].textContent;
      expect(countOccurrences(text, HEADING_LITERAL)).toBe(1);
      const std = standardsLine(items[i]);
      expect(std).toEqual([[HEADING_LITERAL + ': ', row.pageSaysMeetsStandards]]);
      // Same entry as the page address and the date read.
      expect(text).toContain(row.pageAddress);
      expect(text).toContain(row.dateRead);
      const t = normalTerms(vm.accounts[i]);
      expect(t?.standards).toEqual({ label: HEADING_LITERAL, text: row.pageSaysMeetsStandards });
    });
  });

  it('account-terms Req 1.3, 1.6: a Standards_Cell of yes, no, end spaces, doubled spaces and mixed case is shown character for character', () => {
    const rows = STANDARDS_TEXTS.map((s, i) => makeRow(i + 1, { pageSaysMeetsStandards: s }));
    const vm = build(rows);
    const { items } = renderVm(vm);
    rows.forEach((row, i) => {
      expect(normalTerms(vm.accounts[i])?.standards.text).toBe(expected(row.pageSaysMeetsStandards));
      expect(standardsLine(items[i])).toEqual([[HEADING_LITERAL + ': ', row.pageSaysMeetsStandards]]);
    });
  });

  it('account-terms Req 1.4: yes and no change no order and no count, and add no symbol, colour, badge or filter', () => {
    const make = (std: (n: number) => string) => [1, 2, 3, 4].map((n) => makeRow(n, { pageSaysMeetsStandards: std(n) }));
    const allYes = make(() => 'yes');
    const allNo = make(() => 'no');
    const mixed = make((n) => (n % 2 === 0 ? 'yes' : 'no'));
    const order = [3, 1, 0, 2];
    const views = [allYes, allNo, mixed].map((rows) => {
      const vm = build(rows, order);
      return { vm, ...renderVm(vm) };
    });
    for (const v of views) {
      // No row dropped, none reordered: the accounts follow the Answer's order.
      expect(v.vm.accounts.map((a) => a.bankName.text)).toEqual(order.map((i) => `Madeup Bank ${i + 1}`));
      expect(v.items).toHaveLength(4);
      // The cell is shown (so "adds nothing" is not met by showing nothing).
      v.items.forEach((li) => expect(standardsLine(li)).toHaveLength(1));
      // Whatever the cell says, nothing but its own line carries it: no class, attribute or element is added.
      expect(shape(v.root)).toBe(shape(views[0].root));
      for (const el of allElements(v.root).filter((e) => e !== v.root)) {
        expect(Object.keys(el.attributes).filter((k) => k !== 'class')).toEqual([]);
        expect(['span', 'div', 'li', 'ul', 'p', 'h2']).toContain(el.tagName);
      }
      // No symbol, count or badge: the entry's only text beyond the cell is what it had.
      expect(v.root.textContent).not.toMatch(/[✓✔✗✘☑☒★]/u);
    }
    // The text of the yes page and the no page differ only where the cell's own text stands.
    const strip = (rootText: string, word: string): string => rootText.split(`${HEADING_LITERAL}: ${word}`).join('@@');
    expect(strip(views[0].root.textContent, 'yes')).toBe(strip(views[1].root.textContent, 'no'));
    // No count of yes/no anywhere in the view.
    const yesNoCounts = allStrings(views[2].vm).filter((s) => /\b\d+\s+(yes|no)\b/i.test(s));
    expect(yesNoCounts).toEqual([]);
  });

  it('account-terms Req 1.5, 1.6: a made-up `legal_name_on_page` is looked for in the view and not found', () => {
    const rows = [1, 2, 3].map((n) =>
      makeRow(n, { legalNameOnPage: `LEGAL-NAME-MARK-${n}-QZX`, pageSaysMeetsStandards: `MEETS-MARK-${n}-QZX` }),
    );
    const vm = build(rows);
    const { root } = renderVm(vm);
    const everything = allStrings(vm).join('\n') + '\n' + root.textContent;
    for (let n = 1; n <= 3; n++) {
      expect(everything).not.toContain(`LEGAL-NAME-MARK-${n}-QZX`);
      // The Standards_Cell beside it is found.
      expect(everything).toContain(`MEETS-MARK-${n}-QZX`);
    }
  });

  it("account-terms Req 2.1, 2.2, 2.5: an empty cell and a whitespace-only cell show the Empty_Cell_Text, and a cell holding it inside a longer text is unchanged", () => {
    const longer = `see: ${NOT_STATED} (as of May)`;
    const cases = ['', ' \t \n ', 'no', 'yes', longer];
    const rows = cases.map((s, i) => makeRow(i + 1, { pageSaysMeetsStandards: s }));
    const vm = build(rows);
    const { items } = renderVm(vm);
    rows.forEach((row, i) => {
      const want = expected(row.pageSaysMeetsStandards);
      expect(normalTerms(vm.accounts[i])?.standards.text).toBe(want);
      expect(standardsLine(items[i])).toEqual([[HEADING_LITERAL + ': ', want]]);
    });
    // The Empty_Cell_Text appears only for the two blank cells; the longer text is not replaced.
    expect(standardsLine(items[0])[0]?.[1]).toBe(NOT_STATED);
    expect(standardsLine(items[1])[0]?.[1]).toBe(NOT_STATED);
    for (const i of [2, 3, 4]) expect(standardsLine(items[i])[0]?.[1]).not.toBe(NOT_STATED);
    expect(standardsLine(items[4])[0]?.[1]).toBe(longer);
  });

  it('account-terms Req 2.3, 2.4, 2.5: a cell of no is shown as no and no System sentence says the account does or does not meet the standards', () => {
    const rows = [makeRow(1, { pageSaysMeetsStandards: 'no' }), makeRow(2, { pageSaysMeetsStandards: 'yes' })];
    const vm = build(rows);
    const { root, items } = renderVm(vm);
    expect(normalTerms(vm.accounts[0])?.standards.text).toBe('no');
    expect(standardsLine(items[0])).toEqual([[HEADING_LITERAL + ': ', 'no']]);

    // System text: every element of the render that is not a cell's value or the rule text, and every view string
    // that is not under a row's own cells. The heading's own question is the one allowed use of "meets".
    const cellValues = new Set<string>();
    for (const el of allElements(root)) if (el.className === 'value' || el.className === 'rule-text') cellValues.add(el.textContent);
    const system: string[] = [];
    for (const el of allElements(root)) {
      if (el.children.some((c) => c instanceof FakeElement)) continue; // leaves only
      const t = el.textContent;
      if (el.className === 'value' || el.className === 'rule-text' || cellValues.has(t)) continue;
      system.push(t);
    }
    const heading = system.filter((s) => s === HEADING_LITERAL + ': ');
    expect(heading).toHaveLength(2);
    for (const s of system) {
      const rest = s.split(HEADING_LITERAL).join('');
      expect(rest).not.toMatch(/\b(does not meet|doesn't meet|do not meet|fails? to meet|not meet|meets?|complies|compliant|qualif\w*)\b/i);
    }
  });
});

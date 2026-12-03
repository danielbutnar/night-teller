// Render tests for the Standards_Cell and the terms cells (spec: account-terms, task 3.4).
// Written before task 3.6: the Standards_Cell tests fail until src/page/dom.ts and view-model.ts show it.
// Made-up data and the made-up document of tests/page-fake-dom.ts only.
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { buildViewModel, type ViewModel } from '../src/page/view-model.js';
import { makeRow, makeListed, makeListedAnswer } from './page-generators.js';
import { allElements, countOccurrences, makePage, FakeElement } from './page-fake-dom.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';

const STANDARDS_LABEL = "Does the bank's page say this low-cost account meets the national account standards?";

// The six terms cells: the label each is shown under, and the row field it comes from.
const TERMS: Array<[keyof AccountRow, string]> = [
  ['monthlyFee', "monthly fee, as the bank's own website says"],
  ['feeWaivedHow', "how the fee is waived, as the bank's own website says"],
  ['openingDeposit', "opening deposit, as the bank's own website says"],
  ['overdraftRule', "overdraft rule, as the bank's own website says"],
  ['whoMayOpenOnPage', "Who may open it, as the bank's page says"],
  ['pageSaysMeetsStandards', STANDARDS_LABEL],
];

const TEXTS = [
  'free',
  'no fee',
  'no minimum',
  'certified',
  'https://madeup-bank.example/terms?a=1&b=2',
  '<b>bold</b> & <i>x</i> &amp; &lt;',
  'you will be accepted',
];

function renderRows(rows: AccountRow[]): { root: FakeElement; text: string } {
  const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i)));
  const vm: ViewModel = buildViewModel(answer, rows, 'made-up rule text', 'made-up postcode message', 'made-up reach message');
  const { doc, root } = makePage();
  render(doc as never, root as never, vm);
  return { root, text: root.textContent };
}

// Every cell line (class "cell") whose label span reads `${label}: `.
function cellsLabelled(root: FakeElement, label: string): FakeElement[] {
  return allElements(root).filter(
    (e) => e.className === 'cell' && e.children[0]?.textContent === `${label}: `,
  );
}

describe('account-terms render: a cell is the bank\'s own words', () => {
  for (const [field, label] of TERMS) {
    it(`account-terms Req 4.1, 4.2, 4.4: the ${field} cell holding free, no fee, no minimum, certified, a made-up web address, angle brackets with an ampersand, or the sentence you will be accepted appears unchanged under its own label, with no flag`, () => {
      for (const text of TEXTS) {
        const { root } = renderRows([makeRow(1, { [field]: text })]);
        const lines = cellsLabelled(root, label);
        expect(lines, `${field} = ${text}: one line under "${label}"`).toHaveLength(1);
        const line = lines[0] as FakeElement;
        // Label and value only: no extra element, no extra attribute, no class that flags the cell.
        expect(line.children).toHaveLength(2);
        const value = line.children[1] as FakeElement;
        expect(value.className).toBe('value');
        expect(value.textContent).toBe(text);
        expect(value.children.every((c) => !(c instanceof FakeElement))).toBe(true);
        expect(Object.keys(value.attributes)).toEqual(['class']);
        expect(Object.keys(line.attributes)).toEqual(['class']);
      }
    });
  }
});

describe('account-terms render: the Standards_Cell is text', () => {
  const HOSTILE = [
    'https://madeup-bank.example/standards',
    '<b>bold</b> & <i>x</i>',
    'fish & chips',
    '<script>alert(1)</script>',
  ];

  it('account-terms Req 4.3, 7.3: the Standards_Cell holding a web address, angle brackets, an ampersand or a script-shaped text is plain text, in no link, and `innerHTML` is never set', () => {
    for (const text of HOSTILE) {
      // The fake document's innerHTML setter throws, so a render that sets it throws here.
      const { root } = renderRows([makeRow(1, { pageSaysMeetsStandards: text })]);
      const lines = cellsLabelled(root, STANDARDS_LABEL);
      expect(lines, `standards = ${text}`).toHaveLength(1);
      const line = lines[0] as FakeElement;
      expect(line.children[1]?.textContent).toBe(text);
      expect(countOccurrences(root.textContent, text)).toBe(1);
      for (let p: FakeElement | null = line; p; p = p.parentNode) expect(p.tagName).not.toBe('a');
      for (const el of allElements(line)) {
        expect(['a', 'script', 'b', 'i', 'img']).not.toContain(el.tagName);
        expect('href' in el).toBe(false);
        expect(Object.keys(el.attributes)).not.toContain('href');
      }
      for (const el of allElements(root)) {
        expect(['a', 'script', 'b', 'i', 'img']).not.toContain(el.tagName);
      }
    }
  });
});

describe('account-terms render: one entry', () => {
  it('account-terms Req 1.1: the Standards_Heading and its cell render in the same entry as the page address and the date read', () => {
    const rows = [makeRow(1), makeRow(2)];
    const { root } = renderRows(rows);
    const entries = allElements(root).filter((e) => e.tagName === 'li');
    expect(entries).toHaveLength(2);
    for (const [i, r] of rows.entries()) {
      const entry = entries[i] as FakeElement;
      const text = entry.textContent;
      const other = rows[1 - i] as AccountRow;
      expect(countOccurrences(text, STANDARDS_LABEL)).toBe(1);
      expect(text).toContain(r.pageSaysMeetsStandards);
      expect(text).toContain(r.pageAddress);
      expect(text).toContain(r.dateRead);
      expect(text).not.toContain(other.pageSaysMeetsStandards);
      const standards = cellsLabelled(entry, STANDARDS_LABEL);
      expect(standards).toHaveLength(1);
      expect(standards[0]?.children[1]?.textContent).toBe(r.pageSaysMeetsStandards);
    }
  });
});

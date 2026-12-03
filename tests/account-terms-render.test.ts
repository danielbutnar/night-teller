// Example tests for the rendering of the terms cells (spec: account-terms, task 3.4).
// Written before task 3.6: the Standards_Cell tests fail until src/page/dom.ts shows it.
// Made-up data and the made-up document of tests/page-fake-dom.ts only. Status of the cell: not run.
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { buildViewModel, type ViewModel } from '../src/page/view-model.js';
import { makeRow, makeListed, makeListedAnswer } from './page-generators.js';
import { allElements, countOccurrences, makePage, FakeElement } from './page-fake-dom.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';

// Written out here on purpose (Requirement 1.7): the expected wording is not taken from the code under test.
const STANDARDS_HEADING_WORDS =
  "Does the bank's page say this low-cost account meets the national account standards?";

const TERMS_CELLS: Array<keyof AccountRow> = [
  'monthlyFee',
  'feeWaivedHow',
  'openingDeposit',
  'overdraftRule',
  'whoMayOpenOnPage',
  'pageSaysMeetsStandards',
];

const HOSTILE_TEXTS = [
  'free',
  'no fee',
  'no minimum',
  'certified',
  'https://madeup-bank.example/low-cost?x=1',
  '<b>bold</b> & <i>x</i> &amp; &lt;',
  'you will be accepted',
];

const LINK_AND_MARKUP_TEXTS = [
  'https://madeup-bank.example/standards',
  '<b>bold</b> <u>x</u>',
  'fish & chips &amp; more',
  '<script>alert(1)</script>',
];

function viewOf(rows: AccountRow[]): ViewModel {
  const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i)));
  return buildViewModel(answer, rows, 'RULE-TEXT-MARK', 'postcode message', 'reach message');
}

function renderRows(rows: AccountRow[]): { root: FakeElement; text: string } {
  const { doc, root } = makePage();
  render(doc as never, root as never, viewOf(rows));
  return { root, text: root.textContent };
}

// The label-and-value entries (div.cell with two spans) of the rendered page, in document order.
function cellEntries(root: FakeElement): Array<{ el: FakeElement; label: string; value: string }> {
  const out: Array<{ el: FakeElement; label: string; value: string }> = [];
  for (const el of allElements(root)) {
    if (el.tagName !== 'div' || el.className !== 'cell') continue;
    const [l, v] = el.children;
    if (l instanceof FakeElement && v instanceof FakeElement && l.className === 'label' && v.className === 'value') {
      out.push({ el, label: l.textContent, value: v.textContent });
    }
  }
  return out;
}

describe('account-terms render: cells are the bank\'s words', () => {
  it('account-terms Req 4.1, 4.2, 4.4: each terms cell in turn holding free, no fee, no minimum, certified, a made-up web address, angle brackets with an ampersand, or the sentence you will be accepted appears unchanged under its own label, with no flag', () => {
    // The label of each cell is read from a benign render of the same row, once per cell; it is a label, not a value.
    const benign = makeRow(1);
    const benignEntries = cellEntries(renderRows([benign]).root);
    for (const cell of TERMS_CELLS) {
      const marker = String(benign[cell]);
      const base = benignEntries.find((e) => e.value === marker);
      // Fails on the present code for the Standards_Cell: no entry holds its marker yet.
      expect(base, `no entry shows the benign ${String(cell)} cell`).toBeDefined();
      const ownLabel = (base as { label: string }).label;
      expect(ownLabel).not.toBe('');

      for (const text of HOSTILE_TEXTS) {
        const row = makeRow(1, { [cell]: text } as Partial<AccountRow>);
        const { root, text: all } = renderRows([row]);
        const entries = cellEntries(root);
        const found = entries.filter((e) => e.value === text);
        expect(found.length, `${String(cell)} holding "${text}"`).toBe(1);
        const entry = found[0] as { el: FakeElement; label: string; value: string };
        expect(entry.label).toBe(ownLabel);
        // No flag: the entry is the same two spans as for a benign cell, with no further element or attribute.
        expect(entry.el.children.length).toBe(2);
        expect(Object.keys(entry.el.attributes)).toEqual(['class']);
        for (const span of entry.el.children as FakeElement[]) {
          expect(span.children.length).toBeLessThanOrEqual(1);
          expect(Object.keys(span.attributes)).toEqual(['class']);
        }
        // The text is not repeated anywhere else (no warning, no copy in a badge).
        expect(countOccurrences(all, text)).toBe(1);
      }
    }
  });

  it('account-terms Req 4.3, 7.3: the Standards_Cell holding a web address, angle brackets, an ampersand or a script-shaped text is plain text, in no link, and innerHTML is never set', () => {
    for (const text of LINK_AND_MARKUP_TEXTS) {
      const row = makeRow(1, { pageSaysMeetsStandards: text });
      // The fake's innerHTML setter throws, so a render that sets it throws here.
      const { root, text: all } = renderRows([row]);
      expect(countOccurrences(all, text), text).toBe(1);
      const holders = allElements(root).filter((e) => e.children.some((c) => c.textContent === text));
      expect(holders.length).toBeGreaterThan(0);
      for (const h of holders) {
        expect(h.children.length).toBe(1);
        for (let p: FakeElement | null = h; p; p = p.parentNode) expect(p.tagName).not.toBe('a');
      }
      for (const el of allElements(root)) {
        expect(['a', 'script', 'b', 'u', 'img', 'iframe']).not.toContain(el.tagName);
        expect('href' in el.attributes).toBe(false);
        expect('src' in el.attributes).toBe(false);
      }
    }
  });
});

describe('account-terms render: the standards cell sits in the account\'s entry', () => {
  it('account-terms Req 1.1: the Standards_Heading and its cell render in the same entry as the page address and the date read', () => {
    const rows = [makeRow(1), makeRow(2)];
    const { root, text } = renderRows(rows);
    expect(countOccurrences(text, STANDARDS_HEADING_WORDS)).toBe(rows.length);
    const items = allElements(root).filter((e) => e.tagName === 'li' && e.className === 'account');
    expect(items.length).toBe(rows.length);
    rows.forEach((r, i) => {
      const entry = (items[i] as FakeElement).textContent;
      const other = rows[1 - i] as AccountRow;
      expect(entry).toContain(STANDARDS_HEADING_WORDS);
      expect(entry).toContain(r.pageSaysMeetsStandards);
      expect(entry).toContain(r.pageAddress);
      expect(entry).toContain(r.dateRead);
      expect(entry).not.toContain(other.pageSaysMeetsStandards);
      // The heading comes before its cell, as a label does.
      expect(entry.indexOf(STANDARDS_HEADING_WORDS)).toBeLessThan(entry.indexOf(r.pageSaysMeetsStandards));
    });
  });
});

// Render tests for the terms cells and the Standards_Cell (spec: account-terms, task 3.4).
// Written before task 3.6: they fail until the Standards_Cell is in the view model and in render.
// Made-up data and the made-up document of tests/page-fake-dom.ts only. Not run in a browser.
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { buildViewModel, type ViewModel } from '../src/page/view-model.js';
import { makeRow, makeListed, makeListedAnswer } from './page-generators.js';
import { allElements, makePage, FakeElement } from './page-fake-dom.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';

// The words are written out here on purpose, so the test does not depend on the code it checks.
const STANDARDS_HEADING_WORDS =
  "Does the bank's page say this low-cost account meets the national account standards?";

const LABELS = {
  monthlyFee: "monthly fee, as the bank's own website says",
  feeWaivedHow: "how the fee is waived, as the bank's own website says",
  openingDeposit: "opening deposit, as the bank's own website says",
  overdraftRule: "overdraft rule, as the bank's own website says",
  whoMayOpenOnPage: "Who may open it, as the bank's page says",
  pageSaysMeetsStandards: STANDARDS_HEADING_WORDS,
  pageAddress: "the address of the low-cost account's page",
  dateRead: 'the date that page was read',
} as const;

type TermsKey = 'monthlyFee' | 'feeWaivedHow' | 'openingDeposit' | 'overdraftRule' | 'whoMayOpenOnPage' | 'pageSaysMeetsStandards';
const TERMS_KEYS: TermsKey[] = [
  'monthlyFee',
  'feeWaivedHow',
  'openingDeposit',
  'overdraftRule',
  'whoMayOpenOnPage',
  'pageSaysMeetsStandards',
];

function renderRows(rows: AccountRow[]): FakeElement {
  const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i)));
  const vm: ViewModel = buildViewModel(answer, rows, 'rule text', 'postcode msg', 'reach msg');
  const { doc, root } = makePage();
  render(doc as never, root as never, vm);
  return root;
}

// The cell lines (div.cell with a label span and a value span) of one rendered entry.
function lineOf(entry: FakeElement, label: string): FakeElement | undefined {
  return allElements(entry).find(
    (e) => e.className === 'cell' && e.children.length === 2 && e.children[0]?.textContent === `${label}: `,
  );
}

function entriesOf(root: FakeElement): FakeElement[] {
  return allElements(root).filter((e) => e.tagName === 'li');
}

const MADE_UP_VALUES = [
  'free',
  'no fee',
  'no minimum',
  'certified',
  'https://madeup-bank.example/terms?x=1',
  '<b>bold</b> & <i>x</i> &amp; &lt;',
  'you will be accepted',
];

describe('account-terms: terms cells render as the bank\'s own words', () => {
  it('account-terms Req 4.1, 4.2, 4.4: each terms cell in turn holding free, no fee, no minimum, certified, a made-up web address, angle brackets with an ampersand, or the sentence you will be accepted appears unchanged under its own label, with no flag', () => {
    for (const key of TERMS_KEYS) {
      for (const value of MADE_UP_VALUES) {
        const root = renderRows([makeRow(1, { [key]: value })]);
        const [entry] = entriesOf(root);
        expect(entry, `${key} / ${value}: one entry`).toBeDefined();
        const line = lineOf(entry as FakeElement, LABELS[key]);
        expect(line, `${key} / ${value}: a line under its own label`).toBeDefined();
        const [label, shown] = (line as FakeElement).children;
        expect(label?.textContent).toBe(`${LABELS[key]}: `);
        expect(shown?.textContent).toBe(value);
        // No flag: the line holds the label and the value and nothing else, and carries no attribute but its class.
        expect((line as FakeElement).textContent).toBe(`${LABELS[key]}: ${value}`);
        for (const el of allElements(line as FakeElement)) {
          expect(Object.keys(el.attributes).filter((n) => n !== 'class')).toEqual([]);
          expect(['a', 'img', 'b', 'i', 'strong', 'em', 'mark', 'script']).not.toContain(el.tagName);
        }
        expect((shown as FakeElement).children.every((c) => c.nodeType === 3)).toBe(true);
        // The whole entry carries the value once.
        expect((entry as FakeElement).textContent.split(value).length - 1).toBe(1);
      }
    }
  });

  it('account-terms Req 4.3, 7.3: the Standards_Cell holding a web address, angle brackets, an ampersand or a script-shaped text is plain text, in no link, and `innerHTML` is never set', () => {
    const hostile = [
      'https://madeup-bank.example/standards?a=1&b=2',
      '<b>bold</b> & <i>x</i>',
      'AT&T &amp; &lt;x&gt;',
      '<script>alert(1)</script>',
    ];
    for (const value of hostile) {
      // The fake document's innerHTML setter throws, so a render that sets it throws here.
      const root = renderRows([makeRow(1, { pageSaysMeetsStandards: value })]);
      const [entry] = entriesOf(root);
      const line = lineOf(entry as FakeElement, STANDARDS_HEADING_WORDS);
      expect(line, `${value}: a line under the Standards_Heading`).toBeDefined();
      expect((line as FakeElement).children[1]?.textContent).toBe(value);
      for (const el of allElements(root)) {
        expect(['a', 'img', 'script', 'b', 'i', 'iframe', 'link']).not.toContain(el.tagName);
        expect('href' in el).toBe(false);
        for (const name of Object.keys(el.attributes)) expect(['href', 'src', 'action']).not.toContain(name);
      }
      for (let p: FakeElement | null = line as FakeElement; p; p = p.parentNode) expect(p.tagName).not.toBe('a');
    }
  });

  it('account-terms Req 1.1: the Standards_Heading and its cell render in the same entry as the page address and the date read', () => {
    const rows = [1, 2, 3].map((n) => makeRow(n));
    const root = renderRows(rows);
    const entries = entriesOf(root);
    expect(entries).toHaveLength(3);
    rows.forEach((row, i) => {
      const entry = entries[i] as FakeElement;
      const standards = lineOf(entry, STANDARDS_HEADING_WORDS);
      const address = lineOf(entry, LABELS.pageAddress);
      const date = lineOf(entry, LABELS.dateRead);
      expect(standards, `entry ${row.row}: Standards_Heading line`).toBeDefined();
      expect(address).toBeDefined();
      expect(date).toBeDefined();
      expect((standards as FakeElement).children[1]?.textContent).toBe(row.pageSaysMeetsStandards);
      expect((address as FakeElement).children[1]?.textContent).toBe(row.pageAddress);
      expect((date as FakeElement).children[1]?.textContent).toBe(row.dateRead);
      // The Standards_Heading stands exactly once in the entry, and no other entry holds this row's marker.
      expect(entry.textContent.split(STANDARDS_HEADING_WORDS).length - 1).toBe(1);
      for (let j = 0; j < entries.length; j++) {
        if (j !== i) expect((entries[j] as FakeElement).textContent).not.toContain(row.pageSaysMeetsStandards);
      }
    });
  });
});

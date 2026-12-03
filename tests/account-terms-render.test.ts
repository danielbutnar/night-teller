// Example tests of the render of the terms cells (spec: account-terms, task 3.4).
// Written before task 3.6: they fail until src/page/view-model.ts and dom.ts carry `terms` and STANDARDS_HEADING.
// Made-up data and the made-up document of tests/page-fake-dom.ts only.
import { describe, expect, it } from 'vitest';
import { render } from '../src/page/dom.js';
import { buildViewModel, STANDARDS_HEADING, type ViewModel } from '../src/page/view-model.js';
import { makeRow, makeListed, makeListedAnswer, normalTerms } from './page-generators.js';
import { allElements, countOccurrences, makePage, FakeElement } from './page-fake-dom.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';

function vmOf(rows: AccountRow[]): ViewModel {
  const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i)));
  return buildViewModel(answer, rows, 'made-up rule text', 'made-up postcode message', 'made-up reach message');
}

function renderRows(rows: AccountRow[]): { vm: ViewModel; root: FakeElement; text: string } {
  const vm = vmOf(rows);
  const { doc, root } = makePage();
  render(doc as never, root as never, vm);
  return { vm, root, text: root.textContent };
}

// The deepest elements whose text holds every one of the given strings.
function deepestHolding(root: FakeElement, parts: string[]): FakeElement[] {
  const holders = allElements(root).filter((e) => parts.every((p) => e.textContent.includes(p)));
  return holders.filter((e) => !e.children.some((c) => c instanceof FakeElement && holders.includes(c)));
}

const TERMS_FIELDS = [
  ['monthlyFee', 'monthlyFee'],
  ['feeWaivedHow', 'feeWaivedHow'],
  ['openingDeposit', 'openingDeposit'],
  ['overdraftRule', 'overdraftRule'],
  ['whoMayOpenOnPage', 'whoMayOpen'],
  ['pageSaysMeetsStandards', 'standards'],
] as const;

const BANK_WORDS = [
  'free',
  'no fee',
  'no minimum',
  'certified',
  'https://madeup-bank.example/low-cost?x=1',
  '<b>x</b> & <i>y</i> &amp;',
  'you will be accepted',
];

describe('account-terms: terms cells are the bank\'s words under their own label', () => {
  it('account-terms Req 4.1, 4.2, 4.4: each terms cell in turn holding free, no fee, no minimum, certified, a made-up web address, angle brackets with an ampersand, or the sentence you will be accepted appears unchanged under its own label, with no flag', () => {
    for (const [source, viewKey] of TERMS_FIELDS) {
      for (const word of BANK_WORDS) {
        const rows = [makeRow(1, { [source]: word }), makeRow(2)];
        const { vm, root, text } = renderRows(rows);
        if (vm.kind !== 'listed') throw new Error('expected a listed view');
        const terms = normalTerms(vm.accounts[0] as object);
        expect(terms, `${source}: terms of a normal row`).toBeDefined();
        const cell = terms![viewKey];
        expect(cell.text).toBe(word);
        expect(cell.label).not.toBe('');
        // Shown once, character for character, beside its own label.
        expect(countOccurrences(text, word)).toBe(1);
        const holders = deepestHolding(root, [cell.label, word]);
        expect(holders.length).toBeGreaterThan(0);
        const line = holders[0] as FakeElement;
        expect(line.textContent.indexOf(cell.label)).toBeLessThan(line.textContent.indexOf(word));
        // No flag: no element of the page carries an attribute other than id and class.
        for (const el of allElements(root)) {
          for (const name of Object.keys(el.attributes)) expect(['id', 'class']).toContain(name);
        }
        // The other row's cells and the order are unchanged.
        expect(vm.accounts.map((a) => a.bankName.text)).toEqual(['Madeup Bank 1', 'Madeup Bank 2']);
      }
    }
  });
});

describe('account-terms: the Standards_Cell is text', () => {
  it('account-terms Req 4.3, 7.3: the Standards_Cell holding a web address, angle brackets, an ampersand or a script-shaped text is plain text, in no link, and `innerHTML` is never set', () => {
    const hostile = [
      'https://madeup-bank.example/standards?a=1&b=2',
      '<b>bold</b> & <i>x</i>',
      'fish & chips',
      '<script>alert(1)</script>',
    ];
    for (const text of hostile) {
      // The fake's innerHTML setter throws, so a render that sets it throws here.
      const { vm, root, text: out } = renderRows([makeRow(1, { pageSaysMeetsStandards: text })]);
      if (vm.kind !== 'listed') throw new Error('expected a listed view');
      expect(normalTerms(vm.accounts[0] as object)?.standards.text).toBe(text);
      expect(countOccurrences(out, text)).toBe(1);
      const holders = allElements(root).filter((e) => e.children.some((c) => c.textContent === text));
      expect(holders.length).toBeGreaterThan(0);
      for (const h of holders) {
        for (let p: FakeElement | null = h; p; p = p.parentNode) expect(p.tagName).not.toBe('a');
      }
      for (const el of allElements(root)) {
        expect(['a', 'script', 'b', 'i', 'img', 'link']).not.toContain(el.tagName);
        expect('href' in el).toBe(false);
        for (const name of Object.keys(el.attributes)) expect(['href', 'src', 'action']).not.toContain(name);
      }
    }
  });
});

describe('account-terms: one entry', () => {
  it('account-terms Req 1.1: the Standards_Heading and its cell render in the same entry as the page address and the date read', () => {
    const rows = [makeRow(1), makeRow(2)];
    const { root, text } = renderRows(rows);
    expect(countOccurrences(text, STANDARDS_HEADING)).toBe(2);
    for (const r of rows) {
      const parts = [STANDARDS_HEADING, r.pageSaysMeetsStandards, r.pageAddress, r.dateRead];
      const entries = deepestHolding(root, parts);
      expect(entries.length).toBe(1);
      const other = rows.find((o) => o.row !== r.row) as AccountRow;
      const entryText = (entries[0] as FakeElement).textContent;
      expect(entryText).not.toContain(other.pageAddress);
      expect(entryText).not.toContain(other.pageSaysMeetsStandards);
      expect(entryText.indexOf(STANDARDS_HEADING)).toBeLessThan(entryText.indexOf(r.pageSaysMeetsStandards));
    }
  });
});

// Spec: account-terms, task 3.3. Made-up tables only; expected entries are worked out here from the inputs.
import { describe, it, expect } from 'vitest';
import { buildViewModel, EMPTY_CELL_TEXT, STANDARDS_HEADING } from '../src/page/view-model.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import { makeRow, makeListed, makeListedAnswer, normalTerms } from './page-generators.js';

const RULE = 'made-up rule text';
const HEADING = "Does the bank's page say this low-cost account meets the national account standards?";

function allStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => allStrings(x, out));
  else if (v !== null && typeof v === 'object') Object.values(v).forEach((x) => allStrings(x, out));
  return out;
}
const count = (hay: string, needle: string): number => hay.split(needle).length - 1;
// Separate calculation of the Shown_Cell rule.
const expectCell = (raw: string): string => (/^\s*$/.test(raw) ? EMPTY_CELL_TEXT : raw);

const build = (rows: AccountRow[]) => {
  const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1 + i)));
  const vm = buildViewModel(answer, rows, RULE, 'P', 'R');
  if (vm.kind !== 'listed') throw new Error('expected a listed view, got ' + vm.kind);
  return vm;
};
const standardsOf = (vm: ReturnType<typeof build>) =>
  vm.accounts.map((a) => {
    const t = normalTerms(a);
    if (!t) throw new Error('expected a normal row');
    return t.standards;
  });

const TEXTS = ['yes', 'no', '  yes  ', ' no ', 'Yes,  but  NO', 'mIxEd   CaSe  text ', 'plain made-up text'];
const tableOf = (texts: string[]): AccountRow[] =>
  texts.map((t, i) => makeRow(i + 1, { pageSaysMeetsStandards: t }));

describe('account-terms standards cell', () => {
  it("account-terms Req 1.1, 1.2: the Standards_Heading stands exactly once under each normal account, with the page address and the date read, and is exactly `Does the bank's page say this low-cost account meets the national account standards?`", () => {
    expect(STANDARDS_HEADING).toBe(HEADING);
    const rows = tableOf(TEXTS);
    const vm = build(rows);
    vm.accounts.forEach((a, i) => {
      expect(count(allStrings(a).join('\n'), HEADING)).toBe(1);
      const t = normalTerms(a)!;
      expect(t.standards.label).toBe(HEADING);
      expect(a.pageAddress.text).toBe(rows[i].pageAddress);
      expect(a.dateRead.text).toBe(rows[i].dateRead);
    });
  });

  it('account-terms Req 1.3, 1.6: a Standards_Cell of yes, no, end spaces, doubled spaces and mixed case is shown character for character', () => {
    const vm = build(tableOf(TEXTS));
    standardsOf(vm).forEach((s, i) => expect(s.text).toBe(TEXTS[i]));
  });

  it('account-terms Req 1.4: yes and no change no order and no count, and add no symbol, colour, badge or filter', () => {
    const yesNo = build(tableOf(['yes', 'no', 'yes', 'no']));
    const other = build(tableOf(['q', 'q', 'q', 'q']));
    expect(yesNo.accounts.length).toBe(4);
    expect(yesNo.accounts.map((a) => a.bankName.text)).toEqual(other.accounts.map((a) => a.bankName.text));
    // Apart from the cell itself, the two views are equal: nothing was added or changed because of yes or no.
    const strip = (vm: ReturnType<typeof build>) =>
      vm.accounts.map((a) => ({ ...a, terms: { ...a.terms, standards: undefined } }));
    expect(strip(yesNo)).toEqual(strip(other));
    // The cell is one label and one text, with no other key.
    standardsOf(yesNo).forEach((s) => expect(Object.keys(s).sort()).toEqual(['label', 'text']));
  });

  it('account-terms Req 1.5, 1.6: a made-up `legal_name_on_page` is looked for in the view and not found', () => {
    const rows = tableOf(TEXTS).map((r, i) => ({ ...r, legalNameOnPage: `LEGAL-ONLY-MADEUP-${i}` }));
    const text = allStrings(build(rows)).join('\n');
    rows.forEach((r) => expect(text).not.toContain(r.legalNameOnPage));
  });

  it('account-terms Req 2.1, 2.2, 2.5: an empty cell and a whitespace-only cell show the Empty_Cell_Text, and a cell holding it inside a longer text is unchanged', () => {
    const texts = ['', ' \t ', `before ${EMPTY_CELL_TEXT} after`, 'yes'];
    const shown = standardsOf(build(tableOf(texts))).map((s) => s.text);
    expect(shown).toEqual(texts.map(expectCell));
    expect(shown[0]).toBe(EMPTY_CELL_TEXT);
    expect(shown[1]).toBe(EMPTY_CELL_TEXT);
    expect(shown[2]).toBe(texts[2]);
    expect(shown[3]).toBe('yes');
  });

  it('account-terms Req 2.3, 2.4, 2.5: a cell of no is shown as no and no System sentence says the account does or does not meet the standards', () => {
    const rows = tableOf(['no', 'yes', '']);
    const vm = build(rows);
    expect(standardsOf(vm)[0].text).toBe('no');
    // System text: every string of the view that is not a cell of the table.
    const cellTexts = new Set<string>(
      rows.flatMap((r) => [r.bankNameOnPage, r.accountName, r.pageAddress, r.monthlyFee, r.feeWaivedHow,
        r.openingDeposit, r.overdraftRule, r.pageSaysMeetsStandards, r.whoMayOpenOnPage, r.dateRead, EMPTY_CELL_TEXT]),
    );
    const system = allStrings({ ...vm, accounts: vm.accounts.map((a) => ({ ...a, terms: undefined })) })
      .filter((s) => !cellTexts.has(s));
    // The only System text that names the standards is the heading, a question.
    const naming = allStrings(vm.accounts.map((a) => normalTerms(a)!.standards.label)).concat(
      system.filter((s) => /meets?\b|standards?\b|\bfails?\b/i.test(s)),
    );
    naming.forEach((s) => expect(s).toBe(HEADING));
  });
});

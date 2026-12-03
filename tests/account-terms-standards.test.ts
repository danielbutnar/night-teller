// Spec: account-terms, task 3.3. The Standards_Cell on a normal row (view model only; not run in a browser).
// Made-up tables only. Expected entries are worked out here from the inputs, never read from the view model's output.
import { describe, it, expect } from 'vitest';
import { buildViewModel, STANDARDS_HEADING, DISCLAIMER, WHO_HEADING, DISTANCE_SENTENCE } from '../src/page/view-model.js';
import type { ViewModel } from '../src/page/view-model.js';
import { makeRow, makeListed, makeListedAnswer, normalTerms } from './page-generators.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';

// Fixed by the requirements, so written here and not imported.
const HEADING = "Does the bank's page say this low-cost account meets the national account standards?";
const EMPTY_TEXT = "not stated on the bank's page";

// The expected shown text, worked out from the raw cell alone.
const expectedText = (raw: string): string => (raw.trim() === '' ? EMPTY_TEXT : raw);

function build(rows: AccountRow[]): ViewModel {
  const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, 1 + i)));
  return buildViewModel(answer, rows, 'RULE TEXT', 'bad postcode', 'bad reach');
}

function accountsOf(vm: ViewModel) {
  expect(vm.kind).toBe('listed');
  if (vm.kind !== 'listed') throw new Error('not listed');
  return vm.accounts;
}

// Every string in the account's view that is a label (not a cell's text), found by walking the object.
function labelsIn(node: unknown, out: string[] = []): string[] {
  if (node === null || typeof node !== 'object') return out;
  const o = node as Record<string, unknown>;
  if (typeof o.label === 'string' && typeof o.text === 'string') {
    out.push(o.label);
    return out;
  }
  for (const v of Object.values(o)) labelsIn(v, out);
  return out;
}

// Every string in the view that the System writes: all strings except the text of a cell and the rule text.
function systemStrings(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') {
    out.push(node);
    return out;
  }
  if (node === null || typeof node !== 'object') return out;
  const o = node as Record<string, unknown>;
  if (typeof o.label === 'string' && typeof o.text === 'string') {
    out.push(o.label);
    return out;
  }
  for (const [k, v] of Object.entries(o)) {
    if (k === 'ruleText') continue;
    systemStrings(v, out);
  }
  return out;
}

const STANDARDS_TEXTS = ['yes', 'no', '  yes  ', ' no ', 'Yes,  but  NO', 'mIxEd   CaSe  text '];

describe('account-terms: the Standards_Cell on a normal row', () => {
  it("account-terms Req 1.1, 1.2: the Standards_Heading stands exactly once under each normal account, with the page address and the date read, and is exactly `Does the bank's page say this low-cost account meets the national account standards?`", () => {
    expect(STANDARDS_HEADING).toBe(HEADING);
    const rows = [1, 2, 3].map((n) => makeRow(n));
    const accounts = accountsOf(build(rows));
    expect(accounts.length).toBe(rows.length);
    accounts.forEach((a, i) => {
      const labels = labelsIn(a);
      expect(labels.filter((l) => l === HEADING).length).toBe(1);
      const t = normalTerms(a);
      expect(t).toBeDefined();
      expect(t!.standards.label).toBe(HEADING);
      // The same entry holds the page address and the date read.
      expect(a.pageAddress.text).toBe(rows[i].pageAddress);
      expect(a.dateRead.text).toBe(rows[i].dateRead);
    });
  });

  it('account-terms Req 1.3, 1.6: a Standards_Cell of yes, no, end spaces, doubled spaces and mixed case is shown character for character', () => {
    const rows = STANDARDS_TEXTS.map((s, i) => makeRow(i + 1, { pageSaysMeetsStandards: s }));
    const accounts = accountsOf(build(rows));
    expect(accounts.length).toBe(STANDARDS_TEXTS.length);
    accounts.forEach((a, i) => {
      const t = normalTerms(a);
      expect(t).toBeDefined();
      expect(t!.standards.text).toBe(STANDARDS_TEXTS[i]);
      expect(t!.standards.text.length).toBe(STANDARDS_TEXTS[i].length);
    });
  });

  it('account-terms Req 1.4: yes and no change no order and no count, and add no symbol, colour, badge or filter', () => {
    const variants = [
      ['yes', 'no', 'other', 'no', 'yes'],
      ['no', 'no', 'no', 'no', 'no'],
      ['yes', 'yes', 'yes', 'yes', 'yes'],
      ['', 'yes', 'no', ' ', 'zzz'],
    ];
    const shapes: string[] = [];
    for (const texts of variants) {
      const rows = texts.map((s, i) => makeRow(i + 1, { pageSaysMeetsStandards: s }));
      const accounts = accountsOf(build(rows));
      // Same count, same order (the order of the answer: rows 1..5).
      expect(accounts.length).toBe(rows.length);
      expect(accounts.map((a) => a.accountName.text)).toEqual(rows.map((r) => r.accountName));
      accounts.forEach((a) => {
        // Nothing but a label and a text on the standards cell: no symbol, colour, badge or flag.
        const t = normalTerms(a)!;
        expect(Object.keys(t.standards).sort()).toEqual(['label', 'text']);
        expect(Object.keys(a).sort()).toEqual(['accountName', 'bankDistanceKm', 'bankName', 'branchAddress', 'dateRead', 'pageAddress', 'terms']);
      });
      // Blank out the standards text: what is left must not depend on the standards texts.
      const masked = JSON.stringify(accounts, (k, v) => (k === 'standards' ? { ...v, text: '' } : v));
      shapes.push(masked);
    }
    // The rows' other cells are the same in the first three variants, so those three masked views are identical.
    expect(shapes[1]).toBe(shapes[0]);
    expect(shapes[2]).toBe(shapes[0]);
    // No symbol, colour, badge or filter is added to the view as a whole.
    const vm = build(variants[0].map((s, i) => makeRow(i + 1, { pageSaysMeetsStandards: s })));
    expect(Object.keys(vm).sort()).toEqual(['accounts', 'kind', 'ruleHeading', 'ruleText', 'showDisclaimer', 'sourceDates']);
    expect(JSON.stringify(vm)).not.toMatch(/colou?r|badge|symbol|icon|filter|sort|✓|✔|✗|✘|❌|✅/i);
  });

  it('account-terms Req 1.5, 1.6: a made-up `legal_name_on_page` is looked for in the view and not found', () => {
    const rows = [1, 2, 3].map((n) =>
      makeRow(n, { legalNameOnPage: `QZX-LEGAL-NAME-${n}`, pageSaysMeetsStandards: `QZX-MEETS-TEXT-${n}` }),
    );
    const vm = build(rows);
    const json = JSON.stringify(vm);
    for (const r of rows) {
      expect(json).not.toContain(r.legalNameOnPage);
      // The standards cell is found, so the search is not blind.
      expect(json).toContain(JSON.stringify(r.pageSaysMeetsStandards).slice(1, -1));
    }
  });

  it('account-terms Req 2.1, 2.2, 2.5: an empty cell and a whitespace-only cell show the Empty_Cell_Text, and a cell holding it inside a longer text is unchanged', () => {
    const inLonger = `see below: ${EMPTY_TEXT} (page unclear)`;
    const raws = ['', ' \t \n ', 'yes', 'no', inLonger, EMPTY_TEXT.toUpperCase()];
    const rows = raws.map((s, i) => makeRow(i + 1, { pageSaysMeetsStandards: s }));
    const accounts = accountsOf(build(rows));
    accounts.forEach((a, i) => {
      const t = normalTerms(a)!;
      expect(t.standards.text).toBe(expectedText(raws[i]));
    });
    // Empty and whitespace-only show the Empty_Cell_Text; no other cell does.
    const shown = accounts.map((a) => normalTerms(a)!.standards.text);
    expect(shown.map((s) => s === EMPTY_TEXT)).toEqual([true, true, false, false, false, false]);
    expect(shown[4]).toBe(inLonger);
  });

  it('account-terms Req 2.3, 2.4, 2.5: a cell of no is shown as no and no System sentence says the account does or does not meet the standards', () => {
    const rows = [makeRow(1, { pageSaysMeetsStandards: 'no' }), makeRow(2, { pageSaysMeetsStandards: 'yes' })];
    const vm = build(rows);
    const accounts = accountsOf(vm);
    expect(normalTerms(accounts[0])!.standards.text).toBe('no');
    expect(normalTerms(accounts[1])!.standards.text).toBe('yes');
    // Every System-written string except the heading (a question the bank's page answers) says nothing of meeting standards.
    const strings = systemStrings(vm).filter((s) => s !== HEADING);
    expect(strings.length).toBeGreaterThan(0);
    for (const s of [...strings, DISCLAIMER, WHO_HEADING, DISTANCE_SENTENCE]) {
      expect(s).not.toMatch(/\b(meets?|meeting|met|fails?|failing|does not meet|doesn't meet|qualif\w*|compl\w*)\b/i);
      expect(s).not.toMatch(/national account standards/i);
    }
    // The heading is a question, not a statement.
    expect(HEADING.endsWith('?')).toBe(true);
    // The view of the "no" row and the "yes" row differ in the standards text only.
    const swap = (k: string, v: unknown) => (k === 'standards' ? { ...(v as object), text: '' } : v);
    const a0 = JSON.parse(JSON.stringify(accounts[0], swap));
    const a1 = JSON.parse(JSON.stringify(accounts[1], swap));
    expect(Object.keys(a0).sort()).toEqual(Object.keys(a1).sort());
  });
});

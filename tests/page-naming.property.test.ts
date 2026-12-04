// Feature: plain-screen, Property 17: No System-written sentence, label or heading says "account" without "low-cost " before it.
// Validates: Requirements 11.11, 11.12.
// Scanned: exported constants of view-model.ts, the labels of generated Answers, the two postcode-answer statements as
// computeAnswer gives them, the firstFailure messages, and the button label read from index.html.
// Not scanned: Shown_Cell texts, Rule_Text, the two INVALID_* messages, file paths.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { computeAnswer } from '../src/answer/answer.js';
import { CORE_FILES, FILE_ORDER, firstFailure } from '../src/page/loading.js';
import { RULE_HEADING } from '../src/page/rule.js';
import { buildViewModel, DISCLAIMER, DISTANCE_SENTENCE, EMPTY_CELL_TEXT, STANDARDS_HEADING, TERMS_NOT_READ_TEXT, WHO_HEADING } from '../src/page/view-model.js';
import type { ShownCell } from '../src/page/view-model.js';
import { PAGE_DATES, PAGE_LEFT_OUT, listedCaseArb, makeListed, makeListedAnswer, makeRow, normalRowArb, normalTerms, unreadRowArb } from './page-generators.js';
import { bare, tripsStrings } from './page-words.js';

// Paths are not scanned: remove them from a message before checking it.
function withoutPaths(s: string): string {
  let t = s;
  for (const p of FILE_ORDER) t = t.split(p).join('');
  return t;
}

// Collects the label of every shown cell on the account, and of those inside `terms` (account-terms).
function labels(a: object): string[] {
  const isCell = (v: unknown): v is ShownCell => typeof v === 'object' && v !== null && 'label' in v;
  const out: string[] = [];
  for (const v of Object.values(a as Record<string, unknown>)) {
    if (isCell(v)) out.push(v.label);
  }
  const terms = (a as { terms?: unknown }).terms;
  if (typeof terms === 'object' && terms !== null) {
    for (const v of Object.values(terms as Record<string, unknown>)) {
      if (isCell(v)) out.push(v.label);
    }
  }
  return out;
}

function buttonLabel(): string {
  const html = readFileSync('index.html', 'utf8');
  const m = /<button[^>]*>([\s\S]*?)<\/button>/i.exec(html);
  expect(m).not.toBeNull();
  return m![1];
}

describe('Property 17: "account" is always preceded by "low-cost "', () => {
  it('Req 11.12: the check itself flags a bare "account" and accepts "low-cost account(s)"', () => {
    expect(bare('Show an account')).toHaveLength(1);
    expect(bare('Accounts here')).toHaveLength(1);
    expect(bare('the low-cost account and low-cost accounts')).toEqual([]);
  });

  it('account-terms Req 5.3, 5.4: the Standards_Heading passes the bare-"account" check', () => {
    expect(bare(STANDARDS_HEADING), STANDARDS_HEADING).toEqual([]);
  });

  it('account-terms Req 5.3, 5.4: the phrase `national account standards` plus a separate bare "account" still fails', () => {
    expect(bare('Is the national account standards met by this account?')).toHaveLength(1);
  });

  it('account-terms Req 5.3, 5.4: only `national account` or only `account standards` still fails', () => {
    expect(bare('the national account')).toHaveLength(1);
    expect(bare('the account standards')).toHaveLength(1);
  });

  it('Req 11.11, account-terms Req 5.3, 5.4, 5.6: constants, the two new strings, the heading and the button label hold no bare "account"', () => {
    for (const s of [
      DISCLAIMER, WHO_HEADING, DISTANCE_SENTENCE, EMPTY_CELL_TEXT, RULE_HEADING, STANDARDS_HEADING, TERMS_NOT_READ_TEXT, buttonLabel(),
    ]) {
      expect(bare(s), s).toEqual([]);
    }
  });

  it('bus-reach Req 7.10 (amended), 7.13, 7.20: the trips words, the Headline and the No_Trips_Sentence among them, hold no bare "account"', () => {
    const strings = tripsStrings();
    expect(strings.some((s) => /low-cost accounts at branches you can reach/.test(s))).toBe(true);
    expect(strings.some((s) => /^No low-cost account at a branch you can reach/.test(s))).toBe(true);
    expect(strings.some((s) => /only to the low-cost accounts within \d+ km\.$/.test(s))).toBe(true);
    for (const s of strings) expect(bare(s), s).toEqual([]);
  });

  it('Req 11.11, 11.12: every label of a generated listed Answer holds no bare "account"', () => {
    fc.assert(
      fc.property(listedCaseArb, (c) => {
        const vm = buildViewModel(c.answer, c.rows, 'rule', 'p', 'r');
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        for (const a of vm.accounts) for (const l of labels(a)) expect(bare(l), l).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('account-terms Req 5.3, 5.5, 5.6, 9.13: every label and fixed text of generated normal and Unread_Row views holds no bare "account"', () => {
    const mixedArb = fc
      .tuple(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }))
      .chain(([flags]) =>
        fc.tuple(...flags.map((unread, i) => (unread ? unreadRowArb(i + 1) : normalRowArb(i + 1)))),
      );
    fc.assert(
      fc.property(mixedArb, (rows) => {
        const vm = buildViewModel(makeListedAnswer(rows.map((r, i) => makeListed(r, i))), rows, 'rule', 'p', 'r');
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        vm.accounts.forEach((a, i) => {
          for (const l of labels(a)) expect(bare(l), l).toEqual([]);
          if (a.terms.unread) expect(bare(a.terms.termsNotReadText), a.terms.termsNotReadText).toEqual([]);
          else expect(labels(a)).toHaveLength(10);
          expect(a.terms.unread).toBe(rows[i].pageAddress.trim() === '' || rows[i].dateRead.trim() === '');
        });
      }),
      { numRuns: 100 },
    );
  });

  it('account-terms Req 9.17: the label walk reaches every label of a normal row, the terms labels included', () => {
    const row = makeRow(1);
    const vm = buildViewModel(makeListedAnswer([makeListed(row, 1)]), [row], 'rule', 'p', 'r');
    expect(vm.kind).toBe('listed');
    if (vm.kind !== 'listed') return;
    const a = vm.accounts[0];
    const t = normalTerms(a);
    expect(t).toBeDefined();
    // The nine cells of plain-screen, found by name, plus the Standards_Cell of account-terms.
    const expected = [
      a.bankName, a.accountName, t!.monthlyFee, t!.feeWaivedHow, t!.openingDeposit, t!.overdraftRule,
      t!.whoMayOpen, a.pageAddress, a.dateRead, t!.standards,
    ].map((c) => c.label);
    const walked = labels(a);
    expect(walked).toHaveLength(10);
    for (const l of expected) expect(walked).toContain(l);
  });

  it('Req 11.12: the two postcode-answer statements, as computeAnswer gives them, hold no bare "account"', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[0-9]{5}$/),
        fc.double({ min: 0.1, max: 500, noNaN: true }),
        fc.boolean(),
        (zip, reach, known) => {
          const centres = new Map<string, { lat: number; lon: number }>();
          if (known) centres.set(zip, { lat: 36.1, lon: -115.1 });
          const a = computeAnswer(zip, reach, { centres, leftOut: 0 }, new Map(), [], [], PAGE_DATES, PAGE_LEFT_OUT);
          expect(a.kind).toBe(known ? 'none-nearby' : 'postcode-not-in-gazetteer');
          if ('statement' in a) {
            expect(bare(a.statement), a.statement).toEqual([]);
            const vm = buildViewModel(a, [], '', 'p', 'r');
            if (vm.kind === 'statement') expect(bare(vm.statement), vm.statement).toEqual([]);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Req 11.11: every firstFailure message, for any failing subset, holds no bare "account" outside file paths', () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: CORE_FILES.length, maxLength: CORE_FILES.length }).filter((a) => a.includes(false)),
        fc.constantFrom('', '  \n', 'refused'),
        (okFlags, badText) => {
          const attempts = new Map<string, string | Error>();
          FILE_ORDER.forEach((p, i) => {
            if (i >= CORE_FILES.length || okFlags[i]) attempts.set(p, 'some text');
            else if (badText === 'refused' || !p.endsWith('low-cost-rule.txt')) attempts.set(p, new Error('refused'));
            else attempts.set(p, badText);
          });
          const r = firstFailure(attempts);
          expect(r.ok).toBe(false);
          if (!r.ok) expect(bare(withoutPaths(r.message)), r.message).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  });
});

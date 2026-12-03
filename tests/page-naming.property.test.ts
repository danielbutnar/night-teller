// Feature: plain-screen, Property 17: No System-written sentence, label or heading says "account" without "low-cost " before it.
// Validates: Requirements 11.11, 11.12.
// Scanned: exported constants of view-model.ts, the labels of generated Answers, the two postcode-answer statements as
// computeAnswer gives them, the firstFailure messages, and the button label read from index.html.
// Not scanned: Shown_Cell texts, Rule_Text, the two INVALID_* messages, file paths.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { computeAnswer } from '../src/answer/answer.js';
import { FILE_ORDER, firstFailure } from '../src/page/loading.js';
import { RULE_HEADING } from '../src/page/rule.js';
import { buildViewModel, DISCLAIMER, DISTANCE_SENTENCE, EMPTY_CELL_TEXT, WHO_HEADING } from '../src/page/view-model.js';
import type { ShownCell } from '../src/page/view-model.js';
import { PAGE_DATES, PAGE_LEFT_OUT, listedCaseArb, makeListed, makeListedAnswer, makeRow, normalTerms } from './page-generators.js';

// Every "account" or "accounts" word must have "low-cost " right before it.
// One occurrence of the exact phrase "national account standards" is allowed (Req 5.3, 5.4; design Property 24).
function bare(original: string): string[] {
  const s = original.replace('national account standards', '');
  const out: string[] = [];
  const re = /\baccounts?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    if (s.slice(Math.max(0, m.index - 9), m.index).toLowerCase() !== 'low-cost ') out.push(original);
  }
  return out;
}

// Paths are not scanned: remove them from a message before checking it.
function withoutPaths(s: string): string {
  let t = s;
  for (const p of FILE_ORDER) t = t.split(p).join('');
  return t;
}

// Labels of every ShownCell on the account, and of every ShownCell inside `terms` (account-terms Req 9.17),
// so no terms label is skipped.
function labels(a: object): string[] {
  const cells = (o: object): ShownCell[] =>
    Object.values(o as Record<string, unknown>).filter(
      (v): v is ShownCell => typeof v === 'object' && v !== null && 'label' in v,
    );
  const out = cells(a).map((c) => c.label);
  const terms = (a as { terms?: object }).terms;
  if (typeof terms === 'object' && terms !== null) out.push(...cells(terms).map((c) => c.label));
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

  it('Req 11.11: constants, the heading and the button label hold no bare "account"', () => {
    for (const s of [DISCLAIMER, WHO_HEADING, DISTANCE_SENTENCE, EMPTY_CELL_TEXT, RULE_HEADING, buttonLabel()]) {
      expect(bare(s), s).toEqual([]);
    }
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

  it('Req 9.17: the label walk reaches all ten labels of a normal row, so none is skipped unseen', () => {
    const row = makeRow(1);
    const vm = buildViewModel(makeListedAnswer([makeListed(row, 1)]), [row], 'rule', 'p', 'r');
    expect(vm.kind).toBe('listed');
    if (vm.kind !== 'listed') return;
    const view = vm.accounts[0];
    expect(normalTerms(view), 'a normal row carries its terms cells').toBeDefined();
    const found = labels(view);
    // The task text said nine; a normal row has 4 direct labels + 6 terms labels (incl. standards) = 10.
    expect(found).toHaveLength(10);
    expect(new Set(found).size).toBe(10);
    // Six of the ten labels sit inside `terms`, so a walk that ignores `terms` would find four.
    const t = normalTerms(view)!;
    for (const c of [t.monthlyFee, t.feeWaivedHow, t.openingDeposit, t.overdraftRule, t.whoMayOpen, t.standards]) {
      expect(found).toContain(c.label);
    }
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
        fc.array(fc.boolean(), { minLength: FILE_ORDER.length, maxLength: FILE_ORDER.length }).filter((a) => a.includes(false)),
        fc.constantFrom('', '  \n', 'refused'),
        (okFlags, badText) => {
          const attempts = new Map<string, string | Error>();
          FILE_ORDER.forEach((p, i) => {
            if (okFlags[i]) attempts.set(p, 'some text');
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

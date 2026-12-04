// Feature: plain-screen, Property 11: No Banned_Word and no forbidden claim in any System-written string.
// Validates: Requirements 5.3, 9.7, 11.1, 11.2, 11.10.
// Scanned: what the System writes (disclaimer, headings, labels, distance sentence, empty-cell text, the two
// invalid messages as passed, the statements, load-error messages from firstFailure). Not scanned: Shown_Cell
// texts and the Rule_Text, which are shown unchanged even when they hold a Banned_Word.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Answer } from '../src/answer/answer.js';
import { INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE } from '../src/page/request.js';
import { CORE_FILES, firstFailure } from '../src/page/loading.js';
import {
  buildViewModel,
  DISCLAIMER,
  DISTANCE_SENTENCE,
  EMPTY_CELL_TEXT,
  STANDARDS_HEADING,
  TERMS_NOT_READ_TEXT,
  WHO_HEADING,
} from '../src/page/view-model.js';
import type { ShownCell } from '../src/page/view-model.js';
import { PAGE_DATES, PAGE_LEFT_OUT, listedCaseArb, makeListed, makeListedAnswer, makeRow, normalTerms, normalRowArb, unreadRowArb } from './page-generators.js';
import { BANNED_WORDS, FORBIDDEN_CLAIMS, tripsStrings } from './page-words.js';

function violations(s: string): string[] {
  const low = s.toLowerCase();
  const out = BANNED_WORDS.filter((w) => low.includes(w));
  for (const re of FORBIDDEN_CLAIMS) if (re.test(s)) out.push(String(re));
  return out;
}

function cellLabels(a: { bankName: ShownCell; accountName: ShownCell; pageAddress: ShownCell; dateRead: ShownCell }): string[] {
  // The terms cells sit under `terms` (account-terms); an Unread_Row has none, so they are skipped there.
  const t = normalTerms(a);
  const terms = t ? [t.monthlyFee, t.feeWaivedHow, t.openingDeposit, t.overdraftRule, t.whoMayOpen, t.standards] : [];
  return [a.bankName, a.accountName, ...terms, a.pageAddress, a.dateRead].map((c) => c.label);
}

const bannedCellArb = fc
  .tuple(fc.string({ maxLength: 6 }), fc.constantFrom(...BANNED_WORDS, 'FREE', 'Certified'), fc.string({ maxLength: 6 }))
  .map(([a, b, c]) => a + b + c);

const statementArb = fc
  .tuple(fc.stringMatching(/^[0-9]{5}$/), fc.integer({ min: 1, max: 500 }), fc.stringMatching(/^[0-9-]{10}$/))
  .chain(([zip, reach, date]) =>
    fc.constantFrom(
      {
        kind: 'none-nearby' as const,
        statement: `no low-cost account of the table is at a bank with an open full-service branch within ${reach} km of ${zip}, and this app holds the branches in Nevada only`,
      },
      { kind: 'postcode-not-in-gazetteer' as const, statement: `${zip} is not in the Census gazetteer this app holds (read ${date})` },
    ),
  );

describe('Property 11: no Banned_Word and no forbidden claim in System-written strings', () => {
  it('Req 11.1, 5.3: the fixed constants and every label of a listed view hold none', () => {
    fc.assert(
      fc.property(listedCaseArb, fc.string({ maxLength: 30 }), (c, rule) => {
        const vm = buildViewModel(c.answer, c.rows, rule, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        const system = [
          DISCLAIMER, WHO_HEADING, DISTANCE_SENTENCE, EMPTY_CELL_TEXT, vm.ruleHeading,
          STANDARDS_HEADING, TERMS_NOT_READ_TEXT,
          ...vm.accounts.flatMap(cellLabels),
        ];
        for (const s of system) expect(violations(s), s).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('account-terms Req 5.1, 5.2, 6.1, 9.11: the two new strings, and the text an Unread_Row carries, hold none; rows mix Unread and normal', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 1, maxLength: 5 }), fc.nat(1000), (flags, seed) => {
        const rows = flags.map((unread, i) => {
          const n = i + 1;
          return fc.sample(unread ? unreadRowArb(n) : normalRowArb(n), { numRuns: 1, seed: seed + i })[0];
        });
        const answer = makeListedAnswer(rows.map((r) => makeListed(r, 1)));
        const vm = buildViewModel(answer, rows, '', INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        const system = [STANDARDS_HEADING, TERMS_NOT_READ_TEXT, ...vm.accounts.flatMap(cellLabels)];
        vm.accounts.forEach((a) => {
          if (a.terms.unread) system.push(a.terms.termsNotReadText);
        });
        for (const s of system) expect(violations(s), s).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('account-terms Req 5.5, 6.3: violations() fails on a made-up text holding each Banned_Word and "safe"', () => {
    for (const w of ['free', 'no fee', 'no minimum', 'certified', 'safe']) {
      expect(violations(`made-up text with ${w} inside`), w).not.toEqual([]);
    }
    expect(violations(STANDARDS_HEADING)).toEqual([]);
    expect(violations(TERMS_NOT_READ_TEXT)).toEqual([]);
  });

  it('bus-reach Req 7.10 (amended), 7.13, 7.20: the trips words (offer words, absent text, agency name and line, the Headline for each limit and count, the No_Trip_Line, No_Trips_Sentence) hold none', () => {
    const strings = tripsStrings();
    expect(strings.length).toBeGreaterThan(50);
    for (const s of strings) expect(violations(s), s).toEqual([]);
  });

  it('Req 9.7, 11.1: the two invalid messages as passed, and the statements, hold none', () => {
    fc.assert(
      fc.property(statementArb, (st) => {
        const answer: Answer = { kind: st.kind, statement: st.statement, sourceDates: PAGE_DATES, leftOut: PAGE_LEFT_OUT };
        const vm = buildViewModel(answer, [], '', INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
        expect(vm.kind).toBe('statement');
        if (vm.kind === 'statement') expect(violations(vm.statement), vm.statement).toEqual([]);
        for (const kind of ['invalid-postcode', 'invalid-reach'] as const) {
          const r = buildViewModel({ kind }, [], '', INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
          if (r.kind === 'rejected') expect(violations(r.message), r.message).toEqual([]);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('Req 11.1: every load-error message of firstFailure, for any failing subset, holds none', () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: CORE_FILES.length, maxLength: CORE_FILES.length }).filter((a) => a.includes(false)),
        fc.constantFrom('', '  \n', 'refused'),
        (okFlags, badText) => {
          const attempts = new Map<string, string | Error>();
          CORE_FILES.forEach((p, i) => {
            if (okFlags[i]) attempts.set(p, 'some text');
            else if (badText === 'refused' || !p.endsWith('low-cost-rule.txt')) attempts.set(p, new Error('refused'));
            else attempts.set(p, badText);
          });
          const r = firstFailure(attempts);
          expect(r.ok).toBe(false);
          if (!r.ok) expect(violations(r.message), r.message).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Req 11.2, 11.10: cells and a Rule_Text that hold a Banned_Word appear unchanged', () => {
    fc.assert(
      fc.property(bannedCellArb, bannedCellArb, bannedCellArb, (name, fee, rule) => {
        const row = makeRow(1, { bankNameOnPage: name, accountName: name, monthlyFee: fee, whoMayOpenOnPage: fee, pageSaysMeetsStandards: fee });
        const answer: Answer = {
          kind: 'listed',
          listed: [
            {
              row: 1, cert: 1, bankDistanceKm: 1,
              nearestOffice: { officeNumber: 1, address: 'a', city: 'b', zip: 'c', lat: 0, lon: 0 },
              bankNameOnPage: name, accountName: name, pageAddress: row.pageAddress, dateRead: row.dateRead,
            },
          ],
          sourceDates: PAGE_DATES,
          leftOut: PAGE_LEFT_OUT,
        };
        const vm = buildViewModel(answer, [row], rule, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        expect(vm.accounts[0].accountName.text).toBe(name);
        const terms = normalTerms(vm.accounts[0]);
        expect(terms).toBeDefined();
        expect(terms!.monthlyFee.text).toBe(fee);
        expect(terms!.whoMayOpen.text).toBe(fee);
        expect(terms!.standards.text).toBe(fee);
        expect(vm.ruleText).toBe(rule);
      }),
      { numRuns: 100 },
    );
  });
});

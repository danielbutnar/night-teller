// Feature: plain-screen, Property 8: Exactly one of four outcomes is shown, each with its one fixed or reused message.
// Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5.
// The load-error outcome is not made by buildViewModel (the page state makes it, task 8.2); this file covers
// the three outcomes buildViewModel makes, and checks that none of them is the load-error kind.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Answer, RejectedRequest } from '../src/answer/answer.js';
import { buildViewModel } from '../src/page/view-model.js';
import { PAGE_DATES, PAGE_LEFT_OUT, listedCaseArb, makeRow } from './page-generators.js';

const RULE = 'made-up rule text';
const textArb = fc.string({ maxLength: 40 });
const messagesArb = fc
  .tuple(textArb, textArb)
  .filter(([a, b]) => a !== b)
  .map(([postcode, reach]) => ({ postcode, reach }));
const kindsOfView = ['listed', 'statement', 'rejected', 'load-error'];

describe('Property 8: one outcome, one message', () => {
  it('Req 9.1, 9.2: a statement Answer shows its statement as given, with no accounts, and nothing else', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('none-nearby' as const, 'postcode-not-in-gazetteer' as const),
        textArb,
        messagesArb,
        (kind, statement, m) => {
          const answer: Answer = { kind, statement, sourceDates: PAGE_DATES, leftOut: PAGE_LEFT_OUT };
          const vm = buildViewModel(answer, [makeRow(1)], RULE, m.postcode, m.reach);
          expect(vm.kind).toBe('statement');
          if (vm.kind === 'statement') {
            expect(vm.statement).toBe(statement);
            expect(vm.showDisclaimer).toBe(false);
            expect(vm).not.toHaveProperty('accounts');
            expect(vm).not.toHaveProperty('message');
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Req 9.3, 9.4, 9.5: a rejected request shows the postcode message or the reach message as passed in', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('invalid-postcode' as const, 'invalid-reach' as const),
        messagesArb,
        (kind, m) => {
          const rejected: RejectedRequest = { kind };
          const vm = buildViewModel(rejected, [], RULE, m.postcode, m.reach);
          expect(vm.kind).toBe('rejected');
          if (vm.kind === 'rejected') {
            expect(vm.message).toBe(kind === 'invalid-postcode' ? m.postcode : m.reach);
            expect(vm.showDisclaimer).toBe(false);
          }
        },
      ),
      { numRuns: 100 },
    );
  });

  it('Req 9.5: with an invalid postcode and an invalid reach together, the postcode message alone is shown', () => {
    // computeAnswer checks the postcode first, so a request with both invalid arrives as invalid-postcode.
    fc.assert(
      fc.property(messagesArb, (m) => {
        const vm = buildViewModel({ kind: 'invalid-postcode' }, [], RULE, m.postcode, m.reach);
        expect(vm).toEqual({ kind: 'rejected', message: m.postcode, showDisclaimer: false });
      }),
      { numRuns: 100 },
    );
  });

  it('Req 9.1, 9.2, 9.3, 9.4: for any outcome exactly one of the four kinds is shown, and never load-error', () => {
    const outcomeArb: fc.Arbitrary<{ outcome: Answer | RejectedRequest; rows: ReturnType<typeof makeRow>[]; expected: string }> =
      fc.oneof(
        listedCaseArb.map((c) => ({ outcome: c.answer, rows: c.rows, expected: 'listed' })),
        fc
          .tuple(fc.constantFrom('none-nearby' as const, 'postcode-not-in-gazetteer' as const), textArb)
          .map(([kind, statement]) => ({
            outcome: { kind, statement, sourceDates: PAGE_DATES, leftOut: PAGE_LEFT_OUT } as Answer,
            rows: [],
            expected: 'statement',
          })),
        fc
          .constantFrom('invalid-postcode' as const, 'invalid-reach' as const)
          .map((kind) => ({ outcome: { kind } as RejectedRequest, rows: [], expected: 'rejected' })),
      );
    fc.assert(
      fc.property(outcomeArb, messagesArb, (c, m) => {
        const vm = buildViewModel(c.outcome, c.rows, RULE, m.postcode, m.reach);
        expect(vm.kind).toBe(c.expected);
        expect(kindsOfView.filter((k) => k === vm.kind)).toHaveLength(1);
        expect(vm.kind).not.toBe('load-error');
      }),
      { numRuns: 100 },
    );
  });
});

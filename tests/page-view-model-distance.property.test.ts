// Feature: plain-screen, Property 4: the shown Bank_Distance is the Answer's own distance rounded to one decimal, in the Answer's order, with no 'walking' or 'door to door' in System text.
// Validates: Requirements 3.3, 3.9
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  buildViewModel,
  DISCLAIMER,
  DISTANCE_SENTENCE,
  EMPTY_CELL_TEXT,
  WHO_HEADING,
} from '../src/page/view-model.js';
import { RULE_HEADING } from '../src/page/rule.js';
import { listedCaseArb, normalTerms } from './page-generators.js';

const RULE_TEXT = 'made-up rule text';
const POSTCODE_MSG = 'made-up postcode message';
const REACH_MSG = 'made-up reach message';

const FORBIDDEN = [/walking/i, /door\s*to\s*door/i];

describe('Property 4: Bank_Distance display', () => {
  it('Req 3.3, 3.9: shown distance is the Answer\'s own distance rounded to one decimal, in the Answer\'s order', () => {
    fc.assert(
      fc.property(listedCaseArb, ({ rows, answer }) => {
        if (answer.kind !== 'listed') throw new Error('generator must make a listed answer');
        const vm = buildViewModel(answer, rows, RULE_TEXT, POSTCODE_MSG, REACH_MSG);
        expect(vm.kind).toBe('listed');
        if (vm.kind !== 'listed') return;
        expect(vm.accounts.length).toBe(answer.listed.length);
        answer.listed.forEach((la, i) => {
          const view = vm.accounts[i];
          // Same account at the same position: the Answer's order, not a re-sort on rounded values.
          expect(view.branchAddress.street).toBe(la.nearestOffice.address);
          const shown = view.bankDistanceKm;
          expect(shown).toMatch(/^\d+\.\d$/);
          const n = Number(shown);
          // Within half a step of the Answer's own distance.
          expect(Math.abs(n - la.bankDistanceKm)).toBeLessThanOrEqual(0.05 + 1e-9);
          // Independent rounding, checked except where the value sits on a half step.
          const scaled = la.bankDistanceKm * 10;
          if (Math.abs(scaled - Math.floor(scaled) - 0.5) > 1e-6) {
            expect(n).toBe(Math.round(scaled) / 10);
          }
        });
      }),
      { numRuns: 200 },
    );
  });

  it('Req 3.9: no "walking" or "door to door" in the System\'s own text', () => {
    fc.assert(
      fc.property(listedCaseArb, ({ rows, answer }) => {
        const vm = buildViewModel(answer, rows, RULE_TEXT, POSTCODE_MSG, REACH_MSG);
        const system: string[] = [
          DISCLAIMER,
          DISTANCE_SENTENCE,
          EMPTY_CELL_TEXT,
          WHO_HEADING,
          RULE_HEADING,
        ];
        if (vm.kind === 'listed') {
          vm.accounts.forEach((a, i) => {
            // The terms cells are reached through normalTerms; an Unread_Row has none.
            const t = normalTerms(a);
            if (answer.kind === 'listed') {
              const src = rows.find((r) => r.row === answer.listed[i].row)!;
              if (src.pageAddress.trim() !== '' && src.dateRead.trim() !== '') {
                expect(t, 'a normal row must carry its terms cells').toBeDefined();
              }
            }
            const terms = t ? [t.monthlyFee, t.feeWaivedHow, t.openingDeposit, t.overdraftRule, t.whoMayOpen, t.standards] : [];
            for (const c of [a.bankName, a.accountName, ...terms, a.pageAddress, a.dateRead]) {
              system.push(c.label); // labels are System text; cell text is the bank's
            }
          });
        }
        for (const s of system) for (const re of FORBIDDEN) expect(s).not.toMatch(re);
      }),
      { numRuns: 100 },
    );
  });
});

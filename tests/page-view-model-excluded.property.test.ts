// Feature: plain-screen, Property 3: Excluded data never reaches the view model.
// Validates: Requirements 3.10, 3.11, 3.14.
import { describe, test, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel } from '../src/page/view-model.js';
import { PAGE_DATES, makeRow, makeListed, normalRowArb } from './page-generators.js';

const markerArb = fc.stringMatching(/^[a-z0-9]{1,8}$/).map((s) => `XQZ-EXCL-${s}`);
// The meets markers have a prefix of their own, so a marker that must not appear is never a piece of one that must.
const meetsMarkerArb = fc.stringMatching(/^[a-z0-9]{1,8}$/).map((s) => `XQZ-MEETS-${s}`);

const caseArb = fc
  .integer({ min: 1, max: 5 })
  .chain((count) =>
    fc.record({
      listedRows: fc.tuple(...Array.from({ length: count }, (_, i) => normalRowArb(i + 1))),
      kms: fc.array(fc.double({ min: 0, max: 50, noNaN: true }), { minLength: count, maxLength: count }),
      meets: fc.array(meetsMarkerArb, { minLength: count, maxLength: count }),
      legal: fc.array(markerArb, { minLength: count, maxLength: count }),
      extraMarkers: fc.array(markerArb, { minLength: 0, maxLength: 3 }),
      offices: fc.integer({ min: 100000000, max: 900000000 }),
      gazetteerRows: fc.integer({ min: 100000000, max: 900000000 }),
      ruleText: fc.constantFrom('A made-up rule text.', ''),
    }),
  );

describe('Property 3: excluded data never reaches the view model', () => {
  test(
    'Req 3.10, 3.11, 3.14, account-terms 1.1, 1.5: the meets-standards cells of the listed rows are found; legal-name cells, the Left_Out_Count and the texts of rows not listed are not found in the view model',
    () => {
      fc.assert(
        fc.property(caseArb, (c) => {
          const listedRows = c.listedRows.map((r, i) =>
            makeRow(r.row, { ...r, pageSaysMeetsStandards: c.meets[i], legalNameOnPage: c.legal[i] }),
          );
          const extraRows = c.extraMarkers.map((m, i) =>
            makeRow(100 + i, {
              bankNameOnPage: m,
              legalNameOnPage: m,
              accountName: m,
              pageAddress: m,
              monthlyFee: m,
              feeWaivedHow: m,
              openingDeposit: m,
              overdraftRule: m,
              pageSaysMeetsStandards: m,
              whoMayOpenOnPage: m,
              dateRead: m,
            }),
          );
          const answer = {
            kind: 'listed' as const,
            listed: listedRows.map((r, i) => makeListed(r, c.kms[i])),
            sourceDates: PAGE_DATES,
            leftOut: { offices: c.offices, gazetteerRows: c.gazetteerRows },
          };
          const vm = buildViewModel(answer, [...listedRows, ...extraRows], c.ruleText, 'bad postcode', 'bad reach');
          const text = JSON.stringify(vm);
          for (const m of c.meets) expect(text.includes(m)).toBe(true);
          const searched = [
            ...c.legal,
            ...c.extraMarkers,
            String(c.offices),
            String(c.gazetteerRows),
          ];
          for (const s of searched) expect(text.includes(s)).toBe(false);
          // The markers that must not appear carry the XQZ-EXCL- prefix and occur in no fixed string of the view model.
          expect(text.includes('XQZ-EXCL-')).toBe(false);
        }),
        { numRuns: 1000 },
      );
    },
  );
});

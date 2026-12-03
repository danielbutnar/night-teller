// Feature: plain-screen, Property 3: Excluded data never reaches the view model.
// Validates: Requirements 3.10, 3.11, 3.14.
import { describe, test, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel } from '../src/page/view-model.js';
import { PAGE_DATES, makeRow, makeListed, normalRowArb } from './page-generators.js';

// Three kinds of marker with distinct prefixes, so a marker that must not appear can never equal one that must.
const tailArb = fc.stringMatching(/^[a-z0-9]{1,8}$/);
const meetsArb = tailArb.map((s) => `XQZ-EXCL-MEETS-${s}`);
const legalArb = tailArb.map((s) => `XQZ-EXCL-LEGAL-${s}`);
const extraArb = tailArb.map((s) => `XQZ-EXCL-EXTRA-${s}`);

const caseArb = fc
  .integer({ min: 1, max: 5 })
  .chain((count) =>
    fc.record({
      // Normal rows: an Unread_Row shows no Standards_Cell (account-terms Req 3.1), so its marker could not be found.
      listedRows: fc.tuple(...Array.from({ length: count }, (_, i) => normalRowArb(i + 1))),
      kms: fc.array(fc.double({ min: 0, max: 50, noNaN: true }), { minLength: count, maxLength: count }),
      meets: fc.array(meetsArb, { minLength: count, maxLength: count }),
      legal: fc.array(legalArb, { minLength: count, maxLength: count }),
      extraMarkers: fc.array(extraArb, { minLength: 0, maxLength: 3 }),
      offices: fc.integer({ min: 100000000, max: 900000000 }),
      gazetteerRows: fc.integer({ min: 100000000, max: 900000000 }),
      ruleText: fc.constantFrom('A made-up rule text.', ''),
    }),
  );

describe('Property 3: excluded data never reaches the view model', () => {
  test(
    'Req 3.10, 3.11, 3.14: the meets-standards cells of the listed rows are found; legal-name cells, the Left_Out_Count and the texts of rows not listed are not found in the view model',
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
          for (const s of c.meets) expect(text.includes(s)).toBe(true);
          const searched = [...c.legal, ...c.extraMarkers, String(c.offices), String(c.gazetteerRows)];
          for (const s of searched) expect(text.includes(s)).toBe(false);
          // The markers that must not appear occur in no fixed string of the view model: no legal or extra prefix is found.
          expect(text.includes('XQZ-EXCL-LEGAL-')).toBe(false);
          expect(text.includes('XQZ-EXCL-EXTRA-')).toBe(false);
        }),
        { numRuns: 1000 },
      );
    },
  );
});

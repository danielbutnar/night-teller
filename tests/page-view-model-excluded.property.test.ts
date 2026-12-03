// Feature: plain-screen, Property 3: Excluded data never reaches the view model.
// Validates: Requirements 3.10, 3.11, 3.14.
import { describe, test, expect } from 'vitest';
import fc from 'fast-check';
import { buildViewModel } from '../src/page/view-model.js';
import { PAGE_DATES, makeRow, makeListed, rowArb } from './page-generators.js';

// Distinct prefixes per kind, so a legal marker can never be found inside a meets marker.
const markerOf = (prefix: string) => fc.stringMatching(/^[a-z0-9]{1,8}$/).map((s) => `${prefix}${s}`);
const markerArb = markerOf('XQZ-EXCL-');
const meetsMarkerArb = markerOf('XQZ-MEETS-');
const legalMarkerArb = markerOf('XQZ-LEGAL-');

const caseArb = fc
  .integer({ min: 1, max: 5 })
  .chain((count) =>
    fc.record({
      listedRows: fc.tuple(...Array.from({ length: count }, (_, i) => rowArb(i + 1))),
      kms: fc.array(fc.double({ min: 0, max: 50, noNaN: true }), { minLength: count, maxLength: count }),
      meets: fc.array(meetsMarkerArb, { minLength: count, maxLength: count }),
      legal: fc.array(legalMarkerArb, { minLength: count, maxLength: count }),
      extraMarkers: fc.array(markerArb, { minLength: 0, maxLength: 3 }),
      offices: fc.integer({ min: 100000000, max: 900000000 }),
      gazetteerRows: fc.integer({ min: 100000000, max: 900000000 }),
      ruleText: fc.constantFrom('A made-up rule text.', ''),
    }),
  );

describe('Property 3: excluded data never reaches the view model', () => {
  test(
    'Req 3.10, 3.11, 3.14: meets-standards cells of listed rows are found; legal-name cells, the Left_Out_Count and the texts of rows not listed are not found in the view model',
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
          // Criterion 18: the listed rows' meets markers are found; the rest are not.
          // (A listed row with a blank page_address or date_read is an Unread_Row from task 4.3 on; this
          // test's rowArb rows can be that, so only rows that are normal are expected to show the marker.)
          listedRows.forEach((r, i) => {
            if (r.pageAddress.trim() === '' || r.dateRead.trim() === '') return;
            expect(text.includes(c.meets[i]), `meets marker ${c.meets[i]} found`).toBe(true);
          });
          const notFound = [...c.legal, ...c.extraMarkers, String(c.offices), String(c.gazetteerRows)];
          for (const s of notFound) expect(text.includes(s)).toBe(false);
          // Only the markers that must not appear remain: the marker prefix occurs in no fixed string of
          // the view model, so after the meets markers are taken out nothing of it is left.
          let rest = text;
          for (const m of c.meets) rest = rest.split(m).join('');
          expect(rest.includes('XQZ-EXCL-')).toBe(false);
        }),
        { numRuns: 1000 },
      );
    },
  );
});

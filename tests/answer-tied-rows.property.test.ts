// Feature: postcode-answer, Property 9: Every Listed_Account is a Tied_Row of the table,
// and the lowest-numbered one of its institution.
// Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.6
// Uses the real joinAccounts; the test only reads its result.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { computeAnswer } from '../src/answer/answer.js';
import { joinAccounts } from '../src/join/join.js';
import {
  POSTCODE,
  SOURCE_DATES,
  LEFT_OUT,
  makeGazetteer,
  inst,
  row,
  office,
} from './answer-generators.js';

// A row spec: which cert's domain the page lies on (1..4), or none (untied: a made-up domain
// that no institution holds, or no page address at all).
const rowSpec = fc.record({
  kind: fc.constantFrom('cert', 'cert', 'cert', 'stranger', 'noaddress'),
  cert: fc.integer({ min: 1, max: 4 }),
});

const scenario = fc.record({
  specs: fc.array(rowSpec, { minLength: 0, maxLength: 12 }),
  rowNumbers: fc.shuffledSubarray(
    Array.from({ length: 40 }, (_, i) => i + 1),
    { minLength: 12, maxLength: 12 },
  ),
  registered: fc.subarray([1, 2, 3, 4]),
  // per cert: offices as [officeNumber offset, degrees north, openFullService]
  officeDegrees: fc.array(
    fc.record({
      cert: fc.integer({ min: 1, max: 5 }),
      degrees: fc.constantFrom(0, 0.01, 0.05, 0.0899, 0.2, 1),
      open: fc.boolean(),
    }),
    { maxLength: 12 },
  ),
  reach: fc.constantFrom(0.5, 5, 10, 25, 200),
});

describe('answer: tied rows only', () => {
  it('every Listed_Account is a Tied_Row, the lowest-numbered of its institution (Property 9)', () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const rows = s.specs.map((spec, i) => {
          const n = s.rowNumbers[i] as number;
          if (spec.kind === 'cert') return row(n, spec.cert);
          if (spec.kind === 'stranger') return row(n, 99, { pageAddress: `https://nowhere${n}.example/a` });
          return row(n, 99, { pageAddress: '' });
        });
        const institutions = s.registered.map(inst);
        const offices = s.officeDegrees.map((o, i) => office(o.cert, i + 1, o.degrees, o.open));

        // The real Join, read by the test only.
        const joinResults = joinAccounts(rows, institutions, []);
        const answer = computeAnswer(
          POSTCODE, s.reach, makeGazetteer(), joinResults, offices, rows, SOURCE_DATES, LEFT_OUT,
        );
        if (answer.kind !== 'listed') return true;

        for (const listed of answer.listed) {
          const source = rows.find((r) => r.row === listed.row);
          expect(source).toBeDefined(); // a row of the table
          const result = joinResults.get(listed.row);
          expect(result?.outcome).toBe('tied'); // not untied, not rejected
          if (result?.outcome !== 'tied') return false;
          expect(result.institution.cert).toBe(listed.cert);

          // the lowest-numbered Tied_Row of that institution
          const tiedToSame = rows
            .filter((r) => {
              const j = joinResults.get(r.row);
              return j?.outcome === 'tied' && j.institution.cert === listed.cert;
            })
            .map((r) => r.row);
          expect(listed.row).toBe(Math.min(...tiedToSame));

          // the row's own cells, copied
          expect(listed.bankNameOnPage).toBe(source!.bankNameOnPage);
          expect(listed.accountName).toBe(source!.accountName);
          expect(listed.pageAddress).toBe(source!.pageAddress);
          expect(listed.dateRead).toBe(source!.dateRead);
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });
});

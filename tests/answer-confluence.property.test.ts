// Feature: postcode-answer, Property 4: Confluence - order of rows, register, and offices never changes the Answer
// Validates: Requirements 6.4, 5.5, 6.6
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { computeAnswer } from '../src/answer/answer.js';
import { joinAccounts } from '../src/join/join.js';
import { inst, row, office, makeGazetteer, POSTCODE, SOURCE_DATES, LEFT_OUT } from './answer-generators.js';

const KEY_LEN = 40;
const keysArb = fc.array(fc.nat(), { minLength: KEY_LEN, maxLength: KEY_LEN });

// A permutation of `items` ordered by the given random keys (index breaks ties).
function permute<T>(items: T[], keys: number[]): T[] {
  return items
    .map((item, i) => ({ item, k: keys[i % keys.length], i }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((x) => x.item);
}

// Distances come from a small set so that equal Bank_Distances (CERT tie) and equal
// office distances (Office_Number tie) occur often. Some certs have no institution.
const degreesArb = fc.constantFrom(0, 0.01, 0.02, 0.05, 0.05, 0.1, 0.2, 1, -0.05, -0.1);
const certArb = fc.integer({ min: 1, max: 8 });

const scenarioArb = fc
  .record({
    instCerts: fc.uniqueArray(certArb, { minLength: 0, maxLength: 6 }),
    rowCerts: fc.array(fc.integer({ min: 1, max: 9 }), { minLength: 0, maxLength: 12 }),
    officeSpecs: fc.array(
      fc.record({ cert: fc.integer({ min: 1, max: 9 }), degrees: degreesArb, open: fc.boolean() }),
      { minLength: 0, maxLength: 20 },
    ),
    reach: fc.constantFrom(1, 3, 5, 6, 12, 25, 120),
    postcode: fc.constantFrom(POSTCODE, POSTCODE, POSTCODE, '99999'),
    rowKeys: keysArb,
    instKeys: keysArb,
    officeKeys: keysArb,
  })
  .map((s) => ({
    ...s,
    institutions: s.instCerts.map(inst),
    rows: s.rowCerts.map((c, i) => row(i + 1, c)),
    // unique Office_Numbers, as the reader guarantees
    offices: s.officeSpecs.map((o, i) => office(o.cert, 1000 + i, o.degrees, o.open)),
  }));

function answerOf(postcode: string, reach: number, rows: ReturnType<typeof row>[], institutions: ReturnType<typeof inst>[], offices: ReturnType<typeof office>[]) {
  const joinResults = joinAccounts(rows, institutions, []);
  return computeAnswer(postcode, reach, makeGazetteer(), joinResults, offices, rows, SOURCE_DATES, LEFT_OUT);
}

describe('computeAnswer confluence (property)', () => {
  it('the order of the rows, the register institutions and the offices never changes the answer', () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        const base = answerOf(s.postcode, s.reach, s.rows, s.institutions, s.offices);
        const shuffled = answerOf(
          s.postcode,
          s.reach,
          permute(s.rows, s.rowKeys),
          permute(s.institutions, s.instKeys),
          permute(s.offices, s.officeKeys),
        );
        expect(shuffled).toEqual(base);
      }),
      { numRuns: 1000 },
    );
  });
});

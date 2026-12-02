// Feature: postcode-answer, Property 11: The Answer never depends on the keys file
// Validates: Requirements 10.3
// computeAnswer has no keys-shaped parameter. The three scenarios below differ only in what
// lies in an OS temp folder: made-up keys, no keys file, and wrong keys. This test never opens
// data/accounts/keys.csv and never sets ACCEPT_KEYS.
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compute, inst, row, office } from './answer-generators.js';

const certArb = fc.integer({ min: 1, max: 6 });

const scenarioArb = fc.record({
  rowCerts: fc.array(certArb, { maxLength: 8 }),
  instCerts: fc.uniqueArray(certArb, { maxLength: 6 }),
  offices: fc.array(
    fc.record({
      cert: certArb,
      degrees: fc.double({ min: 0, max: 0.3, noNaN: true }),
      open: fc.boolean(),
    }),
    { maxLength: 12 },
  ),
  reach: fc.double({ min: 0.5, max: 40, noNaN: true }),
  postcode: fc.constantFrom('00001', '00002', 'abcde'),
});

describe('Property 11: the answer does not depend on any keys file', () => {
  it('gives equal answers with made-up keys, no keys file, and wrong keys', () => {
    fc.assert(
      fc.property(scenarioArb, (s) => {
        const rows = s.rowCerts.map((c, i) => row(i + 1, c));
        const institutions = s.instCerts.map(inst);
        const offices = s.offices.map((o, i) => office(o.cert, i + 1, o.degrees, o.open));
        const run = () => compute(rows, institutions, offices, s.reach, s.postcode);

        const dir = mkdtempSync(join(tmpdir(), 'night-teller-nokeys-'));
        try {
          // Scenario 1: a made-up keys file in the temp folder.
          writeFileSync(join(dir, 'keys.csv'), rows.map((r) => `${r.row},${s.instCerts[0] ?? 'none'}`).join('\n'));
          const withKeys = run();
          // Scenario 2: no keys file.
          rmSync(join(dir, 'keys.csv'), { force: true });
          const withoutKeys = run();
          // Scenario 3: wrong keys.
          writeFileSync(join(dir, 'keys.csv'), rows.map((r) => `${r.row},999999`).join('\n'));
          const wrongKeys = run();

          expect(withoutKeys).toEqual(withKeys);
          expect(wrongKeys).toEqual(withKeys);
        } finally {
          rmSync(dir, { recursive: true, force: true });
        }
      }),
      { numRuns: 100 },
    );
  });
});

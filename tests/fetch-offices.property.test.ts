import { describe, it } from 'vitest';
import * as fc from 'fast-check';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DATA_FILE, fetchAll, saveCopy } from '../scripts/fetch-offices.mjs';
import { COUNTED_SERVTYPES, parseOffices } from '../src/offices/read-offices.js';
import type { Office } from '../src/offices/read-offices.js';

// Feature: postcode-answer, Round trip: parseOffices reads back the same offices
// from the file saveCopy writes from a made-up answer.
// Validates: Requirements 13.6

interface MadeUp {
  CERT: number;
  UNINUM: number;
  LATITUDE: number;
  LONGITUDE: number;
  ADDRESS: string;
  CITY: string;
  ZIP: string;
  SERVTYPE: number;
}

const madeUpOffice: fc.Arbitrary<MadeUp> = fc.record({
  CERT: fc.integer({ min: 1, max: 99999 }),
  UNINUM: fc.integer({ min: 1, max: 9999999 }),
  // `+ 0` turns -0 into 0, which JSON cannot keep.
  LATITUDE: fc.double({ min: -90, max: 90, noNaN: true }).map((n) => n + 0),
  LONGITUDE: fc.double({ min: -180, max: 180, noNaN: true }).map((n) => n + 0),
  ADDRESS: fc.string({ minLength: 1, unit: 'binary' }),
  CITY: fc.string({ minLength: 1, unit: 'binary' }),
  ZIP: fc.stringMatching(/^[0-9]{5}$/),
  SERVTYPE: fc.constantFrom(11, 12, 13, 14, 16, 21),
});

describe('fetch-offices round trip', () => {
  it('parseOffices reads back the offices saveCopy wrote, for any made-up answer', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(madeUpOffice, { selector: (o) => o.UNINUM, maxLength: 12 }),
        fc.integer({ min: 1, max: 5 }),
        async (made, pageSize) => {
          const wrapped = made.map((o) => ({ data: { ...o, STNAME: 'Nevada' } }));
          // A made-up fetch function: serves pages of the made-up data. No network.
          const fakeFetch = async (url: string) => {
            const offset = Number(new URL(url).searchParams.get('offset'));
            return {
              ok: true,
              status: 200,
              json: async () => ({ meta: { total: wrapped.length }, data: wrapped.slice(offset, offset + pageSize) }),
            };
          };
          const dir = await mkdtemp(join(tmpdir(), 'nt-offices-rt-'));
          try {
            const result = await fetchAll(fakeFetch);
            await saveCopy(dir, result, new Date('2026-01-01T00:00:00Z'));
            const read = parseOffices(await readFile(join(dir, DATA_FILE), 'utf8'));

            // Expected values are built from the generated input, not from the code's output.
            const expected: Office[] = made.map((o) => ({
              cert: o.CERT,
              officeNumber: o.UNINUM,
              lat: o.LATITUDE,
              lon: o.LONGITUDE,
              address: { street: o.ADDRESS, city: o.CITY, zip: o.ZIP },
              openFullService: COUNTED_SERVTYPES.includes(o.SERVTYPE),
            }));
            if (read.leftOut !== 0) throw new Error(`leftOut was ${read.leftOut}`);
            if (JSON.stringify(read.offices) !== JSON.stringify(expected)) {
              throw new Error('offices read back differ from the made-up offices');
            }
          } finally {
            await rm(dir, { recursive: true, force: true });
          }
        },
      ),
      { numRuns: 100 },
    );
  }, 60000);
});

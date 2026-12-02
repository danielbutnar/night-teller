import { describe, it } from 'vitest';
import fc from 'fast-check';
import { parseOffices } from '../src/offices/read-offices.js';

// Feature: postcode-answer, Property 8 (offices half): A left-out office is counted once, never used.
// **Validates: Requirements 4.10, 10.12**

type Mode = 'absent' | 'null' | 'empty';

// The required fields, grouped as the requirements name them: position (latitude and longitude),
// CERT, Office_Number (UNINUM) and SERVTYPE.
const GROUPS: string[][] = [['LATITUDE', 'LONGITUDE'], ['CERT'], ['UNINUM'], ['SERVTYPE']];

const modeArb: fc.Arbitrary<Mode> = fc.constantFrom('absent', 'null', 'empty');

const badSpecArb = fc.record({
  // Bit mask over the four groups; 1..15 is a non-empty subset.
  mask: fc.integer({ min: 1, max: 15 }),
  mode: modeArb,
  // For the position group: which of the two coordinates is lacking (1, 2 or both).
  posPart: fc.constantFrom(1, 2, 3),
  cert: fc.integer({ min: 1, max: 99999 }),
  servType: fc.constantFrom(11, 12, 13, 14, 16, 21),
  lat: fc.double({ min: -80, max: 80, noNaN: true }),
  lon: fc.double({ min: -179, max: 179, noNaN: true }),
});

const goodSpecArb = fc.record({
  cert: fc.integer({ min: 1, max: 99999 }),
  servType: fc.constantFrom(11, 12, 13, 14, 16, 21),
  lat: fc.double({ min: -80, max: 80, noNaN: true }),
  lon: fc.double({ min: -179, max: 179, noNaN: true }),
});

function blank(rec: Record<string, unknown>, field: string, mode: Mode): void {
  if (mode === 'absent') delete rec[field];
  else rec[field] = mode === 'null' ? null : '';
}

describe('parseOffices property: a left-out office is counted once, never used', () => {
  it('leftOut rises by one per record lacking a required field, and none of those is in offices', () => {
    fc.assert(
      fc.property(
        fc.array(goodSpecArb, { minLength: 1, maxLength: 8 }),
        fc.array(badSpecArb, { minLength: 0, maxLength: 12 }),
        (goods, bads) => {
          let next = 1;
          const goodRecords = goods.map((g) => ({
            CERT: g.cert,
            UNINUM: next++,
            LATITUDE: g.lat,
            LONGITUDE: g.lon,
            ADDRESS: '1 Made-up St',
            CITY: 'Madeup',
            ZIP: '00000',
            SERVTYPE: g.servType,
          }));
          const badUninums = new Set<number>();
          const badRecords = bads.map((b) => {
            const uninum = next++;
            const rec: Record<string, unknown> = {
              CERT: b.cert,
              UNINUM: uninum,
              LATITUDE: b.lat,
              LONGITUDE: b.lon,
              ADDRESS: '2 Made-up St',
              CITY: 'Madeup',
              ZIP: '00000',
              SERVTYPE: b.servType,
            };
            GROUPS.forEach((group, i) => {
              if ((b.mask & (1 << i)) === 0) return;
              const fields =
                i === 0
                  ? group.filter((_, k) => (b.posPart & (1 << k)) !== 0)
                  : group;
              for (const f of fields) blank(rec, f, b.mode);
            });
            // A record that lost its own UNINUM can't be identified by it; track the rest by CERT-free means below.
            if (rec.UNINUM !== undefined && rec.UNINUM !== null && rec.UNINUM !== '') {
              badUninums.add(uninum);
            }
            return rec;
          });

          // Interleave: well-formed ones keep their order, bad ones are spread among them.
          const all: Record<string, unknown>[] = [];
          const g = [...goodRecords];
          const bl = [...badRecords];
          while (g.length || bl.length) {
            if (bl.length) all.push(bl.shift()!);
            if (g.length) all.push(g.shift()!);
          }

          const result = parseOffices(JSON.stringify(all));

          if (result.leftOut !== badRecords.length) return false;
          if (result.offices.length !== goodRecords.length) return false;
          const used = new Set(result.offices.map((o) => o.officeNumber));
          for (const u of badUninums) if (used.has(u)) return false;
          for (const gr of goodRecords) if (!used.has(gr.UNINUM)) return false;
          return true;
        },
      ),
      { numRuns: 200 },
    );
  });
});

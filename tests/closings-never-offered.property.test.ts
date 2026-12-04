import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { answerFor, buildPageState } from '../src/page/dom.js';

// Feature: closed-branches, Property 1: A closed branch is never offered
// Validates: Requirements 7.1, 7.2, 7.3, 7.6, 12.1
// Everything is made up. The made-up files go through buildPageState and answerFor as the page does.

const POSTCODE = '89001';
const LAT = 36.0;
const LON = -115.0;
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

const officeArb = fc.record({
  bank: fc.integer({ min: 1, max: 4 }),
  dLat: fc.constantFrom(0.005, 0.01, 0.02, 0.05, 0.1, 0.5),
  open: fc.boolean(),
});
const closingArb = fc.record({
  cert: fc.integer({ min: 70001, max: 70006 }), // 70005 and 70006 are no bank of the table
  dLat: fc.constantFrom(0, 0.005, 0.01, 0.02, 0.05, 0.1, 0.5),
  year: fc.constantFrom(2016, 2019, 2022),
  atOffice: fc.option(fc.nat(5), { nil: undefined }), // placed at the address of an office of the made-up list
  noPosition: fc.boolean(),
});
const worldArb = fc.record({
  banks: fc.integer({ min: 0, max: 4 }),
  offices: fc.array(officeArb, { maxLength: 6 }),
  closings: fc.array(closingArb, { maxLength: 8 }),
  reach: fc.constantFrom('0.5', '1', '5', '10', '60'),
});

type WorldShape = {
  banks: number;
  offices: Array<{ bank: number; dLat: number; open: boolean }>;
  closings: Array<{ cert: number; dLat: number; year: number; atOffice: number | undefined; noPosition: boolean }>;
  reach: string;
};

function filesFor(w: WorldShape, withClosings: boolean): Map<string, string | Error> {
  const accountLines: string[] = [];
  const register: object[] = [];
  for (let i = 1; i <= w.banks; i++) {
    accountLines.push(`${i},Test Bank ${i},,Account ${i},https://www.testbank${i}.example/checking,$${i},,,,,,2026-01-01`);
    register.push({ NAME: `Test Bank ${i} N.A.`, CERT: 70000 + i, WEBADDR: `www.testbank${i}.example` });
  }
  const offices = w.offices.map((o, k) => ({
    CERT: 70000 + o.bank,
    UNINUM: 800000 + k,
    LATITUDE: LAT + o.dLat,
    LONGITUDE: LON,
    ADDRESS: `${k} Made-up Street`,
    CITY: 'Testville',
    ZIP: '89001',
    SERVTYPE: o.open ? 11 : 99,
  }));
  const records = w.closings.map((c, k) => {
    const at = c.atOffice === undefined ? undefined : offices[c.atOffice % Math.max(1, offices.length)];
    return {
      TRANSNUM: k + 1,
      CERT: c.cert,
      INSTNAME: 'Made Up Name',
      CHANGECODE: 721,
      EFFDATE: `${c.year}-06-15T00:00:00`,
      UNINUM: 1000 + k,
      OFF_PADDR: at ? at.ADDRESS : `${k} Gone Road`,
      OFF_PCITY: 'Testville',
      OFF_PZIP5: '89001',
      OFF_LATITUDE: c.noPosition ? null : at ? at.LATITUDE : LAT + c.dLat,
      OFF_LONGITUDE: c.noPosition ? null : LON,
      FRM_CERT: null,
    };
  });
  const f = FILE_ORDER;
  const closingsCopy: string | Error = withClosings ? JSON.stringify(records) : new Error('refused');
  return new Map<string, string | Error>([
    [f[0] as string, [HEADER, ...accountLines].join('\n') + '\n'],
    [f[1] as string, 'page_name,register_legal_name,where_read\n'],
    [RULE_FILE_PATH, 'Made-up rule words.\n'],
    [f[3] as string, JSON.stringify(register)],
    [f[4] as string, JSON.stringify({ requestedAt: '2026-11-01' })],
    [f[5] as string, JSON.stringify(offices)],
    [f[6] as string, JSON.stringify({ requestedAt: '2026-11-02', recordsReceived: offices.length })],
    [f[7] as string, `GEOID|INTPTLAT|INTPTLONG\n${POSTCODE}|${LAT}|${LON}\n`],
    [f[8] as string, JSON.stringify({ requestedAt: '2026-11-03', rowsReceived: 1 })],
    [f[9] as string, closingsCopy],
    [f[10] as string, JSON.stringify({ requestedAt: '2026-11-04', recordsReceived: records.length })],
  ]);
}

describe('a closed branch is never offered', () => {
  it('Requirement 7.2, 7.3, 7.6 and 12.1 (Property 1): the Listed_Accounts are the same with and without the closings, and no closed branch is offered', () => {
    fc.assert(
      fc.property(worldArb, (w) => {
        const withState = buildPageState(filesFor(w, true));
        const withoutState = buildPageState(filesFor(w, false));
        const withView = answerFor(withState, POSTCODE, w.reach);
        const withoutView = answerFor(withoutState, POSTCODE, w.reach);
        expect(withView.kind).toBe(withoutView.kind);
        if (withView.kind === 'listed' && withoutView.kind === 'listed') {
          expect(JSON.stringify(withView.accounts)).toBe(JSON.stringify(withoutView.accounts));
          // A Listed_Account's branch is an office of the made-up list, never a closing (UNINUM 1000 and up).
          const offices = JSON.parse(filesFor(w, true).get(FILE_ORDER[5] as string) as string) as Array<{
            ADDRESS: string;
            SERVTYPE: number;
          }>;
          for (const a of withView.accounts) {
            const office = offices.find((o) => o.ADDRESS === a.branchAddress.street);
            expect(office, 'the branch of a listed account is an office').toBeDefined();
            expect(office?.SERVTYPE).toBe(11);
          }
        }
        if (withView.kind === 'listed' || withView.kind === 'statement') {
          const closed = withView.closings;
          expect(closed).toBeDefined();
          if (closed?.kind === 'shown') {
            for (const b of closed.branches) {
              expect(Object.keys(b)).not.toContain('bankDistanceKm');
              expect(Object.keys(b)).not.toContain('nearestOffice');
            }
          }
        }
        // The Answer is built without any closing: the same file texts without the closings give the same view.
        expect(JSON.stringify({ ...withView, closings: undefined })).toBe(
          JSON.stringify({ ...withoutView, closings: undefined }),
        );
      }),
      { numRuns: 1000 },
    );
  });
});

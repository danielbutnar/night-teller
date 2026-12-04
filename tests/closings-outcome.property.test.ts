import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { DISCLAIMER } from '../src/page/view-model.js';
import { answerFor, buildPageState, render } from '../src/page/dom.js';
import { allElements, makePage, type FakeElement } from './page-fake-dom.js';

// Feature: closed-branches, Property 11: The page shows exactly one closed outcome, matched to the Answer and to whether the files loaded
// Validates: Requirements 8.1, 8.5, 8.6, 9.2, 9.4, 9.5
// Everything is made up. No file is read.

const POSTCODE = '89001';
const LAT = 36.0;
const LON = -115.0;
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';
const COPY = FILE_ORDER[9] as string;
const NOTE = FILE_ORDER[10] as string;

type Loadability = 'both' | 'copy-bad' | 'note-bad' | 'both-bad' | 'core-bad';
const loadabilityArb = fc.constantFrom<Loadability>('both', 'copy-bad', 'note-bad', 'both-bad', 'core-bad');
type Request = 'listed' | 'none-nearby' | 'not-in-gazetteer' | 'invalid-postcode' | 'invalid-reach';
const requestArb = fc.constantFrom<Request>('listed', 'none-nearby', 'not-in-gazetteer', 'invalid-postcode', 'invalid-reach');
const closingsArb = fc.array(
  fc.record({ dLat: fc.constantFrom(0, 0.01, 0.05, 0.5), year: fc.constantFrom(2016, 2019, 2021), cert: fc.constantFrom(70001, 70002, 70009) }),
  { maxLength: 5 },
);

function files(closings: Array<{ dLat: number; year: number; cert: number }>, how: Loadability): Map<string, string | Error> {
  const records = closings.map((c, k) => ({
    TRANSNUM: k + 1,
    CERT: c.cert,
    INSTNAME: 'Made Up Name',
    CHANGECODE: 721,
    EFFDATE: `${c.year}-06-15T00:00:00`,
    UNINUM: 1000 + k,
    OFF_PADDR: `${k} Gone Road`,
    OFF_PCITY: 'Testville',
    OFF_PZIP5: '89001',
    OFF_LATITUDE: LAT + c.dLat,
    OFF_LONGITUDE: LON,
    FRM_CERT: null,
  }));
  const f = FILE_ORDER;
  const m = new Map<string, string | Error>([
    [f[0] as string, `${HEADER}\n1,Test Bank 1,,Account 1,https://www.testbank1.example/c,$1,,,,,,2026-01-01\n`],
    [f[1] as string, 'page_name,register_legal_name,where_read\n'],
    [RULE_FILE_PATH, 'Made-up rule words.\n'],
    [f[3] as string, JSON.stringify([{ NAME: 'Test Bank 1 N.A.', CERT: 70001, WEBADDR: 'www.testbank1.example' }])],
    [f[4] as string, JSON.stringify({ requestedAt: '2026-11-01' })],
    [f[5] as string, JSON.stringify([{ CERT: 70001, UNINUM: 800001, LATITUDE: LAT + 0.01, LONGITUDE: LON, ADDRESS: '1 Made-up Street', CITY: 'Testville', ZIP: '89001', SERVTYPE: 11 }])],
    [f[6] as string, JSON.stringify({ requestedAt: '2026-11-02', recordsReceived: 1 })],
    [f[7] as string, `GEOID|INTPTLAT|INTPTLONG\n${POSTCODE}|${LAT}|${LON}\n`],
    [f[8] as string, JSON.stringify({ requestedAt: '2026-11-03', rowsReceived: 1 })],
    [COPY, JSON.stringify(records)],
    [NOTE, JSON.stringify({ requestedAt: 'made-up-date-8812', recordsReceived: records.length })],
  ]);
  if (how === 'copy-bad' || how === 'both-bad') m.set(COPY, new Error('refused'));
  if (how === 'note-bad' || how === 'both-bad') m.set(NOTE, 'not json {');
  if (how === 'core-bad') m.set(f[5] as string, new Error('refused'));
  return m;
}

const byClass = (root: FakeElement, cls: string) => allElements(root).filter((e) => e.className === cls);

describe('the closed outcome', () => {
  it('Requirement 8.1, 8.5, 9.2, 9.4, 9.5 and 8.6 (Property 11): exactly one closed outcome, matched to the Answer and the loadability', () => {
    fc.assert(
      fc.property(closingsArb, loadabilityArb, requestArb, (closings, how, request) => {
        const state = buildPageState(files(closings, how));
        const [pc, reach] = {
          listed: [POSTCODE, '10'],
          'none-nearby': [POSTCODE, '0.1'],
          'not-in-gazetteer': ['12345', '10'],
          'invalid-postcode': ['abc', '10'],
          'invalid-reach': [POSTCODE, 'x'],
        }[request] as [string, string];
        const { doc, root } = makePage('answer');
        render(doc as unknown as Document, root as unknown as HTMLElement, answerFor(state, pc, reach));

        const shown = ['closed-total', 'closed-years', 'closings-date'].map((c) => byClass(root, c).length);
        const none = byClass(root, 'closings-none').length;
        const notLoaded = byClass(root, 'closings-not-loaded').length;
        const branches = byClass(root, 'closed-branches').length;
        const located = request === 'listed' || request === 'none-nearby';
        const loaded = how === 'both';

        if (how === 'core-bad' || !located) {
          expect([...shown, none, notLoaded, branches]).toEqual([0, 0, 0, 0, 0, 0]);
        } else if (!loaded) {
          expect([...shown, none, branches]).toEqual([0, 0, 0, 0, 0]);
          expect(notLoaded).toBe(1);
        } else {
          expect(shown).toEqual([1, 1, 1]);
          expect(notLoaded).toBe(0);
          // The list or the none statement, never both and never neither.
          expect(none + branches).toBe(1);
          expect(none === 1).toBe(byClass(root, 'closed-total')[0]?.textContent === 'Branch closings within reach: 0');
        }
        // The Disclaimer comes from plain-screen: once for a listed Answer, never for the closings.
        const text = root.textContent;
        const disclaimers = text.split(DISCLAIMER).length - 1;
        expect(disclaimers).toBe(request === 'listed' && how !== 'core-bad' ? 1 : 0);
      }),
      { numRuns: 200 },
    );
  });
});

// Feature: plain-screen, Property 1 (model, task 8.3): the entries the page shows are, in order,
// those of the Listed_Accounts of computeAnswer for the same inputs.
// Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7.
// Every file text is made up. Expected values come from the existing readers, joinAccounts and
// computeAnswer called directly on the generated texts, never from the page's output.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE, parseReachInput, trimPostcodeText } from '../src/page/request.js';
import { answerFor, buildPageState } from '../src/page/dom.js';
import { computeAnswer } from '../src/answer/answer.js';
import { parseAccountsTable } from '../src/accounts/read-accounts-table.js';
import { parseTradeNamesTable } from '../src/accounts/trade-names-table.js';
import { parseRegister, parseRegisterNote } from '../src/register/read-register.js';
import { parseOffices, parseOfficesNote } from '../src/offices/read-offices.js';
import { parseGazetteer, parseGazetteerNote } from '../src/gazetteer/read-gazetteer.js';
import { joinAccounts } from '../src/join/join.js';

const P = {
  accounts: FILE_ORDER[0] as string,
  tradeNames: FILE_ORDER[1] as string,
  rule: RULE_FILE_PATH,
  register: FILE_ORDER[3] as string,
  registerNote: FILE_ORDER[4] as string,
  offices: FILE_ORDER[5] as string,
  officesNote: FILE_ORDER[6] as string,
  gazetteer: FILE_ORDER[7] as string,
  gazetteerNote: FILE_ORDER[8] as string,
};

const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';
const LAT = 36;
const LON = -115;
const IN_GAZETTEER = '89001';
const NOT_IN_GAZETTEER = '89002';
const RULE_TEXT = 'Made-up rule words.';

const word = fc.stringMatching(/^[A-Za-z0-9 $.]{0,12}$/);

const rowArb = fc.record({
  cert: fc.integer({ min: 1, max: 4 }), // two rows may share an institution
  tied: fc.boolean(),
  fee: word,
  deposit: word,
  who: word,
  hasBankName: fc.boolean(),
});

const officeArb = fc.record({
  cert: fc.integer({ min: 1, max: 5 }),
  degrees: fc.oneof(fc.constant(0), fc.double({ min: 0, max: 0.3, noNaN: true })),
  servType: fc.constantFrom(11, 12, 13, 20),
  complete: fc.boolean(),
});

const inputArb = fc.record({
  rows: fc.array(rowArb, { maxLength: 9 }),
  registerCerts: fc.subarray([1, 2, 3, 4, 5]),
  offices: fc.array(officeArb, { maxLength: 14 }),
  postcode: fc.constantFrom(IN_GAZETTEER, NOT_IN_GAZETTEER, ' 89001\n', '8900', 'abcde', ''),
  reachRaw: fc.oneof(
    fc.constantFrom('0.5', '1', '10', '25', '100', '', 'abc', '0', '-3'),
    fc.double({ min: 0.01, max: 40, noNaN: true }).map((d) => String(d)),
  ),
});
type Input = typeof inputArb extends fc.Arbitrary<infer T> ? T : never;

function filesFor(input: Input): Map<string, string | Error> {
  const lines = input.rows.map((r, i) => {
    const n = i + 1;
    const domain = r.tied ? `www.inst${r.cert}.example` : `www.other${n}.example`;
    const bank = r.hasBankName ? `Bank ${n}` : '';
    return `${n},${bank},,Account ${n},https://${domain}/a${n},${r.fee},,${r.deposit},,,${r.who},2026-01-${String((n % 28) + 1).padStart(2, '0')}`;
  });
  const register = input.registerCerts.map((c) => ({ NAME: `Inst ${c} N.A.`, CERT: c, WEBADDR: `www.inst${c}.example` }));
  const offices = input.offices.map((o, i) => ({
    CERT: o.cert,
    UNINUM: 1000 + i,
    LATITUDE: o.complete ? LAT + o.degrees : null,
    LONGITUDE: LON,
    ADDRESS: `${i} Made-up Street`,
    CITY: 'Testville',
    ZIP: '89001',
    SERVTYPE: o.servType,
  }));
  return new Map<string, string | Error>([
    [P.accounts, [HEADER, ...lines].join('\n') + '\n'],
    [P.tradeNames, 'page_name,register_legal_name,where_read\n'],
    [P.rule, RULE_TEXT + '\n'],
    [P.register, JSON.stringify(register)],
    [P.registerNote, JSON.stringify({ requestedAt: '2026-11-01' })],
    [P.offices, JSON.stringify(offices)],
    [P.officesNote, JSON.stringify({ requestedAt: '2026-11-02', recordsReceived: offices.length })],
    [P.gazetteer, `GEOID|INTPTLAT|INTPTLONG\n${IN_GAZETTEER}|${LAT}|${LON}\n`],
    [P.gazetteerNote, JSON.stringify({ requestedAt: '2026-11-03', rowsReceived: 1 })],
  ]);
}

describe('page model', () => {
  it('Req 2.6: the entries the page shows are, in order, those of the Listed_Accounts of computeAnswer for the same inputs', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const files = filesFor(input);
        const view = answerFor(buildPageState(files), input.postcode, input.reachRaw);

        const t = (p: string) => files.get(p) as string;
        let table, joined, off, gaz;
        try {
          table = parseAccountsTable(t(P.accounts));
          joined = joinAccounts(table.rows, parseRegister(t(P.register)), parseTradeNamesTable(t(P.tradeNames)));
          off = parseOffices(t(P.offices));
          gaz = parseGazetteer(t(P.gazetteer));
        } catch (e) {
          // A reader refusing the made-up text is a load-error view carrying the reader's own message.
          expect(view.kind).toBe('load-error');
          if (view.kind === 'load-error') expect(view.message).toContain((e as Error).message);
          return;
        }
        const expected = computeAnswer(
          trimPostcodeText(input.postcode),
          parseReachInput(input.reachRaw),
          gaz,
          joined,
          off.offices,
          table.rows,
          {
            registerReadAt: parseRegisterNote(t(P.registerNote)).requestedAt,
            officesReadAt: parseOfficesNote(t(P.officesNote)).requestedAt,
            gazetteerReadAt: parseGazetteerNote(t(P.gazetteerNote)).requestedAt,
          },
          { offices: off.leftOut, gazetteerRows: gaz.leftOut },
        );

        if (expected.kind === 'invalid-postcode') {
          expect(view).toMatchObject({ kind: 'rejected', message: INVALID_POSTCODE_MESSAGE });
        } else if (expected.kind === 'invalid-reach') {
          expect(view).toMatchObject({ kind: 'rejected', message: INVALID_REACH_MESSAGE });
        } else if (expected.kind === 'none-nearby' || expected.kind === 'postcode-not-in-gazetteer') {
          expect(view).toMatchObject({ kind: 'statement', statement: expected.statement });
        } else if (expected.kind === 'listed') {
          expect(view.kind).toBe('listed');
          if (view.kind !== 'listed') return;
          const byRow = new Map(table.rows.map((r) => [r.row, r]));
          const shown = view.accounts.map((a) => ({
            account: a.accountName.text,
            street: a.branchAddress.street,
            city: a.branchAddress.city,
            zip: a.branchAddress.zip,
            km: a.bankDistanceKm,
            address: a.pageAddress.text,
            date: a.dateRead.text,
          }));
          const want = expected.listed.map((l) => ({
            account: byRow.get(l.row)!.accountName,
            street: l.nearestOffice.address,
            city: l.nearestOffice.city,
            zip: l.nearestOffice.zip,
            km: l.bankDistanceKm.toFixed(1),
            address: l.pageAddress,
            date: l.dateRead,
          }));
          expect(shown).toEqual(want);
          expect(view.ruleText).toBe(RULE_TEXT);
          expect(view.sourceDates).toEqual(expected.sourceDates);
        }
      }),
      { numRuns: 300 },
    );
  });
});

// Task 8.1 of plain-screen. Written before task 8.2: these tests fail until `buildPageState`
// and `answerFor` exist in src/page/dom.ts.
//
// Assumed shapes (task 8.2 must match them):
//   buildPageState(files: Map<string, string | Error>): PageState
//   answerFor(state: PageState, postcodeText: string, reachRaw: string): ViewModel
// A load failure (firstFailure, or a reader's throw) gives a state whose answerFor is a
// `load-error` view. Every file text below is made up; no file is read.
import { describe, expect, it } from 'vitest';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { answerFor, buildPageState } from '../src/page/dom.js';
import { computeAnswer } from '../src/answer/answer.js';
import { parseAccountsTable } from '../src/accounts/read-accounts-table.js';
import { parseTradeNamesTable } from '../src/accounts/trade-names-table.js';
import { parseRegister } from '../src/register/read-register.js';
import { parseOffices } from '../src/offices/read-offices.js';
import { parseGazetteer } from '../src/gazetteer/read-gazetteer.js';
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
  closings: FILE_ORDER[9] as string,
  closingsNote: FILE_ORDER[10] as string,
};

const POSTCODE = '89001';
const LAT = 36.0;
const LON = -115.0;
const RULE_TEXT = 'Made-up rule words.\nSecond line.';

const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

// n banks, bank i (1-based) with one open office about 1.1 * i km north of the centre.
function madeUpFiles(n: number, extra: { officesLeftOut?: boolean } = {}): Map<string, string | Error> {
  const accountLines: string[] = [];
  const register: object[] = [];
  const offices: object[] = [];
  for (let i = 1; i <= n; i++) {
    accountLines.push(
      `${i},Test Bank ${i},,Account ${i},https://www.testbank${i}.example/checking,$${i},,,,,,2026-01-0${(i % 9) + 1}`,
    );
    register.push({ NAME: `Test Bank ${i} N.A.`, CERT: 70000 + i, WEBADDR: `www.testbank${i}.example` });
    offices.push({
      CERT: 70000 + i,
      UNINUM: 800000 + i,
      LATITUDE: LAT + 0.01 * i,
      LONGITUDE: LON,
      ADDRESS: `${i} Made-up Street`,
      CITY: 'Testville',
      ZIP: '89001',
      SERVTYPE: 11,
    });
  }
  if (extra.officesLeftOut) {
    offices.push({ CERT: 70001, UNINUM: 899999, LATITUDE: null, LONGITUDE: LON, ADDRESS: 'x', CITY: 'y', ZIP: '1', SERVTYPE: 11 });
  }
  return new Map<string, string | Error>([
    [P.accounts, [HEADER, ...accountLines].join('\n') + '\n'],
    [P.tradeNames, 'page_name,register_legal_name,where_read\n'],
    [P.rule, RULE_TEXT + '\n'],
    [P.register, JSON.stringify(register)],
    [P.registerNote, JSON.stringify({ requestedAt: '2026-11-01' })],
    [P.offices, JSON.stringify(offices)],
    [P.officesNote, JSON.stringify({ requestedAt: '2026-11-02', recordsReceived: offices.length })],
    [P.gazetteer, `GEOID|INTPTLAT|INTPTLONG\n${POSTCODE}|${LAT}|${LON}\n99999|x|y\n`],
    [P.gazetteerNote, JSON.stringify({ requestedAt: '2026-11-03', rowsReceived: 2 })],
    [P.closings, '[]'],
    [P.closingsNote, JSON.stringify({ requestedAt: '2026-11-04', recordsReceived: 0 })],
  ]);
}

describe('buildPageState and answerFor', () => {
  it('Req 2.1: buildPageState parses the nine texts with the existing readers, joins, and answerFor answers as computeAnswer does for the postcode and reach', () => {
    const files = madeUpFiles(3);
    const state = buildPageState(files);
    const view = answerFor(state, POSTCODE, '10');

    // Expected entries come from the existing readers and computeAnswer, called here directly.
    const text = (p: string) => files.get(p) as string;
    const table = parseAccountsTable(text(P.accounts));
    const joined = joinAccounts(table.rows, parseRegister(text(P.register)), parseTradeNamesTable(text(P.tradeNames)));
    const off = parseOffices(text(P.offices));
    const gaz = parseGazetteer(text(P.gazetteer));
    const expected = computeAnswer(
      POSTCODE,
      10,
      gaz,
      joined,
      off.offices,
      table.rows,
      { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' },
      { offices: off.leftOut, gazetteerRows: gaz.leftOut },
    );
    expect(expected.kind).toBe('listed');
    if (expected.kind !== 'listed' || view.kind !== 'listed') throw new Error('both must be listed');
    expect(view.accounts.map((a) => a.accountName.text)).toEqual(
      expected.listed.map((l) => l.accountName),
    );
    expect(view.accounts.map((a) => a.accountName.text)).toEqual(['Account 1', 'Account 2', 'Account 3']);
    expect(view.ruleText).toBe(RULE_TEXT);
    expect(view.sourceDates).toEqual(expected.sourceDates);
  });

  it('Req 10.4: a reader that throws on a made-up file gives a load-error view with the reader\'s own message and no account', () => {
    const files = madeUpFiles(2);
    files.set(P.offices, 'this is not json');
    const own = (() => {
      try {
        parseOffices('this is not json');
      } catch (e) {
        return (e as Error).message;
      }
      throw new Error('the reader did not throw');
    })();
    const view = answerFor(buildPageState(files), POSTCODE, '10');
    expect(view.kind).toBe('load-error');
    if (view.kind !== 'load-error') return;
    expect(view.message).toContain(own);
    expect(JSON.stringify(view)).not.toContain('Account 1');
    expect(view.showDisclaimer).toBe(false);
  });

  it('Req 10.5: the accounts table failing to parse is a load-error view naming the reader\'s message', () => {
    const files = madeUpFiles(2);
    files.set(P.accounts, 'row,bank_name_on_page\n1,x\n');
    const view = answerFor(buildPageState(files), POSTCODE, '10');
    expect(view.kind).toBe('load-error');
    if (view.kind === 'load-error') expect(view.message).toContain('accounts table');
  });

  it('Req 10.7: a Rule_File of no text gives a load-error view naming data/accounts/low-cost-rule.txt, with no account and no none-nearby statement', () => {
    for (const empty of ['', '  \n\t\n']) {
      const files = madeUpFiles(2);
      files.set(P.rule, empty);
      const view = answerFor(buildPageState(files), POSTCODE, '10');
      expect(view.kind).toBe('load-error');
      if (view.kind !== 'load-error') return;
      expect(view.message).toContain('data/accounts/low-cost-rule.txt');
      expect(view.message).not.toContain('no low-cost account of the table');
      expect(JSON.stringify(view)).not.toContain('Account 1');
    }
  });

  it('Req 10.8: the Rule_File failing with a later file names the Rule_File; with an earlier file names the earlier one', () => {
    const later = madeUpFiles(1);
    later.set(P.rule, '');
    later.set(P.offices, new Error('refused'));
    const v1 = answerFor(buildPageState(later), POSTCODE, '10');
    expect(v1.kind === 'load-error' && v1.message.includes(P.rule)).toBe(true);

    const earlier = madeUpFiles(1);
    earlier.set(P.rule, '');
    earlier.set(P.tradeNames, new Error('refused'));
    const v2 = answerFor(buildPageState(earlier), POSTCODE, '10');
    expect(v2.kind === 'load-error' && v2.message.includes(P.tradeNames)).toBe(true);
    expect(v2.kind === 'load-error' && v2.message.includes(P.rule)).toBe(false);
  });

  it('Req 1.4, 12.9: a second answerFor with another reach uses the new reach and reads no file again', () => {
    const files = madeUpFiles(2);
    let reads = 0;
    const counting = new Map<string, string | Error>();
    for (const [k, v] of files) counting.set(k, v);
    const originalGet = counting.get.bind(counting);
    counting.get = (k: string) => {
      reads += 1;
      return originalGet(k);
    };
    const state = buildPageState(counting);
    const afterBuild = reads;
    expect(afterBuild).toBeGreaterThan(0);

    const near = answerFor(state, POSTCODE, '1.5'); // bank 1 at ~1.1 km, bank 2 at ~2.2 km
    const wide = answerFor(state, POSTCODE, '10');
    expect(near.kind === 'listed' && near.accounts.length).toBe(1);
    expect(wide.kind === 'listed' && wide.accounts.length).toBe(2);
    expect(reads).toBe(afterBuild);

    // A reach too small for any bank gives the statement of computeAnswer, still without a read.
    const none = answerFor(state, POSTCODE, '0.5');
    expect(none.kind).toBe('statement');
    expect(reads).toBe(afterBuild);
  });

  it('Req 9.3, 9.4, 9.5: answerFor passes the typed postcode and reach to computeAnswer, which rejects', () => {
    const state = buildPageState(madeUpFiles(1));
    const badPostcode = answerFor(state, '8900', '10');
    const badReach = answerFor(state, POSTCODE, '');
    const both = answerFor(state, 'abc', '');
    expect(badPostcode.kind).toBe('rejected');
    expect(badReach.kind).toBe('rejected');
    expect(both.kind === 'rejected' && badPostcode.kind === 'rejected' && both.message).toBe(
      badPostcode.kind === 'rejected' ? badPostcode.message : '',
    );
  });

  it('Req 2.5, 3.14: the state adds no filter or count limit of its own, and no Left_Out_Count reaches the view', () => {
    const files = madeUpFiles(7, { officesLeftOut: true });
    const state = buildPageState(files);
    const view = answerFor(state, POSTCODE, '100');
    expect(view.kind).toBe('listed');
    if (view.kind !== 'listed') return;
    // computeAnswer's own cap is five, nearest first; the page neither adds to it nor trims it.
    expect(view.accounts.map((a) => a.accountName.text)).toEqual([
      'Account 1', 'Account 2', 'Account 3', 'Account 4', 'Account 5',
    ]);
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/left.?out/i);
    expect(Object.keys(view).sort()).toEqual(
      ['accounts', 'closings', 'kind', 'ruleHeading', 'ruleText', 'showDisclaimer', 'sourceDates'],
    );
  });
});

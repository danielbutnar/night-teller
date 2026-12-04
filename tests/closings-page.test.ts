// Task 8.1 of closed-branches. Written before task 8.2: these fail until src/page/dom.ts and
// src/page/view-model.ts carry the closed branches. Everything is made up: no file is read, no network call is made.
import { describe, expect, it } from 'vitest';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { DISCLAIMER } from '../src/page/view-model.js';
import { answerFor, buildPageState, loadAllFiles, render } from '../src/page/dom.js';
import { allElements, makePage, type FakeElement } from './page-fake-dom.js';

const POSTCODE = '89001';
const LAT = 36.0;
const LON = -115.0;
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';
const CLOSINGS = FILE_ORDER[9] as string;
const CLOSINGS_NOTE = FILE_ORDER[10] as string;
const NOTE_DATE = 'made-up-closings-date-4471';

function closing(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    TRANSNUM: 1,
    CERT: 70001,
    INSTNAME: 'Made Up Closed Name',
    CHANGECODE: 721,
    EFFDATE: '2020-06-15T00:00:00',
    UNINUM: 1,
    OFF_PADDR: 'ZZ9 Gone Street',
    OFF_PCITY: 'Testville',
    OFF_PZIP5: '89001',
    OFF_LATITUDE: LAT + 0.015,
    OFF_LONGITUDE: LON,
    FRM_CERT: null,
    ...over,
  };
}

// n banks, bank i with one open office about 1.1 * i km north of the centre; closings as given.
function madeUpFiles(n: number, records: unknown[]): Map<string, string> {
  const accountLines: string[] = [];
  const register: object[] = [];
  const offices: object[] = [];
  for (let i = 1; i <= n; i++) {
    accountLines.push(
      `${i},Test Bank ${i},,Account ${i},https://www.testbank${i}.example/checking,$${i},,,,,,2026-01-0${i}`,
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
  const f = FILE_ORDER;
  return new Map<string, string>([
    [f[0] as string, [HEADER, ...accountLines].join('\n') + '\n'],
    [f[1] as string, 'page_name,register_legal_name,where_read\n'],
    [RULE_FILE_PATH, 'Made-up rule words.\n'],
    [f[3] as string, JSON.stringify(register)],
    [f[4] as string, JSON.stringify({ requestedAt: '2026-11-01' })],
    [f[5] as string, JSON.stringify(offices)],
    [f[6] as string, JSON.stringify({ requestedAt: '2026-11-02', recordsReceived: offices.length })],
    [f[7] as string, `GEOID|INTPTLAT|INTPTLONG\n${POSTCODE}|${LAT}|${LON}\n99999|x|y\n`],
    [f[8] as string, JSON.stringify({ requestedAt: '2026-11-03', rowsReceived: 2 })],
    [CLOSINGS, JSON.stringify(records)],
    [CLOSINGS_NOTE, JSON.stringify({ requestedAt: NOTE_DATE, recordsReceived: records.length })],
  ]);
}

type Behaviour = 'ok' | 'refuse' | 'status500' | 'invalid-json';

async function run(
  files: Map<string, string>,
  behave: (path: string) => Behaviour = () => 'ok',
  postcode = POSTCODE,
  reach = '10',
) {
  const calls: string[] = [];
  const fetchFn = (async (input: unknown) => {
    const url = String(input);
    calls.push(url);
    const b = behave(url);
    if (b === 'refuse') throw new TypeError('request refused');
    if (b === 'status500') return { ok: false, status: 500, text: async () => '' };
    if (b === 'invalid-json') return { ok: true, status: 200, text: async () => 'not json {' };
    const text = files.get(url);
    if (text === undefined) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => text };
  }) as unknown as typeof fetch;
  const state = buildPageState(await loadAllFiles(fetchFn));
  const vm = answerFor(state, postcode, reach);
  const { doc, root } = makePage('answer');
  render(doc as unknown as Document, root as unknown as HTMLElement, vm);
  return { vm, root, calls, state };
}

const byClass = (root: FakeElement, cls: string) => allElements(root).filter((e) => e.className === cls);
const struck = (root: FakeElement) => allElements(root).filter((e) => e.tagName === 's');
const closedContent = (root: FakeElement) =>
  ['closed-branches', 'closed-total', 'closed-years', 'closings-date', 'closings-none'].some(
    (c) => byClass(root, c).length > 0,
  );
const notLoadedNotes = (root: FakeElement) => byClass(root, 'closings-not-loaded');
const count = (text: string, needle: string) => text.split(needle).length - 1;

describe('closed branches on the page', () => {
  it('Requirement 8.1 and 5.3: a Located_Answer that lists accounts shows each closing struck out with its date, and the summary and the date label', async () => {
    const { root } = await run(madeUpFiles(3, [closing()]));
    expect(byClass(root, 'closed-branches')).toHaveLength(1);
    const s = struck(root);
    expect(s).toHaveLength(1);
    expect(s[0]?.textContent).toContain('ZZ9 Gone Street');
    expect(s[0]?.textContent).toContain('2020-06-15');
    expect(root.textContent).toContain(`FDIC branch history, read on ${NOTE_DATE}`);
    expect(root.textContent).toContain('Branch closings within reach: 1');
  });

  it('Requirement 7.2 and 9.2: the Listed_Accounts are the same, in the same order, with and without the closings', async () => {
    const withClosings = await run(madeUpFiles(3, [closing()]));
    const without = await run(madeUpFiles(3, []));
    const broken = await run(madeUpFiles(3, [closing()]), (p) => (p === CLOSINGS ? 'refuse' : 'ok'));
    for (const r of [withClosings, without, broken]) expect(r.vm.kind).toBe('listed');
    const accounts = (r: { vm: { kind: string } }) => JSON.stringify((r.vm as { accounts?: unknown }).accounts);
    expect(accounts(withClosings)).toBe(accounts(without));
    expect(accounts(broken)).toBe(accounts(without));
    expect(JSON.parse(accounts(withClosings)).map((a: { accountName: { text: string } }) => a.accountName.text)).toEqual([
      'Account 1',
      'Account 2',
      'Account 3',
    ]);
  });

  it('Requirement 8.1 and 8.2: "none nearby" still shows the closed block, and an empty list gives the none statement with 0', async () => {
    // Reach 0.5 km: no bank is in reach (the nearest is 1.1 km), the closing at 1.67 km is out too.
    const near = await run(madeUpFiles(2, [closing()]), () => 'ok', POSTCODE, '0.5');
    expect(near.vm.kind).toBe('statement');
    expect(byClass(near.root, 'closings-none')).toHaveLength(1);
    expect(near.root.textContent).toContain('Branch closings within reach: 0');
    expect(near.root.textContent).toContain('0.5');
    // No bank in the table: there is no account to list, and no closing of a bank of the table either.
    const noBank = await run(madeUpFiles(0, [closing({ CERT: 70001 })]), () => 'ok', POSTCODE, '5');
    expect(noBank.vm.kind).toBe('statement');
    expect(byClass(noBank.root, 'closings-none')).toHaveLength(1);
  });

  it('Requirement 9.2: each closings file failing in turn gives the not-loaded statement once, naming that file, and no closed content', async () => {
    for (const bad of [CLOSINGS, CLOSINGS_NOTE]) {
      for (const how of ['refuse', 'status500', 'invalid-json'] as const) {
        const r = await run(madeUpFiles(3, [closing()]), (p) => (p === bad ? how : 'ok'));
        const notes = notLoadedNotes(r.root);
        expect(notes, `${bad} ${how}`).toHaveLength(1);
        expect(notes[0]?.textContent).toBe(`FDIC branch history not loaded; no closings are shown. File: ${bad}`);
        expect(closedContent(r.root)).toBe(false);
        expect(struck(r.root)).toHaveLength(0);
        expect(r.root.textContent).not.toContain('ZZ9 Gone Street');
        expect(count(r.root.textContent, DISCLAIMER)).toBe(1);
      }
    }
  });

  it('Requirement 9.3: both closings files failing names the first in loader order', async () => {
    const r = await run(madeUpFiles(3, [closing()]), (p) => (p === CLOSINGS || p === CLOSINGS_NOTE ? 'refuse' : 'ok'));
    expect(notLoadedNotes(r.root)[0]?.textContent).toContain(CLOSINGS);
    expect(notLoadedNotes(r.root)[0]?.textContent).not.toContain(CLOSINGS_NOTE);
  });

  it('Requirement 9.2: a Closings_Copy that the reader refuses for a bad CERT is not loaded, and names the closings file', async () => {
    const r = await run(madeUpFiles(3, [closing({ CERT: 'abc' })]));
    expect(notLoadedNotes(r.root)).toHaveLength(1);
    expect(notLoadedNotes(r.root)[0]?.textContent).toContain(CLOSINGS);
    expect(closedContent(r.root)).toBe(false);
    expect(r.vm.kind).toBe('listed');
  });

  it('Requirement 9.3 and 9.4: a first-nine failure, with a closings failure too, shows the load error and no closings statement', async () => {
    const r = await run(madeUpFiles(3, [closing()]), (p) => (p === FILE_ORDER[0] || p === CLOSINGS ? 'refuse' : 'ok'));
    expect(r.vm.kind).toBe('load-error');
    expect(notLoadedNotes(r.root)).toHaveLength(0);
    expect(closedContent(r.root)).toBe(false);
  });

  it('Requirement 8.5 and 9.4: not-in-gazetteer and invalid input show neither closed content nor the not-loaded statement, loaded or not', async () => {
    for (const how of ['ok', 'refuse'] as const) {
      const behave = (p: string): Behaviour => (p === CLOSINGS ? how : 'ok');
      const unknown = await run(madeUpFiles(3, [closing()]), behave, '12345', '10');
      const badPostcode = await run(madeUpFiles(3, [closing()]), behave, 'abc', '10');
      const badReach = await run(madeUpFiles(3, [closing()]), behave, POSTCODE, 'x');
      expect(unknown.vm.kind).toBe('statement');
      expect(badPostcode.vm.kind).toBe('rejected');
      expect(badReach.vm.kind).toBe('rejected');
      for (const r of [unknown, badPostcode, badReach]) {
        expect(closedContent(r.root)).toBe(false);
        expect(notLoadedNotes(r.root)).toHaveLength(0);
        expect(r.root.textContent).not.toContain('ZZ9 Gone Street');
      }
    }
  });

  it('Requirement 8.6: the Disclaimer shows once with the closed branches', async () => {
    const r = await run(madeUpFiles(3, [closing(), closing({ UNINUM: 2, TRANSNUM: 2 })]));
    expect(count(r.root.textContent, DISCLAIMER)).toBe(1);
  });

  it('Requirement 9.6 and 13.5: the requests are the eleven fixed paths, once each', async () => {
    const r = await run(madeUpFiles(3, [closing()]));
    expect([...r.calls].sort()).toEqual([...FILE_ORDER].sort());
    expect(r.calls).toHaveLength(11);
  });

  it('Requirement 10.6: every existing element of a listed answer keeps its class, label and order, with the closings after them', async () => {
    const withClosings = await run(madeUpFiles(2, [closing()]));
    const without = await run(madeUpFiles(2, []), (p) => (p === CLOSINGS ? 'refuse' : 'ok'));
    const top = (root: FakeElement) => root.children.map((c) => ('tagName' in c ? `${c.tagName}.${c.className}` : 'text'));
    const base = top(without.root).filter((t) => !t.includes('closings'));
    expect(top(withClosings.root).slice(0, base.length)).toEqual(base);
    expect(base).toEqual(['ul.accounts', 'p.', 'h2.', 'p.rule-text', 'div.source-dates', 'p.disclaimer']);
  });

  it('Requirement 6: a branch the saved data records as an open office and as closed, within reach, is struck out and not offered', async () => {
    // Bank 1's only open office has UNINUM 800001; the closing record names the same CERT and UNINUM.
    const both = await run(madeUpFiles(3, [closing({ UNINUM: 800001, OFF_LATITUDE: LAT + 0.01 })]));
    expect(struck(both.root)).toHaveLength(1);
    expect(struck(both.root)[0]?.textContent).toContain('ZZ9 Gone Street');
    expect(both.vm.kind).toBe('listed');
    const names = JSON.parse(JSON.stringify((both.vm as { accounts?: unknown }).accounts)).map(
      (a: { accountName: { text: string } }) => a.accountName.text,
    );
    expect(names).toEqual(['Account 2', 'Account 3']);
    expect(both.root.textContent).not.toContain('1 Made-up Street');
  });

  it('Requirement 8.1: closings show, in the view model, only for a Located_Answer', async () => {
    const listed = await run(madeUpFiles(3, [closing()]));
    const rejected = await run(madeUpFiles(3, [closing()]), () => 'ok', 'abc', '10');
    expect((listed.vm as { closings?: { kind: string } }).closings?.kind).toBe('shown');
    expect('closings' in rejected.vm).toBe(false);
  });
});

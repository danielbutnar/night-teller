// Feature: plain-screen, Property 13: the set of requested files is the fixed nine, plus the one Trips_File, and never varies with the boxes.
// Validates: Requirements 12.3, 12.4, 12.5, 12.7, 12.9.
// Changed 4 December 2026 for bus-reach Requirement 7, criterion 14: one more request, to data/derived/trips.json
// and to no other path under data/derived/. Everything else of this test is as it was.
// Everything below is made up. No file is read, no network call is made.
import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { startPage } from '../src/page/dom.js';
import { FakeDocument, FakeElement } from './page-fake-dom.js';

const POSTCODE = '89001';
const LAT = 36.0;
const LON = -115.0;
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

function madeUpFiles(n: number): Map<string, string> {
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
    [f[9] as string, '[]'],
    [f[10] as string, JSON.stringify({ requestedAt: '2026-11-04', recordsReceived: 0 })],
  ]);
}

class FakeEvent {
  defaultPrevented = false;
  readonly type: string;
  constructor(type: string) {
    this.type = type;
  }
  preventDefault(): void {
    this.defaultPrevented = true;
  }
}

class FakeForm extends FakeElement {
  private listeners: Array<(e: FakeEvent) => unknown> = [];
  constructor() {
    super('form');
  }
  addEventListener(type: string, fn: (e: FakeEvent) => unknown): void {
    if (type === 'submit') this.listeners.push(fn);
  }
  submit(): unknown[] {
    const event = new FakeEvent('submit');
    return this.listeners.map((fn) => fn(event));
  }
}

// Built once: the made-up texts are the same every case, so only the page is rebuilt per case.
const MADE_UP_FILES = madeUpFiles(4);

interface World {
  doc: FakeDocument;
  form: FakeForm;
  postcode: FakeElement;
  reach: FakeElement;
  fetchCalls: Array<{ url: string; init: unknown }>;
  fetchFn: typeof fetch;
  loc: { protocol: string };
}

function makeWorld(): World {
  const files = MADE_UP_FILES;
  const doc = new FakeDocument();
  const form = new FakeForm();
  const postcode = doc.createElement('input');
  postcode.id = 'postcode';
  const reach = doc.createElement('input');
  reach.id = 'reach';
  reach.value = '10';
  const button = doc.createElement('button');
  button.setAttribute('type', 'submit');
  const answer = doc.createElement('div');
  answer.id = 'answer';
  form.append(postcode, reach, button);
  doc.body.append(form, answer);
  const notice = doc.createElement('p');
  notice.id = 'disk-notice';
  doc.body.append(notice);

  const fetchCalls: World['fetchCalls'] = [];
  const fetchFn = (async (input: unknown, init?: unknown) => {
    const url = String(input);
    fetchCalls.push({ url, init: init === undefined ? null : JSON.parse(JSON.stringify(init)) });
    const text = files.get(url);
    if (text === undefined) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => text };
  }) as unknown as typeof fetch;
  vi.stubGlobal('fetch', fetchFn);
  return { doc, form, postcode, reach, fetchCalls, fetchFn, loc: { protocol: 'http:' } };
}

async function settle(results: unknown[]): Promise<void> {
  await Promise.all(results);
  await new Promise((r) => setTimeout(r, 0));
}

// Boxes: valid, invalid and empty values, in any mix.
const postcodeBox = fc.oneof(
  fc.constant(POSTCODE),
  fc.constant(''),
  fc.constant('8900'),
  fc.string({ maxLength: 8 }),
  fc.stringMatching(/^[0-9]{5}$/),
);
const reachBox = fc.oneof(
  fc.constant('10'),
  fc.constant(''),
  fc.constant('abc'),
  fc.constant('0'),
  fc.constant('-3'),
  fc.double({ min: 0.1, max: 50, noNaN: true }).map(String),
  fc.string({ maxLength: 6 }),
);
const boxes = fc.record({ postcode: postcodeBox, reach: reachBox });

const TRIPS_FILE_PATH = 'data/derived/trips.json';
const EXPECTED_REQUESTS = [...FILE_ORDER, TRIPS_FILE_PATH].sort();
const FORBIDDEN = [/keys\.csv/i, /data\/timetables/i, /data\/derived/i];
const ALLOWED_ACCOUNTS = new Set(['data/accounts/accounts.csv', 'data/accounts/trade-names.csv', RULE_FILE_PATH]);

let baseline: string | null = null;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('requested files', () => {
  it('Req 12.3, 12.4, 12.5, 12.7, 12.9: whatever the boxes hold and however often they are submitted, the requests are the same eleven fixed paths and the one path of the Trips_File, every time', async () => {
    await fc.assert(
      fc.asyncProperty(boxes, fc.array(boxes, { maxLength: 3 }), async (start, later) => {
        const w = makeWorld();
        try {
          w.postcode.value = start.postcode;
          w.reach.value = start.reach;
          await startPage(w.doc as unknown as Document, w.form as unknown as HTMLFormElement, w.fetchFn, w.loc);
          for (const b of [start, ...later]) {
            w.postcode.value = b.postcode;
            w.reach.value = b.reach;
            await settle(w.form.submit());
          }
          const urls = w.fetchCalls.map((c) => c.url);
          expect([...urls].sort()).toEqual(EXPECTED_REQUESTS);
          for (const u of urls) {
            // The Trips_File is the one path under data/derived/ that may be asked for.
            for (const re of FORBIDDEN) if (u !== TRIPS_FILE_PATH || re !== FORBIDDEN[2]) expect(u).not.toMatch(re);
            if (u.startsWith('data/accounts/')) expect(ALLOWED_ACCOUNTS.has(u)).toBe(true);
          }
          const record = JSON.stringify(w.fetchCalls);
          if (baseline === null) baseline = record;
          expect(record).toBe(baseline);
        } finally {
          vi.unstubAllGlobals();
        }
      }),
      { numRuns: 100 },
    );
  }, 30000);
});

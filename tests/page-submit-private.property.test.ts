// Feature: plain-screen, Property 12: The typed postcode and reach never reach a storage call, a
// request or the address bar.
// **Validates: Requirements 12.1, 12.2, 12.6**
// Everything below is made up. No file is read, no network call is made. The helpers follow the
// pattern of tests/page-submit.test.ts (copied, not imported).
import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { startPage } from '../src/page/dom.js';
import { FakeDocument, FakeElement } from './page-fake-dom.js';

const MARKER = 'ZQX9';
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
    const event = new FakeEvent();
    return this.listeners.map((fn) => fn(event));
  }
}

interface Call {
  target: string;
  name: string;
  args: unknown[];
}

function recording(target: string, names: string[], calls: Call[]): Record<string, (...a: unknown[]) => unknown> {
  const o: Record<string, (...a: unknown[]) => unknown> = {};
  for (const name of names) {
    o[name] = (...args: unknown[]) => {
      calls.push({ target, name, args });
      return null;
    };
  }
  return o;
}

async function settle(results: unknown[]): Promise<void> {
  await Promise.all(results);
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

// Texts that carry the marker, or a valid postcode / reach with a marker-like unique fraction.
const postcodeText = fc.oneof(
  fc.constant(` ${POSTCODE} `),
  fc.tuple(fc.string({ maxLength: 6 }), fc.string({ maxLength: 6 })).map(([a, b]) => `${a}${MARKER}${b}`),
);
const reachText = fc.oneof(
  fc.tuple(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 100000, max: 999999 })).map(([i, f]) => `${i}.${f}`),
  fc.tuple(fc.string({ maxLength: 6 }), fc.string({ maxLength: 6 })).map(([a, b]) => `${a}${MARKER}${b}`),
);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('private input', () => {
  it('Req 12.1, 12.2, 12.6: the typed postcode and reach reach no storage call, request, cookie, location or history call', async () => {
    await fc.assert(
      fc.asyncProperty(postcodeText, reachText, async (pcText, rcText) => {
        const calls: Call[] = [];
        const doc = new FakeDocument();
        Object.defineProperty(doc, 'cookie', {
          get: () => '',
          set: (v: string) => {
            calls.push({ target: 'document', name: 'cookie', args: [v] });
          },
        });
        const form = new FakeForm();
        const postcode = doc.createElement('input');
        postcode.id = 'postcode';
        const reach = doc.createElement('input');
        reach.id = 'reach';
        reach.value = '10';
        const answer = doc.createElement('div');
        answer.id = 'answer';
        form.append(postcode, reach);
        doc.body.append(form, answer);
        const notice = doc.createElement('p');
        notice.id = 'disk-notice';
        doc.body.append(notice);

        const files = madeUpFiles(3);
        const fetchCalls: Array<{ url: string; init: unknown }> = [];
        const fetchFn = (async (input: unknown, init?: unknown) => {
          const url = String(input);
          fetchCalls.push({ url, init: init === undefined ? null : JSON.parse(JSON.stringify(init)) });
          const text = files.get(url);
          if (text === undefined) return { ok: false, status: 404, text: async () => '' };
          return { ok: true, status: 200, text: async () => text };
        }) as unknown as typeof fetch;

        vi.stubGlobal('localStorage', recording('localStorage', ['getItem', 'setItem', 'removeItem', 'clear'], calls));
        vi.stubGlobal('sessionStorage', recording('sessionStorage', ['getItem', 'setItem', 'removeItem', 'clear'], calls));
        vi.stubGlobal('history', recording('history', ['pushState', 'replaceState', 'back', 'forward', 'go'], calls));
        vi.stubGlobal('fetch', fetchFn);
        const location = { protocol: 'http:', ...recording('location', ['assign', 'replace', 'reload'], calls) };
        for (const prop of ['href', 'search', 'hash', 'pathname']) {
          Object.defineProperty(location, prop, {
            get: () => '',
            set: (v: unknown) => {
              calls.push({ target: 'location', name: prop, args: [v] });
            },
          });
        }
        vi.stubGlobal('location', location);

        try {
          await startPage(doc as unknown as Document, form as unknown as HTMLFormElement, fetchFn, { protocol: 'http:' });
          postcode.value = pcText;
          reach.value = rcText;
          await settle(form.submit());

          // The submit was handled: something is shown.
          expect(answer.children.length).toBeGreaterThan(0);
          // No storage, cookie, location or history call at all.
          expect(calls).toEqual([]);
          // The requests are the fixed nine and the one Trips_File (bus-reach Requirement 7, criterion 14, changed
          // 4 December 2026); they carry neither typed text.
          expect(fetchCalls.map((c) => c.url).sort()).toEqual([...FILE_ORDER, 'data/derived/trips.json'].sort());
          const sent = JSON.stringify(fetchCalls);
          expect(sent).not.toContain(MARKER);
          expect(sent).not.toContain(pcText.trim());
          expect(sent).not.toContain(rcText.trim());
          expect(sent).not.toContain(POSTCODE);
        } finally {
          vi.unstubAllGlobals();
        }
      }),
      { numRuns: 100 },
    );
  }, 30000);
});

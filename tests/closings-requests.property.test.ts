// Feature: closed-branches, Property 14: The requested files are the twelve fixed paths and never vary with the boxes
// Validates: Requirements 9.6, 9.7, 13.1, 13.2, 13.4, 13.5
// Everything below is made up. No file is read, no network call is made.
import { afterEach, describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { CLOSINGS_FILES, CORE_FILES, FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { startPage, TRIPS_FILE_PATH } from '../src/page/dom.js';
import { FakeDocument, FakeElement } from './page-fake-dom.js';

const MARKER = 'ZQX9';
const POSTCODE = '89001';
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

function madeUpFiles(): Map<string, string> {
  const f = FILE_ORDER;
  return new Map<string, string>([
    [f[0] as string, `${HEADER}\n1,Test Bank 1,,Account 1,https://www.testbank1.example/c,$1,,,,,,2026-01-01\n`],
    [f[1] as string, 'page_name,register_legal_name,where_read\n'],
    [RULE_FILE_PATH, 'Made-up rule words.\n'],
    [f[3] as string, JSON.stringify([{ NAME: 'Test Bank 1 N.A.', CERT: 70001, WEBADDR: 'www.testbank1.example' }])],
    [f[4] as string, JSON.stringify({ requestedAt: '2026-11-01' })],
    [f[5] as string, '[]'],
    [f[6] as string, JSON.stringify({ requestedAt: '2026-11-02', recordsReceived: 0 })],
    [f[7] as string, `GEOID|INTPTLAT|INTPTLONG\n${POSTCODE}|36|-115\n`],
    [f[8] as string, JSON.stringify({ requestedAt: '2026-11-03', rowsReceived: 1 })],
    [f[9] as string, '[]'],
    [f[10] as string, JSON.stringify({ requestedAt: '2026-11-04', recordsReceived: 0 })],
  ]);
}

class FakeEvent {
  preventDefault(): void {}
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

const textArb = fc.oneof(
  fc.constant(POSTCODE),
  fc.constant(''),
  fc.tuple(fc.string({ maxLength: 6 }), fc.string({ maxLength: 6 })).map(([a, b]) => `${a}${MARKER}${b}`),
);
const reachArb = fc.oneof(
  fc.constant('10'),
  fc.constant(''),
  fc.tuple(fc.string({ maxLength: 6 }), fc.string({ maxLength: 6 })).map(([a, b]) => `${a}${MARKER}${b}`),
);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('requests of the page with the closings files', () => {
  it('Requirement 9.6, 9.7, 13.1, 13.2, 13.4, 13.5 (Property 14): the requests are the twelve paths (nine core, the Trips_File, two closings), once, and the typed text appears in no request or storage call', async () => {
    const files = madeUpFiles();
    const baseline: { value: string | null } = { value: null };
    await fc.assert(
      fc.asyncProperty(textArb, reachArb, fc.array(fc.tuple(textArb, reachArb), { maxLength: 3 }), async (pc, rc, later) => {
        const doc = new FakeDocument();
        const forbid = (name: string) => () => {
          throw new Error(`${name} must not be called`);
        };
        vi.stubGlobal('localStorage', { setItem: forbid('localStorage.setItem'), getItem: forbid('localStorage.getItem') });
        vi.stubGlobal('sessionStorage', { setItem: forbid('sessionStorage.setItem'), getItem: forbid('sessionStorage.getItem') });
        const form = new FakeForm();
        const postcode = doc.createElement('input');
        postcode.id = 'postcode';
        const reach = doc.createElement('input');
        reach.id = 'reach';
        const answer = doc.createElement('div');
        answer.id = 'answer';
        form.append(postcode, reach);
        doc.body.append(form, answer);

        const calls: Array<{ url: string; init: unknown }> = [];
        const fetchFn = (async (input: unknown, init?: unknown) => {
          calls.push({ url: String(input), init: init === undefined ? null : JSON.parse(JSON.stringify(init)) });
          const text = files.get(String(input));
          if (text === undefined) return { ok: false, status: 404, text: async () => '' };
          return { ok: true, status: 200, text: async () => text };
        }) as unknown as typeof fetch;

        await startPage(doc as unknown as Document, form as unknown as HTMLFormElement, fetchFn, { protocol: 'http:' });
        for (const [p, r] of [[pc, rc], ...later] as Array<[string, string]>) {
          postcode.value = p;
          reach.value = r;
          const results = form.submit();
          await Promise.all(results);
          await new Promise((res) => setTimeout(res, 0));
        }

        const urls = calls.map((c) => c.url);
        expect([...urls].sort()).toEqual([...CORE_FILES, TRIPS_FILE_PATH, ...CLOSINGS_FILES].sort());
        expect(urls).toHaveLength(12);
        for (const u of urls) {
          expect(u).not.toMatch(/keys\.csv|data\/timetables/i);
          if (u !== TRIPS_FILE_PATH) expect(u).not.toMatch(/data\/derived/i);
          expect(u.includes(MARKER)).toBe(false);
        }
        expect(urls).toContain('data/cache/fdic-closings.json');
        expect(urls).toContain('data/cache/fdic-closings.note.json');
        const record = JSON.stringify(calls);
        expect(record.includes(MARKER)).toBe(false);
        if (baseline.value === null) baseline.value = record;
        expect(record).toBe(baseline.value);
      }),
      { numRuns: 100 },
    );
  }, 30000);
});

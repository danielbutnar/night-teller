// Example tests for task 7.1 of plain-screen: the loading, box-reading and disk-notice functions of
// src/page/dom.ts (added by task 7.2). Made-up fetch, made-up document. No file is read, nothing is fetched.
import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  loadAllFiles,
  readBoxes,
  removeDiskNotice,
  resolveFileUrl,
  resolveModuleUrl,
} from '../src/page/dom.js';
import { CORE_FILES, FILE_ORDER, firstFailure } from '../src/page/loading.js';
import { FakeDocument, makePage } from './page-fake-dom.js';

type Call = { url: string; init: unknown };

// A made-up fetch. `behave(path)` says what happens for each requested path.
type Behaviour = 'ok' | 'refuse' | 'status500' | 'empty';
function makeFetch(behave: (path: string) => Behaviour = () => 'ok') {
  const calls: Call[] = [];
  const fetchFn = (async (input: unknown, init?: unknown) => {
    const url = String(input);
    calls.push({ url, init });
    const b = behave(url);
    if (b === 'refuse') throw new TypeError('request refused');
    if (b === 'status500') {
      return { ok: false, status: 500, text: async () => 'server error' };
    }
    if (b === 'empty') return { ok: true, status: 200, text: async () => '' };
    return { ok: true, status: 200, text: async () => `text of ${url}` };
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('resolving addresses', () => {
  it('Req 13.15: resolveFileUrl returns each FILE_ORDER path as it is, and no address is absolute, climbing, or names a scheme or host', () => {
    for (const p of FILE_ORDER) expect(resolveFileUrl(p)).toBe(p);
    const addresses = [...FILE_ORDER.map(resolveFileUrl), resolveModuleUrl('./dist/page/dom.js')];
    for (const a of addresses) {
      expect(a.startsWith('/')).toBe(false);
      expect(a.includes('../')).toBe(false);
      expect(a.includes('://')).toBe(false);
      expect(a.startsWith('//')).toBe(false);
      expect(/^[a-z][a-z0-9+.-]*:/i.test(a)).toBe(false);
    }
  });
});

describe('loadAllFiles', () => {
  it('Req 12.3, 12.9: asks for exactly the eleven FILE_ORDER paths, with the same request every time', async () => {
    const first = makeFetch();
    const second = makeFetch();
    await loadAllFiles(first.fetchFn);
    await loadAllFiles(second.fetchFn);
    expect(FILE_ORDER).toHaveLength(11);
    expect(first.calls.map((c) => c.url).sort()).toEqual([...FILE_ORDER].map(resolveFileUrl).sort());
    expect(second.calls.map((c) => c.url).sort()).toEqual(first.calls.map((c) => c.url).sort());
    const byUrl = (cs: Call[]) => new Map(cs.map((c) => [c.url, JSON.stringify(c.init ?? null)]));
    expect(byUrl(second.calls)).toEqual(byUrl(first.calls));
  });

  it('Req 12.4, 12.5: no request names keys.csv, another file of data/accounts/, data/timetables/ or data/derived/', async () => {
    const { calls, fetchFn } = makeFetch();
    await loadAllFiles(fetchFn);
    const allowedAccounts = new Set([
      'data/accounts/accounts.csv',
      'data/accounts/trade-names.csv',
      'data/accounts/low-cost-rule.txt',
    ]);
    for (const { url } of calls) {
      expect(url.toLowerCase()).not.toContain('keys.csv');
      expect(url).not.toContain('data/timetables/');
      expect(url).not.toContain('data/derived/');
      if (url.includes('data/accounts/')) expect(allowedAccounts.has(url)).toBe(true);
    }
  });

  for (const behaviour of ['refuse', 'status500', 'empty'] as const) {
    it(`Req 10.1, 10.6: a fetch that ${behaviour === 'refuse' ? 'refuses' : behaviour === 'status500' ? 'fails' : 'answers with invalid content'} for each file in turn is an Error for that path, and firstFailure names it`, async () => {
      for (const bad of CORE_FILES) {
        // Empty text is invalid only for the Rule_File (readRuleText); other files are checked by their readers later.
        if (behaviour === 'empty' && bad !== 'data/accounts/low-cost-rule.txt') continue;
        const { fetchFn } = makeFetch((url) => (url === resolveFileUrl(bad) ? behaviour : 'ok'));
        const attempts = await loadAllFiles(fetchFn);
        expect([...attempts.keys()]).toEqual([...FILE_ORDER]);
        if (behaviour !== 'empty') expect(attempts.get(bad)).toBeInstanceOf(Error);
        const result = firstFailure(attempts);
        expect(result.ok).toBe(false);
        if (!result.ok) expect(result.path).toBe(bad);
      }
    });
  }
});

describe('readBoxes', () => {
  it('Req 9.6: trims only the two ends of the postcode text and passes the reach text on raw', () => {
    const { doc } = makePage('answer');
    const postcode = doc.createElement('input');
    postcode.id = 'postcode';
    postcode.value = ' \t89 169\n ';
    const reach = doc.createElement('input');
    reach.id = 'reach';
    reach.value = ' 10 ';
    doc.body.appendChild(postcode);
    doc.body.appendChild(reach);
    const boxes = readBoxes(doc as unknown as Document);
    expect(boxes.postcodeText).toBe('89 169');
    expect(boxes.reachRaw).toBe(' 10 ');
  });
});

describe('removeDiskNotice', () => {
  function pageWithNotice() {
    const doc = new FakeDocument();
    const notice = doc.createElement('p');
    notice.id = 'disk-notice';
    doc.body.appendChild(notice);
    return doc;
  }

  it('Req 13.11: removes the element disk-notice on http:, and fetches nothing', () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const doc = pageWithNotice();
    removeDiskNotice(doc as unknown as Document, { protocol: 'http:' });
    expect(doc.getElementById('disk-notice')).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('Req 13.11: leaves the element disk-notice on file:, and fetches nothing', () => {
    const spy = vi.fn();
    vi.stubGlobal('fetch', spy);
    const doc = pageWithNotice();
    removeDiskNotice(doc as unknown as Document, { protocol: 'file:' });
    expect(doc.getElementById('disk-notice')).not.toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
});

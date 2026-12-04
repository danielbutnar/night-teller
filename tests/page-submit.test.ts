// Task 9.1 of plain-screen. Written before task 9.2: these tests fail until `wireSubmit` and
// `startPage` exist in src/page/dom.ts.
//
// Shapes task 9.2 must match:
//   wireSubmit(doc: Document, form: HTMLFormElement, state: PageState | Promise<PageState>): void
//     Adds one 'submit' listener to `form`. The listener is an async function. It calls
//     event.preventDefault() synchronously, reads the two boxes (readBoxes) synchronously at that
//     moment, then awaits `state` (a submit made before the load has finished waits for that one
//     load), then answerFor -> render into the element with id 'answer'. It returns its promise.
//   startPage(doc: Document, form: HTMLFormElement, fetchFn: typeof fetch,
//             loc: { protocol: string }): Promise<PageState>
//     Synchronously: removeDiskNotice(doc, loc), one loadAllFiles(fetchFn) started, wireSubmit(doc,
//     form, <promise of buildPageState(load result)>). Returns that promise, which resolves when
//     the load and the parse are done. It makes no second load. It reads no global but through
//     its parameters, apart from storage and document.cookie, which it must never touch.
// Everything below is made up. No file is read, no network call is made.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { DISCLAIMER } from '../src/page/view-model.js';
import { INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE } from '../src/answer/answer.js';
import { startPage, wireSubmit, buildPageState } from '../src/page/dom.js';
import { allElements, FakeDocument, FakeElement } from './page-fake-dom.js';

const POSTCODE = '89001';
const LAT = 36.0;
const LON = -115.0;
const RULE_TEXT = 'Made-up rule words.';
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

// n banks; bank i has one open office about 1.11 * i km north of the postcode's centre.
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
    [RULE_FILE_PATH, RULE_TEXT + '\n'],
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

// ---- made-up browser objects -------------------------------------------------------------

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
  // Runs every submit listener at once; returns the event and what the listeners returned.
  submit(): { event: FakeEvent; results: unknown[] } {
    const event = new FakeEvent('submit');
    const results = this.listeners.map((fn) => fn(event));
    return { event, results };
  }
  get listenerCount(): number {
    return this.listeners.length;
  }
}

interface Recorder {
  calls: Array<{ target: string; name: string; args: unknown[] }>;
}

function recording(target: string, names: string[], rec: Recorder): Record<string, (...a: unknown[]) => unknown> {
  const o: Record<string, (...a: unknown[]) => unknown> = {};
  for (const name of names) {
    o[name] = (...args: unknown[]) => {
      rec.calls.push({ target, name, args });
      return null;
    };
  }
  return o;
}

interface World {
  doc: FakeDocument;
  form: FakeForm;
  postcode: FakeElement;
  reach: FakeElement;
  answer: FakeElement;
  fetchCalls: Array<{ url: string; init: unknown }>;
  fetchFn: typeof fetch;
  rec: Recorder; // storage, location, history and cookie calls: every one is a failure
  loc: { protocol: string };
  release: () => void;
}

function makeWorld(opts: { files?: Map<string, string>; gated?: boolean } = {}): World {
  const files = opts.files ?? madeUpFiles(4);
  const rec: Recorder = { calls: [] };

  const doc = new FakeDocument();
  Object.defineProperty(doc, 'cookie', {
    get: () => '',
    set: (v: string) => {
      rec.calls.push({ target: 'document', name: 'cookie', args: [v] });
    },
  });
  const form = new FakeForm();
  const postcode = doc.createElement('input');
  postcode.id = 'postcode';
  const reach = doc.createElement('input');
  reach.id = 'reach';
  reach.value = '10'; // the made-up page holds what index.html will hold (Requirement 1.3)
  const button = doc.createElement('button');
  button.setAttribute('type', 'submit');
  const answer = doc.createElement('div');
  answer.id = 'answer';
  form.append(postcode, reach, button);
  doc.body.append(form, answer); // the Answer's element comes after both boxes
  const notice = doc.createElement('p');
  notice.id = 'disk-notice';
  doc.body.append(notice);

  let release = (): void => {};
  const gate = opts.gated ? new Promise<void>((r) => (release = r)) : null;
  const fetchCalls: World['fetchCalls'] = [];
  const fetchFn = (async (input: unknown, init?: unknown) => {
    const url = String(input);
    fetchCalls.push({ url, init: init === undefined ? null : JSON.parse(JSON.stringify(init)) });
    if (gate) await gate;
    const text = files.get(url);
    if (text === undefined) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => text };
  }) as unknown as typeof fetch;

  vi.stubGlobal('localStorage', recording('localStorage', ['getItem', 'setItem', 'removeItem', 'clear'], rec));
  vi.stubGlobal('sessionStorage', recording('sessionStorage', ['getItem', 'setItem', 'removeItem', 'clear'], rec));
  vi.stubGlobal('history', recording('history', ['pushState', 'replaceState', 'back', 'forward', 'go'], rec));
  vi.stubGlobal('fetch', fetchFn);
  const location = {
    protocol: 'http:',
    ...recording('location', ['assign', 'replace', 'reload'], rec),
  };
  for (const prop of ['href', 'search', 'hash', 'pathname']) {
    Object.defineProperty(location, prop, {
      get: () => '',
      set: (v: unknown) => {
        rec.calls.push({ target: 'location', name: prop, args: [v] });
      },
    });
  }
  vi.stubGlobal('location', location);

  return { doc, form, postcode, reach, answer, fetchCalls, fetchFn, rec, loc: { protocol: 'http:' }, release };
}

const asDoc = (w: World) => w.doc as unknown as Document;
const asForm = (w: World) => w.form as unknown as HTMLFormElement;

async function settle(results: unknown[] = []): Promise<void> {
  await Promise.all(results);
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

// Starts the page and waits for the load; returns the world ready for submits.
async function started(opts: { files?: Map<string, string> } = {}): Promise<World> {
  const w = makeWorld(opts);
  await startPage(asDoc(w), asForm(w), w.fetchFn, w.loc);
  return w;
}

async function submit(w: World): Promise<FakeEvent> {
  const { event, results } = w.form.submit();
  await settle(results);
  return event;
}

function accountNames(w: World): string[] {
  return allElements(w.answer)
    .filter((e) => e.className === 'account')
    .map((li) => li.textContent.match(/Account \d+/)?.[0] ?? '');
}

function classNames(w: World): string[] {
  return allElements(w.answer).map((e) => e.className);
}

beforeEach(() => {
  // each test installs its own made-up globals through makeWorld
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// ---- tests ------------------------------------------------------------------------------

describe('submit wiring', () => {
  it('Req 1.8, 12.6: a submit event calls preventDefault, shows the Answer for the two boxes\' values at that moment, and leaves location and history untouched', async () => {
    const w = await started();
    w.postcode.value = POSTCODE;
    w.reach.value = '10';
    const first = w.form.submit();
    expect(first.event.defaultPrevented).toBe(true); // called before the handler first waits
    await settle(first.results);
    expect(accountNames(w)).toEqual(['Account 1', 'Account 2', 'Account 3', 'Account 4']);

    // The values at the moment of the next submit are the ones used.
    w.reach.value = '1.5';
    const second = w.form.submit();
    w.reach.value = '10'; // changed after the event: must not matter
    await settle(second.results);
    expect(second.event.defaultPrevented).toBe(true);
    expect(accountNames(w)).toEqual(['Account 1']);

    expect(w.rec.calls.filter((c) => c.target === 'location' || c.target === 'history')).toEqual([]);
  });

  it('Req 1.3, 1.4: the Reach_Box starts at 10 in the made-up page and a changed value is used for the next Answer', async () => {
    const w = await started();
    expect(w.reach.value).toBe('10');
    w.postcode.value = POSTCODE;
    await submit(w); // reach untouched, so 10 km
    expect(accountNames(w)).toEqual(['Account 1', 'Account 2', 'Account 3', 'Account 4']);
    w.reach.value = '2.5'; // banks at about 1.1, 2.2, 3.3, 4.4 km
    await submit(w);
    expect(accountNames(w)).toEqual(['Account 1', 'Account 2']);
  });

  it('Req 9.10: an invalid postcode and an invalid reach show their messages from the handler, with no native validation in the way', async () => {
    const w = await started();
    w.postcode.value = '8900';
    w.reach.value = '10';
    const e1 = await submit(w);
    expect(e1.defaultPrevented).toBe(true);
    expect(w.answer.textContent).toContain(INVALID_POSTCODE_MESSAGE);
    expect(w.answer.textContent).not.toContain('Account');

    w.postcode.value = POSTCODE;
    for (const bad of ['', 'abc', '0', '-3']) {
      w.reach.value = bad;
      await submit(w);
      expect(w.answer.textContent).toContain(INVALID_REACH_MESSAGE);
      expect(w.answer.textContent).not.toContain(INVALID_POSTCODE_MESSAGE);
    }

    // None of the page's inputs carries an attribute that makes the browser validate first.
    for (const input of [w.postcode, w.reach]) {
      for (const attr of ['required', 'pattern', 'min', 'max', 'step']) {
        expect(input.hasAttribute(attr)).toBe(false);
      }
    }
  });

  it('Req 12.1, 12.2: nothing is written to storage and no request carries the typed postcode or reach', async () => {
    const w = await started();
    w.postcode.value = POSTCODE;
    w.reach.value = '3.37'; // a marker no fixed address or argument holds
    await submit(w);
    expect(accountNames(w).length).toBeGreaterThan(0);

    const storageOrCookie = w.rec.calls.filter(
      (c) => c.target === 'localStorage' || c.target === 'sessionStorage' || c.target === 'document',
    );
    expect(storageOrCookie).toEqual([]);
    const everything = JSON.stringify({ fetch: w.fetchCalls, other: w.rec.calls });
    expect(everything).not.toContain(POSTCODE);
    expect(everything).not.toContain('3.37');
    expect(w.rec.calls).toEqual([]); // no storage, cookie, location or history call of any kind
  });

  it('Req 12.9: a submit made before the load has finished waits for that one load, answers, records one load and shows no error', async () => {
    const w = makeWorld({ gated: true });
    const loading = startPage(asDoc(w), asForm(w), w.fetchFn, w.loc);
    w.postcode.value = POSTCODE;
    w.reach.value = '10';
    const { event, results } = w.form.submit(); // the load is held at the gate
    expect(event.defaultPrevented).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(w.answer.children.length).toBe(0); // nothing shown, no error shown, while waiting
    w.reach.value = '1.5'; // changed after the submit: the submit used 10

    w.release();
    await loading;
    await settle(results);

    expect(accountNames(w)).toEqual(['Account 1', 'Account 2', 'Account 3', 'Account 4']);
    expect(classNames(w)).not.toContain('load-error');
    expect(classNames(w)).not.toContain('rejected');
    expect(w.answer.textContent).toContain(DISCLAIMER);
    expect(w.fetchCalls.length).toBe(FILE_ORDER.length + 1); // one load of nine files and the Trips_File (bus-reach 7.14), no second
    expect(w.form.listenerCount).toBe(1);
  });

  it('Req 12.9: the requests for accounts.csv, trade-names.csv and low-cost-rule.txt are sent on load whether the boxes hold a valid value, an invalid one or nothing, and are identical each time', async () => {
    const boxes: Array<[string, string]> = [
      [POSTCODE, '10'], // valid
      ['8900', 'abc'], // invalid
      ['', ''], // nothing
    ];
    const seen: string[] = [];
    for (const [pc, rc] of boxes) {
      const w = makeWorld();
      w.postcode.value = pc;
      w.reach.value = rc;
      await startPage(asDoc(w), asForm(w), w.fetchFn, w.loc);
      const urls = w.fetchCalls.map((c) => c.url);
      for (const p of ['data/accounts/accounts.csv', 'data/accounts/trade-names.csv', 'data/accounts/low-cost-rule.txt']) {
        expect(urls).toContain(p);
      }
      const afterLoad = JSON.stringify(w.fetchCalls);
      await submit(w); // a submit adds no request
      expect(JSON.stringify(w.fetchCalls)).toBe(afterLoad);
      seen.push(afterLoad);
      vi.unstubAllGlobals();
    }
    expect(seen[1]).toBe(seen[0]);
    expect(seen[2]).toBe(seen[0]);
    // The nine fixed paths and the one path of the Trips_File (bus-reach Requirement 7, criterion 14, changed 4 December 2026).
    expect(JSON.parse(seen[0] as string).map((c: { url: string }) => c.url).sort()).toEqual(
      [...FILE_ORDER, 'data/derived/trips.json'].sort(),
    );
  });

  it('Req 1.1: the Answer is written below the two boxes', async () => {
    const w = await started();
    w.postcode.value = POSTCODE;
    await submit(w);
    const order = allElements(w.doc.body);
    const iPostcode = order.indexOf(w.postcode);
    const iReach = order.indexOf(w.reach);
    const iAnswer = order.indexOf(w.answer);
    expect(iPostcode).toBeGreaterThanOrEqual(0);
    expect(iReach).toBeGreaterThan(iPostcode);
    expect(iAnswer).toBeGreaterThan(iReach);
    expect(w.answer.textContent).toContain('Account 1');
    // Nothing of the Answer is written into the boxes or the form.
    expect(w.form.textContent).not.toContain('Account');
  });

  it('Req 14.8: wireSubmit alone, given an already built state, answers a submit', async () => {
    const w = makeWorld();
    const files = new Map<string, string | Error>(madeUpFiles(2));
    wireSubmit(asDoc(w), asForm(w), buildPageState(files));
    w.postcode.value = POSTCODE;
    await submit(w);
    expect(accountNames(w)).toEqual(['Account 1', 'Account 2']);
    expect(w.fetchCalls).toEqual([]); // wireSubmit never loads anything itself
  });
});

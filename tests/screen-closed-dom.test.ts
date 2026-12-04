// Example tests of the Strip's DOM and of the struck-out Closed_List on the made-up document (designed-screen Requirements 15.7,
// 15.8, 16.1 to 16.4, 24.4). The closed branches are read through `loadAllFiles`, `buildPageState`, `answerFor` and `render`
// and through the screen. A branch counts as struck out only in an `s`, `del` or `strike` element or an element with an inline
// `line-through` style, with its YYYY-MM-DD date in that element or in its nearest `li`, `tr`, `dt`, `dd` or `p`.
// Made-up files only; no file of closed-branches is read.
import { describe, expect, it } from 'vitest';
import { answerFor, buildPageState, loadAllFiles, render, startPage } from '../src/page/dom.js';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { allElements } from './page-fake-dom.js';
import { buildingArea, streetArea } from './picture-city-generators.js';
import { byClass, byTag, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

const POSTCODE = '89169';
const LAT = 36.0;
const LON = -115.0;
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

const CLOSED = [
  { cert: 70001, uninum: 900001, name: 'Test Bank 1 N.A.', addr: '11 Gone Street', date: '2015-05-06' },
  { cert: 70002, uninum: 900002, name: 'Test Bank 2 N.A.', addr: '22 Gone Street', date: '2020-02-03' },
  { cert: 70001, uninum: 900003, name: 'Test Bank 1 N.A.', addr: '33 Gone Street', date: '2022-07-08' },
];

function files(opts: { closings?: boolean } = {}): Map<string, string> {
  const accounts: string[] = [];
  const register: object[] = [];
  const offices: object[] = [];
  for (let i = 1; i <= 2; i++) {
    accounts.push(`${i},Test Bank ${i},,Account ${i},https://www.testbank${i}.example/checking,$${i},,,,,,2026-01-0${i}`);
    register.push({ NAME: `Test Bank ${i} N.A.`, CERT: 70000 + i, WEBADDR: `www.testbank${i}.example` });
    offices.push({ CERT: 70000 + i, UNINUM: 800000 + i, LATITUDE: LAT + 0.01 * i, LONGITUDE: LON, ADDRESS: `${i} Made-up Street`, CITY: 'Testville', ZIP: POSTCODE, SERVTYPE: 11 });
  }
  const f = FILE_ORDER;
  const map = new Map<string, string>([
    [f[0] as string, [HEADER, ...accounts].join('\n') + '\n'],
    [f[1] as string, 'page_name,register_legal_name,where_read\n'],
    [RULE_FILE_PATH, 'Made-up rule words.\n'],
    [f[3] as string, JSON.stringify(register)],
    [f[4] as string, JSON.stringify({ requestedAt: '2026-11-01' })],
    [f[5] as string, JSON.stringify(offices)],
    [f[6] as string, JSON.stringify({ requestedAt: '2026-11-02', recordsReceived: offices.length })],
    [f[7] as string, `GEOID|INTPTLAT|INTPTLONG\n${POSTCODE}|${LAT}|${LON}\n`],
    [f[8] as string, JSON.stringify({ requestedAt: '2026-11-03', rowsReceived: 1 })],
  ]);
  if (opts.closings !== false) {
    map.set(
      f[9] as string,
      JSON.stringify(
        CLOSED.map((c, i) => ({
          CHANGECODE: 721, CERT: c.cert, INSTNAME: c.name, TRANSNUM: i + 1, UNINUM: c.uninum, EFFDATE: `${c.date}T00:00:00`,
          OFF_PADDR: c.addr, OFF_PCITY: 'Testville', OFF_PZIP5: POSTCODE, OFF_LATITUDE: LAT + 0.0004 * (i + 1), OFF_LONGITUDE: LON + 0.0003 * i,
        })),
      ),
    );
    map.set(f[10] as string, JSON.stringify({ requestedAt: '2026-11-04' }));
  }
  return map;
}

const STRUCK = new Set(['s', 'del', 'strike']);
const isStruck = (e: ScreenElement | ReturnType<typeof allElements>[number]): boolean => STRUCK.has(e.tagName) || /line-through/i.test(e.getAttribute('style') ?? '');
const norm = (t: string): string => t.replace(/\s+/g, ' ').trim().toUpperCase();

// The closed branches as the locked acceptance tests count them: struck out, with the date in the element or its nearest entry.
function struckBranches(root: ScreenElement): Array<{ struck: string; entry: string }> {
  const out: Array<{ struck: string; entry: string }> = [];
  for (const e of allElements(root).filter(isStruck)) {
    let entry = e.textContent;
    for (let p = e.parentNode; p !== null; p = p.parentNode) {
      if (['li', 'tr', 'dt', 'dd', 'p'].includes(p.tagName)) { entry = p.textContent; break; }
    }
    out.push({ struck: norm(e.textContent), entry: norm(entry) });
  }
  return out;
}

interface World {
  doc: ScreenDocument;
  form: ScreenElement;
  postcode: ScreenElement;
  answer: ScreenElement;
  scene: ScreenElement;
  controls: ScreenElement;
  frames: Array<() => void>;
  drain(): void;
  fetchFn: typeof fetch;
}

function world(opts: { closings?: boolean } = {}): World {
  const served = files(opts);
  served.set('data/derived/trips.json', writeTripsFileText({ serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null }, []));
  served.set(`data/streets/streets-${POSTCODE}.json`, JSON.stringify({ format: 1, area: streetArea() }));
  served.set(`data/buildings/buildings-${POSTCODE}.json`, JSON.stringify({ format: 1, area: buildingArea() }));
  const doc = new ScreenDocument();
  const form = doc.createElement('form');
  form.id = 'search-form';
  const postcode = doc.createElement('input');
  postcode.id = 'postcode';
  const reach = doc.createElement('input');
  reach.id = 'reach';
  reach.value = '10';
  form.append(postcode, reach);
  const answer = doc.createElement('div');
  answer.id = 'answer';
  const scene = doc.createElement('div');
  scene.id = 'scene';
  const controls = doc.createElement('div');
  controls.id = 'scene-controls';
  doc.body.append(form, scene, controls, answer);
  const fetchFn = (async (input: unknown) => {
    const text = served.get(String(input));
    return text === undefined ? { ok: false, status: 404, text: async () => '' } : { ok: true, status: 200, text: async () => text };
  }) as unknown as typeof fetch;
  const frames: Array<() => void> = [];
  return { doc, form, postcode, answer, scene, controls, frames, fetchFn, drain() { for (let i = 0; i < 20 && frames.length > 0; i++) frames.splice(0).forEach((cb) => cb()); } };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
}

async function open(opts: { closings?: boolean } = {}): Promise<World> {
  const w = world(opts);
  await startPage(w.doc as never, w.form as never, w.fetchFn, { protocol: 'http:' }, { win: { open: () => null }, clock: () => 0, requestFrame: (cb) => void w.frames.push(cb) });
  w.postcode.value = POSTCODE;
  await Promise.all(w.form.fire('submit').results);
  await settle();
  w.drain();
  return w;
}

describe('the Closed_List that `render` writes', () => {
  async function viaPageFunctions() {
    const files9 = new Map<string, string | Error>(files());
    const state = buildPageState(files9);
    if (!state.ok) throw new Error(state.message);
    const vm = answerFor(state, POSTCODE, '10');
    const w = world();
    render(w.doc as never, w.answer as never, vm);
    return { vm, root: w.answer };
  }

  it('Req 16.1, 16.9: `render` writes one `li` for each closed branch within reach, with an `s` element holding the address, the bank\'s name and the date in the same `li`', async () => {
    const { root } = await viaPageFunctions();
    const items = byTag(root, 'li').filter((li) => li.className === 'closed-branch');
    expect(items).toHaveLength(3);
    for (const c of CLOSED) {
      const li = items.find((i) => norm(i.textContent).includes(norm(c.addr)))!;
      expect(li, c.addr).toBeDefined();
      const s = allElements(li).filter((e) => STRUCK.has(e.tagName));
      expect(s).toHaveLength(1);
      expect(norm(s[0]!.textContent)).toContain(norm(c.addr));
      expect(norm(li.textContent)).toContain(c.date);
      expect(norm(li.textContent)).toContain(norm(c.name));
    }
    // and by the rule of the locked acceptance tests
    for (const c of CLOSED) {
      const hit = struckBranches(root).filter((b) => b.struck.includes(norm(c.addr)));
      expect(hit.some((b) => b.entry.includes(c.date))).toBe(true);
    }
  });

  it('Req 16.4: the closed branches reach `render` in the view model that `answerFor` returns', async () => {
    const { vm } = await viaPageFunctions();
    expect(vm.kind).toBe('listed');
    expect(vm.kind === 'listed' && vm.closings?.kind).toBe('shown');
    expect(vm.kind === 'listed' && vm.closings?.kind === 'shown' && vm.closings.branches.map((b) => b.closingDate).sort()).toEqual(CLOSED.map((c) => c.date));
    expect(loadAllFiles.length).toBe(1);
    expect(answerFor.length).toBe(3);
  });
});

describe('the screen with the closed input', () => {
  it('Req 16.2, 16.3: the list holds every closed branch within reach whatever year is picked and whatever the view', async () => {
    const w = await open();
    const inList = (): number => struckBranches(w.answer).filter((b) => CLOSED.some((c) => b.struck.includes(norm(c.addr)))).length;
    expect(inList()).toBe(3);
    for (const label of ['2020', 'before 2019', 'All']) {
      byClass(w.answer, 'strip-button').find((b) => b.textContent.startsWith(label))!.fire('click');
      w.drain();
      expect(inList(), label).toBe(3);
    }
    byClass(w.controls, 'view-button').find((b) => b.getAttribute('data-view') === 'this-trip')!.fire('click');
    expect(inList()).toBe(3);
  });

  it('Req 15.2, 15.3, 15.5: the Strip holds the sentence, the buttons with their counts, and the count sentence with m the crosses drawn', async () => {
    const w = await open();
    const strip = byClass(w.answer, 'strip')[0]!;
    expect(byClass(strip, 'strip-sentence')[0]!.textContent).toBe('3 branches of these banks have closed within 7 km: the crosses on the map. Pick a year.');
    const buttons = byClass(strip, 'strip-button');
    expect(buttons.map((b) => b.getAttribute('data-year'))).toEqual(['all', 'before-2019', '2019', '2020', '2021', '2022']);
    expect(buttons.map((b) => b.textContent)).toEqual(['All 3', 'before 2019 1', '2019 0', '2020 1', '2021 0', '2022 1']);
    expect(buttons.filter((b) => b.hasAttribute('disabled')).map((b) => b.getAttribute('data-year'))).toEqual(['2019', '2021']);
    const sentence = byClass(strip, 'closed-count-sentence')[0]!.textContent;
    const crosses = byClass(w.scene, 'scene-svg')[0]!.svgMarkup.join('').split('data-layer="cross"').length - 1;
    expect(sentence).toBe(`${crosses} of 3 are in this picture.`);
    expect(crosses).toBeGreaterThan(0);
  });

  it('Req 15.7, 15.5: pressing a year button moves the view to `Wider area`, and the count sentence follows the pick', async () => {
    const w = await open();
    byClass(w.answer, 'strip-button').find((b) => b.getAttribute('data-year') === '2020')!.fire('click');
    expect(byClass(w.controls, 'view-button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('data-view'))).toEqual(['wider-area']);
    w.drain();
    const sentence = byClass(w.answer, 'closed-count-sentence')[0]!.textContent;
    expect(sentence).toMatch(/^[01] of 1 of that year are in this picture\.$/);
    const svg = byClass(w.scene, 'scene-svg')[0]!.svgMarkup.at(-1)!;
    expect(svg.split('data-layer="cross"').length - 1).toBe(Number(sentence[0]));
    expect(byClass(w.answer, 'strip-button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('data-year'))).toEqual(['2020']);
  });

  it('Req 15.8, 24.4: with the closings files unusable there is no Strip, no cross, no flag and no count sentence', async () => {
    const w = await open({ closings: false });
    expect(byClass(w.answer, 'strip')).toEqual([]);
    expect(w.answer.textContent).not.toMatch(/Pick a year|are in this picture/);
    expect(byClass(w.scene, 'scene-svg')[0]!.svgMarkup.join('')).not.toContain('data-layer="cross"');
  });
});

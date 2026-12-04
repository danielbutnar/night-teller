// Example tests of the page's glue: the Page_Dom_Functions, the order of the writing, the fallback and the files of the picture
// (designed-screen Requirements 7, 8, 15.8, 16.3, 17, 18.14, 24.4, 26.11). A made-up document, a made-up `fetch`, a made-up
// clock and frame queue. No file is read except index.html (as text). Expected values are written here.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerFor, buildPageState, loadAllFiles, render, startPage, wireSubmit } from '../src/page/dom.js';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import type { TripView } from '../src/page/trips.js';
import { DISCLAIMER } from '../src/page/view-model.js';
import type { ScreenAction } from '../src/page/screen-state.js';
import { allElements } from './page-fake-dom.js';
import { buildingArea, streetArea } from './picture-city-generators.js';
import { byClass, byTag, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

const POSTCODE = '89169';
const LAT = 36.0;
const LON = -115.0;
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';
const NOT_ENDORSED = DISCLAIMER;
const AGENCY_NAME = 'Regional Transportation Commission of Southern Nevada (RTC)';

function madeUpFiles(n: number): Map<string, string> {
  const accountLines: string[] = [];
  const register: object[] = [];
  const offices: object[] = [];
  for (let i = 1; i <= n; i++) {
    accountLines.push(`${i},Test Bank ${i},,Account ${i},https://www.testbank${i}.example/checking,$${i},,,,,,2026-01-0${i}`);
    register.push({ NAME: `Test Bank ${i} N.A.`, CERT: 70000 + i, WEBADDR: `www.testbank${i}.example` });
    offices.push({ CERT: 70000 + i, UNINUM: 800000 + i, LATITUDE: LAT + 0.01 * i, LONGITUDE: LON, ADDRESS: `${i} Made-up Street`, CITY: 'Testville', ZIP: POSTCODE, SERVTYPE: 11 });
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
  ]);
}

const POS = { lat: LAT, lon: LON };
function rideTrip(seconds: number): TripView {
  return {
    legs: [
      { kind: 'walk', startIso: '09:15:00', endIso: '09:20:00' },
      {
        kind: 'ride', boardingStopName: 'Stop A', alightingStopName: 'Stop B', boardingPosition: POS, alightingPosition: { lat: LAT + 0.005, lon: LON },
        departureIso: '09:30:00', arrivalIso: '09:52:00', routeLabel: '77 Made Up Line', headsign: null,
      },
    ],
    tripMinutes: seconds,
    firstDeparture: '09:30:00',
  };
}
const walkTrip = (seconds: number): TripView => ({ legs: [{ kind: 'walk', startIso: '09:15:00', endIso: '10:00:00' }], tripMinutes: seconds, firstDeparture: null });

function tripsFile(n: number): string {
  const entries = Array.from({ length: n }, (_, i) => ({ postcode: POSTCODE, cert: 70001 + i, trip: rideTrip(600 + i * 60), walkingJourney: walkTrip(3000) }));
  return writeTripsFileText({ serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null }, entries);
}

interface World {
  doc: ScreenDocument;
  form: ScreenElement;
  postcode: ScreenElement;
  reach: ScreenElement;
  answer: ScreenElement;
  scene: ScreenElement;
  controls: ScreenElement;
  requests: Array<{ url: string; atAnswer: string }>;
  frames: Array<() => void>;
  drain(): void;
  fetchFn: typeof fetch;
}

// `streets` and `buildings`: what the made-up server has for 89169 (null: a 404).
function makeWorld(opts: { rows?: number; trips?: boolean; streets?: boolean; buildings?: boolean } = {}): World {
  const rows = opts.rows ?? 3;
  const files = madeUpFiles(rows);
  if (opts.trips !== false) files.set('data/derived/trips.json', tripsFile(rows));
  if (opts.streets !== false) files.set(`data/streets/streets-${POSTCODE}.json`, JSON.stringify({ format: 1, area: streetArea() }));
  if (opts.buildings !== false) files.set(`data/buildings/buildings-${POSTCODE}.json`, JSON.stringify({ format: 1, area: buildingArea() }));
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
  const requests: World['requests'] = [];
  const fetchFn = (async (input: unknown) => {
    const url = String(input);
    requests.push({ url, atAnswer: answer.textContent });
    const text = files.get(url);
    if (text === undefined) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => text };
  }) as unknown as typeof fetch;
  const frames: Array<() => void> = [];
  return {
    doc, form, postcode, reach, answer, scene, controls, requests, frames, fetchFn,
    drain() {
      for (let i = 0; i < 20 && frames.length > 0; i++) frames.splice(0).forEach((cb) => cb());
    },
  };
}

const envOf = (w: World) => ({ win: { open: () => null }, clock: () => 0, requestFrame: (cb: () => void) => void w.frames.push(cb) });

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
}

async function started(opts: Parameters<typeof makeWorld>[0] = {}): Promise<World> {
  const w = makeWorld(opts);
  await startPage(w.doc as never, w.form as never, w.fetchFn, { protocol: 'http:' }, envOf(w));
  return w;
}

async function submit(w: World, postcode = POSTCODE): Promise<void> {
  w.postcode.value = postcode;
  const { results } = w.form.fire('submit');
  await Promise.all(results);
  await settle();
  w.drain();
}

afterEach(() => vi.unstubAllGlobals());

describe('the Page_Dom_Functions', () => {
  it('Req 16.3, 16.12: `loadAllFiles`, `buildPageState`, `answerFor` and `render` keep their names and inputs, and `answerFor` still takes the two boxes\' text', () => {
    expect(loadAllFiles.length).toBe(1); // (fetchFn)
    expect(buildPageState.length).toBe(2); // (files, tripsText?)
    expect(answerFor.length).toBe(3); // (state, postcodeText, reachRaw)
    expect(render.length).toBe(4); // (doc, root, vm, trips?)
    const state = buildPageState(new Map<string, string | Error>(madeUpFiles(2)));
    const vm = answerFor(state, POSTCODE, '10');
    expect(vm.kind).toBe('listed');
    expect(answerFor(state, '8900', '10').kind).toBe('rejected');
    expect(answerFor(state, POSTCODE, 'abc').kind).toBe('rejected');
  });

  it('Req 16.3: `wireSubmit` and `startPage` still wire one submit listener each, and the plain form still works with no environment', async () => {
    const w = makeWorld({ streets: false, buildings: false });
    const state = buildPageState(new Map<string, string | Error>(madeUpFiles(2)));
    wireSubmit(w.doc as never, w.form as never, state);
    expect(w.form.listeners.filter((l) => l.type === 'submit')).toHaveLength(1);
    await submit(w);
    expect(byTag(w.answer, 'li').filter((li) => li.className === 'account')).toHaveLength(2);
    expect(w.requests).toEqual([]);
  });
});

describe('the order of the writing and the files of the picture', () => {
  it('Req 8.1, 8.4, 8.6, 18.14: the list, the trip, what each bank\'s page says and the sheet are written before the street and building files are read, and those files are read after a postcode is submitted', async () => {
    const w = await started();
    // Before a postcode is submitted: the nine files and the Trips_File, and no street, building or font file.
    const before = w.requests.map((r) => r.url);
    expect(before.sort()).toEqual([...FILE_ORDER, 'data/derived/trips.json'].sort());
    for (const url of before) expect(url).not.toMatch(/streets|buildings|fonts/);
    await submit(w);
    const after = w.requests.slice(before.length);
    expect(after.map((r) => r.url).sort()).toEqual([`data/buildings/buildings-${POSTCODE}.json`, `data/streets/streets-${POSTCODE}.json`]);
    for (const r of after) {
      // Every address is relative to the page, so no request leaves the page's own origin.
      expect(r.url).not.toMatch(/^([a-z][a-z0-9+.-]*:|\/)/i);
      // At the moment of the request the answer was already on the page: list, trip, terms, sheet.
      expect(r.atAnswer).toContain('Account 1');
      expect(r.atAnswer).toContain('Day and time: 2031-03-04 09:15');
      expect(r.atAnswer).toContain(NOT_ENDORSED);
      expect(r.atAnswer).toContain('read on 2026-11-01');
    }
    // The picture is drawn after them: the city, in the scene.
    expect(byClass(w.scene, 'scene-svg')[0]!.svgMarkup.length).toBeGreaterThan(0);
    expect(w.scene.getAttribute('data-picture')).toBe('city');
  });

  it('Req 18.14: a postcode with no street or building file asks for none, and is answered all the same', async () => {
    const w = await started({ streets: false, buildings: false });
    const before = w.requests.length;
    await submit(w, '89001'); // not a place with data: the Answer says so
    expect(w.requests.length).toBe(before);
    await submit(w, POSTCODE);
    // 89169 has files in the repository; the made-up server refuses them: the answer is there, and the scene is bare.
    expect(byTag(w.answer, 'li').filter((li) => li.className === 'account')).toHaveLength(3);
    expect(w.scene.getAttribute('data-picture')).toBe('none');
  });

  it('Req 7.8: with the building file refused, the made-up page holds every text that it holds with it, on the flat map', async () => {
    const withIt = await started();
    await submit(withIt);
    const without = await started({ buildings: false });
    await submit(without);
    expect(withIt.scene.getAttribute('data-picture')).toBe('city');
    expect(without.scene.getAttribute('data-picture')).toBe('flat');
    expect(without.answer.textContent).toBe(withIt.answer.textContent);
    expect(byClass(without.scene, 'badge').length).toBeGreaterThan(0);
    expect(byClass(without.scene, 'scene-credit')[0]!.textContent).toBe('\u00a9 OpenStreetMap contributors');
  });

  it('Req 7.5, 7.9, 26.11, 26.12: with no street file the panels carry the whole answer and the scene has no marks, no View_Buttons and no credit', async () => {
    const w = await started({ streets: false, buildings: false });
    await submit(w);
    expect(byClass(w.answer, 'headline')).toHaveLength(1);
    expect(byTag(w.answer, 'li').filter((li) => li.className === 'account')).toHaveLength(3);
    expect(w.answer.textContent).toContain(NOT_ENDORSED);
    expect(byClass(w.scene, 'overlay')).toEqual([]);
    expect(byClass(w.scene, 'scene-credit')[0]!.textContent).toBe('');
    expect(w.controls.children).toEqual([]);
    // With the street file, the View_Buttons stand.
    const withFiles = await started();
    await submit(withFiles);
    expect(byClass(withFiles.controls, 'view-button').map((b) => b.textContent)).toEqual(['This trip', 'Wider area']);
  });

  it('Req 2.4, 2.13: after the load the Reach_Box holds the Trips_Record\'s reach, 7 and not 10', async () => {
    const w = await started();
    expect(w.reach.value).toBe('7');
    const without = await started({ trips: false });
    expect(without.reach.value).toBe('10'); // no Trips_Record: the box keeps its first text
  });
});

describe('what the screen writes', () => {
  it('Req 17.1, 17.3, 17.4, 17.5, 17.9: the print stylesheet is in the one `<style>` element; a sheet of one row and of five carries the Agency_Credit, the Day_And_Time, the source dates and the not-endorsed sentence once', async () => {
    const html = readFileSync('index.html', 'utf8');
    const styles = html.match(/<style\b[\s\S]*?<\/style>/gi) ?? [];
    expect(styles).toHaveLength(1);
    expect(styles[0]).toContain('@media print');
    for (const n of [1, 5]) {
      const w = await started({ rows: n, streets: false, buildings: false });
      await submit(w);
      const text = w.answer.textContent;
      expect(text.split(NOT_ENDORSED).length - 1, `${n} rows`).toBe(1);
      expect(text.split(AGENCY_NAME).length - 1).toBe(1);
      expect(text.split('Day and time: 2031-03-04 09:15').length - 1).toBe(1);
      for (const d of ['2026-11-01', '2026-11-02', '2026-11-03']) expect(text).toContain(d);
      expect(byTag(w.answer, 'a')).toHaveLength(1);
      // Every row's cells, once.
      const rows = byTag(w.answer, 'li').filter((li) => li.className === 'account');
      expect(rows).toHaveLength(n);
      rows.forEach((li, i) => {
        expect(li.textContent.split(`Account ${i + 1}`).length - 1).toBeGreaterThanOrEqual(1);
        expect(li.textContent).toContain('2026-01-0' + (i + 1)); // the date the bank's page was read
      });
    }
  });

  it('Req 24.4, 24.5, 15.8: with the Closed_Input absent there is no Strip, no cross, no Closed_List and no Closed_Count_Sentence', async () => {
    const w = await started();
    await submit(w);
    expect(byClass(w.answer, 'strip')).toEqual([]);
    expect(byClass(w.answer, 'closed-list')).toEqual([]);
    expect(allElements(w.answer).filter((e) => ['s', 'del', 'strike'].includes(e.tagName))).toEqual([]);
    expect(w.answer.textContent).not.toMatch(/Pick a year|are in this picture|have closed within/);
    expect(byClass(w.scene, 'closed-flag')).toEqual([]);
    const svg = byClass(w.scene, 'scene-svg')[0]!.svgMarkup.join('');
    expect(svg).not.toContain('closed');
  });

  it('Req 2.8, 8.2: a press of a control changes the panels at once, and the Headline moves with the way and the limit', async () => {
    const w = makeWorld();
    let send: ((a: ScreenAction) => void) | null = null;
    await startPage(w.doc as never, w.form as never, w.fetchFn, { protocol: 'http:' }, { ...envOf(w), bindDispatch: (d) => void (send = d) });
    await submit(w);
    const headline = () => byClass(w.answer, 'headline')[0]!.textContent;
    // The trips are 600, 660 and 720 seconds by bus, and 3000 seconds on foot.
    expect(headline()).toBe('3 low-cost accounts at branches you can reach in 30 minutes');
    send!({ type: 'set-way', way: 'foot' });
    expect(headline()).toBe('No low-cost account at a branch you can reach in 30 minutes'); // at once, with no frame run
    send!({ type: 'set-limit', minutes: 45 });
    expect(headline()).toBe('No low-cost account at a branch you can reach in 45 minutes'); // 3000 s is 50 minutes: still over
    send!({ type: 'set-way', way: 'bus' });
    send!({ type: 'set-limit', minutes: 15 });
    expect(headline()).toBe('3 low-cost accounts at branches you can reach in 15 minutes');
    // A press on a row opens it and leaves the Headline's number as it was.
    byClass(w.answer, 'row')[2]!.fire('click');
    expect(byTag(w.answer, 'li').filter((li) => li.className === 'account').map((li) => li.getAttribute('data-open'))).toEqual(['false', 'false', 'true']);
    expect(headline()).toBe('3 low-cost accounts at branches you can reach in 15 minutes');
  });
});

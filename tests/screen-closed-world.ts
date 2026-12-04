// A made-up page with closings, for the property tests of the closed list (not a test). Made-up files only.
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import { startPage } from '../src/page/dom.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { buildingArea, streetArea } from './picture-city-generators.js';
import { ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

export const POSTCODE = '89169';
const LAT = 36.0;
const LON = -115.0;
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

export interface MadeUpClosing {
  cert: 70001 | 70002;
  uninum: number;
  date: string; // YYYY-MM-DD
  addr: string;
  near: boolean; // within reach of the postcode, or about fifty kilometres away
}

export function madeUpFiles(closings: MadeUpClosing[] | null): Map<string, string> {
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
  if (closings !== null) {
    map.set(
      f[9] as string,
      JSON.stringify(
        closings.map((c, i) => ({
          CHANGECODE: 721, CERT: c.cert, INSTNAME: `Test Bank ${c.cert - 70000} N.A.`, TRANSNUM: i + 1, UNINUM: c.uninum, EFFDATE: `${c.date}T00:00:00`,
          OFF_PADDR: c.addr, OFF_PCITY: 'Testville', OFF_PZIP5: POSTCODE,
          OFF_LATITUDE: LAT + (c.near ? 0.0004 * (i + 1) : 0.5), OFF_LONGITUDE: LON + (c.near ? 0.0003 * i : 0.5),
        })),
      ),
    );
    map.set(f[10] as string, JSON.stringify({ requestedAt: '2026-11-04' }));
  }
  return map;
}

export interface ClosedWorld {
  answer: ScreenElement;
  scene: ScreenElement;
  controls: ScreenElement;
  drain(): void;
}

export async function openWorld(closings: MadeUpClosing[] | null, opts: { buildings: boolean }): Promise<ClosedWorld> {
  const served = madeUpFiles(closings);
  served.set('data/derived/trips.json', writeTripsFileText({ serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null }, []));
  served.set(`data/streets/streets-${POSTCODE}.json`, JSON.stringify({ format: 1, area: streetArea() }));
  if (opts.buildings) served.set(`data/buildings/buildings-${POSTCODE}.json`, JSON.stringify({ format: 1, area: buildingArea() }));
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
  const drain = (): void => {
    for (let i = 0; i < 20 && frames.length > 0; i++) frames.splice(0).forEach((cb) => cb());
  };
  await startPage(doc as never, form as never, fetchFn, { protocol: 'http:' }, { win: { open: () => null }, clock: () => 0, requestFrame: (cb) => void frames.push(cb) });
  postcode.value = POSTCODE;
  await Promise.all(form.fire('submit').results);
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
  drain();
  return { answer, scene, controls, drain };
}

// Feature: designed-screen, Property 7 (page half): The fallback shows the whole answer.
// Validates: Requirements 7.8, 8.5, 8.7.
// For any made-up answer, state and picture mode, the made-up page rendered with the building file taken away holds every text
// of the page rendered with it, and so do the pages with no street file and with none of either. At least 1,000 cases.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { startPage } from '../src/page/dom.js';
import { FILE_ORDER } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';
import type { ScreenAction } from '../src/page/screen-state.js';
import type { TripView } from '../src/page/trips.js';
import { writeTripsFileText } from '../src/timetable/trips-file.js';
import { buildingArea, streetArea } from './picture-city-generators.js';
import { byClass, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

const POSTCODE = '89169';
const LAT = 36.0;
const LON = -115.0;
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

function madeUpFiles(n: number, unread: boolean[]): Map<string, string> {
  const accountLines: string[] = [];
  const register: object[] = [];
  const offices: object[] = [];
  for (let i = 1; i <= n; i++) {
    const address = `https://www.testbank${i}.example/checking`;
    const dateRead = unread[i - 1] ? '' : `2026-01-0${i}`; // a blank date read makes an Unread_Row
    accountLines.push(`${i},Test Bank ${i},,Account ${i},${address},$${i},,,,,,${dateRead}`);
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
const tripOf = (seconds: number, ride: boolean): TripView => ({
  legs: ride
    ? [
        { kind: 'walk', startIso: '09:15:00', endIso: '09:20:00' },
        {
          kind: 'ride', boardingStopName: 'Stop A', alightingStopName: 'Stop B', boardingPosition: POS, alightingPosition: { lat: LAT + 0.004, lon: LON },
          departureIso: '09:30:00', arrivalIso: '09:52:00', routeLabel: '9', headsign: null,
        },
      ]
    : [{ kind: 'walk', startIso: '09:15:00', endIso: '10:00:00' }],
  tripMinutes: seconds,
  firstDeparture: ride ? '09:30:00' : null,
});

interface Case {
  n: number;
  unread: boolean[];
  withTrips: boolean;
  seconds: number[];
  rides: boolean[];
  actions: ScreenAction[];
}

const actionArb: fc.Arbitrary<ScreenAction> = fc.oneof(
  fc.record({ type: fc.constant('set-way' as const), way: fc.constantFrom('foot' as const, 'bus' as const) }),
  fc.record({ type: fc.constant('set-limit' as const), minutes: fc.constantFrom(15 as const, 30 as const, 45 as const) }),
  fc.record({ type: fc.constant('open-row' as const), rowKey: fc.integer({ min: 1, max: 6 }) }),
  fc.record({ type: fc.constant('badge-pressed' as const), rowKey: fc.integer({ min: 1, max: 6 }) }),
  fc.record({ type: fc.constant('set-view' as const), view: fc.constantFrom('this-trip' as const, 'wider-area' as const) }),
  fc.record({ type: fc.constant('pick-year' as const), year: fc.oneof(fc.constant('all' as const), fc.integer({ min: 2019, max: 2026 })) }),
);

const caseArb: fc.Arbitrary<Case> = fc.integer({ min: 1, max: 5 }).chain((n) =>
  fc.record({
    n: fc.constant(n),
    unread: fc.array(fc.boolean(), { minLength: n, maxLength: n }),
    withTrips: fc.boolean(),
    seconds: fc.array(fc.oneof(fc.constantFrom(899, 900, 901, 1799, 1800, 1801, 2700, 2701), fc.integer({ min: 60, max: 4000 })), { minLength: n, maxLength: n }),
    rides: fc.array(fc.boolean(), { minLength: n, maxLength: n }),
    actions: fc.array(actionArb, { maxLength: 6 }),
  }),
);

type Mode = { streets: boolean; buildings: boolean };

// Microtasks only: the made-up fetch answers at once, so a few turns of the queue finish every step.
async function turns(count = 60): Promise<void> {
  for (let i = 0; i < count; i++) await Promise.resolve();
}

async function pageText(c: Case, mode: Mode): Promise<{ text: string; picture: string }> {
  const files = madeUpFiles(c.n, c.unread);
  if (c.withTrips) {
    const entries = Array.from({ length: c.n }, (_, i) => ({ postcode: POSTCODE, cert: 70001 + i, trip: tripOf(c.seconds[i] as number, c.rides[i] as boolean), walkingJourney: tripOf(((c.seconds[i] as number) * 2) % 5000 + 60, false) }));
    files.set('data/derived/trips.json', writeTripsFileText({ serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null }, entries));
  }
  if (mode.streets) files.set(`data/streets/streets-${POSTCODE}.json`, JSON.stringify({ format: 1, area: streetArea() }));
  if (mode.buildings) files.set(`data/buildings/buildings-${POSTCODE}.json`, JSON.stringify({ format: 1, area: buildingArea() }));
  const doc = new ScreenDocument();
  const form = doc.createElement('form');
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
    const text = files.get(String(input));
    return text === undefined ? { ok: false, status: 404, text: async () => '' } : { ok: true, status: 200, text: async () => text };
  }) as unknown as typeof fetch;
  const frames: Array<() => void> = [];
  let send: ((a: ScreenAction) => void) | null = null;
  const state = startPage(doc as never, form as never, fetchFn, { protocol: 'http:' }, {
    win: { open: () => null },
    clock: () => 0,
    requestFrame: (cb) => void frames.push(cb),
    bindDispatch: (d) => void (send = d),
  });
  await state;
  postcode.value = POSTCODE;
  const { results } = form.fire('submit');
  await Promise.all(results);
  await turns();
  for (const a of c.actions) send!(a);
  await turns();
  for (let i = 0; i < 20 && frames.length > 0; i++) frames.splice(0).forEach((cb) => cb());
  return { text: answer.textContent, picture: scene.getAttribute('data-picture') ?? '' };
}

describe('Property 7 (page half): the fallback shows the whole answer', () => {
  it('Req 7.8, 8.5, 8.7: the page with the building file taken away, with no street file and with neither holds every text of the page with both', async () => {
    let flats = 0;
    let cities = 0;
    let none = 0;
    await fc.assert(
      fc.asyncProperty(caseArb, async (c) => {
        const full = await pageText(c, { streets: true, buildings: true });
        const noBuildings = await pageText(c, { streets: true, buildings: false });
        const noStreets = await pageText(c, { streets: false, buildings: true });
        const neither = await pageText(c, { streets: false, buildings: false });
        expect(full.picture).toBe('city');
        expect(noBuildings.picture).toBe('flat');
        expect(noStreets.picture).toBe('none');
        expect(neither.picture).toBe('none');
        cities += 1;
        flats += 1;
        none += 2;
        expect(noBuildings.text).toBe(full.text);
        expect(noStreets.text).toBe(full.text);
        expect(neither.text).toBe(full.text);
        expect(full.text.length).toBeGreaterThan(0);
      }),
      { numRuns: 1000 },
    );
    expect(cities).toBeGreaterThanOrEqual(1000);
    expect(flats + none).toBeGreaterThan(0);
  }, 300000);
});

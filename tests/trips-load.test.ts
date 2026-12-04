// Task 11.3 (spec: bus-reach). The load of the Trips_File by the Page. A made-up fetch function and the made-up
// document of tests/page-fake-dom.ts only: no network, no file of data/derived/, no browser.
import { describe, expect, it } from 'vitest';
import { loadTripsFile, render, startPage, tripsSectionFor, type PageState } from '../src/page/dom.js';
import { FILE_ORDER } from '../src/page/loading.js';
import { readTripsFile } from '../src/page/trips.js';
import { buildTripsSection, buildViewModel, TRIP_ABSENT_TEXT } from '../src/page/view-model.js';
import { domAnchorFindings } from './page-agency-link.js';
import { makeListed, makeListedAnswer, makeRow } from './page-generators.js';
import { allElements, countOccurrences, makePage } from './page-fake-dom.js';

const TRIPS_PATH = 'data/derived/trips.json';

type Reply = string | 'refuse' | number;

// A made-up fetch: `replies` maps a request path to its text, to 'refuse' (the promise rejects) or to a status.
function makeFetch(replies: Record<string, Reply>): { fetchFn: typeof fetch; requests: string[] } {
  const requests: string[] = [];
  const fetchFn = (async (input: unknown): Promise<unknown> => {
    const url = String(input);
    requests.push(url);
    const reply = replies[url];
    if (reply === 'refuse') throw new Error('made-up refusal');
    if (typeof reply === 'number') return { ok: false, status: reply, text: async () => '' };
    if (reply === undefined) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => reply };
  }) as unknown as typeof fetch;
  return { fetchFn, requests };
}

const rows = [makeRow(1), makeRow(2)];
const listedVm = buildViewModel(
  makeListedAnswer(rows.map((r, i) => makeListed(r, 1.5 + i))),
  rows,
  'made-up rule text',
  'made-up postcode message',
  'made-up reach message',
);

// The Page's own steps for one Trips_File answer: load, read, build the section, render the Answer beside it.
async function renderWith(fetchFn: typeof fetch): Promise<{ text: string; baseText: string; anchors: number; findings: string[] }> {
  const loaded = await loadTripsFile(fetchFn);
  const section = buildTripsSection(readTripsFile(loaded), '89169', [], new Map(), 'bus', 30);
  const withTrips = makePage();
  render(withTrips.doc as never, withTrips.root as never, listedVm, section);
  const plain = makePage();
  render(plain.doc as never, plain.root as never, listedVm);
  return {
    text: withTrips.root.textContent,
    baseText: plain.root.textContent,
    anchors: allElements(withTrips.root).filter((e) => e.tagName === 'a').length,
    findings: domAnchorFindings(withTrips.root, { holdsTrip: false }) as string[],
  };
}

function expectAbsentOnly(r: { text: string; baseText: string; anchors: number; findings: string[] }): void {
  expect(countOccurrences(r.text, TRIP_ABSENT_TEXT)).toBe(1);
  // The rest of the Answer is what plain-screen gives it: removing the sentence leaves it unchanged.
  expect(r.text.replace(TRIP_ABSENT_TEXT, '')).toBe(r.baseText);
  expect(r.anchors).toBe(0);
  expect(r.findings).toEqual([]);
  expect(r.text).not.toMatch(/First departure|No bus is faster/i);
}

describe('the Trips_File load', () => {
  it('bus-reach Req 7.14: `loadTripsFile` asks for `data/derived/trips.json` as a relative path of the Page\'s own origin and for no GTFS file', async () => {
    const { fetchFn, requests } = makeFetch({ [TRIPS_PATH]: '{}' });
    const result = await loadTripsFile(fetchFn);
    expect(result).toBe('{}');
    expect(requests).toEqual([TRIPS_PATH]);
    for (const url of requests) {
      expect(url.startsWith('/')).toBe(false);
      expect(url).not.toMatch(/^[a-z][a-z0-9+.-]*:/i);
      expect(url).not.toMatch(/gtfs|timetable|\.zip|stop_times|stops\.txt|routes\.txt|calendar/i);
    }
  });

  it('bus-reach Req 8.1, 8.2, 8.3, 8.5: a loader that refuses and one that answers an empty file give the Trip_Absent_Text, no Trip, no anchor, and the rest of the Answer as `plain-screen` gives it', async () => {
    const refusing = makeFetch({ [TRIPS_PATH]: 'refuse' });
    expect(await loadTripsFile(refusing.fetchFn)).toBeInstanceOf(Error);
    expectAbsentOnly(await renderWith(refusing.fetchFn));

    const status = makeFetch({ [TRIPS_PATH]: 404 });
    expect(await loadTripsFile(status.fetchFn)).toBeInstanceOf(Error);
    expectAbsentOnly(await renderWith(status.fetchFn));

    const empty = makeFetch({ [TRIPS_PATH]: '' });
    expect(await loadTripsFile(empty.fetchFn)).toBe('');
    expectAbsentOnly(await renderWith(empty.fetchFn));
  });

  it('bus-reach Req 8.1, 8.6, 13.10: each unusable shape (not JSON, no Trips_Record, no Service_Day, no Start_Time, no Reach) gives the same', async () => {
    const trips = [{ postcode: '89169', cert: 1, trip: { legs: [], tripMinutes: 60, firstDeparture: null }, walkingJourney: { legs: [], tripMinutes: 60, firstDeparture: null } }];
    const shapes: Record<string, string> = {
      'not JSON': 'this is not json',
      'no Trips_Record': JSON.stringify({ trips }),
      'no Service_Day': JSON.stringify({ record: { startTime: '10:00', reachKm: 10, feedVersion: null }, trips }),
      'no Start_Time': JSON.stringify({ record: { serviceDay: '2026-11-24', reachKm: 10, feedVersion: null }, trips }),
      'no Reach': JSON.stringify({ record: { serviceDay: '2026-11-24', startTime: '10:00', feedVersion: null }, trips }),
    };
    for (const [name, text] of Object.entries(shapes)) {
      const { fetchFn } = makeFetch({ [TRIPS_PATH]: text });
      const r = await renderWith(fetchFn);
      expect(countOccurrences(r.text, TRIP_ABSENT_TEXT), name).toBe(1);
      expectAbsentOnly(r);
    }
  });

  it('bus-reach Req 8.1: a statement outcome with no usable trips file shows the Trip_Absent_Text once', () => {
    const statementVm = {
      kind: 'statement',
      statement: 'made-up statement',
      sourceDates: listedVm.kind === 'listed' ? listedVm.sourceDates : undefined,
      showDisclaimer: false,
    } as never;
    const state = { ok: true, tripsRead: { ok: false } } as unknown as PageState;
    const boxes = { postcodeText: '89169', reachRaw: '10', mode: 'bus' as const, chosenMinutes: 30 };
    const section = tripsSectionFor(state, statementVm, boxes);
    const page = makePage();
    render(page.doc as never, page.root as never, statementVm, section);
    expect(countOccurrences(page.root.textContent, TRIP_ABSENT_TEXT)).toBe(1);
    expect(page.root.textContent).toContain('made-up statement');
  });

  it('bus-reach Req 8.1: a file load that fails does not change the nine files\' load order or its messages', async () => {
    const form = { addEventListener: () => undefined } as unknown as HTMLFormElement;
    const loc = { protocol: 'http:' };

    const failing = makeFetch({ [TRIPS_PATH]: 'refuse' });
    const failingPage = makePage();
    const failingState = await startPage(failingPage.doc as never, form, failing.fetchFn, loc);

    const answering = makeFetch({ [TRIPS_PATH]: '{}' });
    const answeringPage = makePage();
    const answeringState = await startPage(answeringPage.doc as never, form, answering.fetchFn, loc);

    for (const requests of [failing.requests, answering.requests]) {
      expect(requests.filter((u) => u !== TRIPS_PATH)).toEqual([...FILE_ORDER]);
      expect(requests.filter((u) => u === TRIPS_PATH)).toHaveLength(1);
    }
    expect(failingState).toEqual(answeringState);
    expect(failingState.ok).toBe(false);
    if (!failingState.ok) expect(failingState.message).toContain(FILE_ORDER[0] as string);
  });
});

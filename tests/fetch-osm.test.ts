import { describe, expect, it } from 'vitest';
import {
  BOX_MARGIN_M,
  BOX_SIZE_M,
  CLIENT_NAME,
  OVERPASS_URL,
  boxE5,
  boxFor,
  buildQuery,
  classOfStreet,
  fetchOne,
  heightOfTags,
  parseAnswer as parseAnswerUntyped,
  quantise,
  requestHeaders,
} from '../scripts/osm-fetch.mjs';
import { parseBuildingFile, parseOsmNote, parseStreetFile } from '../src/picture/files.js';

const parseAnswer = parseAnswerUntyped as (kind: string, answer: unknown, ctx: unknown) => { area: any; received: number };

// Made-up service answers and a made-up `fetchFn` only. No network, no run of any script's `main`.

const CENTRE = { lat: 36.1, lon: -115.2 };
const ORIGIN = { originE5: -11520000, originN5: 3610000 };
const BOX = { west: -11523000, south: 3607000, east: -11517000, north: 3613000 };

const geom = (pairs: Array<[number, number]>) => pairs.map(([lat, lon]) => ({ lat, lon }));
const way = (tags: Record<string, string>, pairs: Array<[number, number]>) => ({ type: 'way', id: 1, tags, geometry: geom(pairs) });
const NOW = new Date('2026-12-05T10:15:00.000Z');

const okFetch = (answer: unknown) => async () => ({ status: 200, statusText: 'OK', json: async () => answer });

describe('classes of street', () => {
  it('Req 18.4: `classOfStreet` gives class 1 for `motorway`, `trunk`, `primary`, 2 for `secondary`, `tertiary`, 3 for `residential`, `unclassified`, `living_street`, and nothing for any other value', () => {
    for (const h of ['motorway', 'trunk', 'primary']) expect(classOfStreet(h)).toBe(1);
    for (const h of ['secondary', 'tertiary']) expect(classOfStreet(h)).toBe(2);
    for (const h of ['residential', 'unclassified', 'living_street']) expect(classOfStreet(h)).toBe(3);
    for (const h of ['service', 'footway', 'track', 'motorway_link', 'primary_link', '', undefined, null]) expect(classOfStreet(h as never)).toBeNull();
  });

  it('Req 18.4: a name is kept for class 1 only', () => {
    const answer = {
      elements: [
        way({ highway: 'primary', name: 'Made Up Avenue' }, [[36.1, -115.2], [36.101, -115.2]]),
        way({ highway: 'secondary', name: 'Second Street' }, [[36.1, -115.2], [36.102, -115.2]]),
        way({ highway: 'residential', name: 'Third Street' }, [[36.1, -115.2], [36.103, -115.2]]),
        way({ highway: 'service', name: 'Service Road' }, [[36.1, -115.2], [36.104, -115.2]]),
      ],
    };
    const { area } = parseAnswer('streets', answer, { postcode: '89169', centre: CENTRE, boxE5: BOX });
    expect(area.streets.map((s: { c: number }) => s.c)).toEqual([1, 2, 3]);
    expect(area.streets[0].n).toBe('Made Up Avenue');
    expect('n' in area.streets[1]).toBe(false);
    expect('n' in area.streets[2]).toBe(false);
    // the file parses
    const text = JSON.stringify({ format: 1, area });
    expect(parseStreetFile(text, 'streets-89169.json').area.streets).toHaveLength(3);
  });
});

describe('parks', () => {
  it('Req 18.5: only ways with `leisure=park` are kept as parks, and no relation', () => {
    const ring: Array<[number, number]> = [[36.1, -115.2], [36.1, -115.199], [36.101, -115.199], [36.101, -115.2], [36.1, -115.2]];
    const answer = {
      elements: [
        way({ leisure: 'park' }, ring),
        way({ leisure: 'garden' }, ring),
        way({ landuse: 'grass' }, ring),
        { type: 'relation', id: 9, tags: { leisure: 'park' }, members: [] },
        way({ highway: 'residential' }, [[36.1, -115.2], [36.101, -115.2]]),
      ],
    };
    const { area } = parseAnswer('streets', answer, { postcode: '89169', centre: CENTRE, boxE5: BOX });
    expect(area.parks).toHaveLength(1);
    expect(area.streets).toHaveLength(1);
  });
});

describe('quantising, heights and short outlines', () => {
  it('Req 18.6: coordinates are whole numbers from an origin, longitude and latitude times 100,000', () => {
    expect(quantise(36.1, -115.2, ORIGIN.originE5, ORIGIN.originN5)).toEqual({ x: 0, y: 0 });
    expect(quantise(36.10003, -115.20007, ORIGIN.originE5, ORIGIN.originN5)).toEqual({ x: -7, y: 3 });
  });

  it('Req 18.6: the height is the height tag, else the levels tag times 3.2 m, else none', () => {
    expect(heightOfTags({ height: '12' })).toBe(12);
    expect(heightOfTags({ height: '12.5 m' })).toBe(12.5);
    expect(heightOfTags({ 'building:levels': '4' })).toBe(12.8);
    expect(heightOfTags({ height: '9', 'building:levels': '4' })).toBe(9);
    expect(heightOfTags({})).toBeNull();
    expect(heightOfTags({ height: 'tall' })).toBeNull();
  });

  it('Req 18.6: an outline or park under four points and a street under two are left out', () => {
    const three: Array<[number, number]> = [[36.1, -115.2], [36.1, -115.199], [36.101, -115.199]];
    const four: Array<[number, number]> = [...three, [36.1, -115.2]];
    const streets = parseAnswer('streets', {
      elements: [
        way({ highway: 'residential' }, [[36.1, -115.2]]),
        way({ highway: 'residential' }, [[36.1, -115.2], [36.1, -115.199]]),
        way({ leisure: 'park' }, three),
        way({ leisure: 'park' }, four),
      ],
    }, { postcode: '89169', centre: CENTRE, boxE5: BOX });
    expect(streets.area.streets).toHaveLength(1);
    expect(streets.area.parks).toHaveLength(1);
    const buildings = parseAnswer('buildings', {
      elements: [way({ building: 'yes' }, three), way({ building: 'house', height: '6' }, four), way({ building: 'no' }, four), way({}, four)],
    }, { postcode: '89169', centre: CENTRE, boxE5: BOX });
    expect(buildings.area.buildings).toHaveLength(1);
    expect(buildings.area.buildings[0]).toMatchObject({ k: 'house', h: 6 });
    expect(parseBuildingFile(JSON.stringify({ format: 1, area: buildings.area }), 'b.json').area.buildings).toHaveLength(1);
  });

  it('Req 18.6: an answer in a shape the script does not know throws', () => {
    for (const bad of [null, {}, { elements: 'no' }, { elements: [null] }, { elements: [{ type: 'way', tags: { highway: 'primary' } }] }, { elements: [{ type: 'way', tags: { highway: 'primary' }, geometry: [{ lat: 'x', lon: 1 }] }] }]) {
      expect(() => parseAnswer('streets', bad, { postcode: '89169', centre: CENTRE, boxE5: BOX })).toThrowError(/shape/);
    }
  });
});

describe('the box', () => {
  it('Req 18.7: `boxFor` is centred on the postcode’s centre at the named size when no point reaches out', () => {
    const b = boxFor(CENTRE, 'streets', []);
    const dLat = BOX_SIZE_M.streets / 2 / 110950;
    expect(b.north - CENTRE.lat).toBeCloseTo(dLat, 9);
    expect(CENTRE.lat - b.south).toBeCloseTo(dLat, 9);
    expect(b.east - CENTRE.lon).toBeCloseTo(CENTRE.lon - b.west, 9);
    const dLon = BOX_SIZE_M.streets / 2 / (111320 * Math.cos((CENTRE.lat * Math.PI) / 180));
    expect(b.east - CENTRE.lon).toBeCloseTo(dLon, 9);
    expect(BOX_SIZE_M.streets).toBeGreaterThan(BOX_SIZE_M.buildings);
  });

  it('Req 18.7: `boxFor` grows to hold every branch and stop plus the named margin', () => {
    const far = { lat: CENTRE.lat + 6000 / 110950, lon: CENTRE.lon };
    const west = { lat: CENTRE.lat, lon: CENTRE.lon - 5000 / (111320 * Math.cos((CENTRE.lat * Math.PI) / 180)) };
    const b = boxFor(CENTRE, 'buildings', [far, west]);
    expect(b.north).toBeCloseTo(far.lat + BOX_MARGIN_M / 110950, 9);
    expect(b.west).toBeCloseTo(west.lon - BOX_MARGIN_M / (111320 * Math.cos((CENTRE.lat * Math.PI) / 180)), 9);
    // the other sides keep the base size
    expect(CENTRE.lat - b.south).toBeCloseTo(BOX_SIZE_M.buildings / 2 / 110950, 9);
  });

  it('Req 18.7, 18.11, 26.10, 26.12: the note records the box asked for, the margin, the one address and the date asked', async () => {
    const answer = { elements: [way({ building: 'yes' }, [[36.1, -115.2], [36.1, -115.199], [36.101, -115.199], [36.1, -115.2]])] };
    const result = await fetchOne(okFetch(answer) as never, { kind: 'buildings', postcode: '89169', centre: CENTRE, points: [{ lat: 36.2, lon: -115.2 }], now: NOW });
    const note = parseOsmNote(result.note, 'buildings-89169.note.json');
    expect(note.addressAsked).toBe(OVERPASS_URL);
    expect(note.requestsMade).toBe(1);
    expect(note.requestedAt).toBe('2026-12-05T10:15:00.000Z');
    expect(note.recordsReceived).toBe(1);
    expect(JSON.parse(result.note).marginM).toBe(BOX_MARGIN_M);
    // the box holds the far point with its margin
    expect(note.box.north / 1e5).toBeGreaterThanOrEqual(36.2 + BOX_MARGIN_M / 110950 - 1e-5);
    const expected = boxE5(boxFor(CENTRE, 'buildings', [{ lat: 36.2, lon: -115.2 }]));
    expect(note.box).toEqual(expected);
  });
});

describe('the request', () => {
  it('Req 18.9: `buildQuery` and the request headers carry the project’s script name and a version and no e-mail address', async () => {
    expect(CLIENT_NAME).toMatch(/^night-teller-fetch\/\d+$/);
    expect(requestHeaders()['User-Agent']).toBe(CLIENT_NAME);
    const box = { west: -11520000, south: 3610000, east: -11510000, north: 3620000 };
    const streets = buildQuery('streets', box);
    expect(streets).toContain('(36.10000,-115.20000,36.20000,-115.10000)');
    expect(streets).toContain('"leisure"="park"');
    expect(streets).toContain('motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street');
    expect(buildQuery('buildings', box)).toContain('way["building"](36.10000,-115.20000,36.20000,-115.10000)');
    const seen: Array<{ url: string; init: { method: string; headers: Record<string, string>; body: string } }> = [];
    const spy = async (url: string, init: never) => {
      seen.push({ url, init });
      return { status: 200, json: async () => ({ elements: [way({ highway: 'primary' }, [[36.1, -115.2], [36.101, -115.2]])] }) };
    };
    await fetchOne(spy as never, { kind: 'streets', postcode: '89169', centre: CENTRE, points: [], now: NOW });
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe(OVERPASS_URL);
    expect(seen[0].init.method).toBe('POST');
    expect(JSON.stringify(seen[0])).not.toMatch(/[^\s"@]+@[^\s"@]+/);
  });
});

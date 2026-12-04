import { describe, expect, it } from 'vitest';
import { areaFor, cityPossible, parseBuildingFile, parseOsmNote, parseStreetFile } from '../src/picture/files.js';

// Made-up file text only (designed-screen Requirement 18, criteria 2 and 11; Requirements 7 and 11).

const BOX = { west: -500, south: -500, east: 500, north: 500 };

function streetText(patch: (f: any) => void = () => {}): string {
  const f: any = {
    format: 1,
    area: {
      postcode: '89169',
      originE5: -11514000,
      originN5: 3612000,
      boxE5: BOX,
      streets: [
        { c: 1, n: 'Made Up Avenue', p: [0, 0, 10, 10] },
        { c: 3, p: [0, 0, 5, 5, 9, 9] },
      ],
      parks: [{ p: [0, 0, 10, 0, 10, 10, 0, 10] }],
    },
  };
  patch(f);
  return JSON.stringify(f);
}

function buildingText(patch: (f: any) => void = () => {}): string {
  const f: any = {
    format: 1,
    area: {
      postcode: '89169',
      originE5: -11514000,
      originN5: 3612000,
      boxE5: BOX,
      buildings: [{ k: 'yes', h: null, p: [0, 0, 10, 0, 10, 10, 0, 10] }],
    },
  };
  patch(f);
  return JSON.stringify(f);
}

describe('street and building file parsers', () => {
  it('Req 18.2: both parsers accept a well-formed file', () => {
    const s = parseStreetFile(streetText(), 'streets-89169.json');
    expect(s.area.streets).toHaveLength(2);
    expect(areaFor(s, '89169')?.postcode).toBe('89169');
    expect(areaFor(s, '89115')).toBeNull();
    const b = parseBuildingFile(buildingText(), 'buildings-89169.json');
    expect(b.area.buildings).toHaveLength(1);
    expect(areaFor(b, '89169')?.postcode).toBe('89169');
    expect(areaFor(null, '89169')).toBeNull();
  });

  const streetFaults: Array<[string, (f: any) => void]> = [
    ['a format other than 1', (f) => { f.format = 2; }],
    ['a missing postcode', (f) => { delete f.area.postcode; }],
    ['a postcode of four digits', (f) => { f.area.postcode = '8916'; }],
    ['an odd coordinate list', (f) => { f.area.streets[1].p = [0, 0, 5, 5, 9]; }],
    ['a street under two points', (f) => { f.area.streets[1].p = [0, 0]; }],
    ['a park under four points', (f) => { f.area.parks[0].p = [0, 0, 1, 1, 2, 2]; }],
    ['a number that is not whole', (f) => { f.area.streets[0].p = [0, 0.5, 10, 10]; }],
    ['an origin that is not whole', (f) => { f.area.originE5 = 1.5; }],
    ['a name on a street that is not of class 1', (f) => { f.area.streets[1].n = 'Nope'; }],
    ['a class other than 1, 2 or 3', (f) => { f.area.streets[1].c = 4; }],
  ];

  for (const [name, patch] of streetFaults) {
    it(`Req 18.2: parseStreetFile throws, naming the file and the fault, on ${name}`, () => {
      expect(() => parseStreetFile(streetText(patch), 'streets-89169.json')).toThrowError(/streets-89169\.json/);
    });
  }

  const buildingFaults: Array<[string, (f: any) => void]> = [
    ['a format other than 1', (f) => { f.format = 0; }],
    ['a missing postcode', (f) => { delete f.area.postcode; }],
    ['a postcode that is not five digits', (f) => { f.area.postcode = 'abcde'; }],
    ['an odd coordinate list', (f) => { f.area.buildings[0].p = [0, 0, 10, 0, 10, 10, 0, 10, 4]; }],
    ['an outline under four points', (f) => { f.area.buildings[0].p = [0, 0, 10, 0, 10, 10]; }],
    ['a number that is not whole', (f) => { f.area.buildings[0].p = [0, 0, 10, 0, 10, 10.5, 0, 10]; }],
  ];

  for (const [name, patch] of buildingFaults) {
    it(`Req 18.2: parseBuildingFile throws, naming the file and the fault, on ${name}`, () => {
      expect(() => parseBuildingFile(buildingText(patch), 'buildings-89169.json')).toThrowError(/buildings-89169\.json/);
    });
  }

  it('Req 18.2: both parsers throw, naming the file, on text that is not JSON', () => {
    expect(() => parseStreetFile('not json', 'streets-x.json')).toThrowError(/streets-x\.json/);
    expect(() => parseBuildingFile('', 'buildings-x.json')).toThrowError(/buildings-x\.json/);
  });
});

describe('the note beside each file', () => {
  const note = {
    addressAsked: 'https://example.invalid/interpreter',
    requestsMade: 1,
    requestedAt: '2026-12-05T10:15:00.000Z',
    box: { west: 1, south: 2, east: 3, north: 4 },
    recordsReceived: 12,
  };

  it('Req 18.11: `parseOsmNote` returns `requestedAt`', () => {
    expect(parseOsmNote(JSON.stringify(note), 'streets-89169.note.json').requestedAt).toBe('2026-12-05T10:15:00.000Z');
  });

  for (const field of Object.keys(note)) {
    it(`Req 18.11: \`parseOsmNote\` throws on a missing ${field}`, () => {
      const broken: any = { ...note };
      delete broken[field];
      expect(() => parseOsmNote(JSON.stringify(broken), 'streets-89169.note.json')).toThrowError(/streets-89169\.note\.json/);
    });
  }

  it('Req 18.11: `parseOsmNote` throws on a `requestedAt` that is not a date', () => {
    expect(() => parseOsmNote(JSON.stringify({ ...note, requestedAt: 'yesterday' }), 'n.json')).toThrowError(/requestedAt/);
  });
});

describe('when the city is possible', () => {
  it('Req 7.2, 11.8: a building file with no building is empty, and `cityPossible` is false for it, for an absent one and for an absent street file', () => {
    const streets = parseStreetFile(streetText(), 's.json').area;
    const buildings = parseBuildingFile(buildingText(), 'b.json').area;
    const emptyBuildings = parseBuildingFile(buildingText((f) => { f.area.buildings = []; }), 'b.json').area;
    expect(emptyBuildings.buildings).toHaveLength(0);
    expect(cityPossible(streets, buildings)).toBe(true);
    expect(cityPossible(streets, emptyBuildings)).toBe(false);
    expect(cityPossible(streets, null)).toBe(false);
    expect(cityPossible(null, buildings)).toBe(false);
    expect(cityPossible(null, null)).toBe(false);
  });
});

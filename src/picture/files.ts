// Parsers of the street file, the building file and the note beside each (designed-screen Requirement 18). Pure.
// Each parser throws an Error whose message names the file and the fault.
import type { Box5, BuildingArea, BuildingFile, OsmNote, StreetArea, StreetFile } from './picture-types.js';

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function fail(file: string, fault: string): never {
  throw new Error(`${file}: ${fault}`);
}

function parseJson(text: string, file: string): Obj {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return fail(file, 'the text is not JSON');
  }
  if (!isObj(v)) return fail(file, 'the file is not an object');
  return v;
}

function whole(file: string, v: unknown, what: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) return fail(file, `${what} is not a whole number`);
  return v;
}

function coordinates(file: string, v: unknown, what: string, minPoints: number): number[] {
  if (!Array.isArray(v)) return fail(file, `${what} has no coordinate list`);
  if (v.length % 2 !== 0) return fail(file, `${what} has an odd coordinate list`);
  if (v.length < minPoints * 2) return fail(file, `${what} has fewer than ${minPoints} points`);
  for (const n of v) whole(file, n, `a coordinate of ${what}`);
  return v as number[];
}

function box(file: string, v: unknown): Box5 {
  if (!isObj(v)) return fail(file, 'the box is missing');
  return {
    west: whole(file, v.west, 'the box west'),
    south: whole(file, v.south, 'the box south'),
    east: whole(file, v.east, 'the box east'),
    north: whole(file, v.north, 'the box north'),
  };
}

function areaHead(file: string, root: Obj): { area: Obj; postcode: string } {
  if (root.format !== 1) return fail(file, 'the format is not 1');
  const area = root.area;
  if (!isObj(area)) return fail(file, 'the area is missing');
  const postcode = area.postcode;
  if (typeof postcode !== 'string' || !/^\d{5}$/.test(postcode)) return fail(file, 'the postcode is missing or not five digits');
  return { area, postcode };
}

export function parseStreetFile(text: string, file: string): StreetFile {
  const root = parseJson(text, file);
  const { area, postcode } = areaHead(file, root);
  const originE5 = whole(file, area.originE5, 'originE5');
  const originN5 = whole(file, area.originN5, 'originN5');
  const boxE5 = box(file, area.boxE5);
  if (!Array.isArray(area.streets)) return fail(file, 'the streets are missing');
  if (!Array.isArray(area.parks)) return fail(file, 'the parks are missing');
  const streets: StreetArea['streets'] = area.streets.map((s: unknown, i: number) => {
    if (!isObj(s)) return fail(file, `street ${i} is not an object`);
    const c = s.c;
    if (c !== 1 && c !== 2 && c !== 3) return fail(file, `street ${i} has a class other than 1, 2 or 3`);
    if (s.n !== undefined) {
      if (c !== 1) return fail(file, `street ${i} has a name but is not of class 1`);
      if (typeof s.n !== 'string') return fail(file, `street ${i} has a name that is not text`);
    }
    const p = coordinates(file, s.p, `street ${i}`, 2);
    return s.n === undefined ? { c, p } : { c, n: s.n as string, p };
  });
  const parks: StreetArea['parks'] = area.parks.map((k: unknown, i: number) => {
    if (!isObj(k)) return fail(file, `park ${i} is not an object`);
    return { p: coordinates(file, k.p, `park ${i}`, 4) };
  });
  return { format: 1, area: { postcode, originE5, originN5, boxE5, streets, parks } };
}

export function parseBuildingFile(text: string, file: string): BuildingFile {
  const root = parseJson(text, file);
  const { area, postcode } = areaHead(file, root);
  const originE5 = whole(file, area.originE5, 'originE5');
  const originN5 = whole(file, area.originN5, 'originN5');
  const boxE5 = box(file, area.boxE5);
  if (!Array.isArray(area.buildings)) return fail(file, 'the buildings are missing');
  const buildings: BuildingArea['buildings'] = area.buildings.map((b: unknown, i: number) => {
    if (!isObj(b)) return fail(file, `building ${i} is not an object`);
    if (typeof b.k !== 'string') return fail(file, `building ${i} has no kind`);
    const h = b.h;
    if (h !== null && (typeof h !== 'number' || !Number.isFinite(h) || h < 0)) return fail(file, `building ${i} has a height that is not a number`);
    return { k: b.k, h: h as number | null, p: coordinates(file, b.p, `building ${i}`, 4) };
  });
  return { format: 1, area: { postcode, originE5, originN5, boxE5, buildings } };
}

// The note beside a file: the address asked, the requests made, the date and time asked, the box and the records received.
export function parseOsmNote(text: string, file: string): OsmNote {
  const root = parseJson(text, file);
  const addressAsked = root.addressAsked;
  if (typeof addressAsked !== 'string' || addressAsked === '') return fail(file, 'addressAsked is missing');
  const requestsMade = root.requestsMade;
  if (typeof requestsMade !== 'number' || !Number.isInteger(requestsMade)) return fail(file, 'requestsMade is missing');
  const requestedAt = root.requestedAt;
  if (typeof requestedAt !== 'string' || Number.isNaN(Date.parse(requestedAt))) return fail(file, 'requestedAt is missing or not a date');
  const recordsReceived = root.recordsReceived;
  if (typeof recordsReceived !== 'number' || !Number.isInteger(recordsReceived)) return fail(file, 'recordsReceived is missing');
  return { addressAsked, requestsMade, requestedAt, box: box(file, root.box), recordsReceived };
}

// The area of a parsed file for the postcode asked, or null when there is no file or it holds another postcode.
export function areaFor(file: StreetFile | null, postcode: string): StreetArea | null;
export function areaFor(file: BuildingFile | null, postcode: string): BuildingArea | null;
export function areaFor(file: StreetFile | BuildingFile | null, postcode: string): StreetArea | BuildingArea | null {
  if (file === null) return null;
  return file.area.postcode === postcode ? file.area : null;
}

// The city can be drawn only with a street area that holds a street and a building area that holds a building.
export function cityPossible(streets: StreetArea | null, buildings: BuildingArea | null): boolean {
  return streets !== null && streets.streets.length > 0 && buildings !== null && buildings.buildings.length > 0;
}

// Shared pure helpers of the street-file and building-file scripts (spec: designed-screen, Requirement 18).
// No top-level effect: importing this file makes no request and writes nothing. Only Daniel runs the scripts that use it,
// after the address below is read. Nothing is fetched while a visitor uses the app.
// Status: not run. No request has been made by this code in this repository.
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// The public Overpass service, the one address asked.
export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
// The client name sent in the request header: the project's script name and a version. No person, no e-mail address.
export const CLIENT_NAME = 'night-teller-fetch/1';

export const DEMONSTRATION_POSTCODES = ['89169', '89115'];
export const KINDS = ['streets', 'buildings'];

// The size of the box of each file, in metres across (about 7 km for streets and parks, about 6 km for buildings).
export const BOX_SIZE_M = { streets: 7000, buildings: 6000 };
// The margin added round every branch and stop that the box must hold, in metres.
export const BOX_MARGIN_M = 500;

export const FILE_DIR = { streets: 'data/streets', buildings: 'data/buildings' };
export const TRIPS_FILE = 'data/derived/trips.json';

const METRES_PER_DEGREE_LAT = 110950;
const METRES_PER_DEGREE_LON = 111320; // times the cosine of the latitude
const LEVEL_HEIGHT_M = 3.2;

const SHAPE_MESSAGE = 'The service answered in a shape this script does not know.';

// 1 for motorway, trunk and primary; 2 for secondary and tertiary; 3 for residential, unclassified and living_street;
// null for any other value.
export function classOfStreet(highway) {
  if (highway === 'motorway' || highway === 'trunk' || highway === 'primary') return 1;
  if (highway === 'secondary' || highway === 'tertiary') return 2;
  if (highway === 'residential' || highway === 'unclassified' || highway === 'living_street') return 3;
  return null;
}

// Whole numbers from an origin: longitude and latitude times 100,000, rounded, less the origin.
export function quantise(lat, lon, originE5, originN5) {
  return { x: Math.round(lon * 1e5) - originE5, y: Math.round(lat * 1e5) - originN5 };
}

// The box asked for, in degrees: centred on the postcode's centre, `BOX_SIZE_M[kind]` across, grown to hold every point with
// the margin round it.
export function boxFor(centre, kind, points = [], marginM = BOX_MARGIN_M) {
  const dLat = (m) => m / METRES_PER_DEGREE_LAT;
  const dLon = (m) => m / (METRES_PER_DEGREE_LON * Math.cos((centre.lat * Math.PI) / 180));
  const half = BOX_SIZE_M[kind] / 2;
  const box = {
    south: centre.lat - dLat(half),
    north: centre.lat + dLat(half),
    west: centre.lon - dLon(half),
    east: centre.lon + dLon(half),
  };
  for (const p of points) {
    box.south = Math.min(box.south, p.lat - dLat(marginM));
    box.north = Math.max(box.north, p.lat + dLat(marginM));
    box.west = Math.min(box.west, p.lon - dLon(marginM));
    box.east = Math.max(box.east, p.lon + dLon(marginM));
  }
  return box;
}

// The same box as whole numbers (degrees times 100,000), rounded outward so that it still holds everything.
export function boxE5(box) {
  return {
    west: Math.floor(box.west * 1e5),
    south: Math.floor(box.south * 1e5),
    east: Math.ceil(box.east * 1e5),
    north: Math.ceil(box.north * 1e5),
  };
}

const degrees = (e5) => (e5 / 1e5).toFixed(5);

// The one query of a file, in Overpass QL, for a box of whole numbers (degrees times 100,000).
export function buildQuery(kind, box) {
  const bbox = `(${degrees(box.south)},${degrees(box.west)},${degrees(box.north)},${degrees(box.east)})`;
  if (kind === 'streets') {
    return [
      '[out:json][timeout:120];',
      '(',
      `  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)$"]${bbox};`,
      `  way["leisure"="park"]${bbox};`,
      ');',
      'out tags geom;',
    ].join('\n');
  }
  if (kind === 'buildings') {
    return ['[out:json][timeout:120];', `way["building"]${bbox};`, 'out tags geom;'].join('\n');
  }
  throw new Error(`Unknown kind of file: ${kind}`);
}

// The headers of a request: the client name, and nothing personal.
export function requestHeaders() {
  return {
    'User-Agent': CLIENT_NAME,
    accept: 'application/json',
    'content-type': 'application/x-www-form-urlencoded',
  };
}

function geometryOf(el) {
  const g = el.geometry;
  if (!Array.isArray(g)) throw new Error(SHAPE_MESSAGE);
  for (const p of g) {
    if (p === null || typeof p !== 'object' || !Number.isFinite(p.lat) || !Number.isFinite(p.lon)) throw new Error(SHAPE_MESSAGE);
  }
  return g;
}

// The height in metres where the data gives one: the height tag, or the levels tag times 3.2 m. Otherwise null.
export function heightOfTags(tags) {
  const h = parseFloat(String(tags.height ?? ''));
  if (Number.isFinite(h) && h > 0) return Math.round(h * 10) / 10;
  const levels = parseFloat(String(tags['building:levels'] ?? ''));
  if (Number.isFinite(levels) && levels > 0) return Math.round(levels * LEVEL_HEIGHT_M * 10) / 10;
  return null;
}

// Turns one answer of the service into the area of a file. Throws on a shape it does not know. A relation is not kept.
// A building outline or a park under four points and a street under two points are left out.
// Returns { area, received } where `received` is the number of elements the service sent.
export function parseAnswer(kind, answer, { postcode, centre, boxE5: box }) {
  if (answer === null || typeof answer !== 'object' || !Array.isArray(answer.elements)) throw new Error(SHAPE_MESSAGE);
  const originE5 = Math.round(centre.lon * 1e5);
  const originN5 = Math.round(centre.lat * 1e5);
  const flat = (g) => g.flatMap((p) => {
    const q = quantise(p.lat, p.lon, originE5, originN5);
    return [q.x, q.y];
  });
  const area = {
    postcode,
    originE5,
    originN5,
    boxE5: { west: box.west - originE5, south: box.south - originN5, east: box.east - originE5, north: box.north - originN5 },
  };
  if (kind === 'streets') {
    area.streets = [];
    area.parks = [];
  } else {
    area.buildings = [];
  }
  for (const el of answer.elements) {
    if (el === null || typeof el !== 'object') throw new Error(SHAPE_MESSAGE);
    if (el.type !== 'way') continue;
    const tags = el.tags !== null && typeof el.tags === 'object' ? el.tags : {};
    if (kind === 'streets') {
      const cls = classOfStreet(tags.highway);
      if (cls !== null) {
        const p = flat(geometryOf(el));
        if (p.length < 4) continue; // under two points
        const street = { c: cls, p };
        if (cls === 1 && typeof tags.name === 'string' && tags.name !== '') street.n = tags.name;
        area.streets.push(street);
      } else if (tags.leisure === 'park') {
        const p = flat(geometryOf(el));
        if (p.length < 8) continue; // under four points
        area.parks.push({ p });
      }
    } else if (typeof tags.building === 'string' && tags.building !== 'no') {
      const p = flat(geometryOf(el));
      if (p.length < 8) continue; // under four points
      area.buildings.push({ k: tags.building, h: heightOfTags(tags), p });
    }
  }
  return { area, received: answer.elements.length };
}

// One request, one file. fetchFn(url, init) must resolve to a fetch Response. Any status other than 200, any answer
// in a shape not known and any empty area throws; nothing is saved here.
export async function fetchOne(fetchFn, { kind, postcode, centre, points, now }) {
  const boxDegrees = boxFor(centre, kind, points);
  const box = boxE5(boxDegrees);
  const query = buildQuery(kind, box);
  const res = await fetchFn(OVERPASS_URL, { method: 'POST', headers: requestHeaders(), body: `data=${encodeURIComponent(query)}` });
  if (res.status !== 200) {
    throw new Error(`The service refused or failed: HTTP ${res.status} ${res.statusText ?? ''}`.trim());
  }
  let answer;
  try {
    answer = await res.json();
  } catch {
    throw new Error(SHAPE_MESSAGE);
  }
  const { area, received } = parseAnswer(kind, answer, { postcode, centre, boxE5: box });
  const count = kind === 'streets' ? area.streets.length : area.buildings.length;
  if (count === 0) throw new Error(`The service sent no ${kind === 'streets' ? 'street' : 'building'} for the box of ${postcode}: the area is empty.`);
  const note = {
    addressAsked: OVERPASS_URL,
    requestsMade: 1,
    requestedAt: now.toISOString(),
    box,
    boxUnits: 'degrees times 100,000',
    marginM: BOX_MARGIN_M,
    recordsReceived: received,
  };
  return { text: JSON.stringify({ format: 1, area }) + '\n', note: JSON.stringify(note, null, 2) + '\n' };
}

const realFs = { mkdir, readFile, rename, rm, writeFile };

// Writes the file and its note to temporary files, and renames both onto their final names only when both are ready.
// A failure at any step leaves no new file and every earlier file as it was.
export async function saveBoth(dir, base, result, fsApi = realFs) {
  const finalData = join(dir, `${base}.json`);
  const finalNote = join(dir, `${base}.note.json`);
  const tmpData = `${finalData}.tmp`;
  const tmpNote = `${finalNote}.tmp`;
  const before = new Map();
  let renamed = 0;
  try {
    await fsApi.mkdir(dir, { recursive: true });
    await fsApi.writeFile(tmpData, result.text);
    await fsApi.writeFile(tmpNote, result.note);
    for (const f of [finalData, finalNote]) {
      try {
        before.set(f, await fsApi.readFile(f));
      } catch {
        before.set(f, null);
      }
    }
    await fsApi.rename(tmpData, finalData);
    renamed = 1;
    await fsApi.rename(tmpNote, finalNote);
    renamed = 2;
  } catch (err) {
    // put every final file back as it was, and remove the temporary files
    if (renamed >= 1) await restore(fsApi, finalData, before.get(finalData));
    if (renamed >= 2) await restore(fsApi, finalNote, before.get(finalNote));
    for (const t of [tmpData, tmpNote]) await fsApi.rm(t, { force: true }).catch(() => {});
    throw new Error(`Nothing was saved for ${base}: ${err.message}`);
  }
  return { data: finalData, note: finalNote };
}

async function restore(fsApi, file, content) {
  try {
    if (content === null || content === undefined) await fsApi.rm(file, { force: true });
    else await fsApi.writeFile(file, content);
  } catch {
    // the original failure is the one reported
  }
}

// The branch and stop points that a box must hold, from the text of the Trips_File.
// An absent Trips_File stops the script and says so. Stops are the boarding and alighting positions of the rides of
// the postcode's trips; a Trips_File that holds none gives no stop point.
export function pointsFromTripsFile(text, postcode) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('The Trips_File is not readable JSON.');
  }
  const stops = [];
  const take = (p) => {
    if (p && Number.isFinite(p.lat) && Number.isFinite(p.lon)) stops.push({ lat: p.lat, lon: p.lon });
  };
  for (const t of Array.isArray(file?.trips) ? file.trips : []) {
    if (t?.postcode !== postcode) continue;
    for (const j of [t.trip, t.walkingJourney]) {
      for (const leg of Array.isArray(j?.legs) ? j.legs : []) {
        if (leg?.kind === 'ride') {
          take(leg.boardingPosition);
          take(leg.alightingPosition);
        }
      }
    }
  }
  return { stops, reachKm: file?.record?.reachKm };
}

export const TRIPS_FILE_ABSENT_MESSAGE = `The Trips_File (${TRIPS_FILE}) is absent. Run npm run trips first, outside Kiro. Nothing was requested.`;

// Runs one kind of file for the given postcodes: every postcode's request, one after the other, with at most one in flight.
// deps: { fetchFn, now, root, fsApi?, loadInputs(postcode) -> { centre, points }, log? }
// loadInputs throws when the Trips_File is absent; that is checked for every postcode before any request is made.
// Nothing is saved unless every request answered; then each pair is written through saveBoth.
export async function runKind(kind, postcodes, deps) {
  const log = deps.log ?? (() => {});
  const inputs = [];
  for (const postcode of postcodes) inputs.push({ postcode, ...(await deps.loadInputs(postcode)) });
  const results = [];
  for (const i of inputs) {
    results.push({ postcode: i.postcode, result: await fetchOne(deps.fetchFn, { kind, postcode: i.postcode, centre: i.centre, points: i.points, now: deps.now }) });
  }
  const written = [];
  for (const r of results) {
    written.push(await saveBoth(join(deps.root, FILE_DIR[kind]), `${kind}-${r.postcode}`, r.result, deps.fsApi));
    log(`Saved ${written[written.length - 1].data}`);
  }
  return written;
}

// The inputs of the real run: the postcode's centre from the saved gazetteer copy, the branches of its answer from the
// saved offices and the answer's own rule, and the stops of its trips from the Trips_File. Used by `main` only.
// Status: not run.
export async function realInputs(root, postcode) {
  const { existsSync, readFileSync } = await import('node:fs');
  const tripsPath = join(root, TRIPS_FILE);
  if (!existsSync(tripsPath)) throw new Error(TRIPS_FILE_ABSENT_MESSAGE);
  const trips = pointsFromTripsFile(readFileSync(tripsPath, 'utf8'), postcode);
  await import('./ts-specifier-hook.mjs');
  const dom = await import('../src/page/dom.ts');
  const answer = await import('../src/answer/answer.ts');
  const files = await dom.loadAllFiles(async (url) => ({
    ok: true,
    status: 200,
    text: async () => readFileSync(join(root, url), 'utf8'),
  }));
  const state = dom.buildPageState(files);
  if (!state.ok) throw new Error(state.message);
  const centre = state.gazetteer.centres.get(postcode);
  if (!centre) throw new Error(`The saved gazetteer copy has no centre for ${postcode}.`);
  const reachKm = Number.isFinite(trips.reachKm) ? trips.reachKm : 10;
  const outcome = answer.computeAnswer(postcode, reachKm, state.gazetteer, state.joined, state.offices, state.rows, state.sourceDates, state.leftOut);
  const branches = outcome.kind === 'listed' ? outcome.listed.map((l) => ({ lat: l.nearestOffice.lat, lon: l.nearestOffice.lon })) : [];
  return { centre, points: [...branches, ...trips.stops] };
}

// The shared body of `main` of both scripts. Postcodes come from the arguments; with none, both demonstration postcodes.
export function postcodesFromArgs(args) {
  if (args.length === 0) return [...DEMONSTRATION_POSTCODES];
  for (const a of args) {
    if (!DEMONSTRATION_POSTCODES.includes(a)) throw new Error(`Only the demonstration postcodes ${DEMONSTRATION_POSTCODES.join(' and ')} have a file: ${a} is not one.`);
  }
  return args;
}

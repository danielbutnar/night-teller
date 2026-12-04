// The city module (designed-screen Requirements 9 to 14 and 21). Follows "What is drawn, back to front" of
// docs/research/ui-3d.md. Pure: a function of the Picture_Input alone. It uses the camera, the grading, the street and
// building layers, and the same placing of marks and labels as the flat map, and it returns the same overlay records.
//
// Closed branches: the stubs and crosses are drawn after the beams (layer 8b), from the closed branches of the picked year.
import { frameCamera, project, type Camera } from './camera.js';
import { branchBuilding, buildBuildingLayers, geomsOf, heightOf, selectBuildings, type BuildingGeom } from './buildings.js';
import { toMetres, WALK_FACTOR, WALK_METRES_PER_MINUTE, type LatLon } from './geo.js';
import { busLightOf } from './grade.js';
import { buttonsBox, labelOverlays, placeLabels, standardLabelRequests, type LabelPoints } from './labels.js';
import { closedOfPick, crossBox, crossesSvg, overlaysForMarks, placeCrosses, placeMarks, type Foot, type Mark } from './marks.js';
import * as M from './measures.js';
import type { Overlay, PictureInput, PictureModule, PictureOutput } from './picture-types.js';
import type { Rect } from './rects.js';
import { buildStreetLayers } from './streets.js';
import { TOKENS } from './tokens.js';

export const CITY_NAME = 'The answer as a city at night: lit buildings and streets are within reach.';
export const CITY_CREDIT = '© OpenStreetMap contributors · Light marks reach; heights not to scale';

const fix = (n: number): string => (Math.round(n * 10) / 10).toString();

interface Pt {
  x: number;
  y: number;
}

// The foot of a row's mark: the centre of its building's outline at roof height, or its position 8 m up.
function footOf(cam: Camera, position: LatLon, start: LatLon, geoms: BuildingGeom[]): Pt | null {
  const m = toMetres(position, start);
  const b = branchBuilding(m, geoms);
  const p = b
    ? project(cam, { x: b.centre.east, y: b.centre.north, z: heightOf(b.kind, b.height, b.areaM2) })
    : project(cam, { x: m.east, y: m.north, z: M.BRANCH_POSITION_UP_M });
  return p === null ? null : { x: p.x, y: p.y };
}

const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

// The order of the streets, parks and buildings in the files is not part of the picture: they are put in one order
// of their own content before drawing, so that the same city gives the same string whatever order a file lists it in.
function canonical(input: PictureInput): PictureInput {
  const streets =
    input.streets === null
      ? null
      : {
          ...input.streets,
          streets: [...input.streets.streets].sort((a, b) => byText(`${a.c}|${a.p.join(',')}`, `${b.c}|${b.p.join(',')}`)),
          parks: [...input.streets.parks].sort((a, b) => byText(a.p.join(','), b.p.join(','))),
        };
  const buildings =
    input.buildings === null
      ? null
      : { ...input.buildings, buildings: [...input.buildings.buildings].sort((a, b) => byText(`${a.k}|${a.h}|${a.p.join(',')}`, `${b.k}|${b.h}|${b.p.join(',')}`)) };
  return { ...input, streets, buildings };
}

export function composeCity(raw: PictureInput): PictureOutput {
  const input = canonical(raw);
  const start: LatLon = { lat: input.start.lat, lon: input.start.lon };
  const { width: W, height: H } = input.scene;
  const cam = frameCamera(input);
  const bus = busLightOf(input);
  const ground = (east: number, north: number) => project(cam, { x: east, y: north, z: 0 });
  const parts: string[] = [];

  // 1. The sky and the ground: the ground colour, and over it a gradient from the top to 30 px below the horizon
  const flat = Math.hypot(cam.forward.x, cam.forward.y);
  const horizon = cam.centre.y + cam.focalPx * (flat < 1e-9 ? 0 : cam.forward.z / flat);
  const skyEnd = Math.max(1, Math.min(H, horizon + TOKENS.skyBelowHorizonPx));
  parts.push(
    `<defs><linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${fix(skyEnd)}"><stop offset="0" stop-color="${TOKENS.skyTop}"/><stop offset="${TOKENS.skyMiddleStop}" stop-color="${TOKENS.skyMiddle}"/><stop offset="1" stop-color="${TOKENS.ground}"/></linearGradient>` +
      `<radialGradient id="pool-start"><stop offset="0" stop-color="${TOKENS.startPool}" stop-opacity="${TOKENS.startPoolOpacity}"/><stop offset="1" stop-color="${TOKENS.startPool}" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${TOKENS.beamColour}" stop-opacity="${TOKENS.beamFootOpacity}"/><stop offset="1" stop-color="${TOKENS.beamColour}" stop-opacity="${TOKENS.beamTopOpacity}"/></linearGradient></defs>`,
  );
  parts.push(`<rect data-layer="ground" x="0" y="0" width="${W}" height="${H}" fill="${TOKENS.ground}"/>`);
  parts.push(`<rect data-layer="sky" x="0" y="0" width="${W}" height="${fix(skyEnd)}" fill="url(#sky)"/>`);

  // 2. Parks, as dark flat areas
  const area = input.streets;
  if (area !== null) {
    const d: string[] = [];
    for (const k of area.parks) {
      const pts: string[] = [];
      let hidden = false;
      for (let i = 0; i + 1 < k.p.length; i += 2) {
        const m = toMetres({ lat: (area.originN5 + k.p[i + 1]) / 1e5, lon: (area.originE5 + k.p[i]) / 1e5 }, start);
        const q = ground(m.east, m.north);
        if (q === null) {
          hidden = true; // a park with any corner nearer than the near clip is left out whole
          break;
        }
        pts.push(`${fix(q.x)} ${fix(q.y)}`);
      }
      if (!hidden) d.push(`M${pts.join('L')}Z`);
    }
    parts.push(`<path data-layer="parks" d="${d.join('')}" fill="${TOKENS.park}"/>`);
  }

  // 3. Streets
  const streets = buildStreetLayers(input, cam, bus);
  parts.push(`<g data-layer="streets">${streets.svg}</g>`);

  // 4. The pool of light at the start
  const s0 = ground(0, 0);
  if (s0 !== null) {
    const unit = (M.START_POOL_METRES * cam.focalPx) / s0.depth;
    parts.push(
      `<ellipse data-layer="pool-start" cx="${fix(s0.x)}" cy="${fix(s0.y)}" rx="${fix(unit * M.START_POOL_SIDE)}" ry="${fix(unit * M.START_POOL_UPDOWN)}" fill="url(#pool-start)"/>`,
    );
  }

  // 5. Buildings, far ones first
  const drawn = selectBuildings(input, cam, bus);
  const buildingsAt = parts.length; // filled once the crosses are placed: a cross's building takes its outline
  parts.push('');

  // 6. The open row's trip: walks as dashes on the ground, the bus as a line, its stops as rings
  const trip: string[] = [];
  const stopRects: Rect[] = [];
  const stopLines: Array<{ from: Pt; lines: string[] }> = [];
  for (const leg of input.open?.legs ?? []) {
    const a = toMetres(leg.from, start);
    const b = toMetres(leg.to, start);
    const pa = ground(a.east, a.north);
    const pb = ground(b.east, b.north);
    if (pa === null || pb === null) continue;
    const d = `M${fix(pa.x)} ${fix(pa.y)}L${fix(pb.x)} ${fix(pb.y)}`;
    if (leg.kind === 'walk') {
      trip.push(`<path data-layer="walk" d="${d}" fill="none" stroke="${TOKENS.walkDash}" stroke-width="${TOKENS.walkWidth}" stroke-linecap="round" stroke-dasharray="${TOKENS.walkOn} ${TOKENS.walkOff}"/>`);
      continue;
    }
    trip.push(`<path data-layer="bus-underlay" d="${d}" fill="none" stroke="${TOKENS.busUnderlay}" stroke-opacity="${TOKENS.busUnderlayOpacity}" stroke-width="${TOKENS.busUnderlayWidth}" stroke-linecap="round"/>`);
    trip.push(`<path data-layer="bus" d="${d}" fill="none" stroke="${TOKENS.busLine}" stroke-width="${TOKENS.busLineWidth}" stroke-linecap="round"/>`);
    for (const p of [pa, pb]) {
      const r = Math.max(3, (TOKENS.stopRadiusM * cam.focalPx) / p.depth);
      trip.push(`<circle data-layer="stop" cx="${fix(p.x)}" cy="${fix(p.y)}" r="${fix(r)}" fill="${TOKENS.ground}" stroke="${TOKENS.stopEdge}" stroke-width="${TOKENS.stopEdgeWidth}"/>`);
      stopRects.push({ x: p.x - r, y: p.y - r, w: 2 * r, h: 2 * r });
    }
    stopLines.push({ from: pa, lines: [leg.departClock, leg.boardingLabel] }, { from: pb, lines: [leg.arriveClock, 'get off'] });
  }
  parts.push(`<g data-layer="trip">${trip.join('')}</g>`);

  // 7. The start's disc and the dashed ring of the reach on foot
  const overRing: string[] = [];
  const ringPoints: Pt[] = [];
  if (s0 !== null) {
    const r = Math.max(3, (TOKENS.startDiscRadiusM * cam.focalPx) / s0.depth);
    overRing.push(`<circle data-layer="start" cx="${fix(s0.x)}" cy="${fix(s0.y)}" r="${fix(r)}" fill="${TOKENS.startDisc}" stroke="${TOKENS.startRing}" stroke-width="${TOKENS.startRingWidth}"/>`);
  }
  const radiusM = (input.limitMinutes * WALK_METRES_PER_MINUTE) / WALK_FACTOR;
  const ringD: string[] = [];
  let pen = false;
  for (let deg = 0; deg <= 360; deg += M.RING_STEP_DEGREES) {
    const a = (deg * Math.PI) / 180;
    const q = ground(radiusM * Math.sin(a), radiusM * Math.cos(a));
    if (q === null) {
      pen = false;
      continue;
    }
    ringD.push(`${pen ? 'L' : 'M'}${fix(q.x)} ${fix(q.y)}`);
    pen = true;
    if (deg < 360 && q.x > input.band.left + M.RING_BAND_INSET && q.x < input.band.right - M.RING_BAND_INSET && q.y > horizon + M.RING_HORIZON_GAP && q.y < H - M.RING_BOTTOM_MIN) {
      ringPoints.push({ x: q.x, y: q.y });
    }
  }
  ringPoints.sort((a, b) => b.y - a.y); // starting from the lowest
  if (ringD.length > 0) {
    overRing.push(
      `<path data-layer="ring" d="${ringD.join('')}" fill="none" stroke="${TOKENS.ringColour}" stroke-opacity="${TOKENS.ringOpacity}" stroke-width="${TOKENS.ringWidth}" stroke-dasharray="${TOKENS.ringOn} ${TOKENS.ringOff}"/>`,
    );
  }
  parts.push(`<g data-layer="start-and-ring">${overRing.join('')}</g>`);

  // Marks: the feet are on the buildings' roofs
  const geoms = geomsOf(input.buildings, start);
  const foots = new Map<number, Foot>();
  for (const r of input.rows) {
    const f = footOf(cam, r.position, start, geoms);
    if (f !== null) foots.set(r.rowKey, f);
  }
  const marks: Mark[] = placeMarks(input, foots, stopRects);

  // 8. The beams over the branches in reach, and a thin grey line for a row out of reach
  const beams: string[] = [];
  for (const m of marks) {
    const topX = m.box.x + m.box.w / 2;
    const topY = m.box.y + m.box.h;
    if (m.grey) {
      beams.push(`<path data-layer="grey-line" data-row="${m.rowKey}" d="M${fix(m.foot.x)} ${fix(m.foot.y)}L${fix(topX)} ${fix(topY)}" stroke="${TOKENS.branchOutLine}" stroke-width="${TOKENS.branchOutLineWidth}"/>`);
      continue;
    }
    const open = m.kind === 'flag';
    const fw = (open ? TOKENS.beamOpenFootWidth : TOKENS.beamFootWidth) / 2;
    const tw = (open ? TOKENS.beamOpenTopWidth : TOKENS.beamTopWidth) / 2;
    beams.push(
      `<path data-layer="beam" data-row="${m.rowKey}" d="M${fix(m.foot.x - fw)} ${fix(m.foot.y)}L${fix(topX - tw)} ${fix(topY)}L${fix(topX + tw)} ${fix(topY)}L${fix(m.foot.x + fw)} ${fix(m.foot.y)}Z" fill="url(#beam)"/>`,
    );
    if (open) {
      beams.push(`<path data-layer="beam-core" d="M${fix(m.foot.x)} ${fix(m.foot.y)}L${fix(topX)} ${fix(topY)}" stroke="${TOKENS.beamCore}" stroke-opacity="${TOKENS.beamCoreOpacity}" stroke-width="${TOKENS.beamCoreWidth}"/>`);
    }
  }
  parts.push(`<g data-layer="beams">${beams.join('')}</g>`);

  // 8b. The stubs and crosses over the closed branches whose foot is in the picture
  const closedBuilding: Array<number | null> = [];
  const closedFeet = closedOfPick(input).map((b): Foot | null => {
    const m = toMetres(b.position, start);
    const bd = branchBuilding(m, geoms);
    closedBuilding.push(bd ? bd.id : null);
    const p = bd
      ? project(cam, { x: bd.centre.east, y: bd.centre.north, z: heightOf(bd.kind, bd.height, bd.areaM2) })
      : project(cam, { x: m.east, y: m.north, z: M.BRANCH_POSITION_UP_M });
    return p === null || p.depth > M.CLOSED_MAX_DEPTH ? null : { x: p.x, y: p.y };
  });
  const crosses = placeCrosses(input, closedFeet, marks, stopRects);
  const crossed = new Set<number>();
  for (const c of crosses) {
    const id = closedBuilding[c.index];
    if (id !== null && id !== undefined) crossed.add(id);
  }
  const buildings = buildBuildingLayers(drawn, cam, crossed);
  parts[buildingsAt] = `<g data-layer="buildings">${buildings.svg}</g>`;
  if (crosses.length > 0) parts.push(`<g data-layer="closed">${crossesSvg(crosses, { ground: TOKENS.ground, colour: TOKENS.closedCross, stub: true })}</g>`);

  // 9. The page's own elements: flags, badges, labels
  const lp: LabelPoints = {
    start: s0 === null ? { x: -1000, y: -1000 } : { x: s0.x, y: s0.y },
    stops: input.view === 'this-trip' ? stopLines : [],
    ringAnchors: ringPoints,
    ringText: `${input.limitMinutes} min on foot`,
    closed: input.yearPick === 'all' ? [] : crosses.map((c) => ({ id: c.id, at: c.centre, lines: [c.bankName, `closed ${c.closedDate}`] })),
  };
  const obstacles: Rect[] = [
    ...marks.map((m) => m.box),
    ...stopRects,
    ...crosses.map(crossBox),
    ...(s0 === null ? [] : [{ x: s0.x - 14, y: s0.y - 14, w: 28, h: 28 }]),
    buttonsBox(input.band, input.scene),
  ];
  const labels = s0 === null ? { placed: [], omitted: [] } : placeLabels(standardLabelRequests(input, lp), obstacles, input.band, input.scene);
  const overlays: Overlay[] = [...overlaysForMarks(input, marks), ...labelOverlays(input, lp, labels.placed)];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${CITY_NAME}">${parts.join('')}</svg>`;
  const lit = { well: streets.pieces.well, last5: streets.pieces.last5, out: streets.pieces.out };
  for (const b of buildings.emitted) lit[b.grade]++;
  return { mode: 'city', svg, name: CITY_NAME, credit: CITY_CREDIT, overlays, crossesDrawn: crosses.length, lit };
}

export const cityModule: PictureModule = { id: 'city', compose: composeCity };

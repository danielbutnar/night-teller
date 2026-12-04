// The flat street map, in its night colours (designed-screen Requirement 7). Follows "The flat street map" of
// docs/research/ui.md and "Fallback" of docs/research/ui-3d.md. Pure: a function of the Picture_Input alone.
// It is the fallback of the city and shares the placing of marks and labels with it.
//
// Not drawn here: street names (the flat map of ui.md places "a few" where there is room; none is drawn yet).
import { toMetres, WALK_FACTOR, WALK_METRES_PER_MINUTE, type LatLon } from './geo.js';
import { labelOverlays, placeLabels, buttonsBox, standardLabelRequests, type LabelPoints } from './labels.js';
import { closedOfPick, crossBox, crossesSvg, overlaysForMarks, placeCrosses, placeMarks, type Foot } from './marks.js';
import * as M from './measures.js';
import type { Overlay, PictureInput, PictureModule, PictureOutput, StreetArea } from './picture-types.js';
import type { Rect } from './rects.js';
import { TOKENS } from './tokens.js';

export const FLAT_NAME = 'The answer as a street map at night.';
export const FLAT_CREDIT = '© OpenStreetMap contributors';

// Strokes of the flat map in pixels, by street class (large, middle, small).
const STREET_PX = [4, 2.6, 1.6] as const;
const STOP_PX = 7;
const START_PX = 9;

const fix = (n: number): string => (Math.round(n * 10) / 10).toString();

interface Pt {
  x: number;
  y: number;
}

function streetPoint(area: StreetArea, start: LatLon, x: number, y: number): { east: number; north: number } {
  return toMetres({ lat: (area.originN5 + y) / 1e5, lon: (area.originE5 + x) / 1e5 }, start);
}

// The metres that the picture must fit: "This trip" the start, the branches of the list and the open trip; "Wider area" the
// whole of the street file.
function extent(input: PictureInput): { minE: number; maxE: number; minN: number; maxN: number } {
  const start: LatLon = { lat: input.start.lat, lon: input.start.lon };
  const pts: Array<{ east: number; north: number }> = [{ east: 0, north: 0 }];
  if (input.view === 'wider-area' && input.streets !== null) {
    const a = input.streets;
    for (const [x, y] of [
      [a.boxE5.west, a.boxE5.south],
      [a.boxE5.east, a.boxE5.north],
    ]) {
      pts.push(streetPoint(a, start, x, y));
    }
  } else {
    for (const r of input.rows) pts.push(toMetres(r.position, start));
    for (const leg of input.open?.legs ?? []) {
      pts.push(toMetres(leg.from, start), toMetres(leg.to, start));
    }
  }
  let minE = Infinity;
  let maxE = -Infinity;
  let minN = Infinity;
  let maxN = -Infinity;
  for (const p of pts) {
    minE = Math.min(minE, p.east);
    maxE = Math.max(maxE, p.east);
    minN = Math.min(minN, p.north);
    maxN = Math.max(maxN, p.north);
  }
  return { minE, maxE, minN, maxN };
}

export function composeFlat(input: PictureInput): PictureOutput {
  const start: LatLon = { lat: input.start.lat, lon: input.start.lon };
  const { width: W, height: H } = input.scene;
  const e = extent(input);
  const spanE = Math.max(e.maxE - e.minE, 200);
  const spanN = Math.max(e.maxN - e.minN, 200);
  const availW = Math.max(1, input.band.right - input.band.left - 2 * M.FIT_SIDE);
  const availH = Math.max(1, H * (1 - M.FIT_TOP - M.FIT_BOTTOM));
  const scale = Math.min(availW / spanE, availH / spanN);
  const cx = (input.band.left + input.band.right) / 2;
  const cy = H * (M.FIT_TOP + (1 - M.FIT_TOP - M.FIT_BOTTOM) / 2);
  const midE = (e.minE + e.maxE) / 2;
  const midN = (e.minN + e.maxN) / 2;
  const px = (m: { east: number; north: number }): Pt => ({ x: cx + (m.east - midE) * scale, y: cy - (m.north - midN) * scale });
  const pxLL = (p: LatLon): Pt => px(toMetres(p, start));

  const parts: string[] = [];
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${TOKENS.fallbackGround}"/>`);

  // Streets and parks
  const area = input.streets;
  if (area !== null) {
    const parks: string[] = [];
    for (const k of area.parks) {
      const pts: string[] = [];
      for (let i = 0; i + 1 < k.p.length; i += 2) {
        const q = px(streetPoint(area, start, k.p[i], k.p[i + 1]));
        pts.push(`${fix(q.x)} ${fix(q.y)}`);
      }
      parks.push(`M${pts.join('L')}Z`);
    }
    if (parks.length > 0) parts.push(`<path data-layer="parks" d="${parks.join('')}" fill="${TOKENS.fallbackPark}"/>`);
    const colour = [TOKENS.fallbackStreetLarge, TOKENS.fallbackStreetMiddle, TOKENS.fallbackStreetSmall] as const;
    for (const cls of [3, 2, 1] as const) {
      const d: string[] = [];
      for (const s of area.streets) {
        if (s.c !== cls) continue;
        const pts: string[] = [];
        for (let i = 0; i + 1 < s.p.length; i += 2) {
          const q = px(streetPoint(area, start, s.p[i], s.p[i + 1]));
          pts.push(`${fix(q.x)} ${fix(q.y)}`);
        }
        d.push(`M${pts.join('L')}`);
      }
      if (d.length > 0) {
        parts.push(`<path data-layer="streets-${cls}" d="${d.join('')}" fill="none" stroke="${colour[cls - 1]}" stroke-width="${STREET_PX[cls - 1]}" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
    }
  }

  // The reach on foot: a dashed ring, in the wider view only
  const startPx = px({ east: 0, north: 0 });
  const ringPoints: Pt[] = [];
  if (input.view === 'wider-area') {
    const radiusM = (input.limitMinutes * WALK_METRES_PER_MINUTE) / WALK_FACTOR;
    const r = radiusM * scale;
    parts.push(
      `<circle data-layer="ring" cx="${fix(startPx.x)}" cy="${fix(startPx.y)}" r="${fix(r)}" fill="none" stroke="${TOKENS.ringColour}" stroke-opacity="${TOKENS.ringOpacity}" stroke-width="${TOKENS.ringWidth}" stroke-dasharray="${TOKENS.ringOn} ${TOKENS.ringOff}"/>`,
    );
    for (let deg = 0; deg < 360; deg += M.RING_STEP_DEGREES) {
      const a = (deg * Math.PI) / 180;
      const p = { x: startPx.x + r * Math.sin(a), y: startPx.y - r * Math.cos(a) };
      if (p.x < input.band.left + M.RING_BAND_INSET || p.x > input.band.right - M.RING_BAND_INSET) continue;
      if (p.y > H - M.RING_BOTTOM_MIN) continue;
      ringPoints.push(p);
    }
    ringPoints.sort((a, b) => b.y - a.y); // starting from the lowest
  }

  // The open row's trip: walks as dots, the bus as one thick line, each stop a ring
  const stopsPx: Pt[] = [];
  const stopLines: Array<{ from: Pt; lines: string[] }> = [];
  const legs = input.open?.legs ?? [];
  for (const leg of legs) {
    const a = pxLL(leg.from);
    const b = pxLL(leg.to);
    if (leg.kind === 'walk') {
      parts.push(
        `<path data-layer="walk" d="M${fix(a.x)} ${fix(a.y)}L${fix(b.x)} ${fix(b.y)}" fill="none" stroke="${TOKENS.fallbackWalkDots}" stroke-width="${TOKENS.walkWidth}" stroke-linecap="round" stroke-dasharray="${TOKENS.walkOn} ${TOKENS.walkOff}"/>`,
      );
    } else {
      const d = `M${fix(a.x)} ${fix(a.y)}L${fix(b.x)} ${fix(b.y)}`;
      parts.push(`<path data-layer="bus" d="${d}" fill="none" stroke="${TOKENS.fallbackGround}" stroke-width="${TOKENS.busUnderlayWidth}" stroke-linecap="round"/>`);
      parts.push(`<path data-layer="bus-line" d="${d}" fill="none" stroke="${TOKENS.busFallback}" stroke-width="${TOKENS.busLineWidth}" stroke-linecap="round"/>`);
      for (const p of [a, b]) {
        parts.push(`<circle data-layer="stop" cx="${fix(p.x)}" cy="${fix(p.y)}" r="${STOP_PX}" fill="${TOKENS.fallbackGround}" stroke="${TOKENS.busFallback}" stroke-width="${TOKENS.stopEdgeWidth}"/>`);
        stopsPx.push(p);
      }
      stopLines.push({ from: a, lines: [leg.departClock, leg.boardingLabel] }, { from: b, lines: [leg.arriveClock, 'get off'] });
    }
  }

  // The start: a ring with a dot
  parts.push(
    `<circle data-layer="start" cx="${fix(startPx.x)}" cy="${fix(startPx.y)}" r="${START_PX}" fill="${TOKENS.fallbackAmber}" stroke="${TOKENS.fallbackLabel}" stroke-width="${TOKENS.startRingWidth / 2}"/>`,
  );

  // Marks: the foot of a row is its branch's position
  const foots = new Map<number, Foot>();
  for (const r of input.rows) foots.set(r.rowKey, pxLL(r.position));
  const stopRects: Rect[] = stopsPx.map((p) => ({ x: p.x - STOP_PX, y: p.y - STOP_PX, w: 2 * STOP_PX, h: 2 * STOP_PX }));
  const marks = placeMarks(input, foots, stopRects);
  for (const m of marks) {
    const top = { x: m.box.x + m.box.w / 2, y: m.box.y + m.box.h };
    const colour = m.grey ? TOKENS.branchOutLine : TOKENS.fallbackAmber;
    const width = m.grey ? TOKENS.branchOutLineWidth : 3;
    parts.push(
      `<path data-layer="stem" data-row="${m.rowKey}" d="M${fix(m.foot.x)} ${fix(m.foot.y)}L${fix(top.x)} ${fix(top.y)}" stroke="${colour}" stroke-width="${width}" stroke-linecap="round"/>`,
    );
  }

  // Closed branches: a cross for each whose foot is in the picture; a flag with its name and date only when a year is picked
  const crosses = placeCrosses(input, closedOfPick(input).map((b) => pxLL(b.position)), marks, stopRects, 0);
  if (crosses.length > 0) {
    const colour = input.yearPick === 'all' ? TOKENS.fallbackCross : TOKENS.fallbackPickedCross;
    parts.push(crossesSvg(crosses, { ground: TOKENS.fallbackGround, colour, stub: false }));
  }

  // Labels, in the order of "Labels"
  const lp: LabelPoints = {
    start: startPx,
    stops: input.view === 'this-trip' ? stopLines : [],
    ringAnchors: ringPoints,
    ringText: `${input.limitMinutes} min on foot`,
    closed: input.yearPick === 'all' ? [] : crosses.map((c) => ({ id: c.id, at: c.centre, lines: [c.bankName, `closed ${c.closedDate}`] })),
  };
  const obstacles: Rect[] = [
    ...marks.map((m) => m.box),
    ...stopRects,
    ...crosses.map(crossBox),
    { x: startPx.x - START_PX, y: startPx.y - START_PX, w: 2 * START_PX, h: 2 * START_PX },
    buttonsBox(input.band, input.scene),
  ];
  const labels = placeLabels(standardLabelRequests(input, lp), obstacles, input.band, input.scene);

  const overlays: Overlay[] = [...overlaysForMarks(input, marks), ...labelOverlays(input, lp, labels.placed)];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${FLAT_NAME}">${parts.join('')}</svg>`;
  return {
    mode: 'flat',
    svg,
    name: FLAT_NAME,
    credit: FLAT_CREDIT,
    overlays,
    crossesDrawn: crosses.length,
    lit: { well: 0, last5: 0, out: 0 },
  };
}

export const flatModule: PictureModule = { id: 'flat', compose: composeFlat };

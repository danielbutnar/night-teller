// The streets of the city (designed-screen Requirement 11, criteria 2 to 4). Follows "Streets" of docs/research/ui-3d.md.
// Pure. Every piece is graded by its midpoint, put into one of five bands by its depth in front of the camera, and drawn in
// one path for each (grade, class, band). Street names are not drawn in the city.
import { project, type Camera } from './camera.js';
import { toMetres, type LatLon, type Metres } from './geo.js';
import { gradeStreetPiece, type BusLight, type Grade } from './grade.js';
import * as M from './measures.js';
import type { PictureInput, StreetArea } from './picture-types.js';
import { TOKENS } from './tokens.js';

export type StreetClass = 1 | 2 | 3;
export type StreetBand = 0 | 1 | 2 | 3 | 4;
export type StreetLayerKind = 'out' | 'last5' | 'underlay' | 'well';

export interface StreetPath {
  id: string; // street-<kind>-<class>-<band>
  kind: StreetLayerKind;
  cls: StreetClass;
  band: StreetBand;
  segments: number;
  width: number; // px
  colour: string;
  opacity: number;
  d: string;
}

export interface StreetLayers {
  svg: string; // the street layers as one string, in drawing order
  paths: StreetPath[];
  pieces: { well: number; last5: number; out: number }; // counts of pieces drawn, by grade
}

const KIND_ORDER: StreetLayerKind[] = ['out', 'last5', 'underlay', 'well'];

function bandOf(depth: number): StreetBand {
  const limits = M.STREET_BAND_LIMITS_M;
  for (let i = 0; i < limits.length; i++) if (depth <= limits[i]) return i as StreetBand;
  return 4;
}

const outColour = (cls: StreetClass): string => (cls === 1 ? TOKENS.streetOutLarge : cls === 2 ? TOKENS.streetOutMiddle : TOKENS.streetOutSmall);
const inColour = (cls: StreetClass): string => (cls === 1 ? TOKENS.streetInLarge : cls === 2 ? TOKENS.streetInMiddle : TOKENS.streetInSmall);

const fix = (n: number): string => (Math.round(n * 10) / 10).toString();

// A point of the street file, in whole units from the origin, as metres east and north of the start.
function worldOf(area: StreetArea, start: LatLon, x: number, y: number): Metres {
  return toMetres({ lat: (area.originN5 + y) / 1e5, lon: (area.originE5 + x) / 1e5 }, start);
}

interface Group {
  kind: StreetLayerKind;
  cls: StreetClass;
  band: StreetBand;
  d: string[];
}

export function buildStreetLayers(input: PictureInput, cam: Camera, bus: BusLight | null): StreetLayers {
  const empty: StreetLayers = { svg: '', paths: [], pieces: { well: 0, last5: 0, out: 0 } };
  const area = input.streets;
  if (area === null) return empty;
  const start: LatLon = { lat: input.start.lat, lon: input.start.lon };
  const groups = new Map<string, Group>();
  const pieces = { well: 0, last5: 0, out: 0 };
  const add = (kind: StreetLayerKind, cls: StreetClass, band: StreetBand, segment: string): void => {
    const key = `${kind}-${cls}-${band}`;
    let g = groups.get(key);
    if (!g) {
      g = { kind, cls, band, d: [] };
      groups.set(key, g);
    }
    g.d.push(segment);
  };

  for (const street of area.streets) {
    const pts = street.p;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const a = worldOf(area, start, pts[i], pts[i + 1]);
      const b = worldOf(area, start, pts[i + 2], pts[i + 3]);
      const pa = project(cam, { x: a.east, y: a.north, z: 0 });
      const pb = project(cam, { x: b.east, y: b.north, z: 0 });
      if (pa === null || pb === null) continue; // both ends must be at least the near clip in front
      if (Math.max(pa.depth, pb.depth) > M.STREET_MAX_DEPTH) continue;
      const grade: Grade = gradeStreetPiece(a, b, input.limitMinutes, bus);
      const band = bandOf((pa.depth + pb.depth) / 2);
      const segment = `M${fix(pa.x)} ${fix(pa.y)}L${fix(pb.x)} ${fix(pb.y)}`;
      add(grade, street.c, band, segment);
      if (grade === 'well') add('underlay', street.c, band, segment);
      pieces[grade]++;
    }
  }

  const ordered = [...groups.values()].sort((x, y) => {
    const k = KIND_ORDER.indexOf(x.kind) - KIND_ORDER.indexOf(y.kind);
    if (k !== 0) return k;
    if (x.cls !== y.cls) return y.cls - x.cls; // small class first, large last
    return y.band - x.band; // farthest band first
  });

  const paths: StreetPath[] = ordered.map((g) => {
    const middle = M.STREET_BAND_MIDDLE_M[g.band];
    const classWidth = M.STREET_CLASS_WIDTH_M[g.cls - 1];
    const base = (classWidth * cam.focalPx) / middle;
    let factor: number;
    let colour: string;
    let opacity: number;
    if (g.kind === 'out') {
      factor = M.STREET_WIDTH_FACTOR_OUT;
      colour = outColour(g.cls);
      opacity = 1;
    } else if (g.kind === 'underlay') {
      factor = TOKENS.underlayWidthFactor;
      colour = TOKENS.underlayColour;
      opacity = TOKENS.underlayOpacity;
    } else {
      factor = M.STREET_WIDTH_FACTOR_IN;
      colour = inColour(g.cls);
      opacity = g.kind === 'well' ? TOKENS.streetWellOpacity : TOKENS.streetLastOpacity;
      if (g.band >= 3) opacity *= TOKENS.streetFarBandFactor; // the two farthest bands
    }
    return {
      id: `street-${g.kind}-${g.cls}-${g.band}`,
      kind: g.kind,
      cls: g.cls,
      band: g.band,
      segments: g.d.length,
      width: Math.max(M.MIN_STROKE, base * factor),
      colour,
      opacity,
      d: g.d.join(''),
    };
  });

  if (paths.length === 0) return empty;
  const body = paths
    .map((p) => {
      const filter = p.kind === 'underlay' ? ` style="filter:blur(${TOKENS.underlaySoftenPx}px)"` : '';
      return `<path data-layer="${p.id}" d="${p.d}" fill="none" stroke="${p.colour}" stroke-opacity="${Math.round(p.opacity * 1000) / 1000}" stroke-width="${Math.round(p.width * 100) / 100}" stroke-linecap="round" stroke-linejoin="round"${filter}/>`;
    })
    .join('');
  return { svg: body, paths, pieces };
}

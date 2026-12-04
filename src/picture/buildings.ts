// The buildings of the city (designed-screen Requirement 11, criteria 5 to 8). Follows "Buildings" of docs/research/ui-3d.md.
// Pure. Heights, selection, order, fading, far roofs, walls that face the camera, and the building of a branch.
//
// A row with no trip has no beam and no grey line; its building is drawn as any other building.
import { project, type Camera } from './camera.js';
import { toMetres, type LatLon, type Metres } from './geo.js';
import { gradeBuilding, type BusLight, type Grade } from './grade.js';
import * as M from './measures.js';
import type { BuildingArea, PictureInput } from './picture-types.js';
import { TOKENS, mixTokens, type ColourToken } from './tokens.js';

export type BuildingRole = 'plain' | 'branch-in' | 'branch-out' | 'closed';

// A building of the file, in metres east and north of the start.
export interface BuildingGeom {
  id: number; // the building's place in the file
  outline: Metres[];
  centre: Metres; // the mean of the corners
  kind: string;
  height: number | null;
  areaM2: number;
}

export interface DrawnBuilding {
  id: number;
  outline: Metres[];
  centre: Metres;
  kind: string;
  heightM: number; // as drawn, with the exaggeration
  depth: number; // the centre's distance in front of the camera
  grade: Grade;
  role: BuildingRole;
}

export interface EmittedBuilding {
  id: number;
  role: BuildingRole;
  grade: Grade;
  walls: number;
  fade: number; // the share mixed toward the ground colour
}

export interface BuildingLayers {
  svg: string;
  farRoofPaths: number; // at most one for each grade
  emitted: EmittedBuilding[]; // the buildings drawn one by one, in drawing order
}

const fix = (n: number): string => (Math.round(n * 10) / 10).toString();

function areaOf(outline: Metres[]): number {
  let s = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    s += a.east * b.north - b.east * a.north;
  }
  return Math.abs(s) / 2;
}

// The outline's corners without a closing repeat of the first point.
function corners(outline: Metres[]): Metres[] {
  const n = outline.length;
  if (n > 1 && outline[0].east === outline[n - 1].east && outline[0].north === outline[n - 1].north) return outline.slice(0, n - 1);
  return outline;
}

export function geomsOf(area: BuildingArea | null, start: LatLon): BuildingGeom[] {
  if (area === null) return [];
  return area.buildings.map((b, id) => {
    const outline: Metres[] = [];
    for (let i = 0; i + 1 < b.p.length; i += 2) {
      outline.push(toMetres({ lat: (area.originN5 + b.p[i + 1]) / 1e5, lon: (area.originE5 + b.p[i]) / 1e5 }, start));
    }
    const pts = corners(outline);
    const centre = {
      east: pts.reduce((s, p) => s + p.east, 0) / pts.length,
      north: pts.reduce((s, p) => s + p.north, 0) / pts.length,
    };
    return { id, outline: pts, centre, kind: b.k, height: b.h, areaM2: areaOf(pts) };
  });
}

// The height as drawn: the file's height where it has one, else by the value of the building tag, else by the area of the
// outline; times the exaggeration.
export function heightOf(kind: string, height: number | null, areaM2: number): number {
  let h: number;
  if (height !== null) h = height;
  else if (Object.prototype.hasOwnProperty.call(M.BUILDING_HEIGHT_BY_KIND_M, kind)) h = (M.BUILDING_HEIGHT_BY_KIND_M as Record<string, number>)[kind];
  else if (areaM2 > M.BUILDING_AREA_BIG_M2) h = M.BUILDING_HEIGHT_BIG_M;
  else if (areaM2 > M.BUILDING_AREA_MIDDLE_M2) h = M.BUILDING_HEIGHT_MIDDLE_M;
  else h = M.BUILDING_HEIGHT_SMALL_M;
  return h * M.HEIGHT_EXAGGERATION;
}

// The building of a branch: the building whose centre is nearest the branch's position, within the radius. Null when none.
export function branchBuilding(position: Metres, buildings: BuildingGeom[]): BuildingGeom | null {
  let best: BuildingGeom | null = null;
  let bestD = Infinity;
  for (const b of buildings) {
    const d = Math.hypot(b.centre.east - position.east, b.centre.north - position.north);
    if (d <= M.BRANCH_BUILDING_RADIUS_M && d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

const ROLE_PRIORITY: Record<BuildingRole, number> = { plain: 0, closed: 1, 'branch-out': 2, 'branch-in': 3 };

export function selectBuildings(input: PictureInput, cam: Camera, bus: BusLight | null): DrawnBuilding[] {
  const start: LatLon = { lat: input.start.lat, lon: input.start.lon };
  const geoms = geomsOf(input.buildings, start);
  if (geoms.length === 0) return [];

  const roles = new Map<number, BuildingRole>();
  const give = (id: number, role: BuildingRole): void => {
    const had = roles.get(id) ?? 'plain';
    if (ROLE_PRIORITY[role] > ROLE_PRIORITY[had]) roles.set(id, role);
  };
  for (const r of input.rows) {
    if (r.reach === 'no-trip') continue;
    const b = branchBuilding(toMetres(r.position, start), geoms);
    if (b) give(b.id, r.reach === 'in' ? 'branch-in' : 'branch-out');
  }
  // a closed branch that shares a building with a branch of the list leaves the building the list's
  for (const c of input.closed?.branches ?? []) {
    const b = branchBuilding(toMetres(c.position, start), geoms);
    if (b) give(b.id, 'closed');
  }

  const out: DrawnBuilding[] = [];
  for (const g of geoms) {
    const c = project(cam, { x: g.centre.east, y: g.centre.north, z: 0 });
    if (c === null || c.depth < M.BUILDING_MIN_DEPTH || c.depth > M.BUILDING_MAX_DEPTH) continue;
    if (c.x < -M.BUILDING_SIDE_PX || c.x > input.scene.width + M.BUILDING_SIDE_PX) continue;
    if (c.y > input.scene.height + M.BUILDING_BELOW_PX) continue;
    // a building with any corner nearer than the near clip is left out whole
    if (g.outline.some((p) => project(cam, { x: p.east, y: p.north, z: 0 }) === null)) continue;
    out.push({
      id: g.id,
      outline: g.outline,
      centre: g.centre,
      kind: g.kind,
      heightM: heightOf(g.kind, g.height, g.areaM2),
      depth: c.depth,
      grade: gradeBuilding(g.outline, input.limitMinutes, bus),
      role: roles.get(g.id) ?? 'plain',
    });
  }
  return out;
}

// The share mixed toward the ground colour: nothing nearer than d, then (distance less d) over 5,200 m, at most 1, times 0.8
// out of reach and 0.4 in reach.
export function fadeShare(depth: number, dFit: number, grade: Grade): number {
  if (depth <= dFit) return 0;
  const base = Math.min(1, (depth - dFit) / M.FADE_SPAN_M);
  return base * (grade === 'out' ? M.FADE_FACTOR_OUT : M.FADE_FACTOR_IN);
}

interface Tones {
  roof: ColourToken;
  lit: ColourToken;
  dark: ColourToken;
}

function tonesOf(b: DrawnBuilding): Tones {
  if (b.role === 'branch-in') return { roof: 'branchInRoof', lit: 'branchInWallLit', dark: 'branchInWallDark' };
  if (b.role === 'branch-out') return { roof: 'branchOutRoof', lit: 'branchOutWallLit', dark: 'branchOutWallDark' };
  if (b.role === 'closed') return { roof: 'closedRoof', lit: 'closedWallLit', dark: 'closedWallDark' };
  if (b.grade === 'well') return { roof: 'wellRoof', lit: 'wellWallLit', dark: 'wellWallDark' };
  if (b.grade === 'last5') return { roof: 'lastRoof', lit: 'lastWallLit', dark: 'lastWallDark' };
  return { roof: 'outRoof', lit: 'outWallLit', dark: 'outWallDark' };
}

export function buildBuildingLayers(buildings: DrawnBuilding[], cam: Camera, crossed: ReadonlySet<number> = new Set()): BuildingLayers {
  if (buildings.length === 0) return { svg: '', farRoofPaths: 0, emitted: [] };
  const dFit = M.FADE_D_SHARE * Math.hypot(cam.pos.x - cam.target.x, cam.pos.y - cam.target.y, cam.pos.z - cam.target.z);
  const far: DrawnBuilding[] = [];
  const near: DrawnBuilding[] = [];
  for (const b of buildings) {
    // never merged: the building of a branch of the list and of a closed branch
    if (b.role === 'plain' && b.depth >= dFit + M.FAR_ROOF_BEYOND) far.push(b);
    else near.push(b);
  }

  const parts: string[] = [];

  // far roofs: the roof alone, all of one grade in one path, drawn before every other building
  let farRoofPaths = 0;
  for (const grade of ['out', 'last5', 'well'] as const) {
    const d: string[] = [];
    for (const b of far) {
      if (b.grade !== grade) continue;
      const pts = b.outline.map((p) => project(cam, { x: p.east, y: p.north, z: b.heightM }));
      if (pts.some((q) => q === null)) continue;
      d.push(`M${pts.map((q) => `${fix(q!.x)} ${fix(q!.y)}`).join('L')}Z`);
    }
    if (d.length === 0) continue;
    const roofToken = tonesOf({ ...far[0], grade, role: 'plain' }).roof;
    const colour = mixTokens(roofToken, 'ground', grade === 'out' ? M.FAR_ROOF_MIX_OUT : M.FAR_ROOF_MIX_IN);
    parts.push(`<path data-layer="roofs-far-${grade}" d="${d.join('')}" fill="${colour}"/>`);
    farRoofPaths++;
  }

  near.sort((a, b) => b.depth - a.depth || a.id - b.id);
  const emitted: EmittedBuilding[] = [];
  for (const b of near) {
    const tones = tonesOf(b);
    const fade = b.role === 'plain' ? fadeShare(b.depth, dFit, b.grade) : 0;
    const colourOf = (t: ColourToken): string => (fade === 0 ? TOKENS[t] : mixTokens(t, 'ground', fade));
    const roofColour = colourOf(tones.roof);
    const litColour = colourOf(tones.lit);
    const darkColour = colourOf(tones.dark);

    const cs = b.outline;
    // the outward side of an edge depends on the way the outline runs
    let signed = 0;
    for (let i = 0; i < cs.length; i++) {
      const p = cs[i];
      const q = cs[(i + 1) % cs.length];
      signed += p.east * q.north - q.east * p.north;
    }
    const sign = signed >= 0 ? 1 : -1; // counter-clockwise: the outside is on the right of the edge
    const group: string[] = [];
    let walls = 0;
    for (let i = 0; i < cs.length; i++) {
      const p = cs[i];
      const q = cs[(i + 1) % cs.length];
      const dx = q.east - p.east;
      const dy = q.north - p.north;
      const nx = sign * dy;
      const ny = -sign * dx;
      const mx = (p.east + q.east) / 2;
      const my = (p.north + q.north) / 2;
      if (nx * (cam.pos.x - mx) + ny * (cam.pos.y - my) <= 0) continue; // faces away from the camera
      const corners4 = [
        project(cam, { x: p.east, y: p.north, z: 0 }),
        project(cam, { x: q.east, y: q.north, z: 0 }),
        project(cam, { x: q.east, y: q.north, z: b.heightM }),
        project(cam, { x: p.east, y: p.north, z: b.heightM }),
      ];
      if (corners4.some((c) => c === null)) continue;
      const facesStart = nx * (0 - mx) + ny * (0 - my) > 0;
      const d = `M${corners4.map((c) => `${fix(c!.x)} ${fix(c!.y)}`).join('L')}Z`;
      group.push(`<path data-wall="${walls}" d="${d}" fill="${facesStart ? litColour : darkColour}"/>`);
      walls++;
    }

    if (b.role === 'branch-in') {
      const ground = project(cam, { x: b.centre.east, y: b.centre.north, z: 0 });
      if (ground !== null) {
        const unit = Math.max(M.BRANCH_POOL_MIN_PX, (M.BRANCH_POOL_METRES * cam.focalPx) / ground.depth);
        group.push(
          `<ellipse data-pool="${b.id}" cx="${fix(ground.x)}" cy="${fix(ground.y)}" rx="${fix(unit * M.BRANCH_POOL_SIDE)}" ry="${fix(unit * M.BRANCH_POOL_UPDOWN)}" fill="${TOKENS.branchPool}" fill-opacity="${TOKENS.branchPoolOpacity}" style="filter:blur(${fix(unit * M.BRANCH_POOL_SOFTEN)}px)"/>`,
        );
      }
    }

    const roof = b.outline.map((p) => project(cam, { x: p.east, y: p.north, z: b.heightM }));
    if (roof.every((q) => q !== null)) {
      let edge = '';
      if (b.role === 'branch-in') edge = ` stroke="${TOKENS.branchInOutline}" stroke-width="${TOKENS.branchInOutlineWidth}"`;
      else if (b.role === 'closed' && crossed.has(b.id)) edge = ` stroke="${TOKENS.closedOutline}" stroke-width="${TOKENS.closedOutlineWidth}"`;
      else if (b.role === 'plain' && b.grade === 'well' && b.depth <= TOKENS.wellRoofEdgeRangeM) {
        edge = ` stroke="${TOKENS.wellRoofEdge}" stroke-opacity="${TOKENS.wellRoofEdgeOpacity}" stroke-width="${TOKENS.wellRoofEdgeWidth}"`;
      }
      group.push(`<path data-roof="${b.id}" d="M${roof.map((q) => `${fix(q!.x)} ${fix(q!.y)}`).join('L')}Z" fill="${roofColour}"${edge}/>`);
    }
    parts.push(`<g data-building="${b.id}" data-role="${b.role}">${group.join('')}</g>`);
    emitted.push({ id: b.id, role: b.role, grade: b.grade, walls, fade });
  }

  return { svg: parts.join(''), farRoofPaths, emitted };
}

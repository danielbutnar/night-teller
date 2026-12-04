// The camera and its fit (designed-screen Requirement 9). Follows "The camera" of docs/research/ui-3d.md.
// Pure: a function of the Picture_Input alone. The world is in metres, x east, y north, z up, from the start.
import { toMetres } from './geo.js';
import * as M from './measures.js';
import type { PictureInput } from './picture-types.js';
import type { Band } from './rects.js';

export type V3 = { x: number; y: number; z: number };

export interface Camera {
  pos: V3;
  target: V3;
  focalPx: number;
  centre: { x: number; y: number }; // pixel centre of the picture
  forward: V3;
  right: V3;
  up: V3;
}

export interface Projected {
  x: number;
  y: number;
  depth: number; // the forward part, in metres
}

export interface Scene {
  width: number;
  height: number;
}

const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const scale = (a: V3, k: number): V3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const cross = (a: V3, b: V3): V3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const norm = (a: V3): V3 => {
  const l = Math.hypot(a.x, a.y, a.z);
  return l === 0 ? { x: 0, y: 1, z: 0 } : scale(a, 1 / l);
};

// Builds the camera's three directions. Forward is the line to the point looked at; right is level with the ground and
// to the right hand of forward (looking north, right is east); up is square to both and points to the sky.
export function deriveCamera(pos: V3, target: V3, focalPx: number, centre: { x: number; y: number }): Camera {
  const forward = norm(sub(target, pos));
  const flat = Math.hypot(forward.x, forward.y);
  const right: V3 = flat < 1e-9 ? { x: 1, y: 0, z: 0 } : { x: forward.y / flat, y: -forward.x / flat, z: 0 };
  const up = cross(right, forward);
  return { pos, target, focalPx, centre, forward, right, up };
}

// A point whose depth is under the near clip is not drawn: null.
export function project(c: Camera, p: V3): Projected | null {
  const d = sub(p, c.pos);
  const depth = dot(d, c.forward);
  if (depth < M.NEAR_CLIP) return null;
  return {
    x: c.centre.x + (c.focalPx * dot(d, c.right)) / depth,
    y: c.centre.y - (c.focalPx * dot(d, c.up)) / depth,
    depth,
  };
}

// The inverse on the ground plane (z = 0). Null when the pixel looks at or above the horizon.
export function unprojectGround(c: Camera, x: number, y: number): V3 | null {
  const dir: V3 = {
    x: c.forward.x + (c.right.x * (x - c.centre.x)) / c.focalPx + (c.up.x * (c.centre.y - y)) / c.focalPx,
    y: c.forward.y + (c.right.y * (x - c.centre.x)) / c.focalPx + (c.up.y * (c.centre.y - y)) / c.focalPx,
    z: c.forward.z + (c.right.z * (x - c.centre.x)) / c.focalPx + (c.up.z * (c.centre.y - y)) / c.focalPx,
  };
  if (dir.z >= 0) return null;
  const t = -c.pos.z / dir.z;
  if (t <= 0) return null;
  return { x: c.pos.x + dir.x * t, y: c.pos.y + dir.y * t, z: 0 };
}

const metresOf = (input: PictureInput, p: { lat: number; lon: number }): V3 => {
  const m = toMetres(p, input.start);
  return { x: m.east, y: m.north, z: 0 };
};

const centreOf = (input: PictureInput): { x: number; y: number } => ({
  x: (input.band.left + input.band.right) / 2,
  y: input.scene.height * M.CENTRE_DOWN,
});

const NO_ANSWER_DIRECTION: V3 = { x: M.WIDER_EAST_PART, y: M.WIDER_NORTH_PART, z: 0 };

// What must be seen. "This trip": the start, the open row's branch, every other branch in reach and both stops of a bus
// trip. "Wider area": the start and every branch of the list. With no open row in "This trip", the start alone.
export function mustSeePoints(input: PictureInput): V3[] {
  const points: V3[] = [{ x: 0, y: 0, z: 0 }];
  if (input.view === 'wider-area') {
    for (const r of input.rows) points.push(metresOf(input, r.position));
    return points;
  }
  const open = input.rows.find((r) => r.rowKey === input.openRowKey);
  if (!open) return points;
  points.push(metresOf(input, open.position));
  for (const r of input.rows) if (r !== open && r.reach === 'in') points.push(metresOf(input, r.position));
  for (const leg of input.open?.legs ?? []) {
    if (leg.kind === 'ride') {
      points.push(metresOf(input, leg.from));
      points.push(metresOf(input, leg.to));
    }
  }
  return points;
}

// The direction of "This trip": along the line on the ground from the start to the open row's branch.
function tripDirection(input: PictureInput): V3 {
  const open = input.rows.find((r) => r.rowKey === input.openRowKey);
  if (open) {
    const b = metresOf(input, open.position);
    if (Math.hypot(b.x, b.y) > 1e-6) return norm({ x: b.x, y: b.y, z: 0 });
  }
  return norm(NO_ANSWER_DIRECTION);
}

// The camera of "This trip", before the fit.
export function viewThisTrip(input: PictureInput, mustSee: V3[]): Camera {
  const d = tripDirection(input);
  const r: V3 = { x: d.y, y: -d.x, z: 0 };
  const points = mustSee.length > 0 ? mustSee : [{ x: 0, y: 0, z: 0 }];
  let rear = Infinity;
  let front = -Infinity;
  let left = Infinity;
  let rightMost = -Infinity;
  for (const p of points) {
    const along = dot(p, d);
    const side = dot(p, r);
    rear = Math.min(rear, along);
    front = Math.max(front, along);
    left = Math.min(left, side);
    rightMost = Math.max(rightMost, side);
  }
  const length = front - rear;
  const side = (left + rightMost) / 2;
  const at = (along: number, z: number): V3 => ({
    x: d.x * along + r.x * side,
    y: d.y * along + r.y * side,
    z,
  });
  const pos = at(rear - (M.THIS_TRIP_BEHIND_BASE + M.THIS_TRIP_BEHIND_PER_LENGTH * length), M.THIS_TRIP_UP_BASE + M.THIS_TRIP_UP_PER_LENGTH * length);
  const target = at(rear + M.THIS_TRIP_LOOK_ALONG * Math.min(length, M.THIS_TRIP_LOOK_CAP), 0);
  return deriveCamera(pos, target, M.THIS_TRIP_FOCAL * input.scene.height, centreOf(input));
}

// The camera of "Wider area", before the fit.
export function viewWider(input: PictureInput, mustSee: V3[]): Camera {
  const d = norm(NO_ANSWER_DIRECTION);
  const points = mustSee.length > 0 ? mustSee : [{ x: 0, y: 0, z: 0 }];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const target: V3 = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 - M.WIDER_LOOK_SOUTH, z: 0 };
  const pos: V3 = {
    x: target.x - d.x * M.WIDER_BACK - M.WIDER_WEST,
    y: target.y - d.y * M.WIDER_BACK,
    z: M.WIDER_UP,
  };
  return deriveCamera(pos, target, M.WIDER_FOCAL * input.scene.height, centreOf(input));
}

// True when every point projects inside the band's margins and the vertical margins. A point under the near clip is outside.
export function allInside(c: Camera, points: V3[], band: Band, scene: Scene): boolean {
  for (const p of points) {
    const q = project(c, p);
    if (q === null) return false;
    if (q.x < band.left + M.FIT_SIDE || q.x > band.right - M.FIT_SIDE) return false;
    if (q.y < scene.height * M.FIT_TOP || q.y > scene.height * (1 - M.FIT_BOTTOM)) return false;
  }
  return true;
}

// Backs the camera away from the point it looks at until every must-see point is inside, or `maxSteps` steps are made.
// Each step multiplies the whole vector from the target to the camera, height included, so the angle never changes.
// A view that never fits is left at its last step.
export function fitCamera(c: Camera, mustSee: V3[], band: Band, scene: Scene, maxSteps: number): Camera {
  let cam = c;
  let steps = 0;
  while (steps < maxSteps && !allInside(cam, mustSee, band, scene)) {
    const v = scale(sub(cam.pos, cam.target), M.FIT_BACKOFF);
    cam = deriveCamera({ x: cam.target.x + v.x, y: cam.target.y + v.y, z: cam.target.z + v.z }, cam.target, cam.focalPx, cam.centre);
    steps++;
  }
  return cam;
}

// The whole frame: the view for the input, fitted, with the step cap of that view.
export function frameCamera(input: PictureInput): Camera {
  const must = mustSeePoints(input);
  if (input.view === 'this-trip') {
    return fitCamera(viewThisTrip(input, must), must, input.band, input.scene, M.FIT_STEPS_THIS_TRIP);
  }
  return fitCamera(viewWider(input, must), must, input.band, input.scene, M.FIT_STEPS_WIDER);
}

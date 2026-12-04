// The placing of labels (designed-screen Requirement 13). Follows "Labels" of docs/research/ui-3d.md. Pure.
// A label is never forced: with no free place it is left out and its mark stays.
import * as M from './measures.js';
import type { Overlay, PictureInput } from './picture-types.js';
import { insideBand, overlaps, type Band, type Rect } from './rects.js';

export type LabelKind = 'start' | 'stop-1' | 'stop-2' | 'closed' | 'ring';

export interface LabelRequest {
  id: string;
  kind: LabelKind;
  anchor: { x: number; y: number };
  // For the ring: more points to try, in order, after the anchor (a point every few degrees round the ring).
  alternates?: Array<{ x: number; y: number }>;
  size: { w: number; h: number };
  gap: number;
}

export interface PlacedLabel {
  id: string;
  box: Rect;
  line: boolean; // a label in one of the far places gets a line to its point
}

interface Candidate {
  box: Rect;
  line: boolean;
}

// The places of a label, in order, around one point (ui-3d.md, "Labels"): right, left, below, above; the four corners; the
// four corners farther out; the far places.
function candidatesAt(p: { x: number; y: number }, size: { w: number; h: number }, gap: number): Candidate[] {
  const { w, h } = size;
  const at = (x: number, y: number, line = false): Candidate => ({ box: { x, y, w, h }, line });
  const list: Candidate[] = [
    at(p.x + gap, p.y - h / 2), // right
    at(p.x - gap - w, p.y - h / 2), // left
    at(p.x - w / 2, p.y + gap), // below
    at(p.x - w / 2, p.y - gap - h), // above
    at(p.x + gap, p.y + gap), // right and below
    at(p.x - gap - w, p.y + gap), // left and below
    at(p.x + gap, p.y - gap - h), // right and above
    at(p.x - gap - w, p.y - gap - h), // left and above
  ];
  const sx = gap * M.LABEL_CORNER_FAR_SIDE;
  const sy = gap * M.LABEL_CORNER_FAR_UPDOWN;
  list.push(at(p.x + sx, p.y + sy), at(p.x - sx - w, p.y + sy), at(p.x - sx - w, p.y - sy - h), at(p.x + sx, p.y - sy - h));
  for (const dist of M.LABEL_FAR_DISTANCES) {
    for (const level of M.LABEL_FAR_LEVELS) {
      list.push(at(p.x + dist, p.y + level - h / 2, true), at(p.x - dist - w, p.y + level - h / 2, true));
    }
  }
  return list;
}

// The ring's four places at each point: centred under it, centred above it, to its right, to its left (level with the point).
function ringCandidatesAt(p: { x: number; y: number }, size: { w: number; h: number }): Candidate[] {
  const { w, h } = size;
  const at = (x: number, y: number): Candidate => ({ box: { x, y, w, h }, line: false });
  return [
    at(p.x - w / 2, p.y + M.RING_GAP_BELOW_ABOVE),
    at(p.x - w / 2, p.y - M.RING_GAP_BELOW_ABOVE - h),
    at(p.x + M.RING_GAP_SIDE, p.y - h / 2),
    at(p.x - M.RING_GAP_SIDE - w, p.y - h / 2),
  ];
}

// Places the requests in the order given (the order of "Labels": the start flag, the stops, the closed flags from bottom to
// top, the ring). A label takes the first place that is clear of every obstacle and every label placed, inside the band by
// the inset, more than the top limit under the scene's top and more than the bottom limit above its bottom.
export function placeLabels(
  requests: LabelRequest[],
  obstacles: Rect[],
  band: Band,
  scene: { width: number; height: number },
): { placed: PlacedLabel[]; omitted: string[] } {
  const placed: PlacedLabel[] = [];
  const omitted: string[] = [];
  for (const r of requests) {
    let found: Candidate | null = null;
    const anchors = [r.anchor, ...(r.alternates ?? [])];
    outer: for (const a of anchors) {
      const list = r.kind === 'ring' ? ringCandidatesAt(a, r.size) : candidatesAt(a, r.size, r.gap);
      for (const c of list) {
        const b = c.box;
        if (!insideBand(b, band, M.LABEL_INSET)) continue;
        if (!(b.y > M.LABEL_TOP_MIN)) continue;
        if (!(scene.height - (b.y + b.h) > M.LABEL_BOTTOM_MIN)) continue;
        if (obstacles.some((o) => overlaps(b, o, M.LABEL_CLEAR_SIDE, M.LABEL_CLEAR_UPDOWN))) continue;
        if (placed.some((p) => overlaps(b, p.box, M.LABEL_CLEAR_SIDE, M.LABEL_CLEAR_UPDOWN))) continue;
        found = c;
        break outer;
      }
    }
    if (found === null) omitted.push(r.id);
    else placed.push({ id: r.id, box: found.box, line: found.line });
  }
  return { placed, omitted };
}

// The box that holds the two view buttons and the credit, at the band's bottom left.
export function buttonsBox(band: Band, scene: { width: number; height: number }): Rect {
  return { x: band.left, y: scene.height - M.LABEL_BOX_BUTTONS_HEIGHT, w: M.LABEL_BOX_BUTTONS_WIDTH, h: M.LABEL_BOX_BUTTONS_HEIGHT };
}

// A size for a label of the given lines of text, from the number of characters.
export function labelSize(lines: string[]): { w: number; h: number } {
  const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
  return { w: Math.ceil(longest * 8 + 12), h: lines.length * 18 + 8 };
}

export interface LabelPoints {
  start: { x: number; y: number };
  // Both stops of a bus trip with their texts, for "This trip" only.
  stops: Array<{ from: { x: number; y: number }; lines: string[] }>;
  ringAnchors: Array<{ x: number; y: number }>; // points round the ring that pass the band and horizon tests, lowest first
  ringText: string;
  // The closed branches' flags, only when a year is picked: the point of each cross's centre, and its two lines.
  closed?: Array<{ id: string; at: { x: number; y: number }; lines: string[] }>;
}

// The requests of one picture, in the order of "Labels", for both modules.
export function standardLabelRequests(input: PictureInput, points: LabelPoints): LabelRequest[] {
  const out: LabelRequest[] = [];
  const startLines = ['You start here', input.start.postcode];
  out.push({ id: 'start', kind: 'start', anchor: points.start, size: labelSize(startLines), gap: M.LABEL_GAP_START });
  if (input.view === 'this-trip') {
    points.stops.forEach((s, i) => {
      out.push({ id: `stop-${i + 1}`, kind: i === 0 ? 'stop-1' : 'stop-2', anchor: s.from, size: labelSize(s.lines), gap: i === 0 ? M.LABEL_GAP_STOP_1 : M.LABEL_GAP_STOP_2 });
    });
  }
  // The closed branches' flags from the bottom of the picture upwards, before the ring's label.
  const closed = [...(points.closed ?? [])].sort((a, b) => b.at.y - a.at.y);
  for (const c of closed) {
    out.push({ id: `closed-${c.id}`, kind: 'closed', anchor: c.at, size: labelSize(c.lines), gap: M.LABEL_GAP_CLOSED });
  }
  if (points.ringAnchors.length > 0) {
    out.push({
      id: 'ring',
      kind: 'ring',
      anchor: points.ringAnchors[0],
      alternates: points.ringAnchors.slice(1),
      size: labelSize([points.ringText]),
      gap: M.RING_GAP_BELOW_ABOVE,
    });
  }
  return out;
}

// The overlay records of the placed labels, for both modules. The label texts come from the requests' lines.
export function labelOverlays(input: PictureInput, points: LabelPoints, placed: PlacedLabel[]): Overlay[] {
  const out: Overlay[] = [];
  for (const p of placed) {
    if (p.id === 'start') out.push({ kind: 'start-flag', text: ['You start here', input.start.postcode], x: p.box.x, y: p.box.y });
    else if (p.id === 'ring') out.push({ kind: 'ring-label', text: points.ringText, x: p.box.x, y: p.box.y });
    else if (p.id.startsWith('closed-')) {
      const c = points.closed?.find((k) => `closed-${k.id}` === p.id);
      if (c !== undefined) out.push({ kind: 'closed-flag', id: c.id, text: c.lines, x: p.box.x, y: p.box.y });
    } else {
      const i = Number(p.id.slice('stop-'.length)) - 1;
      out.push({ kind: 'stop-label', text: points.stops[i].lines, x: p.box.x, y: p.box.y });
    }
  }
  return out;
}

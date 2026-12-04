// The placing of beams, flags and badges (designed-screen Requirement 12). Follows "Beams, flags and badges" of
// docs/research/ui-3d.md. Pure: it works on pixel positions and takes the foot of each row as input, so that the flat map
// and the city share it.
import * as M from './measures.js';
import type { Overlay, PictureClosed, PictureInput, PictureRow } from './picture-types.js';
import { insideBand, overlaps, type Rect } from './rects.js';
import { TOKENS } from './tokens.js';

export interface Foot {
  x: number;
  y: number;
}

export interface Mark {
  rowKey: number;
  kind: 'flag' | 'badge';
  box: Rect;
  foot: Foot;
  beamTop: number; // the pixel row of the top of the beam, where the mark's lower edge stands before it is moved
  grey: boolean;
  forced: boolean; // no place of the list was free, so the first place was taken
}

const stacked = (input: PictureInput): boolean => input.layout === 'stacked';

// A row is in the picture, and has a mark, only when it has a trip and its foot is at least 24 px inside each side of the
// band and at least 20 px above the scene's bottom.
export function inPicture(input: PictureInput, row: PictureRow, foot: Foot | undefined): boolean {
  if (row.reach === 'no-trip' || foot === undefined) return false;
  if (foot.x < input.band.left + M.FOOT_SIDE_INSET || foot.x > input.band.right - M.FOOT_SIDE_INSET) return false;
  return foot.y <= input.scene.height - M.FOOT_BOTTOM_INSET;
}

// The height of a beam from its foot: by the view and by whether the row is the open one, shortened where its top would
// come within the top limit of the scene's top, never under the minimum. The stacked layout takes the stated smaller measures.
export function beamLength(input: PictureInput, open: boolean, footY: number): number {
  const small = stacked(input);
  let length: number;
  if (input.view === 'this-trip') {
    length = open ? (small ? M.STACKED_BEAM_OPEN_THIS_TRIP : M.BEAM_OPEN_THIS_TRIP) : small ? M.STACKED_BEAM_OTHER_THIS_TRIP : M.BEAM_OTHER_THIS_TRIP;
  } else {
    length = open ? (small ? M.STACKED_BEAM_OPEN_WIDER : M.BEAM_OPEN_WIDER) : small ? M.STACKED_BEAM_OTHER_WIDER : M.BEAM_OTHER_WIDER;
  }
  const topLimit = small ? M.STACKED_BEAM_TOP_LIMIT : M.BEAM_TOP_LIMIT;
  if (footY - length < topLimit) length = Math.max(M.BEAM_MIN, footY - topLimit);
  return length;
}

// Places the marks: the open row's flag first, then the badges in list order. Each takes the first place of the list for
// the view that is clear, inside the band, below the top limit and clear of every stop. If none is free it takes the first
// place and is marked forced. A row in the picture never loses its mark.
export function placeMarks(input: PictureInput, foots: Map<number, Foot>, stops: Rect[]): Mark[] {
  const places = input.view === 'this-trip' ? M.PLACES_THIS_TRIP : M.PLACES_WIDER;
  const topMin = stacked(input) ? M.STACKED_MARK_TOP_MIN : M.MARK_TOP_MIN;
  const open = input.rows.find((r) => r.rowKey === input.openRowKey);
  const order = [...(open ? [open] : []), ...input.rows.filter((r) => r !== open)];
  const placed: Mark[] = [];
  for (const row of order) {
    const foot = foots.get(row.rowKey);
    if (!inPicture(input, row, foot) || foot === undefined) continue;
    const isOpen = row === open;
    const w = isOpen ? M.FLAG_WIDTH : M.BADGE_SIZE;
    const h = isOpen ? M.FLAG_HEIGHT : M.BADGE_SIZE;
    const top = foot.y - beamLength(input, isOpen, foot.y);
    const boxAt = (p: { dx: number; dy: number }): Rect => ({ x: foot.x - w / 2 + p.dx, y: top - h + p.dy, w, h });
    let chosen: Rect | null = null;
    for (const p of places) {
      const box = boxAt(p);
      if (placed.some((m) => overlaps(box, m.box, M.MARK_CLEAR, M.MARK_CLEAR))) continue;
      if (!insideBand(box, input.band, M.MARK_INSET)) continue;
      if (!(box.y > topMin)) continue;
      if (stops.some((s) => overlaps(box, s, M.STOP_CLEAR, M.STOP_CLEAR))) continue;
      chosen = box;
      break;
    }
    const forced = chosen === null;
    placed.push({
      rowKey: row.rowKey,
      kind: isOpen ? 'flag' : 'badge',
      box: chosen ?? boxAt(places[0]),
      foot,
      beamTop: top,
      grey: row.reach === 'out',
      forced,
    });
  }
  return placed;
}

// ---- Closed branches: the crosses (designed-screen Requirement 16; "Closed branches" of ui-3d.md) ----

// The closed branches the picture draws: all of them with "All", else those of the picked year or of before 2019.
export function closedOfPick(input: PictureInput): PictureClosed['branches'] {
  const all = input.closed?.branches ?? [];
  if (input.yearPick === 'all') return all;
  if (input.yearPick === 'before-2019') return all.filter((b) => b.year < 2019);
  return all.filter((b) => b.year === input.yearPick);
}

export interface Cross {
  id: string;
  index: number; // the place of the branch in `closedOfPick`
  bankName: string;
  closedDate: string;
  foot: Foot; // after any move aside
  centre: Foot; // where the cross itself stands: the stub's height above the foot
}

// A cross is drawn when its foot is at least 10 px inside each side of the band, more than 80 px under the scene's top and
// at least 12 px above its bottom. A foot that is null (no foot, or beyond 7,000 m) is not drawn. A cross within 26 px
// sideways and 40 px up or down of a point is put 28 px to the side of that point, on the side where it already stands; the
// points are tested in turn: the feet of the beams, the point 16 px under the centre of each placed badge or flag, the stops.
export function placeCrosses(
  input: PictureInput,
  feet: Array<Foot | null>,
  marks: Mark[],
  stops: Rect[],
  stubHeight: number = TOKENS.closedStubHeight,
): Cross[] {
  const branches = closedOfPick(input);
  const points: Foot[] = [
    ...marks.filter((m) => !m.grey).map((m) => m.foot),
    ...marks.map((m) => ({ x: m.box.x + m.box.w / 2, y: m.box.y + m.box.h / 2 + M.CROSS_BADGE_DROP })),
    ...stops.map((s) => ({ x: s.x + s.w / 2, y: s.y + s.h / 2 })),
  ];
  const out: Cross[] = [];
  branches.forEach((b, index) => {
    const f = feet[index];
    if (f === null || f === undefined) return;
    if (f.x < input.band.left + M.CLOSED_FOOT_SIDE_INSET || f.x > input.band.right - M.CLOSED_FOOT_SIDE_INSET) return;
    if (!(f.y > M.CLOSED_FOOT_TOP_MIN) || f.y > input.scene.height - M.CLOSED_FOOT_BOTTOM_INSET) return;
    let x = f.x;
    for (const p of points) {
      if (Math.abs(x - p.x) < M.CROSS_NEAR_SIDE && Math.abs(f.y - p.y) < M.CROSS_NEAR_UPDOWN) x = x >= p.x ? p.x + M.CROSS_SHIFT : p.x - M.CROSS_SHIFT;
    }
    out.push({ id: b.id, index, bankName: b.bankName, closedDate: b.closedDate, foot: { x, y: f.y }, centre: { x, y: f.y - stubHeight } });
  });
  return out;
}

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString();

// One group for each cross: the stub (where there is one), the cross over a halo in the ground colour. The group carries the
// branch's place in the list, never its name.
export function crossesSvg(crosses: Cross[], style: { ground: string; colour: string; stub: boolean }): string {
  const h = TOKENS.closedCrossSize / 2;
  return crosses
    .map((c) => {
      const { x, y } = c.centre;
      const stub = style.stub
        ? `<path data-layer="stub" d="M${r1(c.foot.x - TOKENS.closedStubFootWidth / 2)} ${r1(c.foot.y)}L${r1(x - TOKENS.closedStubTopWidth / 2)} ${r1(y)}L${r1(x + TOKENS.closedStubTopWidth / 2)} ${r1(y)}L${r1(c.foot.x + TOKENS.closedStubFootWidth / 2)} ${r1(c.foot.y)}Z" fill="${TOKENS.closedStub}" fill-opacity="${TOKENS.closedStubOpacity}"/>`
        : '';
      const d = `M${r1(x - h)} ${r1(y - h)}L${r1(x + h)} ${r1(y + h)}M${r1(x + h)} ${r1(y - h)}L${r1(x - h)} ${r1(y + h)}`;
      return (
        `<g data-layer="cross" data-closed="${c.index}">${stub}` +
        `<path d="${d}" fill="none" stroke="${style.ground}" stroke-width="${TOKENS.closedCrossHaloStroke}" stroke-linecap="round"/>` +
        `<path d="${d}" fill="none" stroke="${style.colour}" stroke-width="${TOKENS.closedCrossStroke}" stroke-linecap="round"/></g>`
      );
    })
    .join('');
}

// The box a cross takes, for the labels' obstacles: the cross and its stub.
export function crossBox(c: Cross): Rect {
  const h = TOKENS.closedCrossSize / 2;
  return { x: c.centre.x - h, y: c.centre.y - h, w: 2 * h, h: c.foot.y - c.centre.y + h };
}

// The overlay records of the marks, the same for both modules: `open-flag` for the flag and `badge` for each other row.
// The bank's name is set here only as text and as the accessible name, never in the SVG.
export function overlaysForMarks(input: PictureInput, marks: Mark[]): Overlay[] {
  const out: Overlay[] = [];
  for (const m of marks) {
    const row = input.rows.find((r) => r.rowKey === m.rowKey);
    if (!row || row.minutes === null) continue;
    const way = row.isBusTrip ? 'by bus' : 'on foot';
    const base = `${row.bankName}, ${row.minutes} minutes ${way}`;
    const greySuffix = m.grey ? ', out of reach' : '';
    if (m.kind === 'flag') {
      out.push({ kind: 'open-flag', rowKey: m.rowKey, text: [`${row.minutes} min`, row.bankName], x: m.box.x, y: m.box.y, grey: m.grey, ariaLabel: `${base}, open${greySuffix}` });
    } else {
      out.push({ kind: 'badge', rowKey: m.rowKey, text: String(row.minutes), x: m.box.x, y: m.box.y, grey: m.grey, ariaLabel: `${base}${greySuffix}` });
    }
  }
  return out;
}

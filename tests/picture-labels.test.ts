import { describe, expect, it } from 'vitest';
import { placeLabels, type LabelRequest } from '../src/picture/labels.js';

const BAND = { left: 424, right: 988 };
const SCENE = { width: 1440, height: 810 };
const req = (id: string, kind: LabelRequest['kind'], x: number, y: number, gap = 34, w = 100, h = 26): LabelRequest => ({
  id,
  kind,
  anchor: { x, y },
  size: { w, h },
  gap,
});

describe('placing labels', () => {
  it('Req 13.1: labels are placed in the order given, each at the first place that satisfies the clearances', () => {
    const { placed, omitted } = placeLabels([req('start', 'start', 700, 300), req('stop-1', 'stop-1', 700, 500, 16), req('stop-2', 'stop-2', 600, 600, 14)], [], BAND, SCENE);
    expect(omitted).toEqual([]);
    expect(placed.map((p) => p.id)).toEqual(['start', 'stop-1', 'stop-2']);
    // right of the point at the gap, level with it
    expect(placed[0].box).toEqual({ x: 734, y: 287, w: 100, h: 26 });
    expect(placed[1].box).toEqual({ x: 716, y: 487, w: 100, h: 26 });
    expect(placed[0].line).toBe(false);
  });

  it('Req 13.1: with the place on the right blocked, the next is on the left, then below, then above', () => {
    const right = { x: 734, y: 287, w: 100, h: 26 };
    expect(placeLabels([req('a', 'start', 700, 300)], [right], BAND, SCENE).placed[0].box).toEqual({ x: 566, y: 287, w: 100, h: 26 });
    const left = { x: 566, y: 287, w: 100, h: 26 };
    expect(placeLabels([req('a', 'start', 700, 300)], [right, left], BAND, SCENE).placed[0].box).toEqual({ x: 650, y: 334, w: 100, h: 26 });
    const below = { x: 650, y: 334, w: 100, h: 26 };
    expect(placeLabels([req('a', 'start', 700, 300)], [right, left, below], BAND, SCENE).placed[0].box).toEqual({ x: 650, y: 240, w: 100, h: 26 });
  });

  it('Req 13.2: a label stays 6 px clear sideways and 5 px clear up and down of an obstacle, and exactly that is clear', () => {
    const at = (gapX: number, gapY: number) => ({ x: 734 + 100 + gapX, y: 287 - gapY, w: 40, h: 26 });
    // an obstacle 5 px to the right of the label's right edge overlaps it; one 6 px away does not
    expect(placeLabels([req('a', 'start', 700, 300)], [at(5, 0)], BAND, SCENE).placed[0].box.x).not.toBe(734);
    expect(placeLabels([req('a', 'start', 700, 300)], [at(6, 0)], BAND, SCENE).placed[0].box.x).toBe(734);
  });

  it('Req 13.2, 13.3: no placed label overlaps another label, and each lies inside the band by its margin', () => {
    const rs = [req('a', 'start', 960, 300), req('b', 'stop-1', 960, 310, 16), req('c', 'stop-2', 440, 310, 14)];
    const { placed } = placeLabels(rs, [], BAND, SCENE);
    expect(placed).toHaveLength(3);
    for (const p of placed) {
      expect(p.box.x).toBeGreaterThanOrEqual(BAND.left + 6);
      expect(p.box.x + p.box.w).toBeLessThanOrEqual(BAND.right - 6);
      expect(p.box.y).toBeGreaterThan(64);
      expect(SCENE.height - (p.box.y + p.box.h)).toBeGreaterThan(36);
    }
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i].box;
        const b = placed[j].box;
        const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
        const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
        expect(gapX >= 6 || gapY >= 5).toBe(true);
      }
    }
  });

  it('Req 13.1: a label that lands in one of the far places gets a line to its point', () => {
    // the near places are all taken by one large obstacle round the point; the far places are 44 px or more to the side
    const wall = { x: 600, y: 200, w: 200, h: 200 };
    const { placed } = placeLabels([req('a', 'start', 700, 300)], [wall], BAND, SCENE);
    expect(placed).toHaveLength(1);
    expect(placed[0].line).toBe(true);
  });

  it('Req 13.4: a label with no free place is omitted and not forced', () => {
    const { placed, omitted } = placeLabels([req('wide', 'start', 700, 300, 34, 700, 26), req('ok', 'stop-1', 700, 500, 16)], [], BAND, SCENE);
    expect(omitted).toEqual(['wide']);
    expect(placed.map((p) => p.id)).toEqual(['ok']);
  });

  it('Req 13.1: the ring tries centred under the point, centred above it, right, then left, and then the next point', () => {
    const ring: LabelRequest = { ...req('ring', 'ring', 700, 700, 6, 80, 20), alternates: [{ x: 600, y: 650 }] };
    expect(placeLabels([ring], [], BAND, SCENE).placed[0].box).toEqual({ x: 660, y: 706, w: 80, h: 20 });
    const under = { x: 660, y: 706, w: 80, h: 20 };
    expect(placeLabels([ring], [under], BAND, SCENE).placed[0].box).toEqual({ x: 660, y: 674, w: 80, h: 20 });
  });
});

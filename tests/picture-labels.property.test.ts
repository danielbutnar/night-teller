import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import * as M from '../src/picture/measures.js';
import { placeLabels, type LabelKind, type LabelRequest } from '../src/picture/labels.js';
import { overlaps, type Rect } from '../src/picture/rects.js';

const kinds: LabelKind[] = ['start', 'stop-1', 'stop-2', 'closed', 'ring'];

const rectArb: fc.Arbitrary<Rect> = fc.record({
  x: fc.integer({ min: 300, max: 1100 }),
  y: fc.integer({ min: 0, max: 800 }),
  w: fc.integer({ min: 1, max: 200 }),
  h: fc.integer({ min: 1, max: 200 }),
});

// Some labels are wider than the band, so that they fit nowhere.
const requestArb = (i: number): fc.Arbitrary<LabelRequest> =>
  fc.record({
    id: fc.constant(`label-${i}`),
    kind: fc.constantFrom(...kinds),
    anchor: fc.record({ x: fc.integer({ min: 380, max: 1050 }), y: fc.integer({ min: 0, max: 810 }) }),
    alternates: fc.option(fc.array(fc.record({ x: fc.integer({ min: 380, max: 1050 }), y: fc.integer({ min: 0, max: 810 }) }), { maxLength: 3 }), { nil: undefined }),
    size: fc.record({ w: fc.oneof(fc.integer({ min: 20, max: 160 }), fc.constant(700)), h: fc.integer({ min: 10, max: 60 }) }),
    gap: fc.constantFrom(34, 16, 14, 13),
  });

describe('placing labels, properties', () => {
  // Feature: designed-screen, Property 6: No placed label overlaps.
  // Validates: Requirements 13.1, 13.2, 13.3, 13.4, 13.5, 13.6
  it('no placed label overlaps another or an obstacle, each lies in the band, and a label with no place is omitted', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 7 }).chain((n) => fc.tuple(fc.tuple(...Array.from({ length: n }, (_, i) => requestArb(i))), fc.array(rectArb, { maxLength: 10 }))),
        fc.record({ left: fc.integer({ min: 380, max: 500 }), width: fc.integer({ min: 0, max: 700 }) }),
        ([requests, obstacles], b) => {
          const band = { left: b.left, right: b.left + b.width };
          const scene = { width: 1440, height: 810 };
          const { placed, omitted } = placeLabels(requests, obstacles, band, scene);
          // every request is placed or omitted, once, in the order given
          expect([...placed.map((p) => p.id), ...omitted].sort()).toEqual(requests.map((r) => r.id).sort());
          expect(placed.map((p) => p.id)).toEqual(requests.map((r) => r.id).filter((id) => !omitted.includes(id)));
          for (let i = 0; i < placed.length; i++) {
            const a = placed[i].box;
            for (const o of obstacles) expect(overlaps(a, o, M.LABEL_CLEAR_SIDE, M.LABEL_CLEAR_UPDOWN)).toBe(false);
            for (let j = i + 1; j < placed.length; j++) expect(overlaps(a, placed[j].box, M.LABEL_CLEAR_SIDE, M.LABEL_CLEAR_UPDOWN)).toBe(false);
            expect(a.x).toBeGreaterThanOrEqual(band.left + M.LABEL_INSET);
            expect(a.x + a.w).toBeLessThanOrEqual(band.right - M.LABEL_INSET);
            expect(a.y).toBeGreaterThan(M.LABEL_TOP_MIN);
            expect(scene.height - (a.y + a.h)).toBeGreaterThan(M.LABEL_BOTTOM_MIN);
          }
        },
      ),
      { numRuns: 1000 },
    );
  });

  // Feature: designed-screen, Property 6: No placed label overlaps (a label that fits nowhere is not forced).
  // Validates: Requirements 13.4, 13.6
  it('a label wider than the band is always omitted', () => {
    fc.assert(
      fc.property(fc.array(rectArb, { maxLength: 5 }), fc.integer({ min: 0, max: 810 }), (obstacles, y) => {
        const wide: LabelRequest = { id: 'wide', kind: 'start', anchor: { x: 700, y }, size: { w: 700, h: 20 }, gap: 34 };
        const r = placeLabels([wide], obstacles, { left: 424, right: 988 }, { width: 1440, height: 810 });
        expect(r.placed).toEqual([]);
        expect(r.omitted).toEqual(['wide']);
      }),
      { numRuns: 100 },
    );
  });
});

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import * as M from '../src/picture/measures.js';
import { inPicture, placeMarks, type Foot } from '../src/picture/marks.js';
import type { PictureInput } from '../src/picture/picture-types.js';
import { insideBand, overlaps, type Rect } from '../src/picture/rects.js';
import { baseInput, footArb, row } from './picture-city-generators.js';

const inputWithFeet = fc
  .record({
    n: fc.integer({ min: 0, max: 9 }),
    view: fc.constantFrom<'this-trip' | 'wider-area'>('this-trip', 'wider-area'),
    stackedLayout: fc.boolean(),
    openIndex: fc.nat(12),
    reaches: fc.array(fc.constantFrom<'in' | 'out' | 'no-trip'>('in', 'in', 'out', 'no-trip'), { minLength: 9, maxLength: 9 }),
    shareFoot: fc.boolean(),
  })
  .chain((c) => {
    const band = c.stackedLayout ? { left: 0, right: 1000 } : { left: 424, right: 988 };
    const scene = c.stackedLayout ? { width: 1000, height: 440 } : { width: 1440, height: 810 };
    return fc
      .tuple(fc.array(footArb({ band, scene }), { minLength: 9, maxLength: 9 }), fc.array(fc.record({ x: fc.integer({ min: 0, max: 1400 }), y: fc.integer({ min: 0, max: 800 }), s: fc.integer({ min: 4, max: 40 }) }), { maxLength: 4 }))
      .map(([feetList, stopList]) => {
        const rows = Array.from({ length: c.n }, (_, i) =>
          row(i + 1, c.reaches[i] === 'no-trip' ? { reach: 'no-trip', minutes: null } : { reach: c.reaches[i] }),
        );
        const openRowKey = c.n > 0 && c.openIndex % (c.n + 1) !== 0 ? (c.openIndex % c.n) + 1 : null;
        const input: PictureInput = baseInput({ rows, openRowKey, view: c.view, scene, band, layout: c.stackedLayout ? 'stacked' : 'overlay' });
        const feet = new Map<number, Foot>();
        rows.forEach((r, i) => feet.set(r.rowKey, c.shareFoot ? feetList[0] : feetList[i]));
        const stops: Rect[] = stopList.map((s) => ({ x: s.x, y: s.y, w: 2 * s.s, h: 2 * s.s }));
        return { input, feet, stops };
      });
  });

describe('placing marks, properties', () => {
  // Feature: designed-screen, Property 4 (placing half): A row in the picture never loses its mark.
  // Validates: Requirements 12.1, 12.2, 12.6, 12.7, 12.8
  it('every row in the picture has exactly one mark, and the open row’s is the flag', () => {
    fc.assert(
      fc.property(inputWithFeet, ({ input, feet, stops }) => {
        const marks = placeMarks(input, feet, stops);
        for (const r of input.rows) {
          const inPic = inPicture(input, r, feet.get(r.rowKey));
          const mine = marks.filter((m) => m.rowKey === r.rowKey);
          expect(mine).toHaveLength(inPic ? 1 : 0);
          if (inPic) expect(mine[0].kind).toBe(r.rowKey === input.openRowKey ? 'flag' : 'badge');
        }
        expect(marks.filter((m) => m.kind === 'flag').length).toBeLessThanOrEqual(1);
        // the open row's mark is placed first, the others in list order
        const others = marks.filter((m) => m.kind === 'badge').map((m) => m.rowKey);
        expect(others).toEqual([...others].sort((a, b) => a - b));
        if (marks.some((m) => m.kind === 'flag')) expect(marks[0].kind).toBe('flag');
      }),
      { numRuns: 1000 },
    );
  });

  // Feature: designed-screen, Property 5: A mark is placed by the lists or forced.
  // Validates: Requirements 12.3, 12.4
  it('every mark meets all clearances of its list or equals the first place with `forced` set, and `forced` only when every place failed', () => {
    fc.assert(
      fc.property(inputWithFeet, ({ input, feet, stops }) => {
        const places = input.view === 'this-trip' ? M.PLACES_THIS_TRIP : M.PLACES_WIDER;
        const topMin = input.layout === 'stacked' ? M.STACKED_MARK_TOP_MIN : M.MARK_TOP_MIN;
        const marks = placeMarks(input, feet, stops);
        marks.forEach((m, i) => {
          const before = marks.slice(0, i);
          const boxAt = (p: { dx: number; dy: number }): Rect => ({ x: m.foot.x - m.box.w / 2 + p.dx, y: m.beamTop - m.box.h + p.dy, w: m.box.w, h: m.box.h });
          const ok = (b: Rect): boolean =>
            before.every((o) => !overlaps(b, o.box, M.MARK_CLEAR, M.MARK_CLEAR)) &&
            insideBand(b, input.band, M.MARK_INSET) &&
            b.y > topMin &&
            stops.every((s) => !overlaps(b, s, M.STOP_CLEAR, M.STOP_CLEAR));
          const free = places.filter((p) => ok(boxAt(p)));
          if (m.forced) {
            expect(free).toHaveLength(0);
            expect(m.box).toEqual(boxAt(places[0]));
          } else {
            expect(free.length).toBeGreaterThan(0);
            expect(m.box).toEqual(boxAt(free[0])); // the first free place of the list
          }
        });
      }),
      { numRuns: 1000 },
    );
  });
});

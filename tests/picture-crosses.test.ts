// Example tests of the crosses of closed branches, in the city and the flat map (designed-screen Requirement 16, criteria 5 to 8).
// Made-up Closed_Inputs only. Expected values are worked out here from the measures of ui-3d.md, "Closed branches".
import { describe, expect, it } from 'vitest';
import { composeCity } from '../src/picture/city.js';
import { composeFlat } from '../src/picture/flat.js';
import { closedOfPick, placeCrosses, type Mark } from '../src/picture/marks.js';
import type { PictureClosed, PictureInput } from '../src/picture/picture-types.js';
import { baseInput, row, START } from './picture-city-generators.js';

const near = (north: number, east = 0) => ({ lat: START.lat + north, lon: START.lon + east });
const cb = (id: string, year: number, position = near(0.0004)) => ({ id, bankName: `Made Up Closed Bank ${id}`, position, closedDate: `${year}-03-04`, year });
const closedOf = (branches: PictureClosed['branches'], countOfPick = branches.length): PictureClosed => ({ branches, countOfPick });
const count = (svg: string, layer: string): number => svg.split(`data-layer="${layer}"`).length - 1;

describe('the crosses', () => {
  for (const [name, compose] of [['city', composeCity], ['flat map', composeFlat]] as const) {
    it(`Req 16.5, 16.11: the ${name} draws a cross for a closed branch whose foot passes the inclusion test, and counts it`, () => {
      const out = compose(baseInput({ closed: closedOf([cb('a', 2015)]) }));
      expect(count(out.svg, 'cross')).toBe(1);
      expect(out.crossesDrawn).toBe(1);
      expect(out.svg).not.toContain('Made Up Closed Bank');
      expect(out.overlays.some((o) => o.kind === 'closed-flag')).toBe(false); // "All": a cross without words
    });

    it(`Req 16.7, 16.11: in the ${name}, with a year picked the closed flags of that year are drawn, and only that year's crosses`, () => {
      const closed = closedOf([cb('a', 2015), cb('b', 2021, near(0.0004, 0.0006)), cb('c', 2021, near(0.0007, -0.0006))], 2);
      const out = compose(baseInput({ closed, yearPick: 2021 }));
      expect(out.crossesDrawn).toBe(2);
      expect(count(out.svg, 'cross')).toBe(2);
      const flags = out.overlays.filter((o) => o.kind === 'closed-flag');
      expect(flags.length).toBeGreaterThan(0);
      for (const f of flags) {
        if (f.kind !== 'closed-flag') continue;
        expect(f.text[0]).toMatch(/^Made Up Closed Bank (b|c)$/);
        expect(f.text[1]).toBe('closed 2021-03-04');
      }
      const before = compose(baseInput({ closed, yearPick: 'before-2019' }));
      expect(before.crossesDrawn).toBe(1);
    });

    it(`Req 16.8: in the ${name}, a closed branch whose foot is outside the picture is not drawn and is not in m`, () => {
      const far = cb('far', 2015, near(0.4, 0.4));
      const out = compose(baseInput({ closed: closedOf([cb('a', 2015), far]) }));
      expect(out.crossesDrawn).toBe(1);
      expect(count(out.svg, 'cross')).toBe(1);
    });
  }

  it('Req 16.6: a cross within 26 px sideways and 40 px up or down of a beam foot goes 28 px to the side it already stands on', () => {
    const input = baseInput({ closed: closedOf([cb('r', 2015), cb('l', 2015)]) });
    const mark: Mark = { rowKey: 1, kind: 'badge', box: { x: 600, y: 300, w: 34, h: 34 }, foot: { x: 617, y: 420 }, beamTop: 334, grey: false, forced: false };
    const feet = [{ x: 617 + 10, y: 425 }, { x: 617 - 10, y: 425 }];
    const out = placeCrosses(input, feet, [mark], []);
    expect(out.map((c) => c.foot)).toEqual([{ x: 617 + 28, y: 425 }, { x: 617 - 28, y: 425 }]);
    // 26 px away exactly is clear
    const clear = placeCrosses(input, [{ x: 617 + 26, y: 425 }, { x: 800, y: 425 }], [mark], []);
    expect(clear[0]!.foot).toEqual({ x: 617 + 26, y: 425 });
  });

  it('Req 16.6: a cross near the point 16 px under a badge\'s centre, and near a stop, is moved aside, each tested in turn', () => {
    const input = baseInput({ closed: closedOf([cb('a', 2015)]) });
    const mark: Mark = { rowKey: 1, kind: 'badge', box: { x: 500, y: 200, w: 34, h: 34 }, foot: { x: 517, y: 600 }, beamTop: 234, grey: false, forced: false };
    // the badge's centre is (517, 217); the point under it is (517, 233)
    const a = placeCrosses(input, [{ x: 520, y: 230 }], [mark], []);
    expect(a[0]!.foot).toEqual({ x: 517 + 28, y: 230 });
    const stop = { x: 700, y: 400, w: 14, h: 14 }; // centre (707, 407)
    const b = placeCrosses(input, [{ x: 700, y: 410 }], [], [stop]);
    expect(b[0]!.foot).toEqual({ x: 707 - 28, y: 410 });
    // beam feet are tested first: the foot at (545, 233) sends the cross from 520 to the left, to 517; then the point under
    // the badge at (517, 233) sends it from 517 to the right, to 545, which is then 28 px away and clear.
    const m2: Mark = { ...mark, foot: { x: 545, y: 233 } };
    const c = placeCrosses(input, [{ x: 520, y: 230 }], [mark, m2], []);
    expect(c[0]!.foot.x).toBe(545);
  });

  it('Req 16.5, 16.8: the inclusion test: 10 px inside each side, more than 80 px under the top, 12 px above the bottom', () => {
    const input = baseInput({ closed: closedOf([cb('a', 2015), cb('b', 2015), cb('c', 2015), cb('d', 2015), cb('e', 2015), cb('f', 2015)]) });
    const feet = [
      { x: 424 + 10, y: 300 }, // in
      { x: 424 + 9, y: 300 }, // out: left
      { x: 988 - 10, y: 300 }, // in
      { x: 988 - 9, y: 300 }, // out: right
      { x: 600, y: 80 }, // out: not more than 80 under the top
      { x: 600, y: 810 - 12 }, // in
    ];
    expect(placeCrosses(input, feet, [], []).map((c) => c.index)).toEqual([0, 2, 5]);
    expect(placeCrosses(input, [...feet.slice(0, 5), null], [], []).map((c) => c.index)).toEqual([0, 2]);
  });

  it('Req 16.7: `closedOfPick` keeps all with "All", one year, or the years before 2019', () => {
    const input: PictureInput = baseInput({ closed: closedOf([cb('a', 2015), cb('b', 2019), cb('c', 2019)]) });
    expect(closedOfPick(input).map((b) => b.id)).toEqual(['a', 'b', 'c']);
    expect(closedOfPick({ ...input, yearPick: 2019 }).map((b) => b.id)).toEqual(['b', 'c']);
    expect(closedOfPick({ ...input, yearPick: 'before-2019' }).map((b) => b.id)).toEqual(['a']);
    expect(closedOfPick({ ...input, closed: null })).toEqual([]);
  });

  it('Req 24.4: with `closed` null there is no cross and no closed flag in either module', () => {
    for (const out of [composeCity(baseInput({ rows: [row(1)] })), composeFlat(baseInput({ rows: [row(1)] }))]) {
      expect(count(out.svg, 'cross')).toBe(0);
      expect(out.crossesDrawn).toBe(0);
    }
  });
});

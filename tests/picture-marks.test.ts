import { describe, expect, it } from 'vitest';
import { beamLength, overlaysForMarks, placeMarks, type Foot } from '../src/picture/marks.js';
import { baseInput, row } from './picture-city-generators.js';

// Band 424 to 988, scene 1440 by 810. A foot at (700, 600): the open row's beam is 132 px, so the flag (128 by 58) stands
// at x 636, y 410; another row's beam is 84 px, so its badge (34 by 34) stands at x 683, y 482.
const feet = (...entries: Array<[number, Foot]>): Map<number, Foot> => new Map(entries);
const FOOT: Foot = { x: 700, y: 600 };

describe('placing marks', () => {
  it('Req 12.1, 12.6: the open row gets the flag first and the others a badge each in list order', () => {
    const input = baseInput({ rows: [row(1), row(2), row(3)], openRowKey: 2 });
    const marks = placeMarks(input, feet([1, { x: 500, y: 600 }], [2, FOOT], [3, { x: 900, y: 600 }]), []);
    expect(marks.map((m) => m.rowKey)).toEqual([2, 1, 3]);
    expect(marks.map((m) => m.kind)).toEqual(['flag', 'badge', 'badge']);
    expect(marks[0].box).toEqual({ x: 636, y: 410, w: 128, h: 58 });
    expect(marks[1].box).toEqual({ x: 483, y: 482, w: 34, h: 34 });
  });

  it('Req 12.3: a mark takes the first free place of its list', () => {
    // three rows over one foot: the flag takes the top of its beam, the first badge the top of its own beam, and the second
    // badge finds the same place, the place 42 higher and the place 84 higher taken, and takes the place 42 lower
    const input = baseInput({ rows: [row(1), row(2), row(3)], openRowKey: 1 });
    const marks = placeMarks(input, feet([1, FOOT], [2, FOOT], [3, FOOT]), []);
    expect(marks[0].box).toEqual({ x: 636, y: 410, w: 128, h: 58 });
    expect(marks[1].box).toEqual({ x: 683, y: 482, w: 34, h: 34 });
    expect(marks[2].box).toEqual({ x: 683, y: 524, w: 34, h: 34 });
    expect(marks.every((m) => !m.forced)).toBe(true);
  });

  it('Req 12.3: in "Wider area" the list for that view is used, with the shorter beams', () => {
    const input = baseInput({ rows: [row(1), row(2)], openRowKey: 1, view: 'wider-area' });
    const marks = placeMarks(input, feet([1, FOOT], [2, FOOT]), []);
    expect(marks[0].box).toEqual({ x: 636, y: 600 - 76 - 58, w: 128, h: 58 });
    // the badge's own place (beam 26) lies on the flag's rows? it stands at y 540..574, the flag at 466..524: clear by 16
    expect(marks[1].box).toEqual({ x: 683, y: 600 - 26 - 34, w: 34, h: 34 });
  });

  it('Req 12.4: when every place is taken the mark sits at the first place with `forced` set and is not dropped', () => {
    const input = baseInput({ rows: [row(1), row(2)], openRowKey: 1 });
    const wall = [{ x: 0, y: 0, w: 2000, h: 2000 }];
    const marks = placeMarks(input, feet([1, FOOT], [2, FOOT]), wall);
    expect(marks).toHaveLength(2);
    expect(marks.every((m) => m.forced)).toBe(true);
    expect(marks[0].box).toEqual({ x: 636, y: 410, w: 128, h: 58 });
    expect(marks[1].box).toEqual({ x: 683, y: 482, w: 34, h: 34 });
  });

  it('Req 12.2: a row whose foot fails the band and bottom test and a no-trip row get no mark', () => {
    const rows = [row(1), row(2), row(3), row(4), row(5), row(6, { reach: 'no-trip', minutes: null })];
    const input = baseInput({ rows });
    const marks = placeMarks(
      input,
      feet(
        [1, { x: 447, y: 500 }], // 1 px short of 24 inside the left side
        [2, { x: 448, y: 500 }], // exactly 24 inside: in
        [3, { x: 964, y: 500 }], // exactly 24 inside the right side: in
        [4, { x: 965, y: 500 }], // out
        [5, { x: 700, y: 791 }], // under 20 above the bottom: out
        [6, { x: 700, y: 500 }], // no trip: out
      ),
      [],
    );
    expect(marks.map((m) => m.rowKey).sort()).toEqual([2, 3]);
  });

  it('Req 12.2: a row with no foot (its building or position is behind the camera) gets no mark', () => {
    const input = baseInput({ rows: [row(1)] });
    expect(placeMarks(input, feet(), [])).toEqual([]);
  });

  it('Req 12.5: a row out of reach has a grey mark', () => {
    const input = baseInput({ rows: [row(1, { reach: 'out' }), row(2)], openRowKey: 2 });
    const marks = placeMarks(input, feet([1, { x: 500, y: 600 }], [2, FOOT]), []);
    const byKey = new Map(marks.map((m) => [m.rowKey, m]));
    expect(byKey.get(1)!.grey).toBe(true);
    expect(byKey.get(2)!.grey).toBe(false);
    const overlays = overlaysForMarks(input, marks);
    const badge = overlays.find((o) => o.kind === 'badge');
    expect(badge && badge.kind === 'badge' && badge.grey).toBe(true);
    expect(badge && badge.kind === 'badge' && badge.ariaLabel).toBe('Made Up Bank 1, 11 minutes on foot, out of reach');
  });

  it('Req 12.9: the open flag is named with the bank, the minutes, the way and ", open"', () => {
    const input = baseInput({ rows: [row(1, { isBusTrip: true })], openRowKey: 1 });
    const overlays = overlaysForMarks(input, placeMarks(input, feet([1, FOOT]), []));
    expect(overlays).toHaveLength(1);
    const f = overlays[0];
    expect(f.kind).toBe('open-flag');
    if (f.kind === 'open-flag') {
      expect(f.text).toEqual(['11 min', 'Made Up Bank 1']);
      expect(f.ariaLabel).toBe('Made Up Bank 1, 11 minutes by bus, open');
    }
  });

  it('Req 26.2: the stacked layout takes the stated smaller beams and limits', () => {
    const wide = baseInput({});
    const small = baseInput({ layout: 'stacked' });
    expect(beamLength(wide, true, 600)).toBe(132);
    expect(beamLength(wide, false, 600)).toBe(84);
    expect(beamLength(small, true, 600)).toBe(80);
    expect(beamLength(small, false, 600)).toBe(50);
    expect(beamLength({ ...small, view: 'wider-area' }, true, 600)).toBe(46);
    expect(beamLength({ ...small, view: 'wider-area' }, false, 600)).toBe(16);
    // shortened where the top would come within 66 px of the top, never under 24 px
    expect(beamLength(small, true, 120)).toBe(54);
    expect(beamLength(small, true, 70)).toBe(24);
  });
});

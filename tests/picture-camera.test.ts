import { describe, expect, it } from 'vitest';
import { allInside, deriveCamera, fitCamera, mustSeePoints, project, viewThisTrip, viewWider } from '../src/picture/camera.js';
import { toMetres } from '../src/picture/geo.js';
import type { PictureInput, PictureRow } from '../src/picture/picture-types.js';

// Expected values below are worked out by hand from docs/research/ui-3d.md, "The camera", not read from the code's output.

const START = { lat: 36, lon: -115 };
const NORTH_M = 110_950; // metres per degree of latitude, "How the city is drawn"
const at = (northMetres: number, eastMetres = 0) => ({
  lat: START.lat + northMetres / NORTH_M,
  lon: START.lon + eastMetres / (111_320 * Math.cos((START.lat * Math.PI) / 180)),
});

function row(rowKey: number, northMetres: number, reach: PictureRow['reach'] = 'in', eastMetres = 0): PictureRow {
  return { rowKey, bankName: 'A Bank', position: at(northMetres, eastMetres), reach, minutes: 10, isBusTrip: false };
}

function input(patch: Partial<PictureInput> = {}): PictureInput {
  return {
    start: { postcode: '89169', ...START },
    scene: { width: 1440, height: 810 },
    layout: 'overlay',
    band: { left: 424, right: 988 },
    limitMinutes: 30,
    way: 'bus',
    view: 'this-trip',
    rows: [],
    openRowKey: null,
    open: null,
    closed: null,
    yearPick: 'all',
    streets: null,
    buildings: null,
    ...patch,
  };
}

const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 3);

describe('the camera', () => {
  it('Req 9.1: `viewThisTrip` for an open row 3,000 m north gives the pose of the table of the two views', () => {
    const inp = input({ rows: [row(1, 3000)], openRowKey: 1 });
    const must = mustSeePoints(inp);
    expect(must).toHaveLength(2);
    const cam = viewThisTrip(inp, must);
    // behind the rearmost point (the start) by 620 m + 12% of 3,000 m; 330 m + 13% of 3,000 m up
    near(cam.pos.x, 0);
    near(cam.pos.y, -(620 + 0.12 * 3000));
    near(cam.pos.z, 330 + 0.13 * 3000);
    // looks at the point 55% of the way along the length counted as 1,700 m at most
    near(cam.target.x, 0);
    near(cam.target.y, 0.55 * 1700);
    near(cam.target.z, 0);
    near(cam.focalPx, 1.05 * 810);
    // the picture's centre: the middle of the band, 44% down the scene
    near(cam.centre.x, (424 + 988) / 2);
    near(cam.centre.y, 0.44 * 810);
  });

  it('Req 9.1: `viewThisTrip` below the cap uses the full length for the point looked at', () => {
    const inp = input({ rows: [row(1, 1000)], openRowKey: 1 });
    const cam = viewThisTrip(inp, mustSeePoints(inp));
    near(cam.target.y, 0.55 * 1000);
    near(cam.pos.y, -(620 + 0.12 * 1000));
    near(cam.pos.z, 330 + 0.13 * 1000);
  });

  it('Req 9.1: `viewThisTrip` centres sideways between the leftmost and the rightmost point', () => {
    // other branch in reach 400 m east of the line, so the sides are 0 and 400 m: the middle is 200 m east of the line
    const inp = input({ rows: [row(1, 2000), row(2, 500, 'in', 400)], openRowKey: 1 });
    const cam = viewThisTrip(inp, mustSeePoints(inp));
    near(cam.pos.x, 200);
    near(cam.target.x, 200);
  });

  it('Req 9.1: `viewWider` looks at the middle of the box around what must be seen moved 150 m south, 2,500 m back, 150 m west, 1,750 m up', () => {
    const inp = input({ view: 'wider-area', rows: [row(1, 3000)], openRowKey: 1 });
    const cam = viewWider(inp, mustSeePoints(inp));
    near(cam.target.x, 0);
    near(cam.target.y, 1500 - 150);
    near(cam.target.z, 0);
    // direction: one part east to ten parts north
    const len = Math.sqrt(101);
    near(cam.pos.x, 0 - (2500 * 1) / len - 150);
    near(cam.pos.y, 1350 - (2500 * 10) / len);
    near(cam.pos.z, 1750);
    near(cam.focalPx, 1.22 * 810);
  });

  it('Req 9.2: with no open row the start is the only must-see point', () => {
    const inp = input();
    expect(mustSeePoints(inp)).toEqual([{ x: 0, y: 0, z: 0 }]);
    const cam = viewThisTrip(inp, mustSeePoints(inp));
    const len = Math.sqrt(101);
    // looks one part east to ten parts north; stands 620 m behind the start and 330 m up
    near(cam.target.x, 0);
    near(cam.target.y, 0);
    near(cam.pos.x, -620 / len);
    near(cam.pos.y, -6200 / len);
    near(cam.pos.z, 330);
  });

  it('Req 9.2: in "Wider area" the branches of the list are must-see points with the start', () => {
    const inp = input({ view: 'wider-area', rows: [row(1, 3000), row(2, 800, 'out')], openRowKey: 1 });
    expect(mustSeePoints(inp)).toHaveLength(3);
  });

  it('Req 9.1: in "This trip" the other rows in reach count and rows out of reach and with no trip do not', () => {
    const inp = input({ rows: [row(1, 3000), row(2, 800, 'in'), row(3, 900, 'out'), row(4, 700, 'no-trip')], openRowKey: 1 });
    expect(mustSeePoints(inp)).toHaveLength(3);
  });

  it('Req 9.1: both stops of a bus trip are must-see points', () => {
    const inp = input({
      rows: [row(1, 3000)],
      openRowKey: 1,
      open: {
        legs: [
          { kind: 'walk', from: START, to: at(200) },
          {
            kind: 'ride', from: at(200), to: at(2500, 100), boardingLabel: 'A', alightingLabel: 'B',
            departClock: '10:00', arriveClock: '10:20', arriveMinutesFromStart: 20,
          },
          { kind: 'walk', from: at(2500, 100), to: at(3000) },
        ],
      },
    });
    const must = mustSeePoints(inp);
    expect(must).toHaveLength(4);
    expect(must.some((p) => Math.abs(p.y - 200) < 1)).toBe(true);
    expect(must.some((p) => Math.abs(p.y - 2500) < 1 && Math.abs(p.x - 100) < 1)).toBe(true);
  });

  it('Req 9.3: the fit multiplies the whole vector from the point looked at, height included, so the angle is unchanged', () => {
    const inp = input({ view: 'wider-area', rows: [row(1, 3000)], openRowKey: 1 });
    const first = viewWider(inp, mustSeePoints(inp));
    const points = [
      { x: -1500, y: 1350, z: 0 },
      { x: 1500, y: 1350, z: 0 },
    ];
    expect(allInside(first, points, inp.band, inp.scene)).toBe(false);
    const fitted = fitCamera(first, points, inp.band, inp.scene, 14);
    const v0 = { x: first.pos.x - first.target.x, y: first.pos.y - first.target.y, z: first.pos.z - first.target.z };
    const v1 = { x: fitted.pos.x - fitted.target.x, y: fitted.pos.y - fitted.target.y, z: fitted.pos.z - fitted.target.z };
    const k = v1.z / v0.z;
    near(v1.x, v0.x * k);
    near(v1.y, v0.y * k);
    const steps = Math.log(k) / Math.log(1.06);
    expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-9);
    expect(Math.round(steps)).toBeGreaterThanOrEqual(1);
    expect(Math.round(steps)).toBeLessThanOrEqual(14);
    expect(allInside(fitted, points, inp.band, inp.scene)).toBe(true);
    // the point looked at does not move
    expect(fitted.target).toEqual(first.target);
  });

  it('Req 9.4: a view that never fits stays at its last step', () => {
    const inp = input({ view: 'wider-area', rows: [row(1, 3000)], openRowKey: 1 });
    const first = viewWider(inp, mustSeePoints(inp));
    const points = [
      { x: -900000, y: 1350, z: 0 },
      { x: 900000, y: 1350, z: 0 },
    ];
    const fitted = fitCamera(first, points, inp.band, inp.scene, 14);
    const k = Math.pow(1.06, 14);
    near(fitted.pos.z - fitted.target.z, (first.pos.z - first.target.z) * k);
    const none = fitCamera(first, points, inp.band, inp.scene, 0);
    expect(none.pos).toEqual(first.pos);
  });

  it('Req 9.5: a point nearer than the near clip projects to null, and one at the near clip does not', () => {
    const cam = deriveCamera({ x: 0, y: 0, z: 100 }, { x: 0, y: 1000, z: 100 }, 800, { x: 700, y: 360 });
    expect(project(cam, { x: 0, y: 24.9, z: 100 })).toBeNull();
    expect(project(cam, { x: 0, y: -10, z: 100 })).toBeNull();
    const p = project(cam, { x: 0, y: 25, z: 100 });
    expect(p).not.toBeNull();
    near(p!.depth, 25);
    // straight ahead is at the picture's centre
    near(p!.x, 700);
    near(p!.y, 360);
    // 100 m to the right at 1,000 m ahead: 800 * 100 / 1000 px right of the centre
    const q = project(cam, { x: 100, y: 1000, z: 100 })!;
    near(q.x, 700 + 80);
    // a point above the camera's height is drawn above the centre
    const r = project(cam, { x: 0, y: 1000, z: 150 })!;
    near(r.y, 360 - 40);
  });
});

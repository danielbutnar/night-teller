import { describe, expect, it } from 'vitest';
import { deriveCamera } from '../src/picture/camera.js';
import type { BusLight } from '../src/picture/grade.js';
import type { PictureInput, StreetArea } from '../src/picture/picture-types.js';
import { buildStreetLayers } from '../src/picture/streets.js';

// The camera is level and looks due north from the start, so a point's depth is its distance north: a piece at 300 m
// north is in band 0, at 800 m in band 1, at 1,300 m in band 2, at 2,000 m and 4,000 m in bands 3 and 4.
// At a limit of 30 minutes on foot: up to 1,442 m of straight line is `well`, up to 1,731 m `last5`, beyond that `out`.

const START = { lat: 36, lon: -115 };
const CAMERA = deriveCamera({ x: 0, y: 0, z: 100 }, { x: 0, y: 1000, z: 100 }, 850.5, { x: 706, y: 356.4 });
const unitsNorth = (metres: number) => Math.round(metres / 1.1095); // 1 unit = 1e-5 degrees of latitude = 1.1095 m

function area(streets: StreetArea['streets']): StreetArea {
  return {
    postcode: '89169',
    originE5: Math.round(START.lon * 1e5),
    originN5: Math.round(START.lat * 1e5),
    boxE5: { west: -1000, south: -1000, east: 1000, north: 1000 },
    streets,
    parks: [],
  };
}

const piece = (c: 1 | 2 | 3, y: number, y2 = y, n?: string): StreetArea['streets'][number] => ({
  c,
  ...(n ? { n } : {}),
  p: [0, unitsNorth(y), 11, unitsNorth(y2)],
});

function input(streets: StreetArea | null, patch: Partial<PictureInput> = {}): PictureInput {
  return {
    start: { postcode: '89169', ...START },
    scene: { width: 1440, height: 810 },
    layout: 'overlay',
    band: { left: 424, right: 988 },
    limitMinutes: 30,
    way: 'foot',
    view: 'this-trip',
    rows: [],
    openRowKey: null,
    open: null,
    closed: null,
    yearPick: 'all',
    streets,
    buildings: null,
    ...patch,
  };
}

describe('street layers', () => {
  it('Req 11.2: the street paths are one for each (grade, class, band) group, in the order out, last5, underlay, well, small before large, far before near', () => {
    const a = area([piece(1, 300), piece(3, 300), piece(2, 800), piece(3, 4000), piece(1, 2000), piece(2, 1650)]);
    const layers = buildStreetLayers(input(a), CAMERA, null);
    expect(layers.paths.map((p) => p.id)).toEqual([
      'street-out-3-4',
      'street-out-1-3',
      'street-last5-2-3',
      'street-underlay-3-0',
      'street-underlay-2-1',
      'street-underlay-1-0',
      'street-well-3-0',
      'street-well-2-1',
      'street-well-1-0',
    ]);
    // the string holds the same layers in the same order
    const ids = [...layers.svg.matchAll(/data-layer="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual(layers.paths.map((p) => p.id));
  });

  it('Req 11.2: all pieces of one class, one grade and one band are one path', () => {
    const a = area([piece(3, 300), piece(3, 310), piece(3, 320), piece(3, 330)]);
    const layers = buildStreetLayers(input(a), CAMERA, null);
    const wells = layers.paths.filter((p) => p.id === 'street-well-3-0');
    expect(wells).toHaveLength(1);
    expect(wells[0].segments).toBe(4);
  });

  it('Req 11.2: the width in pixels is the class width times the focal length over the band’s middle distance, times 0.4 in reach and 0.5 out of reach', () => {
    const a = area([piece(3, 300), piece(1, 4000)]);
    const layers = buildStreetLayers(input(a), CAMERA, null);
    const well = layers.paths.find((p) => p.id === 'street-well-3-0')!;
    const out = layers.paths.find((p) => p.id === 'street-out-1-4')!;
    expect(well.width).toBeCloseTo(((6.5 * 850.5) / 420) * 0.4, 6);
    expect(out.width).toBeCloseTo(((20 * 850.5) / 3800) * 0.5, 6);
    // the underlay is 0.75 in place of 0.4
    const under = layers.paths.find((p) => p.id === 'street-underlay-3-0')!;
    expect(under.width).toBeCloseTo(((6.5 * 850.5) / 420) * 0.75, 6);
    expect(under.opacity).toBeCloseTo(0.22, 6);
  });

  it('Req 11.2: a stroke is never narrower than the minimum', () => {
    const a = area([piece(3, 4000)]);
    const narrow = deriveCamera({ x: 0, y: 0, z: 100 }, { x: 0, y: 1000, z: 100 }, 300, { x: 706, y: 356.4 });
    const layers = buildStreetLayers(input(a), narrow, null);
    for (const p of layers.paths) expect(p.width).toBeGreaterThanOrEqual(0.6);
    expect(layers.paths[0].width).toBeCloseTo(0.6, 6);
  });

  it('Req 11.2: the two farthest bands of a street in reach are drawn at 0.6 of the opacity', () => {
    const near = buildStreetLayers(input(area([piece(2, 800)])), CAMERA, null).paths.find((p) => p.id === 'street-well-2-1')!;
    const far = buildStreetLayers(input(area([piece(2, 2000)]), { limitMinutes: 45 }), CAMERA, null).paths.find((p) => p.id === 'street-well-2-3')!;
    expect(near.opacity).toBeCloseTo(0.9, 6);
    expect(far.opacity).toBeCloseTo(0.9 * 0.6, 6);
  });

  it('Req 11.2: with a bus light the streets round the last stop are lit and those along the line far from it are not', () => {
    const bus: BusLight = { stop: { east: 0, north: 3000 }, arriveMinutesFromStart: 15 };
    const a = area([piece(3, 3000), piece(3, 2000)]);
    const layers = buildStreetLayers(input(a, { way: 'bus' }), CAMERA, bus);
    expect(layers.paths.map((p) => p.id)).toContain('street-well-3-4');
    expect(layers.paths.map((p) => p.id)).toContain('street-out-3-3');
  });

  it('Req 11.3, 11.10: no street name is drawn', () => {
    const a = area([piece(1, 300, 300, 'Made Up Avenue')]);
    const layers = buildStreetLayers(input(a), CAMERA, null);
    expect(layers.svg).not.toContain('Made Up Avenue');
    expect(layers.svg).not.toContain('<text');
  });

  it('Req 11.4: a piece with an end nearer than the near clip or beyond the depth limit is left out', () => {
    const a = area([piece(3, 10, 100), piece(3, 6400, 6600), piece(3, 100, 200)]);
    const layers = buildStreetLayers(input(a), CAMERA, null);
    const paths = layers.paths.filter((p) => !p.id.startsWith('street-underlay'));
    expect(paths).toHaveLength(1);
    expect(paths[0].segments).toBe(1);
  });

  it('Req 11.1: with no street area nothing is drawn', () => {
    const layers = buildStreetLayers(input(null), CAMERA, null);
    expect(layers.paths).toEqual([]);
    expect(layers.svg).toBe('');
  });
});

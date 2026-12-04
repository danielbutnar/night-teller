import { describe, expect, it } from 'vitest';
import { busLightOf } from '../src/picture/grade.js';
import { CITY_CREDIT, CITY_NAME, cityModule, composeCity } from '../src/picture/city.js';
import { baseInput, buildingArea, openTrip, row, streetArea } from './picture-city-generators.js';

const full = () =>
  baseInput({
    rows: [row(1, { isBusTrip: true }), row(2), row(3, { reach: 'out' })],
    openRowKey: 1,
    open: openTrip(),
    way: 'bus',
    streets: streetArea(),
    buildings: buildingArea(),
  });

const LAYERS = ['ground', 'sky', 'parks', 'streets', 'pool-start', 'buildings', 'trip', 'start-and-ring', 'beams'];

describe('the city module', () => {
  it('Req 21.1: the credit is `© OpenStreetMap contributors · Light marks reach; heights not to scale`', () => {
    const out = composeCity(full());
    expect(out.mode).toBe('city');
    expect(out.credit).toBe('© OpenStreetMap contributors · Light marks reach; heights not to scale');
    expect(CITY_CREDIT).toBe(out.credit);
  });

  it('Req 14.1: the accessible name is the one of "For a screen reader" for the city', () => {
    const out = composeCity(full());
    expect(out.name).toBe('The answer as a city at night: lit buildings and streets are within reach.');
    expect(CITY_NAME).toBe(out.name);
    expect(out.svg).toContain(`aria-label="${out.name}"`);
    expect(out.svg).toContain('role="img"');
  });

  it('Req 11.1: the layers appear in the order of "What is drawn, back to front"', () => {
    const out = composeCity(full());
    const at = LAYERS.map((l) => out.svg.indexOf(`data-layer="${l}"`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    // the pool of a branch in reach is drawn after that building's walls and before its roof
    const group = out.svg.slice(out.svg.indexOf('data-role="branch-in"'));
    expect(group.indexOf('data-pool')).toBeGreaterThan(group.indexOf('data-wall'));
    expect(group.indexOf('data-pool')).toBeLessThan(group.indexOf('data-roof'));
  });

  it('Req 12.1, 12.6: each row in the picture has one mark; the open row’s is the flag', () => {
    const out = composeCity(full());
    for (const key of [1, 2, 3]) {
      expect(out.overlays.filter((o) => (o.kind === 'badge' || o.kind === 'open-flag') && o.rowKey === key)).toHaveLength(1);
    }
    expect(out.overlays.filter((o) => o.kind === 'open-flag')).toHaveLength(1);
    const flag = out.overlays.find((o) => o.kind === 'open-flag');
    expect(flag && flag.kind === 'open-flag' && flag.rowKey).toBe(1);
    expect(out.svg).toContain('data-layer="beam"');
    expect(out.svg).toContain('data-layer="grey-line"');
    expect(cityModule.id).toBe('city');
  });

  it('Req 9.2: with no answer the city is framed on the start alone', () => {
    const out = composeCity(baseInput({ streets: streetArea(), buildings: buildingArea() }));
    expect(out.overlays.some((o) => o.kind === 'badge' || o.kind === 'open-flag')).toBe(false);
    expect(out.overlays.some((o) => o.kind === 'start-flag')).toBe(true);
    expect(out.svg).toContain('data-layer="start"');
    expect(out.svg).not.toContain('data-layer="beam"');
    expect(out.svg).toContain('data-layer="ring"');
  });

  it('Req 26.2: the stacked layout uses the stated scale on the beam measures', () => {
    const input = { ...full(), layout: 'stacked' as const, scene: { width: 1000, height: 440 }, band: { left: 0, right: 1000 } };
    const out = composeCity(input);
    expect(out.overlays.filter((o) => o.kind === 'open-flag')).toHaveLength(1);
    // the beams of the stacked city are at most the stated stacked lengths (80 open, 50 other)
    for (const m of out.svg.matchAll(/<path data-layer="beam" data-row="(\d+)" d="M([\d.-]+) ([\d.-]+)L([\d.-]+) ([\d.-]+)/g)) {
      const foot = Number(m[3]);
      const top = Number(m[5]);
      const flagBottom = Number(m[1]) === 1 ? 80 : 50;
      expect(foot - top).toBeLessThanOrEqual(flagBottom + 1);
    }
  });

  it('Req 26.7: an open row out of reach on a bus trip has a grey flag, no bus light, and the bus line and stops drawn as for any open trip', () => {
    const input = { ...full(), rows: [row(1, { isBusTrip: true, reach: 'out' }), row(2)] };
    expect(busLightOf(input)).toBeNull();
    const out = composeCity(input);
    const flag = out.overlays.find((o) => o.kind === 'open-flag');
    expect(flag && flag.kind === 'open-flag' && flag.grey).toBe(true);
    expect(out.svg).toContain('data-layer="bus"');
    expect(out.svg).toContain('data-layer="stop"');
    expect(out.svg).toContain('data-layer="grey-line" data-row="1"');
  });

  it('Req 14.2: no bank name appears in the SVG string', () => {
    const out = composeCity(full());
    expect(out.svg).not.toMatch(/Made Up Bank/);
    expect(JSON.stringify(out.overlays)).toContain('Made Up Bank 1');
  });

  it('Req 11.8: with an empty building area the city has no building, and the picture is still whole', () => {
    const out = composeCity({ ...full(), buildings: { ...buildingArea(), buildings: [] } });
    expect(out.svg).not.toContain('data-building');
    expect(out.overlays.some((o) => o.kind === 'open-flag')).toBe(true);
  });
});

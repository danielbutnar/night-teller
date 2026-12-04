import { describe, expect, it } from 'vitest';
import { composeFlat, FLAT_CREDIT, FLAT_NAME, flatModule } from '../src/picture/flat.js';
import { TOKENS } from '../src/picture/tokens.js';
import { baseInput, buildingArea, openTrip, row, streetArea } from './picture-city-generators.js';

const withTrip = () =>
  baseInput({
    rows: [row(1, { isBusTrip: true }), row(2), row(3, { reach: 'out' })],
    openRowKey: 1,
    open: openTrip(),
    way: 'bus',
    streets: streetArea(),
    buildings: buildingArea(),
  });

describe('the flat map', () => {
  it('Req 7.1, 1.13: draws the streets and parks of a made-up street area in token colours, with the start and the ring', () => {
    const out = composeFlat({ ...withTrip(), view: 'wider-area' });
    expect(out.mode).toBe('flat');
    expect(out.svg).toContain(`fill="${TOKENS.fallbackGround}"`);
    expect(out.svg).toContain(`stroke="${TOKENS.fallbackStreetLarge}"`);
    expect(out.svg).toContain(`stroke="${TOKENS.fallbackStreetMiddle}"`);
    expect(out.svg).toContain(`stroke="${TOKENS.fallbackStreetSmall}"`);
    expect(out.svg).toContain(`fill="${TOKENS.fallbackPark}"`);
    expect(out.svg).toContain('data-layer="start"');
    expect(out.svg).toContain('data-layer="ring"');
    // every colour in the string is a token
    const tokenColours = new Set((Object.values(TOKENS) as unknown[]).filter((v): v is string => typeof v === 'string' && v.startsWith('#')));
    for (const c of out.svg.match(/#[0-9a-fA-F]{6}\b/g) ?? []) expect(tokenColours.has(c)).toBe(true);
  });

  it('Req 7.1: the ring is drawn in the wider view only, with its label, and the bus and stops in "This trip"', () => {
    const trip = composeFlat(withTrip());
    expect(trip.svg).not.toContain('data-layer="ring"');
    expect(trip.svg).toContain('data-layer="bus-line"');
    expect(trip.svg).toContain('data-layer="stop"');
    expect(trip.svg).toContain('data-layer="walk"');
    expect(trip.overlays.filter((o) => o.kind === 'stop-label').length).toBeGreaterThan(0);
    const wider = composeFlat({ ...withTrip(), view: 'wider-area' });
    expect(wider.overlays.some((o) => o.kind === 'stop-label')).toBe(false);
    const ring = wider.overlays.find((o) => o.kind === 'ring-label');
    expect(ring && ring.kind === 'ring-label' && ring.text).toBe('30 min on foot');
  });

  it('Req 7.6, 21.1: the credit is `© OpenStreetMap contributors` alone, and the accessible name is the flat map’s own', () => {
    const out = composeFlat(withTrip());
    expect(out.credit).toBe('© OpenStreetMap contributors');
    expect(FLAT_CREDIT).toBe('© OpenStreetMap contributors');
    expect(out.name).toBe('The answer as a street map at night.');
    expect(FLAT_NAME).toBe(out.name);
    expect(out.svg).toContain('aria-label="The answer as a street map at night."');
  });

  it('Req 6.2: the badges and the open flag carry only row keys of the input, as `badge` and `open-flag` overlays', () => {
    const input = withTrip();
    const out = composeFlat(input);
    const keys = new Set(input.rows.map((r) => r.rowKey));
    const marks = out.overlays.filter((o) => o.kind === 'badge' || o.kind === 'open-flag');
    expect(marks.length).toBeGreaterThan(0);
    for (const m of marks) if (m.kind === 'badge' || m.kind === 'open-flag') expect(keys.has(m.rowKey)).toBe(true);
    expect(out.overlays.filter((o) => o.kind === 'open-flag')).toHaveLength(1);
    expect(flatModule.id).toBe('flat');
    expect(flatModule.compose(input)).toEqual(out);
  });

  it('Req 14.2: no bank name appears in the SVG string; names appear only in overlays and `ariaLabel`', () => {
    const out = composeFlat(withTrip());
    expect(out.svg).not.toMatch(/Made Up Bank/);
    const flag = out.overlays.find((o) => o.kind === 'open-flag');
    expect(flag && flag.kind === 'open-flag' && flag.text).toContain('Made Up Bank 1');
    expect(flag && flag.kind === 'open-flag' && flag.ariaLabel).toContain('Made Up Bank 1');
  });

  it('Req 26.3: with no building area the module still draws a whole flat map', () => {
    const a = composeFlat(withTrip());
    const b = composeFlat({ ...withTrip(), buildings: null });
    expect(b.svg).toBe(a.svg);
    expect(b.overlays).toEqual(a.overlays);
  });

  it('Req 26.11: with no street area the scene is the ground colour and the marks stay', () => {
    const out = composeFlat({ ...withTrip(), streets: null });
    expect(out.svg).toContain(`fill="${TOKENS.fallbackGround}"`);
    expect(out.svg).not.toContain('data-layer="streets-');
    expect(out.svg).not.toContain('data-layer="parks"');
    expect(out.overlays.some((o) => o.kind === 'open-flag')).toBe(true);
  });

  it('Req 12.5, 26.7: a grey flag for an open row out of reach, with no bus light', () => {
    const input = { ...withTrip(), rows: [row(1, { isBusTrip: true, reach: 'out' }), row(2)] };
    const out = composeFlat(input);
    const flag = out.overlays.find((o) => o.kind === 'open-flag');
    expect(flag && flag.kind === 'open-flag' && flag.grey).toBe(true);
    expect(flag && flag.kind === 'open-flag' && flag.ariaLabel).toBe('Made Up Bank 1, 11 minutes by bus, open, out of reach');
    // the flat map lights nothing; the trip is still drawn as for any open trip
    expect(out.lit).toEqual({ well: 0, last5: 0, out: 0 });
    expect(out.svg).toContain('data-layer="bus-line"');
  });

  it('Req 6.2: a row with no trip has no mark', () => {
    const input = { ...withTrip(), rows: [row(1), row(2, { reach: 'no-trip' as const, minutes: null })] };
    const out = composeFlat(input);
    expect(out.overlays.some((o) => (o.kind === 'badge' || o.kind === 'open-flag') && o.rowKey === 2)).toBe(false);
  });
});

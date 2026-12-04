import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { composeCity } from '../src/picture/city.js';
import { composeFlat } from '../src/picture/flat.js';
import { firstState, reduce } from '../src/page/screen-state.js';
import type { PictureInput } from '../src/picture/picture-types.js';
import { TOKENS } from '../src/picture/tokens.js';
import { buildingArea, inputArb, streetArea } from './picture-city-generators.js';

const hex = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const colourTokens = (Object.values(TOKENS) as unknown[]).filter((v): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v));
const tokenSet = new Set(colourTokens.map((c) => c.toLowerCase()));
const ground = hex(TOKENS.ground);

// A colour is a token, or a mix of a token with the ground colour (what a fade or a far roof gives), to within rounding.
function isTokenOrMix(c: string): boolean {
  if (tokenSet.has(c.toLowerCase())) return true;
  const v = hex(c);
  return colourTokens.some((t) => {
    const a = hex(t);
    const k = [0, 1, 2].reduce((best, i) => (Math.abs(ground[i] - a[i]) > Math.abs(ground[best] - a[best]) ? i : best), 0);
    const span = ground[k] - a[k];
    if (span === 0) return false;
    const s = (v[k] - a[k]) / span;
    if (s < -0.01 || s > 1.01) return false;
    return [0, 1, 2].every((i) => Math.abs(a[i] + (ground[i] - a[i]) * s - v[i]) <= 1.5);
  });
}

const modules = { city: composeCity, flat: composeFlat } as const;

describe('the two picture modules, properties', () => {
  // Feature: designed-screen, Property 9 (module half): One state, two modules.
  // Validates: Requirements 6.1, 6.2, 6.3, 6.7
  it('both modules return badges and an open flag that carry only row keys of the input', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const keys = new Set(input.rows.map((r) => r.rowKey));
        for (const compose of Object.values(modules)) {
          for (const o of compose(input).overlays) {
            if (o.kind === 'badge' || o.kind === 'open-flag') expect(keys.has(o.rowKey)).toBe(true);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  // Feature: designed-screen, Property 9 (reducer half): One state, two modules.
  // Validates: Requirements 6.1, 6.4
  it('pressing any badge either module returns gives the state with that row open and every other field unchanged', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const keys = input.rows.map((r) => r.rowKey);
        const state = {
          ...firstState(7),
          rowKeys: keys,
          openRowKey: keys.length > 0 ? keys[0]! : null,
          way: input.way,
          limitMinutes: input.limitMinutes as 15 | 30 | 45,
          view: input.view,
        };
        for (const compose of Object.values(modules)) {
          for (const o of compose(input).overlays) {
            if (o.kind !== 'badge') continue;
            const next = reduce(state, { type: 'badge-pressed', rowKey: o.rowKey });
            expect(next).toEqual({ ...state, openRowKey: o.rowKey });
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  // Feature: designed-screen, Property 17: The picture is a function of its inputs.
  // Validates: Requirements 9.6, 9.9
  it('composing twice gives the same string and overlays, for both modules', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        for (const compose of Object.values(modules)) {
          const a = compose(input);
          const b = compose(structuredClone(input));
          expect(b.svg).toBe(a.svg);
          expect(b.overlays).toEqual(a.overlays);
        }
      }),
      { numRuns: 100 },
    );
  });

  // Feature: designed-screen, Property 17: The picture is a function of its inputs (order of the files).
  // Validates: Requirements 9.6, 9.9
  it('with distinct building depths, permuting the order of the buildings or of the streets does not change the city’s string', () => {
    const order = (keys: number[]): number[] => keys.map((k, i) => [k, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((p) => p[1]);
    fc.assert(
      fc.property(inputArb, fc.array(fc.nat(), { minLength: 12, maxLength: 12 }), (input, keys) => {
        const s = streetArea();
        const b = buildingArea();
        const base: PictureInput = { ...input, streets: s, buildings: b };
        const permuted: PictureInput = {
          ...input,
          streets: {
            ...s,
            streets: order(keys.slice(0, s.streets.length)).map((i) => s.streets[i]),
            parks: s.parks,
          },
          buildings: { ...b, buildings: order(keys.slice(4, 4 + b.buildings.length)).map((i) => b.buildings[i]) },
        };
        expect(composeCity(permuted).svg).toBe(composeCity(base).svg);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: designed-screen, Property 20 (colour half): Nothing raw.
  // Validates: Requirements 1.13, 1.17
  it('every colour in the SVG strings is a token or a mix of tokens, and no overlay holds a colour', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        for (const compose of Object.values(modules)) {
          const out = compose(input);
          for (const c of out.svg.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []) {
            expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
            expect(isTokenOrMix(c)).toBe(true);
          }
          expect(JSON.stringify(out.overlays)).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
          expect(out.svg).not.toMatch(/rgb\(|hsl\(/);
        }
      }),
      { numRuns: 100 },
    );
  });
});

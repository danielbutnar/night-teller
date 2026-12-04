import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { composeCity } from '../src/picture/city.js';
import { composeFlat } from '../src/picture/flat.js';
import { inputArb } from './picture-city-generators.js';

const LAYERS = ['ground', 'sky', 'parks', 'streets', 'pool-start', 'buildings', 'trip', 'start-and-ring', 'beams'];

describe('the city and the flat map, properties', () => {
  // Feature: designed-screen, Property 4 (module half): A row in the picture never loses its mark.
  // Validates: Requirements 12.1, 12.2, 12.6, 12.7
  it('each row has at most one flag or badge, the open row’s is the flag, a row with no trip has none, and every mark has its line in the picture', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        for (const [out, lineLayer] of [
          [composeCity(input), /data-layer="(?:beam|grey-line)" data-row="/g],
          [composeFlat(input), /data-layer="stem" data-row="/g],
        ] as const) {
          const marks = out.overlays.filter((o) => o.kind === 'badge' || o.kind === 'open-flag');
          for (const r of input.rows) {
            const mine = marks.filter((m) => (m.kind === 'badge' || m.kind === 'open-flag') && m.rowKey === r.rowKey);
            expect(mine.length).toBeLessThanOrEqual(1);
            if (r.reach === 'no-trip') expect(mine).toHaveLength(0);
            if (mine.length === 1) expect(mine[0].kind).toBe(r.rowKey === input.openRowKey ? 'open-flag' : 'badge');
          }
          expect(marks.filter((m) => m.kind === 'open-flag').length).toBeLessThanOrEqual(1);
          expect((out.svg.match(lineLayer) ?? []).length).toBe(marks.length);
        }
      }),
      { numRuns: 1000 },
    );
  });

  // Feature: designed-screen, Property 12 (whole string): Draw order and batching.
  // Validates: Requirements 11.1, 11.9
  it('the layers of the city’s SVG appear in the stated order', () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const svg = composeCity(input).svg;
        const at = LAYERS.map((l) => svg.indexOf(`data-layer="${l}"`));
        for (const required of ['ground', 'sky', 'streets', 'buildings', 'trip', 'start-and-ring', 'beams']) {
          expect(at[LAYERS.indexOf(required)]).toBeGreaterThanOrEqual(0);
        }
        const present = at.filter((i) => i >= 0);
        expect(present).toEqual([...present].sort((a, b) => a - b));
      }),
      { numRuns: 100 },
    );
  });
});

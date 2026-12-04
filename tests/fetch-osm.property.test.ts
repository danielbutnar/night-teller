import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CLIENT_NAME, fetchOne, parseAnswer as parseAnswerUntyped, boxE5, boxFor } from '../scripts/osm-fetch.mjs';
import { parseBuildingFile, parseStreetFile } from '../src/picture/files.js';

const parseAnswer = parseAnswerUntyped as (kind: string, answer: unknown, ctx: unknown) => { area: any; received: number };

// Feature: designed-screen, Property 19: The files' round trip and the no-write on failure.
// Validates Requirements 18.2, 18.4, 18.6, 18.9 and 18.16. Made-up service answers only; no network.
// The generators include ways with one point, two, three and many, and tags that the script must leave out.

const CENTRE = { lat: 36.1, lon: -115.2 };
const NOW = new Date('2026-12-05T10:15:00.000Z');

const coord = fc.record({
  lat: fc.double({ min: 36.07, max: 36.13, noNaN: true }),
  lon: fc.double({ min: -115.24, max: -115.16, noNaN: true }),
});
const points = fc.array(coord, { minLength: 0, maxLength: 7 });
const highway = fc.constantFrom('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'footway', 'track');
const name = fc.option(fc.string({ minLength: 1, maxLength: 12 }), { nil: undefined });

const streetWay = fc.record({ highway, name, geometry: points }).map((w) => ({ type: 'way', id: 1, tags: { highway: w.highway, ...(w.name ? { name: w.name } : {}) }, geometry: w.geometry }));
const parkWay = fc.record({ geometry: points }).map((w) => ({ type: 'way', id: 2, tags: { leisure: 'park' }, geometry: w.geometry }));
const relation = fc.constant({ type: 'relation', id: 3, tags: { leisure: 'park' }, members: [] });
const buildingWay = fc
  .record({ kind: fc.constantFrom('yes', 'house', 'apartments', 'no'), height: fc.option(fc.constantFrom('6', '12.5', '9 m', 'tall'), { nil: undefined }), levels: fc.option(fc.constantFrom('2', '5'), { nil: undefined }), geometry: points })
  .map((w) => ({
    type: 'way',
    id: 4,
    tags: { building: w.kind, ...(w.height ? { height: w.height } : {}), ...(w.levels ? { 'building:levels': w.levels } : {}) },
    geometry: w.geometry,
  }));

const box = boxE5(boxFor(CENTRE, 'streets', []));
const ctx = { postcode: '89169', centre: CENTRE, boxE5: box };

describe('the files made from an answer', () => {
  it('Req 18.16: quantising and reading back gives coordinates within one unit of the fifth decimal, and a short outline never reaches a file', () => {
    fc.assert(
      fc.property(fc.array(fc.oneof(streetWay, parkWay, relation), { maxLength: 12 }), (elements) => {
        const { area } = parseAnswer('streets', { elements }, ctx);
        // the file reads back through the parser of the page
        const read = parseStreetFile(JSON.stringify({ format: 1, area }), 'streets-89169.json').area;
        for (const s of read.streets) expect(s.p.length).toBeGreaterThanOrEqual(4);
        for (const p of read.parks) expect(p.p.length).toBeGreaterThanOrEqual(8);
        // every kept street is one of the streets of the answer, point for point within one unit
        const wanted = elements.filter((e: any) => e.type === 'way' && e.tags.highway && ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'].includes(e.tags.highway) && e.geometry.length >= 2);
        expect(read.streets).toHaveLength(wanted.length);
        read.streets.forEach((s, i) => {
          const g = (wanted[i] as any).geometry;
          for (let k = 0; k < g.length; k++) {
            const lon = (read.originE5 + s.p[2 * k]) / 1e5;
            const lat = (read.originN5 + s.p[2 * k + 1]) / 1e5;
            expect(Math.abs(lon - g[k].lon)).toBeLessThanOrEqual(1e-5);
            expect(Math.abs(lat - g[k].lat)).toBeLessThanOrEqual(1e-5);
          }
          if (s.c !== 1) expect('n' in s).toBe(false);
        });
        const parks = elements.filter((e: any) => e.type === 'way' && e.tags.leisure === 'park' && e.geometry.length >= 4);
        expect(read.parks).toHaveLength(parks.length);
        return true;
      }),
      { numRuns: 300 },
    );
  });

  it('Req 18.16: the buildings read back within one unit, and an outline under four points never reaches a file', () => {
    fc.assert(
      fc.property(fc.array(buildingWay, { maxLength: 12 }), (elements) => {
        const { area } = parseAnswer('buildings', { elements }, ctx);
        const read = parseBuildingFile(JSON.stringify({ format: 1, area }), 'buildings-89169.json').area;
        const wanted = elements.filter((e: any) => e.tags.building !== 'no' && e.geometry.length >= 4);
        expect(read.buildings).toHaveLength(wanted.length);
        read.buildings.forEach((b, i) => {
          expect(b.p.length).toBeGreaterThanOrEqual(8);
          const g = (wanted[i] as any).geometry;
          for (let k = 0; k < g.length; k++) {
            expect(Math.abs((read.originE5 + b.p[2 * k]) / 1e5 - g[k].lon)).toBeLessThanOrEqual(1e-5);
            expect(Math.abs((read.originN5 + b.p[2 * k + 1]) / 1e5 - g[k].lat)).toBeLessThanOrEqual(1e-5);
          }
          expect(b.h === null || b.h > 0).toBe(true);
        });
        return true;
      }),
      { numRuns: 300 },
    );
  });

  it('Req 18.9, 18.16: each request carries the client name and no e-mail address', async () => {
    await fc.assert(
      fc.asyncProperty(fc.constantFrom('streets', 'buildings'), fc.array(coord, { maxLength: 4 }), async (kind, pts) => {
        const seen: any[] = [];
        const fetchFn = async (url: string, init: any) => {
          seen.push({ url, init });
          const geometry = [{ lat: 36.1, lon: -115.2 }, { lat: 36.1, lon: -115.199 }, { lat: 36.101, lon: -115.199 }, { lat: 36.1, lon: -115.2 }];
          const el = kind === 'streets' ? { type: 'way', tags: { highway: 'primary' }, geometry } : { type: 'way', tags: { building: 'yes' }, geometry };
          return { status: 200, json: async () => ({ elements: [el] }) };
        };
        await fetchOne(fetchFn as never, { kind, postcode: '89169', centre: CENTRE, points: pts, now: NOW });
        expect(seen).toHaveLength(1);
        expect(seen[0].init.headers['User-Agent']).toBe(CLIENT_NAME);
        expect(JSON.stringify(seen[0])).not.toMatch(/[^\s"@]+@[^\s"@]+/);
        return true;
      }),
      { numRuns: 100 },
    );
  });
});

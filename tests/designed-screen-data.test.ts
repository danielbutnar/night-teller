// Example tests of the three data folders that the maintainer puts in place (designed-screen Requirements 18.1, 19.1, 19.7).
// Each folder is listed and read by this test only when it holds files; when it is empty or absent the test is skipped with the
// reason. No file is written, fetched or changed.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseBuildingFile, parseOsmNote, parseStreetFile } from '../src/picture/files.js';

const root = process.cwd();
const list = (folder: string): string[] => (existsSync(join(root, folder)) ? readdirSync(join(root, folder)).sort() : []);

const NOT_YET = 'files not yet put in place by the maintainer';

const streets = list('data/streets');
const buildings = list('data/buildings');
const fonts = list('data/fonts');

describe('the street and building files', () => {
  it.skipIf(streets.length === 0)(`Req 18.1: data/streets holds only street files and their notes, parsed by the parsers (skipped: ${NOT_YET})`, () => {
    for (const name of streets) {
      const text = readFileSync(join(root, 'data/streets', name), 'utf8');
      if (/^streets-\d{5}\.json$/.test(name)) {
        const file = parseStreetFile(text, name);
        expect(file.area.postcode).toBe(name.slice(8, 13));
        expect(file.area.streets.length).toBeGreaterThan(0);
      } else if (/^streets-\d{5}\.note\.json$/.test(name)) {
        expect(parseOsmNote(text, name).requestsMade).toBeGreaterThan(0);
      } else {
        expect.fail(`data/streets holds a file that is neither a street file nor its note: ${name}`);
      }
    }
    // Each street file has its note beside it.
    for (const name of streets.filter((n) => /^streets-\d{5}\.json$/.test(n))) expect(streets).toContain(name.replace('.json', '.note.json'));
  });

  it.skipIf(buildings.length === 0)(`Req 18.1: data/buildings holds only building files and their notes, parsed by the parsers (skipped: ${NOT_YET})`, () => {
    for (const name of buildings) {
      const text = readFileSync(join(root, 'data/buildings', name), 'utf8');
      if (/^buildings-\d{5}\.json$/.test(name)) {
        const file = parseBuildingFile(text, name);
        expect(file.area.postcode).toBe(name.slice(10, 15));
      } else if (/^buildings-\d{5}\.note\.json$/.test(name)) {
        expect(parseOsmNote(text, name).requestsMade).toBeGreaterThan(0);
      } else {
        expect.fail(`data/buildings holds a file that is neither a building file nor its note: ${name}`);
      }
    }
    for (const name of buildings.filter((n) => /^buildings-\d{5}\.json$/.test(n))) expect(buildings).toContain(name.replace('.json', '.note.json'));
  });
});

describe('the font files', () => {
  it.skipIf(fonts.length === 0)(`Req 19.1, 19.7: data/fonts holds the four WOFF2 files, the licence text and the copyright notice, and no other file (skipped: ${NOT_YET})`, () => {
    const woff2 = fonts.filter((n) => n.endsWith('.woff2'));
    expect(woff2).toHaveLength(4);
    // The four files that `index.html` names are the four files of the folder.
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    const named = [...html.matchAll(/url\(\s*["']?data\/fonts\/([^)"']+)["']?\s*\)/g)].map((m) => m[1] as string).sort();
    expect(named).toEqual([...woff2].sort());
    const others = fonts.filter((n) => !n.endsWith('.woff2'));
    // The licence text and the copyright notice, as text files.
    expect(others.length).toBeGreaterThanOrEqual(1);
    for (const name of others) expect(name, name).toMatch(/\.txt$/);
    expect(others.some((n) => /licen[cs]e|ofl/i.test(n)), 'the licence text').toBe(true);
    expect(others.some((n) => /copyright|authors|notice|ofl/i.test(n)), 'the copyright notice').toBe(true);
    // Each WOFF2 file begins with its signature.
    for (const name of woff2) expect(readFileSync(join(root, 'data/fonts', name)).subarray(0, 4).toString('latin1'), name).toBe('wOF2');
  });
});

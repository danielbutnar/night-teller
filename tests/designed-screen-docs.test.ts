// The documents of the designed screen (designed-screen Requirements 21 and 25, tasks 21.1 to 21.4). README.md,
// docs/kiro/data-terms.md, the two steering files and the evidence folder's file names are read as text. Expected words are
// written here, never copied from the documents' own output.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const read = (rel: string): string => readFileSync(join(root, rel), 'utf8');

const readme = read('README.md');
const dataTerms = read('docs/kiro/data-terms.md');
const structure = read('.kiro/steering/structure.md');
const tech = read('.kiro/steering/tech.md');
const log = existsSync(join(root, 'docs/kiro/log.md')) ? read('docs/kiro/log.md') : '';
const evidenceNames = readdirSync(join(root, 'docs/kiro/evidence'));

// The text of one `## ` section of a Markdown file, from its heading to the next `## ` heading.
function section(text: string, headingStart: string): string {
  const lines = text.split(/\r?\n/);
  const from = lines.findIndex((l) => l.startsWith(`## ${headingStart}`));
  if (from < 0) return '';
  let to = lines.length;
  for (let i = from + 1; i < lines.length; i++) {
    if (lines[i]!.startsWith('## ')) {
      to = i;
      break;
    }
  }
  return lines.slice(from, to).join('\n');
}

// The six parts of the Screen that each carry a marker of their own (Requirement 21, criterion 4).
const PARTS: readonly string[] = [
  'The city',
  'The flat map',
  'The fallback',
  'The Strip and the crosses',
  'The two Maps buttons',
  'The sheet',
];

const NOT_RUN = /\bnot run\b/;
const RUN_DATED = /\brun \d{4}-\d{2}-\d{2}\b/;

function partLine(text: string, part: string): string | undefined {
  return text.split(/\r?\n/).find((l) => l.startsWith(`- **${part}**`));
}

// What Requirement 25, criteria 5 and 9 ask: a marker `run` with a date only when a Walk report and a Hand_Check entry both exist.
function markerProblems(todayText: string, evidence: readonly string[], logText: string): string[] {
  const problems: string[] = [];
  const walkReport = evidence.some((n) => /^designed-screen-walk-.*\.md$/.test(n));
  const handCheck = logText.split(/\r?\n/).some((l) => l.includes('Hand_Check') && l.includes('designed-screen'));
  for (const part of PARTS) {
    const line = partLine(todayText, part);
    if (line === undefined) {
      problems.push(`no line for ${part}`);
      continue;
    }
    const notRun = NOT_RUN.test(line);
    const run = RUN_DATED.test(line.replace(/\bnot run\b/g, ''));
    if (notRun === run) problems.push(`${part}: one marker of its own is needed`);
    if (run && !(walkReport && handCheck)) problems.push(`${part}: marked run without a Walk report and a Hand_Check entry`);
  }
  return problems;
}

describe('designed-screen documents', () => {
  it('Req 21.2: the README\'s "Sources and credits" adds the two OpenStreetMap files with `© OpenStreetMap contributors` and says they stay under the Open Database License, and adds no credit for the fonts', () => {
    const s = section(readme, 'Sources and credits');
    expect(s).not.toBe('');
    expect(s).toContain('[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)');
    expect(s).toContain('Open Database License');
    expect(s).toMatch(/street file/i);
    expect(s).toMatch(/building file/i);
    expect(s).toMatch(/stay under/i);
    for (const word of ['Barlow', 'font', 'typeface', 'SIL Open Font']) {
      expect(s.toLowerCase(), `the credits part must not mention ${word}`).not.toContain(word.toLowerCase());
    }
  });

  it('Req 21.4: beside each of the city, the flat map, the fallback, the Strip and crosses, the two Maps buttons and the sheet, the README holds a marker of its own, and no blanket statement stands in its place', () => {
    const today = section(readme, 'What it does today');
    expect(today).not.toBe('');
    for (const part of PARTS) {
      const line = partLine(today, part);
      expect(line, `a line for ${part}`).toBeDefined();
      expect(NOT_RUN.test(line!) || RUN_DATED.test(line!), `${part} carries its own marker`).toBe(true);
    }
    // Every line of the part that speaks of "not run" is one of the six lines: nothing else is a blanket statement.
    for (const l of today.split(/\r?\n/)) {
      if (NOT_RUN.test(l)) expect(PARTS.some((p) => l.startsWith(`- **${p}**`)), `blanket line: ${l}`).toBe(true);
    }
    expect(markerProblems(today, [], '')).toEqual([]);
    // A planted blanket statement in place of a marker is found.
    const planted = today.replace(/^- \*\*The sheet\*\*.*$/m, '- **The sheet** is part of the screen.');
    expect(markerProblems(planted, [], '').length).toBeGreaterThan(0);
  });

  it('Req 25.5, 25.9: the marker `run` appears for a part only when a Walk report under `docs/kiro/evidence/` and a Hand_Check entry in `docs/kiro/log.md` both exist', () => {
    const today = section(readme, 'What it does today');
    expect(markerProblems(today, evidenceNames, log)).toEqual([]);
    // Planted: a marker `run` with a date and no records is refused; with both records it is accepted.
    const runOne = today.replace(/^(- \*\*The city\*\*.*?)\bnot run\b/m, '$1run 2030-01-01');
    expect(markerProblems(runOne, [], '').some((p) => p.includes('marked run'))).toBe(true);
    expect(markerProblems(runOne, ['designed-screen-walk-89169-2030-01-01.md'], 'row Hand_Check designed-screen').filter((p) => p.includes('marked run'))).toEqual([]);
    // Planted: both markers on one line are refused.
    const both = today.replace(/^(- \*\*The city\*\*.*)$/m, '$1 run 2030-01-01');
    expect(markerProblems(both, [], '').length).toBeGreaterThan(0);
  });

  it('Req 21.5, 21.6, 21.8: data-terms has a section for the OpenStreetMap files and one for the Barlow typefaces, and its list of what is not under the MIT licence names the two kinds of file', () => {
    expect(dataTerms).toMatch(/^## \d+\. The OpenStreetMap files/m);
    expect(dataTerms).toMatch(/^## \d+\. The Barlow typefaces/m);
    const osm = section(dataTerms, '17.');
    const barlow = section(dataTerms, '18.');
    for (const part of [osm, barlow]) {
      expect(part).toContain('25 November 2026');
      expect(part).toMatch(/Terms/);
    }
    expect(osm).toContain('Open Database License');
    expect(osm).toContain('© OpenStreetMap contributors');
    expect(osm).toMatch(/fetched/i);
    expect(barlow).toContain('SIL Open Font License');
    expect(barlow).toMatch(/licence text/);
    const notMit = section(dataTerms, 'Parts of this repository that are not under its MIT licence');
    expect(notMit).toMatch(/OpenStreetMap files/);
    expect(notMit).toMatch(/Barlow/);
  });

  it('Req 21.7: data-terms has a dated note that the sections on the aerial photographs, the laser survey, the terrain tiles, the sky photograph, Source Serif 4, Libre Franklin, three.js and laz-perf are of sources not used, and no credit for any of them is in the README', () => {
    const noteLine = dataTerms.split(/\r?\n/).find((l) => /^> ?\*\*Note of \d{1,2} \w+ 2026/.test(l) || /^\*\*Note of \d{1,2} \w+ 2026/.test(l));
    expect(noteLine, 'a dated note').toBeDefined();
    const note = dataTerms.slice(dataTerms.indexOf(noteLine!));
    const noteBody = note.split(/\r?\n\r?\n/)[0]!;
    for (const w of ['aerial photographs', 'laser survey', 'terrain tiles', 'sky photograph', 'Source Serif 4', 'Libre Franklin', 'three.js', 'laz-perf']) {
      expect(noteBody, `the note names ${w}`).toContain(w);
    }
    expect(noteBody).toMatch(/not used/);
    expect(noteBody).toMatch(/not copied/);
    for (const w of ['USGS', 'U.S. Geological Survey', 'NAIP', 'USDA', 'Poly Haven', 'Mapzen', 'Source Serif', 'Libre Franklin', 'three.js', 'laz-perf', 'Rapidlasso']) {
      expect(readme, `no credit for ${w} in the README`).not.toContain(w);
    }
  });

  it('Req 21.3: the README names `npm run fetch:streets` and `npm run fetch:buildings` as run outside Kiro, and the three new folders', () => {
    const run = section(readme, 'How to run it');
    expect(run).not.toBe('');
    expect(run).toContain('npm run fetch:streets');
    expect(run).toContain('npm run fetch:buildings');
    expect(run).toMatch(/outside Kiro/);
    for (const folder of ['data/streets/', 'data/buildings/', 'data/fonts/']) expect(readme).toContain(folder);
    expect(section(readme, 'Not built yet')).not.toBe('');
  });

  it('Req 21.3, 15.8: the steering files list the new folders, the two fetch commands and the picture\'s source folder', () => {
    expect(structure).toMatch(/^ {2}picture\/ /m);
    for (const folder of ['data/streets/', 'data/buildings/', 'data/fonts/']) expect(structure).toContain(folder);
    expect(structure).toContain('fetch-streets.mjs');
    expect(structure).toContain('fetch-buildings.mjs');
    expect(tech).toContain('npm run fetch:streets');
    expect(tech).toContain('npm run fetch:buildings');
    for (const folder of ['data/streets/', 'data/buildings/', 'data/fonts/']) expect(tech).toContain(folder);
  });
});

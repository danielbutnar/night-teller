import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Reads README.md as text. Requirement 10 of bus-reach.

const README = readFileSync('README.md', 'utf8');

const AGENCY_NAME = 'Regional Transportation Commission of Southern Nevada (RTC)';
const AGENCY_LINE =
  'This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.';

interface Section {
  title: string;
  level: number;
  body: string;
}

function sections(text: string): Section[] {
  const lines = text.split(/\r?\n/);
  const heads: { title: string; level: number; at: number }[] = [];
  lines.forEach((line, at) => {
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) heads.push({ title: m[2].trim(), level: m[1].length, at });
  });
  return heads.map((h, i) => {
    let end = lines.length;
    for (let j = i + 1; j < heads.length; j += 1) {
      if (heads[j].level <= h.level) {
        end = heads[j].at;
        break;
      }
    }
    return { title: h.title, level: h.level, body: lines.slice(h.at + 1, end).join('\n') };
  });
}

function sectionNamed(name: string): Section | undefined {
  return sections(README).find((s) => s.title.toLowerCase() === name.toLowerCase());
}

// A block is one list item or one paragraph: the unit "beside" which a marker stands.
function blocks(text: string): string[] {
  const out: string[] = [];
  let current: string[] = [];
  const flush = (): void => {
    if (current.length > 0) out.push(current.join(' '));
    current = [];
  };
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '' || /^#{1,6}\s/.test(line)) {
      flush();
    } else if (/^\s*([-*+]|\d+[.)])\s/.test(line)) {
      flush();
      current.push(line.trim());
    } else {
      current.push(line.trim());
    }
  }
  flush();
  return out;
}

const NOT_RUN = /\bnot run\b/i;
const RUN_WITH_DATE = /(?<!not )\brun\b[^.\n]{0,30}\d{4}-\d{2}-\d{2}/i;

const RUN_ON_DATE = /(?<!not )\brun on \d{4}-\d{2}-\d{2}\b/i;

const PARTS: { name: string; pattern: RegExp }[] = [
  { name: 'the trips computed by `npm run trips`', pattern: /trips computed|computed trips|computes? (the )?trips/i },
  { name: 'the trip on the page by bus and on foot', pattern: /trip on the page|by bus and on foot/i },
  { name: "the agency's credit", pattern: /agency'?s? credit/i },
  { name: 'the Trip_Report', pattern: /trip[_ ]report/i },
];

describe('README of bus-reach', () => {
  it('bus-reach Req 10.1: the four headings are there', () => {
    const titles = sections(README).map((s) => s.title.toLowerCase());
    for (const heading of ['What it does today', 'Not built yet', 'How to run it', 'Sources and credits']) {
      expect(titles, `heading "${heading}"`).toContain(heading.toLowerCase());
    }
  });

  it('bus-reach Req 10.2: "What it does today" describes the trip on the page and the choice of mode and minutes', () => {
    const section = sectionNamed('What it does today');
    expect(section, 'heading "What it does today"').toBeDefined();
    const items = blocks(section?.body ?? '');
    const trip = items.filter((b) => /trip to the branch/i.test(b) && /stops/i.test(b) && /route/i.test(b) && /headsign/i.test(b) && /first departure/i.test(b));
    expect(trip.length, 'an item describing the trip to the branch').toBeGreaterThan(0);
    const choice = items.filter((b) => /mode and minutes/i.test(b) && /on foot/i.test(b) && /by bus/i.test(b) && /minutes/i.test(b));
    expect(choice.length, 'an item describing the choice of mode and minutes').toBeGreaterThan(0);
  });

  it('bus-reach Req 10.4: `npm run trips` is named, with the Timetable_File and the statement that it is never committed', () => {
    const section = sectionNamed('How to run it');
    expect(section, 'heading "How to run it"').toBeDefined();
    const body = section?.body ?? '';
    expect(body).toContain('`npm run trips`');
    expect(body).toMatch(/timetable file|Timetable_File/i);
    expect(body).toMatch(/never committed/i);
  });

  it('bus-reach Req 10.5: the Agency_Name and the Agency_Line are under Sources and credits', () => {
    const section = sectionNamed('Sources and credits');
    expect(section, 'heading "Sources and credits"').toBeDefined();
    const body = section?.body ?? '';
    expect(body).toContain(AGENCY_NAME);
    expect(body).toContain(AGENCY_LINE);
  });

  it('bus-reach Req 10.6: beside each of the four parts (the trips computed by `npm run trips`, the trip on the page by bus and on foot, the agency\'s credit, and the Trip_Report) stands a marker of its own that reads either `not run` or `run` with a date, and no single blanket statement stands in its place; and the closed branches and the designed screen do not stand under Not built yet (amended 4 December 2026)', () => {
    const all = blocks(README);

    for (const part of PARTS) {
      const found = all.filter((b) => part.pattern.test(b));
      expect(found.length, `a description of ${part.name}`).toBeGreaterThan(0);
      const marked = found.filter((b) => NOT_RUN.test(b) || RUN_WITH_DATE.test(b));
      expect(marked.length, `a "not run" or dated "run" marker beside ${part.name}`).toBeGreaterThan(0);
      // The marker is its own: the block that carries it describes this part alone.
      const own = marked.filter((b) => PARTS.filter((other) => other.pattern.test(b)).length === 1);
      expect(own.length, `a marker of its own beside ${part.name}, not shared with another part`).toBeGreaterThan(0);
      // Requirement 10.6: a part reads "not run" until it has been seen working on real data.
      // Then it reads "run on YYYY-MM-DD" and the same item cites docs/kiro/log.md.
      const valid = (b: string): boolean =>
        NOT_RUN.test(b) || (RUN_ON_DATE.test(b) && b.includes('docs/kiro/log.md'));
      expect(own.every(valid), `"not run", or "run on YYYY-MM-DD" citing docs/kiro/log.md, beside ${part.name}`).toBe(true);
    }

    // No single statement stands in place of the four markers.
    const blanket = all.filter(
      (b) => NOT_RUN.test(b) && PARTS.filter((p) => p.pattern.test(b)).length > 1,
    );
    expect(blanket, 'a blanket "not run" statement covering several parts').toEqual([]);

    // Amended 4 December 2026 (bus-reach Requirement 10, criteria 3, 6 and 7, by closed-branches and designed-screen):
    // the closed branches and the designed screen are built and no longer stand under "Not built yet".
    const notBuilt = sectionNamed('Not built yet');
    expect(notBuilt, 'heading "Not built yet"').toBeDefined();
    expect(notBuilt?.body ?? '').not.toMatch(/closed branch/i);
    expect(notBuilt?.body ?? '').not.toMatch(/designed screen/i);
  });
});

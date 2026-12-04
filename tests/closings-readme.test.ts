// Task 10.1 of closed-branches. Reads the repository's own README.md, and nothing else.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const readme = readFileSync(join(process.cwd(), 'README.md'), 'utf8');

// The text under one "## " heading, up to the next one.
function part(heading: string): string {
  const start = readme.indexOf(`\n## ${heading}\n`);
  expect(start, `README.md has no part "${heading}"`).toBeGreaterThanOrEqual(0);
  const from = start + heading.length + 5;
  const next = readme.indexOf('\n## ', from);
  return readme.slice(from, next === -1 ? readme.length : next);
}

const BANNED = ['free', 'no fee', 'no minimum', 'certified', 'guaranteed', 'every account', 'all banks', 'door to door'];

describe('README and the closed branches', () => {
  it('Requirement 14.3: "Not built yet" no longer lists closed branches and keeps its other items', () => {
    const notBuilt = part('Not built yet');
    expect(notBuilt.toLowerCase()).not.toContain('closed branch');
    // Note of 2026-12-04 on criterion 3: the spec bus-reach built the trip.
    expect(notBuilt).not.toContain('The trip to the branch');
    expect(notBuilt).toContain('The printed sheet.');
    expect(notBuilt).toContain('Any city but Las Vegas, and credit unions.');
  });

  it('Requirement 14.5: none of the Banned_Words appears in any sentence of the README', () => {
    const sentences = readme.split(/(?<=[.!?])\s+|\n+/);
    for (const s of sentences) {
      const lower = s.toLowerCase();
      for (const w of BANNED) {
        const found = new RegExp(`(?<![\\p{L}\\p{N}])${w}(?![\\p{L}\\p{N}])`, 'u').test(lower);
        expect(found, `"${w}" stands in: ${s}`).toBe(false);
      }
    }
  });

  it('Requirement 14.5: the disclaimer sentence is still there', () => {
    expect(readme).toContain('This app is not endorsed by, sponsored by or affiliated with any bank it names.');
  });

  it('Requirement 14.2 and 15.1: "What it does today" says the closed branches are "not run"', () => {
    const today = part('What it does today');
    const closed = today.split('\n').filter((l) => /closed branch/i.test(l));
    expect(closed.length).toBeGreaterThan(0);
    expect(closed.join(' ')).toMatch(/not run/);
    expect(closed.join(' ')).toMatch(/struck out/);
    expect(closed.join(' ')).toMatch(/never offered/);
    expect(closed.join(' ')).toMatch(/by year/);
  });

  it('Requirement 14.4: "Sources and credits" names the FDIC register\'s history of branch events and the date of its note', () => {
    const sources = part('Sources and credits');
    expect(sources).toMatch(/history of branch events/);
    expect(sources).toContain('fdic-closings.note.json');
  });
});

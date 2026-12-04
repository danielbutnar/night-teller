import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Scans src/picture/ as text (designed-screen Requirement 9, criteria 6 and 9; Requirement 18, criterion 17).

const ROOT = process.cwd();
const DIR = join(ROOT, 'src', 'picture');

const stripComments = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

const ALLOWED_OUTSIDE = ['../distance/great-circle.js'];

// Returns the faults found in one source text.
function faults(text: string): string[] {
  const code = stripComments(text);
  const found: string[] = [];
  for (const m of code.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const spec = m[1];
    if (spec.startsWith('./') || ALLOWED_OUTSIDE.includes(spec)) continue;
    found.push(`import of ${spec}`);
  }
  const bans: Array<[string, RegExp]> = [
    ['a DOM name', /\b(?:document|window|HTMLElement|SVGElement|Element|Node|requestAnimationFrame|localStorage)\b(?!\s*:)/],
    ['fetch', /\bfetch\s*\(/],
    ['a clock', /\bDate\.now\b|\bnew Date\(\s*\)|\bperformance\.now\b|\bsetTimeout\b|\bsetInterval\b/],
    ['Math.random', /\bMath\.random\b/],
    ['a Node module', /\brequire\s*\(|\bprocess\./],
  ];
  for (const [name, re] of bans) if (re.test(code)) found.push(name);
  return found;
}

describe('src/picture purity', () => {
  it('Req 9.6, 9.9: `src/picture/` imports no DOM type, no `fetch` and no Node module, reads no clock and uses no `Math.random`', () => {
    expect(existsSync(DIR)).toBe(true);
    const files = readdirSync(DIR).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(faults(readFileSync(join(DIR, f), 'utf8')), `${f}`).toEqual([]);
    }
  });

  it('Req 9.9: the scan fails on a planted `Math.random()`, a planted clock, a Node import, a DOM name and a fetch', () => {
    expect(faults('const x = Math.random();')).toContain('Math.random');
    expect(faults('const t = Date.now();')).toContain('a clock');
    expect(faults("import { readFileSync } from 'node:fs';")).toContain('import of node:fs');
    expect(faults("import { a } from '../page/dom.js';")).toContain('import of ../page/dom.js');
    expect(faults('const d = document.body;')).toContain('a DOM name');
    expect(faults("await fetch('x');")).toContain('fetch');
    expect(faults("import { distanceKm } from '../distance/great-circle.js';")).toEqual([]);
    expect(faults('// Math.random() in a comment only\nconst a = 1;')).toEqual([]);
  });

  it('Req 18.17: `tsconfig.page.json` includes `src/picture`', () => {
    const cfg = JSON.parse(readFileSync(join(ROOT, 'tsconfig.page.json'), 'utf8')) as { include: string[] };
    expect(cfg.include).toContain('src/picture');
  });
});

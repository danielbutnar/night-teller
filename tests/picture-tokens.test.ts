import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Reads docs/research/ui-3d.md and ui.md as text, and src/ as text. Copies no value from them into the code.

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else out.push(full);
  }
  return out;
}

// The first cell of each data row of the table under the heading `## <heading>`.
function tableRoles(markdown: string, heading: string): string[] {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  expect(start, `heading "${heading}" not found`).toBeGreaterThanOrEqual(0);
  const roles: string[] = [];
  let seenTable = false;
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,6} /.test(line)) break;
    if (!line.trim().startsWith('|')) {
      if (seenTable) break;
      continue;
    }
    seenTable = true;
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (/^[-: ]+$/.test(cells[0] ?? '')) continue;
    roles.push(cells[0].replace(/\*\*/g, ''));
  }
  // the first row is the header (Role | Value)
  return roles.slice(1);
}

function headings(markdown: string): string[] {
  return markdown
    .split(/\r?\n/)
    .filter((l) => /^#{2,4} /.test(l))
    .map((l) => l.replace(/^#+ /, '').replace(/\*\*/g, '').trim());
}

const tokensSource = read('src/picture/tokens.ts');
const measuresSource = read('src/picture/measures.ts');
const ui3d = read('docs/research/ui-3d.md');
const ui = read('docs/research/ui.md');

// A colour literal: a hex colour or a colour function.
const COLOUR_LITERAL = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\b(?:rgb|rgba|hsl|hsla)\(/;

describe('picture tokens', () => {
  it('Req 1.5: one token for each row of the table "Tokens that change" of ui-3d.md and of the table "Tokens" of ui.md, each with a comment that names its table row', () => {
    const rows3d = tableRoles(ui3d, 'Tokens that change');
    const rowsUi = tableRoles(ui, 'Tokens');
    expect(rows3d.length).toBeGreaterThan(20);
    expect(rowsUi.length).toBeGreaterThan(10);
    const comments = tokensSource.split(/\r?\n/).filter((l) => l.trim().startsWith('//'));
    for (const role of rows3d) {
      const hit = comments.some((c) => c.includes('ui-3d.md') && c.includes(`row: ${role}`));
      expect(hit, `no comment names the ui-3d.md row "${role}"`).toBe(true);
    }
    for (const role of rowsUi) {
      const hit = comments.some((c) => c.includes('ui.md') && !c.includes('ui-3d.md') && c.includes(`row: ${role}`));
      expect(hit, `no comment names the ui.md row "${role}"`).toBe(true);
    }
  });

  it('Req 1.5: every token has a comment line directly above it, and every comment names a row that exists', () => {
    const roles = new Set([...tableRoles(ui3d, 'Tokens that change'), ...tableRoles(ui, 'Tokens')]);
    const lines = tokensSource.split(/\r?\n/);
    let tokens = 0;
    lines.forEach((line, i) => {
      if (!/^\s+[a-z][A-Za-z0-9]*: ['"0-9]/.test(line)) return;
      tokens++;
      const above = lines[i - 1] ?? '';
      const named = [...roles].some((r) => above.includes(`row: ${r}`));
      expect(named, `token line ${i + 1} has no comment naming its row above it`).toBe(true);
    });
    expect(tokens).toBeGreaterThan(40);
  });

  it('Req 1.6: every named measure has a comment that cites a part of ui-3d.md or ui.md', () => {
    const parts = [...headings(ui3d), ...headings(ui)];
    const lines = measuresSource.split(/\r?\n/);
    let measures = 0;
    lines.forEach((line, i) => {
      if (!/^export const [A-Z0-9_]+\b|^\s+[A-Z][A-Z0-9_]*: /.test(line)) return;
      measures++;
      const block = `${lines[i - 1] ?? ''} ${line}`;
      const cited = parts.some((p) => block.includes(`"${p}"`));
      expect(cited, `measure on line ${i + 1} cites no part: ${line.trim()}`).toBe(true);
    });
    expect(measures).toBeGreaterThan(60);
  });

  it('Req 1.3, 1.13: no file of src/ other than tokens.ts holds a colour literal, and the scan fails on a planted literal', () => {
    const files = listFiles(join(ROOT, 'src')).filter((f) => f.endsWith('.ts') && !f.replace(/\\/g, '/').endsWith('src/picture/tokens.ts'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      expect(COLOUR_LITERAL.test(text), `${f} holds a colour literal`).toBe(false);
    }
    // the scan itself
    expect(COLOUR_LITERAL.test('const c = "#ffc857";')).toBe(true);
    expect(COLOUR_LITERAL.test('const c = "rgba(1,2,3,0.5)";')).toBe(true);
    expect(COLOUR_LITERAL.test('const c = TOKENS.amber;')).toBe(false);
    expect(COLOUR_LITERAL.test(measuresSource)).toBe(false);
  });
});

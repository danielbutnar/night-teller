import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Feature: proved-rules, task 2.2: file-content tests of the model file.
// Validates: Requirements 1.1, 1.2, 1.3, 1.5, 1.6, 2.1, 2.6, 6.1, 6.2
// Reads the text of proof/answer-offering.lean only. It runs no Lean.

const text = readFileSync(resolve(__dirname, '..', 'proof', 'answer-offering.lean'), 'utf8');

// The header is the first block comment of the file.
const headerMatch = /^\s*\/-[\s\S]*?-\//.exec(text);
const header = headerMatch ? headerMatch[0] : '';

// The code with block comments and line comments removed.
const code = text.replace(/\/-[\s\S]*?-\//g, '').replace(/--.*$/gm, '');

describe('proof/answer-offering.lean, file content', () => {
  it('header names answer.ts and computeAnswer', () => {
    expect(header).not.toBe('');
    expect(header).toContain('src/answer/answer.ts');
    expect(header).toContain('computeAnswer');
  });

  it('header names lines 120 to 131 of answer.ts', () => {
    expect(header).toMatch(/lines 120 to 131 of `?src\/answer\/answer\.ts/);
  });

  it('header names what the model leaves out', () => {
    expect(header).toMatch(/leaves out/i);
    expect(header).toContain('floating-point');
    expect(header).toContain('distanceKm');
    expect(header).toContain('REACH_ROUNDING_ALLOWANCE');
  });

  it('no import outside Lean, Init, Std', () => {
    const imports = [...text.matchAll(/^\s*import\s+(.+)$/gm)];
    for (const m of imports) {
      for (const name of m[1].trim().split(/\s+/)) {
        expect(['Lean', 'Init', 'Std']).toContain(name.split('.')[0]);
      }
    }
  });

  it('no sorry, no admit, no axiom declaration', () => {
    expect(text).not.toMatch(/\bsorry\b/);
    expect(text).not.toMatch(/\badmit\b/);
    expect(text).not.toMatch(/^\s*(?:(?:private|protected|unsafe)\s+)*axiom\s/m);
  });

  it('no IO in the model file', () => {
    expect(text).not.toMatch(/\bIO\b/);
    expect(code).not.toMatch(/\bmain\b\s*:/);
  });

  it('the file defines candidateStep and TiedRowModel', () => {
    expect(code).toMatch(/^def\s+candidateStep\b/m);
    expect(code).toMatch(/^structure\s+TiedRowModel\b/m);
  });

  it('offeredCertsDistinct states no hypothesis: no arrow, no binder but offices, rows, reach', () => {
    const m = /theorem\s+offeredCertsDistinct\b([\s\S]*?):=/.exec(code);
    expect(m).not.toBeNull();
    const statement = m ? m[1] : '';
    expect(statement).not.toContain('→');
    expect(statement).not.toContain('->');
    expect(statement).not.toMatch(/[{[⦃]/);
    const binders = [...statement.matchAll(/\(\s*([^():]+?)\s*:/g)].map((b) => b[1].trim());
    expect(binders.length).toBeGreaterThan(0);
    for (const names of binders) {
      for (const n of names.split(/\s+/)) {
        expect(['offices', 'rows', 'reach']).toContain(n);
      }
    }
  });
});

describe('proof/answer-offering.lean, theorem layout (task 3.9 and task 4)', () => {
  const lines = text.split(/\r?\n/);
  const theoremIdx = lines
    .map((l, i) => ({ l, i }))
    .filter((x) => /^theorem\s/.test(x.l))
    .map((x) => x.i);
  const names = theoremIdx.map((i) => /^theorem\s+(\S+)/.exec(lines[i])![1]);
  // The text of each theorem up to the next theorem (or the end of the file).
  const segments = theoremIdx.map((start, k) =>
    lines.slice(start, k + 1 < theoremIdx.length ? theoremIdx[k + 1] : lines.length).join('\n'),
  );
  const printed = [...text.matchAll(/^#print axioms\s+(\S+)\s*$/gm)].map((m) => m[1]);

  it('every theorem has a plain-words comment line and a #print axioms line', () => {
    expect(names.length).toBeGreaterThanOrEqual(8);
    expect(printed.length).toBe(names.length);
    for (const [k, i] of theoremIdx.entries()) {
      expect(lines[i - 1], `comment line above ${names[k]}`).toMatch(/^--\s*\S/);
      expect(printed.filter((p) => p === names[k]), `#print axioms ${names[k]}`).toHaveLength(1);
    }
  });

  it('each theorem has its own witness line', () => {
    const witnesses: string[] = [];
    for (const [k, seg] of segments.entries()) {
      const evals = seg.match(/^#eval\b/gm) ?? [];
      expect(evals.length, `witness of ${names[k]}`).toBeGreaterThanOrEqual(1);
      // The witness of a theorem is its first #eval block, up to the blank line.
      const m = /^#eval\b[\s\S]*?(?:\r?\n\s*\r?\n|(?![\s\S]))/m.exec(seg);
      witnesses.push(m ? m[0].replace(/\s+/g, ' ').trim() : '');
    }
    expect(new Set(witnesses).size).toBe(witnesses.length);
  });

  it('the one-bank theorem has no hypothesis about rows per cert and its witness has two rows of one cert', () => {
    const k = names.indexOf('offeredCertsDistinct');
    expect(k).toBeGreaterThanOrEqual(0);
    const head = /theorem\s+offeredCertsDistinct\b([\s\S]*?):=/.exec(segments[k])![1];
    expect(head).not.toMatch(/count|length|Nodup|Pairwise|≤\s*1|<\s*2/);
    expect(head).not.toContain('→');
    const rowsBlock = /let rows[^=]*:=\s*(\[[\s\S]*?\])\s*\n/.exec(segments[k]);
    expect(rowsBlock).not.toBeNull();
    const certs = [...rowsBlock![1].matchAll(/cert\s*:=\s*(\d+)/g)].map((m) => m[1]);
    const counts = new Map<string, number>();
    for (const c of certs) counts.set(c, (counts.get(c) ?? 0) + 1);
    expect(Math.max(...counts.values())).toBeGreaterThanOrEqual(2);
  });

  it('order independence is a theorem or is marked bounded check only, with no theorem claiming a proof it lacks', () => {
    const orderTheorems = names.filter((n) => /order.?independen/i.test(n));
    if (orderTheorems.length > 0) {
      for (const n of orderTheorems) expect(printed).toContain(n);
    } else {
      expect(text).toMatch(/bounded check only/);
      expect(code).toMatch(/^#eval[\s\S]*?orderCheck/m);
      expect(code).toMatch(/^def\s+orderCheck\b/m);
    }
  });
});

describe('proof/ folder, text encoding', () => {
  const dir = resolve(__dirname, '..', 'proof');
  const files = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name);

  it('the folder holds at least one file', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const name of files) {
    it(`proof/${name} is strict UTF-8 and has no character from U+0080 to U+024F`, () => {
      const bytes = readFileSync(resolve(dir, name));
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      // Double-encoded text (UTF-8 bytes read as a single-byte code page) shows up as
      // Latin-1 Supplement / Latin Extended-A/B letters and C1 controls, U+0080 to U+024F.
      // Exemption: exactly U+00D7 ×, U+00B7 · and U+00AC ¬. Lean's own notation;
      // double encoding lands as Ã, Â, â, Ă and such, which stay refused.
      const bad = [...decoded]
        .map((ch, i) => ({ ch, i, cp: ch.codePointAt(0) as number }))
        .filter(
          (x) =>
            x.cp >= 0x80 && x.cp <= 0x24f && x.cp !== 0xd7 && x.cp !== 0xb7 && x.cp !== 0xac,
        );
      expect(bad.slice(0, 5).map((x) => `U+${x.cp.toString(16)} at ${x.i}`)).toEqual([]);
    });
  }
});

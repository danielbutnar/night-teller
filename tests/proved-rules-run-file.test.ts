import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Feature: proved-rules, task 6.1: file-content tests of the runner file.
// Validates: Requirement 9.3
// Reads text only. It runs no Lean.

const root = resolve(__dirname, '..');
const text = readFileSync(resolve(root, 'proof', 'Run.lean'), 'utf8');
const code = text.replace(/\/-[\s\S]*?-\//g, '').replace(/--.*$/gm, '');

describe('proof/Run.lean, file content', () => {
  it('Run.lean has no import line', () => {
    expect(text).not.toMatch(/^\s*import\b/m);
  });

  it('Run.lean reads only standard input and writes only standard output', () => {
    expect(code).toContain('IO.getStdin');
    expect(code).toContain('IO.getStdout');
    expect(code).not.toMatch(/IO\.FS|readFile|writeFile|getStderr|IO\.Process|IO\.getEnv|Handle\.mk/);
    expect(code).not.toMatch(/\bIO\.(?!getStdin\b|getStdout\b)[A-Za-z.]+/);
  });

  it('Run.lean is not named in any lean_check call of this spec\'s scripts', () => {
    const script = resolve(root, 'scripts', 'lean-diff.mjs');
    if (!existsSync(script)) return;
    const s = readFileSync(script, 'utf8');
    expect(s).not.toMatch(/lean_check|proof:check|proof-check/);
  });
});

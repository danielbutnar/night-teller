import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Feature: proved-rules, task 8.1: the npm script of the differential test.
// Validates: Requirements 10.1, 10.2, 10.3, 10.5
// Reads text only.

const root = resolve(__dirname, '..');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
  scripts: Record<string, string>;
};

describe('package.json, scripts of the proved-rules spec', () => {
  it('package.json has a lean-diff script calling scripts/lean-diff.mjs', () => {
    expect(pkg.scripts['lean-diff']).toBe('node scripts/lean-diff.mjs');
  });

  it('proof:check is still present and unchanged in meaning (calls scripts/proof-check.mjs)', () => {
    expect(pkg.scripts['proof:check']).toBe('node scripts/proof-check.mjs');
  });

  it('no workflow file names lean-diff', () => {
    const dir = resolve(root, '.github', 'workflows');
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      expect(readFileSync(resolve(dir, name), 'utf8'), name).not.toContain('lean-diff');
    }
  });
});

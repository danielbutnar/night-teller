import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Validates: Requirements 8.1, 8.2, 8.3
describe('lean-toolchain', () => {
  it('lean-toolchain holds one line of the shape leanprover/lean4:v<version>', () => {
    const text = readFileSync(resolve(__dirname, '..', 'lean-toolchain'), 'utf8');
    const lines = text.split(/\r?\n/);
    if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^leanprover\/lean4:v\d+\.\d+\.\d+(-rc\d+)?$/);
  });
});

// Task 10.2 (spec: account-join). The helper that lets scripts/accept.mjs load src/*.ts files
// whose imports end in `.js`. Runs real Node child processes on made-up files in a temp folder.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const HOOK = pathToFileURL(fileURLToPath(new URL('../scripts/ts-specifier-hook.mjs', import.meta.url))).href;
const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

function runLoader(files: Record<string, string>, entry: string) {
  const dir = mkdtempSync(join(tmpdir(), 'ts-hook-'));
  dirs.push(dir);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  const loader = `import ${JSON.stringify(HOOK)};\nconst m = await import(${JSON.stringify(pathToFileURL(join(dir, entry)).href)});\nconsole.log(JSON.stringify(m.value));\n`;
  writeFileSync(join(dir, 'load.mjs'), loader);
  const r = spawnSync(process.execPath, [join(dir, 'load.mjs')], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
  return { status: r.status, out: (r.stdout ?? '').trim(), err: r.stderr ?? '' };
}

describe('ts specifier hook', () => {
  it('loads a .ts file that imports a sibling through a .js specifier, including a type-only import', () => {
    const r = runLoader(
      {
        'a.ts': "import type { T } from './b.js';\nimport { b } from './b.js';\nexport const value: T = b + 1;\n",
        'b.ts': 'export type T = number;\nexport const b = 41;\n',
      },
      'a.ts',
    );
    expect(r.err).toBe('');
    expect(r.out).toBe('42');
  });

  it('leaves a real .js file alone', () => {
    const r = runLoader(
      { 'a.mjs': "import { b } from './b.js';\nexport const value = b;\n", 'b.js': 'export const b = 7;\n' },
      'a.mjs',
    );
    expect(r.out).toBe('7');
  });

  it('still fails for a .js specifier with no .js and no .ts file', () => {
    const r = runLoader({ 'a.ts': "import './missing.js';\nexport const value = 1;\n" }, 'a.ts');
    expect(r.status).not.toBe(0);
    expect(r.err).toContain('missing');
  });
});

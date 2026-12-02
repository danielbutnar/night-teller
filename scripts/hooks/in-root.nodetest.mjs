// Run with: node --test scripts/hooks/in-root.nodetest.mjs
// Never runs `npm test` as the command under test: that would run this test again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REPO_ROOT } from './after-task.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = realpathSync.native(resolve(HERE, '..', '..'));
const IN_ROOT = resolve(HERE, 'in-root.mjs');

function run(args, cwd) {
  return spawnSync(process.execPath, [IN_ROOT, ...args], { cwd, encoding: 'utf8' });
}

test('started with a lower-case drive letter, runs its command with an upper-case one',
  { skip: process.platform !== 'win32' }, () => {
    const lower = ROOT[0].toLowerCase() + ROOT.slice(1);
    const r = run(['node', '-p', 'process.cwd()'], lower);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), ROOT);
    assert.match(r.stdout.trim(), /^[A-Z]:/);
  });

test('a command that exits with 3 makes it exit with 3', () => {
  const r = run(['node', '-e', 'process.exitCode=3'], ROOT);
  assert.equal(r.status, 3);
});

test("a command's output comes through", () => {
  const r = run(['node', '-p', '7431907'], ROOT);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /7431907/);
});

test('REPO_ROOT of after-task.mjs equals realpathSync.native of the repository root', () => {
  assert.equal(REPO_ROOT, ROOT);
});

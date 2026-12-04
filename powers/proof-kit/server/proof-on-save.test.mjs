// The hook script scripts/hooks/proof-on-save.mjs on the real Lean (npm run test:proof-kit).
// Copies a Fixture into a Case_Folder, gives the script its full path, and removes the folder.
// HOOK_LOG names a temporary file inside the Case_Folder. The real hook log is never touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeCaseFolder, copyFixture, removeCaseFolder, requireLean, PROJECT_ROOT } from './test-helpers.mjs';

const SCRIPT = path.join(PROJECT_ROOT, 'scripts', 'hooks', 'proof-on-save.mjs');

function runHook(file, log) {
  return spawnSync(process.execPath, [SCRIPT], {
    input: JSON.stringify({ path: file }),
    encoding: 'utf8',
    env: { ...process.env, HOOK_LOG: log },
    timeout: 300000,
  });
}

function inCase(body) {
  requireLean();
  const folder = makeCaseFolder();
  try {
    body(folder, path.join(folder, 'hook-log.jsonl'));
  } finally {
    removeCaseFolder(folder);
  }
}

test('a file that checks: one line on stdout, exit 0, verdict "checks" logged', () => {
  inCase((folder, log) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const r = runHook(file, log);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /clean-checks\.lean: checks\n$/);
    assert.equal(r.stdout.trim().split('\n').length, 1);
    const l = JSON.parse(fs.readFileSync(log, 'utf8').trim());
    assert.equal(l.verdict, 'checks');
    assert.ok(l.file.endsWith('proof/clean-checks.lean'));
  });
});

test('a file with an error: exit 1, verdict and messages on stderr', () => {
  inCase((folder, log) => {
    const file = copyFixture(folder, 'has-error.lean');
    const r = runHook(file, log);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /has-error\.lean: does not check/);
    assert.match(r.stderr, /error/i);
    assert.equal(JSON.parse(fs.readFileSync(log, 'utf8').trim()).verdict, 'does not check');
  });
});

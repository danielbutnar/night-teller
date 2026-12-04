// Run with: npm test (or node --test scripts/hooks/proof-on-save.nodetest.mjs)
// Runs the script as a child process with an event on stdin. Every test sets
// HOOK_LOG to a temporary file inside data/derived/ (ignored by git). No case
// here starts Lean: a file that does not exist is refused before Lean. The
// case that runs Lean is in powers/proof-kit/server/proof-on-save.test.mjs
// (npm run test:proof-kit).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const SCRIPT = join(HERE, 'proof-on-save.mjs');
const SCRATCH = join(ROOT, 'data', 'derived', 'proof-on-save-tests');

function withLog(body) {
  mkdirSync(SCRATCH, { recursive: true });
  const dir = mkdtempSync(join(SCRATCH, 'case-'));
  const log = join(dir, 'log.jsonl');
  try {
    body(log);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function run(input, log) {
  return spawnSync(process.execPath, [SCRIPT], {
    input,
    encoding: 'utf8',
    env: { ...process.env, HOOK_LOG: log },
  });
}

function lines(log) {
  return readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
}

test('proof/Run.lean: exit 0, verdict "runner", relative path logged', () => {
  withLog((log) => {
    const r = run(JSON.stringify({ path: 'proof/Run.lean' }), log);
    assert.equal(r.status, 0);
    assert.equal(r.stderr, '');
    const [l] = lines(log);
    assert.equal(l.verdict, 'runner');
    assert.equal(l.file, 'proof/Run.lean');
  });
});

test('proof/Run.lean given as a full path with backslashes is still the runner', () => {
  withLog((log) => {
    const full = join(ROOT, 'proof', 'Run.lean');
    const r = run(JSON.stringify({ filePath: full }), log);
    assert.equal(r.status, 0);
    const [l] = lines(log);
    assert.equal(l.verdict, 'runner');
    assert.equal(l.file, 'proof/Run.lean');
  });
});

test('events that cannot be read or hold no path: exit 0, "unread"', () => {
  const inputs = ['', 'not json', '[]', 'null', '{}', '{"path":""}', '{"path":42}', '{"other":"proof/A.lean"}'];
  for (const input of inputs) {
    withLog((log) => {
      const r = run(input, log);
      assert.equal(r.status, 0, `input ${JSON.stringify(input)}`);
      const [l] = lines(log);
      assert.equal(l.verdict, 'unread');
      assert.equal(l.file, 'unread');
    });
  }
});

test('a file that is not found: exit 1, verdict and reason on stderr, nothing on stdout', () => {
  withLog((log) => {
    const r = run(JSON.stringify({ path: 'proof/DoesNotExist.lean' }), log);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /proof\/DoesNotExist\.lean: refused/);
    assert.match(r.stderr, /no such file exists/);
    const [l] = lines(log);
    assert.equal(l.verdict, 'refused');
    assert.equal(l.file, 'proof/DoesNotExist.lean');
  });
});

test('a relative path with backslashes is made a full path from the repository top', () => {
  withLog((log) => {
    const r = run(JSON.stringify({ file_path: 'proof\\sub\\Missing.lean' }), log);
    assert.equal(r.status, 1);
    assert.equal(lines(log)[0].file, 'proof/sub/Missing.lean');
  });
});

test('each line holds time, hook, file and verdict only, and runs append', () => {
  withLog((log) => {
    run(JSON.stringify({ path: 'proof/Run.lean', secret: 'x', content: 'y' }), log);
    run('garbage', log);
    const all = lines(log);
    assert.equal(all.length, 2);
    for (const l of all) {
      assert.deepEqual(Object.keys(l).sort(), ['file', 'hook', 'time', 'verdict']);
      assert.equal(l.hook, 'Proof check on save');
      assert.ok(!Number.isNaN(Date.parse(l.time)));
    }
  });
});

test('without HOOK_LOG the script is never run here (the real log stays untouched)', () => {
  // The default target is only computed, never written.
  const src = readFileSync(SCRIPT, 'utf8');
  assert.match(src, /env\.HOOK_LOG \|\|/);
  assert.ok(existsSync(SCRIPT));
});

test('hook file: PostFileSave, 300 s, matcher takes proof/ .lean files with either slash', () => {
  const cfg = JSON.parse(readFileSync(join(ROOT, '.kiro', 'hooks', 'proof-check-on-save.json'), 'utf8'));
  const h = cfg.hooks[0];
  assert.equal(h.name, 'Proof check on save');
  assert.equal(h.trigger, 'PostFileSave');
  assert.equal(h.action.type, 'command');
  assert.equal(h.action.timeout, 300);
  assert.match(h.action.command, /scripts\/hooks\/proof-on-save\.mjs/);
  const m = new RegExp(h.matcher);
  for (const yes of [
    'proof/A.lean',
    'proof\\A.lean',
    'C:\\Users\\x\\repo\\proof\\sub\\A.lean',
    '/home/x/repo/proof/sub/A.lean',
    'a/b/proof/Run.lean',
  ]) assert.ok(m.test(yes), yes);
  for (const no of ['proof/A.txt', 'src/A.lean', 'myproof/A.lean', 'proof.lean', 'A.lean']) {
    assert.ok(!m.test(no), no);
  }
});

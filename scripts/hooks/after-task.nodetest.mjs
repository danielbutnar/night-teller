// Run with: node --test scripts/hooks/after-task.nodetest.mjs
// Imports the script's functions. Never runs the script: it runs `npm test`,
// which would run this test again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as hook from './after-task.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

const OUTPUT =
  [
    ' RUN  v5.1.2',
    ' Test Files  0 passed (0)',
    '      Tests  0 passed (0)',
    ' ... more output ...',
    ' Test Files  3 passed (3)',
    '      Tests  9 passed (9)',
    '   Duration  1.2s',
    '\u2139 tests 125',
    '\u2139 suites 0',
    '\u2139 pass 125',
    '\u2139 fail 0',
    '\u2139 cancelled 0',
  ].join('\n');

test('counts: last Vitest "Tests" line plus the Node runner pass and fail', () => {
  const c = hook.parseTestOutput(OUTPUT);
  assert.equal(c.passed, 134);
  assert.equal(c.failed, 0);
});

test('counts: output with no summary gives null for both', () => {
  const c = hook.parseTestOutput('npm error something broke\nno summary here\n');
  assert.equal(c.passed, null);
  assert.equal(c.failed, null);
});

test('scratch file: written into the given folder with every part', () => {
  const dir = mkdtempSync(join(tmpdir(), 'after-task-test-'));
  try {
    const lines = Array.from({ length: 250 }, (_, i) => `output line ${i + 1}`);
    const event = {
      secretTopLevel: 'VALUE-ONE',
      nested: { innerField: 'VALUE-TWO', deeper: { deepest: 'VALUE-THREE' } },
      list: [{ inListField: 'VALUE-FOUR' }],
    };
    const written = hook.writeScratchFile({
      dir,
      now: new Date('2026-01-02T03:04:05.000Z'),
      nodeVersion: 'v24.1.2',
      nodeVersionCommand: 'v24.9.9',
      exitCode: 3,
      startError: undefined,
      event,
      output: lines.join('\n'),
    });
    assert.equal(written, join(dir, 'after-task-last.txt'));
    const text = readFileSync(join(dir, 'after-task-last.txt'), 'utf8');
    assert.ok(text.includes('2026-01-02T03:04:05.000Z'), 'time');
    assert.ok(text.includes('v24.1.2'), 'process.version');
    assert.ok(text.includes('v24.9.9'), 'node --version');
    assert.match(text, /exit code:?\s*3/i);
    for (const name of ['secretTopLevel', 'nested', 'innerField', 'deeper', 'deepest', 'list', 'inListField']) {
      assert.ok(text.includes(name), `field name ${name}`);
    }
    for (const v of ['VALUE-ONE', 'VALUE-TWO', 'VALUE-THREE', 'VALUE-FOUR']) {
      assert.ok(!text.includes(v), `value ${v} must not appear`);
    }
    assert.ok(text.includes('output line 250'), 'last line');
    assert.ok(text.includes('output line 51'), 'line 51 is the 200th from the end');
    assert.ok(!text.includes('output line 50\n') && !/output line 50$/m.test(text), 'line 50 is cut');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('scratch file: names the error when npm test could not start', () => {
  const dir = mkdtempSync(join(tmpdir(), 'after-task-test-'));
  try {
    hook.writeScratchFile({
      dir,
      now: new Date(),
      nodeVersion: 'v24.1.2',
      nodeVersionCommand: 'v24.1.2',
      exitCode: null,
      startError: 'spawn ENOENT',
      event: {},
      output: '',
    });
    const text = readFileSync(join(dir, 'after-task-last.txt'), 'utf8');
    assert.ok(text.includes('spawn ENOENT'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('scratch file: the default folder is the system temporary folder, not the repository', () => {
  assert.equal(hook.SCRATCH_NAME, 'after-task-last.txt');
  const where = hook.scratchDir();
  assert.equal(where, tmpdir());
  assert.ok(!resolve(where).startsWith(resolve(HERE, '..', '..')), 'inside the repository');
});

test('log line holds exactly its six fields', () => {
  const line = hook.buildLine({
    event: { taskId: '3', extra: 'x', nested: { a: 1 } },
    exitCode: 0,
    counts: { passed: 134, failed: 0, failing: [] },
    now: new Date('2026-01-02T03:04:05.000Z'),
  });
  const entry = JSON.parse(line);
  assert.deepEqual(Object.keys(entry), ['time', 'hook', 'task', 'passed', 'testsPassed', 'testsFailed']);
  assert.equal(entry.testsPassed, 134);
});

for (const [name, want] of [
  ['14', '14'],
  ['2.1 Write the reader', '2.1'],
  ['14. Guard try', '14'],
  ['Guard try', 'unknown'],
]) {
  test(`task: task_name ${JSON.stringify(name)} gives ${want}`, () => {
    assert.equal(hook.extractTask({ task_name: name }), want);
    assert.equal(JSON.parse(hook.buildLine({ event: { task_name: name }, exitCode: 0, counts: { passed: 1, failed: 0 } })).task, want);
  });
}

test('task: an event with no task_name gives unknown', () => {
  assert.equal(hook.extractTask({ other: 'x' }), 'unknown');
});

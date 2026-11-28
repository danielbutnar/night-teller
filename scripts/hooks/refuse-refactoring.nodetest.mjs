// Run with: node --test scripts/hooks/refuse-refactoring.nodetest.mjs
// (Not named *.test.* so that Vitest does not pick it up.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), 'refuse-refactoring.mjs');
const REASON =
  'These tools change files that their event does not name, so the guards cannot check them: ' +
  'move a file with a shell command, and rename a symbol by editing each file.';
test('refuses with exit 2, the reason, and one log line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'refuse-refactoring-'));
  const log = join(dir, 'hook-log.jsonl');
  try {
    const r = spawnSync(process.execPath, [SCRIPT], {
      input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'smart_relocate', tool_input: {} }),
      encoding: 'utf8',
      timeout: 10_000,
      env: { ...process.env, HOOK_LOG: log },
    });
    assert.equal(r.error, undefined, `script did not finish in 10 s: ${r.error}`);
    assert.equal(r.status, 2);
    assert.equal(r.stderr.trim(), REASON);
    assert.ok(existsSync(log), 'the log file was not written');
    const lines = readFileSync(log, 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    const entry = JSON.parse(lines[0]);
    assert.deepEqual(Object.keys(entry).sort(), ['hook', 'result', 'time', 'tool']);
    assert.equal(entry.hook, 'Refuse the refactoring tools');
    assert.equal(entry.tool, 'tool');
    assert.equal(entry.result, 'refused');
    assert.ok(!Number.isNaN(Date.parse(entry.time)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

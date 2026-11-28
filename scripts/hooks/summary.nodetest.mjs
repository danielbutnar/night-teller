// Run with: node --test scripts/hooks/summary.nodetest.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { summarize } from './summary.mjs';

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), 'summary.mjs');

test('prints the counts of three made-up lines read from HOOK_LOG', () => {
  const dir = mkdtempSync(join(tmpdir(), 'summary-'));
  const log = join(dir, 'hook-log.jsonl');
  try {
    writeFileSync(log, [
      JSON.stringify({ time: 't1', hook: 'Tests after task', task: '1', passed: false, testsPassed: 3, testsFailed: 1 }),
      JSON.stringify({ time: 't2', hook: 'Guard research and secrets', path: 'docs/research/a.md', result: 'refused' }),
      JSON.stringify({ time: 't3', note: 'a line with no hook name' }),
    ].join('\n') + '\n');
    const r = spawnSync(process.execPath, [SCRIPT], {
      encoding: 'utf8',
      timeout: 10_000,
      env: { ...process.env, HOOK_LOG: log },
    });
    assert.equal(r.status, 0, r.stderr);
    const rows = r.stdout.split('\n').map((l) => l.trim().split(/\s{2,}/));
    assert.deepEqual(rows.find((c) => c[0] === 'Tests after task'), ['Tests after task', '1', '1']);
    assert.deepEqual(rows.find((c) => c[0] === 'Guard research and secrets' && c.length === 3 && c[1] === '1'),
      ['Guard research and secrets', '1', '0']);
    assert.deepEqual(rows.find((c) => c[0] === 'unknown'), ['unknown', '1', '0']);
    assert.deepEqual(rows.find((c) => c[1] === 'write: docs/research'),
      ['Guard research and secrets', 'write: docs/research', '1']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('counts each kind of refusal and keeps unreadable lines as unknown', () => {
  const lines = [
    { hook: 'G', path: 'data/accounts/accounts.csv', result: 'refused' },
    { hook: 'G', path: 'unread', result: 'refused' },
    { hook: 'G', path: 'odd', result: 'refused' },
    { hook: 'S', tool: 'shell', result: 'refused' },
    { hook: 'R', tool: 'tool', result: 'refused' },
    { hook: 'P', tool: 'read', result: 'refused' },
  ].map((e) => JSON.stringify(e));
  const s = summarize([...lines, 'not json', ''].join('\n'));
  const kinds = Object.fromEntries(s.refusals.map((r) => [`${r.guard}|${r.kind}`, r.refused]));
  assert.deepEqual(kinds, {
    'G|write: data/accounts': 1,
    'G|event not read': 1,
    'G|write: odd': 1,
    'S|shell command': 1,
    'R|tool refused whatever it names': 1,
    'P|read': 1,
  });
  assert.deepEqual(s.hooks.find((h) => h.hook === 'unknown'), { hook: 'unknown', ran: 1, failed: 0 });
});

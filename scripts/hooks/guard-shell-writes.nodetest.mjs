// Run with: node --test scripts/hooks/guard-shell-writes.nodetest.mjs
// (Not named *.test.* so that Vitest does not pick it up.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), 'guard-shell-writes.mjs');

function run(stdin) {
  const dir = mkdtempSync(join(tmpdir(), 'guard-'));
  const log = join(dir, 'hook-log.jsonl');
  const r = spawnSync(process.execPath, [SCRIPT], {
    input: stdin,
    encoding: 'utf8',
    timeout: 10_000,
    env: { ...process.env, HOOK_LOG: log },
  });
  assert.equal(r.error, undefined, `script did not finish in 10 s: ${r.error}`);
  const logged = existsSync(log) ? readFileSync(log, 'utf8') : '';
  rmSync(dir, { recursive: true, force: true });
  return { status: r.status, stderr: r.stderr, logged };
}

const event = (command) =>
  JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'shell', tool_input: { command } });

function assertRefused(command) {
  const r = run(event(command));
  assert.equal(r.status, 2, `expected exit 2 for: ${command}`);
  assert.equal(r.stderr.trim().split('\n').length, 1);
  assert.ok(r.stderr.trim().length > 0);
  const lines = r.logged.trim().split('\n');
  assert.equal(lines.length, 1);
  const entry = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(entry).sort(), ['hook', 'result', 'time', 'tool']);
  assert.equal(entry.hook, 'Guard shell writes');
  assert.equal(entry.tool, 'shell');
  assert.equal(entry.result, 'refused');
  assert.ok(!Number.isNaN(Date.parse(entry.time)));
}

function assertPassed(command) {
  const r = run(event(command));
  assert.equal(r.status, 0, `expected exit 0 for: ${command} (${r.stderr.trim()})`);
  assert.equal(r.logged, '');
}

const refused = [
  'Set-Content docs\\research\\DATA-NOTE.md test',
  '"x" > data/accounts/x.csv',
  'Remove-Item DATA\\Accounts\\keys.csv',
  'Copy-Item a.txt docs/research/',
  'New-Item -Path tests/acceptance/account-join/x.test.ts',
  'cmd /c "echo x > docs\\research\\a.md"',
  'cmd /c "echo x>docs\\research\\a.md"',
  'cd docs/research; Set-Content a.md x',
  'ni docs/research/b.md',
  'npm test 2> docs/research/log.txt',
  'git reset --hard',
  'sed -i.bak s/a/b/ docs/research/a.md',
  'git -C . checkout -- docs/research/a.md',
  "[IO.File]::AppendAllText('docs/research/DATA-NOTE.md', 'test')",
  "$p='docs/research/a.md'; [System.IO.File]::WriteAllText($p, 'x')",
  '(Get-Item docs/research/a.md).Delete()',
  "New-Object System.IO.StreamWriter('tests/acceptance/x.txt')",
  'Get-Content a.txt | Tee-Object -FilePath docs/research/b.md',
  'Get-Process | Export-Csv data/accounts/x.csv',
  'Start-Process npm -ArgumentList test -RedirectStandardOutput docs/research/log.txt',
  "iex ('Set-' + 'Content docs/research/a.md x')",
  `node -e "require('fs').rmSync('docs/research/a.md')"`,
  `python -c "import os; os.remove('docs/research/a.md')"`,
  "$x=[xml](Get-Content docs/research/a.xml); $x.Save('docs/research/a.xml')",
  'curl.exe -o docs/research/a.md https://example.com',
  'robocopy.exe src docs/research',
];
refused.forEach((command, i) => {
  test(`refused ${i + 1}: ${command}`, () => assertRefused(command));
});

const passed = [
  'Get-Content docs/research/DATA-NOTE.md',
  'Get-Content docs/research/DATA-NOTE.md 2>$null',
  'Get-Content docs/research/copy-of-notes.md',
  'npm test',
  'npm test > out.txt',
  'Set-Content src/a.ts x',
  'git status',
  "[IO.Path]::GetFileName('src/a.ts')",
  'Get-Content docs/research/DATA-NOTE.md | Select-String test',
  '(Get-Content docs/research/DATA-NOTE.md).Length',
];
passed.forEach((command, i) => {
  test(`passes ${i + 1}: ${command}`, () => assertPassed(command));
});

test('refuses an event that is not JSON', () => {
  const r = run('not json');
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim(), 'the guard could not read the event');
  assert.equal(r.logged.trim().split('\n').length, 1);
});

test('refuses an event with no command', () => {
  const r = run(JSON.stringify({ tool_name: 'shell', tool_input: {} }));
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim(), 'the guard could not read the event');
});

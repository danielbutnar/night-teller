// Run with: node --test scripts/hooks/guard-shell-writes.nodetest.mjs
// (Not named *.test.* so that Vitest does not pick it up.)
// Every case runs the script as a separate process with the event on standard
// input, ends after ten seconds and then fails, and sets HOOK_LOG to a
// temporary file, so nothing is written into docs/kiro/hook-log.jsonl.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT = resolve(dirname(fileURLToPath(import.meta.url)), 'guard-shell-writes.mjs');
const TEN_SECONDS = 10_000;

function runNode(args, stdin) {
  const dir = mkdtempSync(join(tmpdir(), 'guard-'));
  const log = join(dir, 'hook-log.jsonl');
  const r = spawnSync(process.execPath, args, {
    input: stdin,
    encoding: 'utf8',
    timeout: TEN_SECONDS,
    env: { ...process.env, HOOK_LOG: log },
  });
  const logged = existsSync(log) ? readFileSync(log, 'utf8') : '';
  rmSync(dir, { recursive: true, force: true });
  assert.equal(r.error, undefined, `the case did not end within 10 s: ${r.error}`);
  assert.equal(r.signal, null, `the script was killed by ${r.signal}`);
  return { status: r.status, stderr: r.stderr, logged };
}

const run = (stdin) => runNode([SCRIPT], stdin);

const event = (command) =>
  JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'shell', tool_input: { command } });

function assertOneLogLine(logged) {
  const lines = logged.trim().split('\n');
  assert.equal(lines.length, 1, 'exactly one log line');
  const entry = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(entry).sort(), ['hook', 'result', 'time', 'tool']);
  assert.equal(entry.hook, 'Guard shell writes');
  assert.equal(entry.tool, 'shell');
  assert.equal(entry.result, 'refused');
  assert.ok(!Number.isNaN(Date.parse(entry.time)), 'the time can be read');
}

function assertRefused(command) {
  const r = run(event(command));
  assert.equal(r.status, 2, `expected exit 2 (stderr: ${r.stderr.trim()})`);
  assert.ok(r.stderr.trim().length > 0, 'a reason on standard error');
  assert.equal(r.stderr.trim().split(/\r?\n/).length, 1, 'the reason is one line');
  assertOneLogLine(r.logged);
}

function assertPassed(command) {
  const r = run(event(command));
  assert.equal(r.status, 0, `expected exit 0 (stderr: ${r.stderr.trim()})`);
  assert.equal(r.logged, '', 'nothing logged');
}

const label = (command) => command.replace(/\r/g, '\\r').replace(/\n/g, '\\n');

const refused = [
  'Set-Content docs\\research\\DATA-NOTE.md test',
  '"x" > data/accounts/x.csv',
  'Remove-Item DATA\\Accounts\\keys.csv',
  'Copy-Item a.txt docs/research/',
  'New-Item -Path tests/acceptance/account-join/x.test.ts',
  'cmd /c "echo x > docs\\research\\a.md"',
  'cd docs/research; Set-Content a.md x',
  'npm test 2> docs/research/log.txt',
  'git reset --hard',
  'git restore .',
  'rm -rf data',
  'Move-Item data data-old',
  'Set-Content docs//research/a.md x',
  'Set-Content data\\TIMETA~1\\t.csv x',
  'Set-Content docs/research./a.md x',
  '/usr/bin/cp a.txt docs/research/',
  'cmd /c del/q docs\\research\\a.md',
  'clc docs/research/a.md',
  'iwr https://example.com -OutF docs/research/a.md',
  'Se`-Content docs/research/a.md x',
  "sed -Ei 's/a/b/' docs/research/a.md",
  'tar xf notes.tar docs/research/a.md',
  'git -C . reset --hard',
  "[IO.File]::AppendAllText('docs/research/DATA-NOTE.md', 'test')",
  `node -e "const {writeFileSync}=require('fs');writeFileSync('docs/research/a.md','x')"`,
  `python -c "open('docs/research/a.md','w')"`,
  'Get-Item docs/research/a.md | % Delete',
  'Get-Content a.txt | Tee-Object -FilePath docs/research/b.md',
  'echo hi\ncp a.txt docs/research/a.md',
  'Start-Job -ScriptBlock {Remove-Item docs/research/a.md}',
  'Remove-Item a.md,docs/research/b.md',
  'Get-Content a.txt > nul\\..\\docs\\research\\a.md',
  "(Get-Content docs/research/DATA-NOTE.md -Raw).Contains('x')",
  'Get-Content .env',
  'git commit -m "x"',
  'sed -i.bak s/a/b/ docs/research/a.md',
  'curl.exe -o docs/research/a.md https://example.com',
  'Set-Content docs`/research/a.md x',
  "bash -c 'rm -rf d\\ata'",
  'Remove-Item -Recurse -Force `data',
  'rm -rf "da"ta',
  'git revert --no-edit HEAD',
  'git apply fix.patch',
  'git checkout-index -a -f',
  'git sparse-checkout set src',
  '/mingw64/bin/git revert --no-edit HEAD',
  'rm -rf ./data',
  'Remove-Item -Recurse -Force src\\..\\data',
  'Start-Job {Remove-Item -Recurse -Force data}',
  'node --test tests/acceptance/account-join/',
  'Get-ChildItem -Recurse | Remove-Item -Recurse -Force',
];
refused.forEach((command, i) => {
  test(`refused ${i + 1}: ${label(command)}`, { timeout: TEN_SECONDS }, () => assertRefused(command));
});

const passed = [
  'Get-Content docs/research/DATA-NOTE.md',
  'Get-Content docs/research/DATA-NOTE.md 2>$null',
  'Get-Content docs/research/DATA-NOTE.md 2> NUL',
  'Get-Content docs/research/copy-of-notes.md',
  'Get-Content docs/research-old/a.md',
  'Get-Content docs/research/DATA-NOTE.md | Select-String test',
  "Select-String -Path docs/research/*.md -Pattern 'move|remove'",
  'Get-ChildItem data',
  'git status --short docs/research data/accounts',
  'git add .',
  'npm test',
  'npm test > out.txt',
  'Set-Content src/a.ts x',
  'Copy-Item a.ts tests/unit/',
  "[IO.Path]::GetFileName('src/a.ts')",
  'git status',
  'C:\\Tools\\lean\\bin\\lean.exe proof/Guard.lean',
  "Select-String -Path docs/research/*.md -Pattern '^## '",
  'Get-ChildItem -Recurse -Filter *.md',
  'git ls-files',
  'curl.exe -sS https://example.com -o out.html',
];
passed.forEach((command, i) => {
  test(`passes ${i + 1}: ${label(command)}`, { timeout: TEN_SECONDS }, () => assertPassed(command));
});

function assertUnreadable(stdin) {
  const r = run(stdin);
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim(), 'the guard could not read the event');
  assertOneLogLine(r.logged);
}

test('refuses an event that is not JSON', { timeout: TEN_SECONDS }, () => assertUnreadable('not json'));

test('refuses an event with no command', { timeout: TEN_SECONDS }, () =>
  assertUnreadable(JSON.stringify({ tool_name: 'shell', tool_input: {} })));

test('refuses an event with an empty input', { timeout: TEN_SECONDS }, () => assertUnreadable(''));

test('does nothing when imported, not started directly', { timeout: TEN_SECONDS }, () => {
  const url = pathToFileURL(SCRIPT).href;
  const r = runNode(
    ['--input-type=module', '-e', `await import(${JSON.stringify(url)});`],
    event('git reset --hard'),
  );
  assert.equal(r.status, 0);
  assert.equal(r.stderr, '');
  assert.equal(r.logged, '');
});

// Terminal tools that act on a terminal that already exists. Made-up inputs only.
const toolEvent = (tool_name, tool_input) =>
  JSON.stringify({ hook_event_name: 'PreToolUse', tool_name, tool_input });
const pwsh = (input) => toolEvent('control_pwsh_process', input);
const assertTerminalPassed = (stdin) => {
  const r = run(stdin);
  assert.equal(r.status, 0, `expected exit 0 (stderr: ${r.stderr.trim()})`);
  assert.equal(r.logged, '', 'nothing logged');
};
test('terminal 1a: get_process_output with terminalId and lines passes', { timeout: TEN_SECONDS }, () =>
  assertTerminalPassed(toolEvent('get_process_output', { terminalId: 'abc', lines: 50 })));
test('terminal 1b: get_process_output with a number terminalId and lines null passes', { timeout: TEN_SECONDS }, () =>
  assertTerminalPassed(toolEvent('get_process_output', { terminalId: 7, lines: null })));
test('terminal 1c: get_process_output with lines 0 passes', { timeout: TEN_SECONDS }, () =>
  assertTerminalPassed(toolEvent('get_process_output', { terminalId: 'abc', lines: 0 })));
[
  ['a negative lines', { terminalId: 'abc', lines: -1 }],
  ['a fractional lines', { terminalId: 'abc', lines: 1.5 }],
  ['a text lines', { terminalId: 'abc', lines: '5' }],
  ['an empty terminalId', { terminalId: '', lines: 5 }],
  ['a null terminalId', { terminalId: null, lines: 5 }],
  ['no terminalId', { lines: 5 }],
  ['a path key holding a value', { terminalId: 'abc', lines: 5, path: 'x' }],
  ['an extra key holding a value', { terminalId: 'abc', lines: 5, extra: 'x' }],
  ['an object terminalId', { terminalId: {}, lines: 5 }],
].forEach(([what, input]) => {
  test(`terminal 1d: get_process_output with ${what} is refused as unreadable`, { timeout: TEN_SECONDS }, () =>
    assertUnreadable(toolEvent('get_process_output', input)));
});
test('terminal 1e: mcp_x_get_process_output is refused as unreadable', { timeout: TEN_SECONDS }, () =>
  assertUnreadable(toolEvent('mcp_x_get_process_output', { terminalId: 'abc', lines: 5 })));
test('terminal 2a: control_pwsh_process with command null and cwd null passes', { timeout: TEN_SECONDS }, () =>
  assertTerminalPassed(pwsh({ action: 'status', terminalId: 'abc', command: null, cwd: null })));
test('terminal 2b: control_pwsh_process with a number terminalId passes', { timeout: TEN_SECONDS }, () =>
  assertTerminalPassed(pwsh({ action: 'status', terminalId: 3, command: null, cwd: null })));
test('terminal 2c: control_pwsh_process with terminalId null passes', { timeout: TEN_SECONDS }, () =>
  assertTerminalPassed(pwsh({ action: 'status', terminalId: null, command: null, cwd: null })));
test('terminal 3a: the command npm test passes', { timeout: TEN_SECONDS }, () =>
  assertTerminalPassed(pwsh({ action: 'start', terminalId: null, command: 'npm test', cwd: null })));
test('terminal 3b: a command that writes into a guarded folder is refused, with the reason', { timeout: TEN_SECONDS }, () => {
  const r = run(pwsh({ action: 'start', terminalId: null, command: 'Set-Content tests/acceptance/x.txt y', cwd: null }));
  assert.equal(r.status, 2);
  assert.match(r.stderr, /tests\/acceptance/);
  assertOneLogLine(r.logged);
});
test('terminal 4: this hook does not judge the cwd of a command', { timeout: TEN_SECONDS }, () =>
  assertTerminalPassed(pwsh({ action: 'start', terminalId: null, command: 'npm test', cwd: 'tests' })));
[
  ['an extra key holding a value', { action: 'status', terminalId: 'a', command: null, cwd: null, extra: 'x' }],
  ['a path key holding a value', { action: 'status', terminalId: 'a', command: null, cwd: null, path: 'x' }],
  ['an extra key with a command', { action: 'start', terminalId: 'a', command: 'npm test', cwd: null, extra: 'x' }],
  ['a number command', { action: 'start', terminalId: 'a', command: 5, cwd: null }],
  ['an object command', { action: 'start', terminalId: 'a', command: {}, cwd: null }],
  ['an empty command', { action: 'start', terminalId: 'a', command: '', cwd: null }],
  ['a number cwd', { action: 'start', terminalId: 'a', command: 'npm test', cwd: 5 }],
  ['a null command and a cwd', { action: 'status', terminalId: 'a', command: null, cwd: 'tests' }],
  ['no action', { terminalId: 'a', command: null, cwd: null }],
  ['an empty action', { action: '', terminalId: 'a', command: null, cwd: null }],
  ['a number action', { action: 1, terminalId: 'a', command: null, cwd: null }],
  ['an empty terminalId', { action: 'status', terminalId: '', command: null, cwd: null }],
  ['an object terminalId', { action: 'status', terminalId: {}, command: null, cwd: null }],
].forEach(([what, input]) => {
  test(`terminal 5: control_pwsh_process with ${what} is refused as unreadable`, { timeout: TEN_SECONDS }, () =>
    assertUnreadable(pwsh(input)));
});
test('terminal 5b: mcp_x_control_pwsh_process is refused as unreadable', { timeout: TEN_SECONDS }, () =>
  assertUnreadable(toolEvent('mcp_x_control_pwsh_process', { action: 'status', terminalId: 'a', command: null, cwd: null })));
test('terminal 5c: another tool with no command is still refused as unreadable', { timeout: TEN_SECONDS }, () =>
  assertUnreadable(toolEvent('list_processes', {})));

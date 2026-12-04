// Run with: node --test scripts/hooks/guard-keys.nodetest.mjs
// Every case runs the script as a separate process with the event on standard
// input, ends after ten seconds and then fails, and sets HOOK_LOG to a
// temporary file. No case creates, opens or reads data/accounts/keys.csv.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = resolve(HERE, 'guard-keys.mjs');
const ROOT = resolve(HERE, '..', '..');
const TEN_SECONDS = 10_000;

function run(stdin) {
  const dir = mkdtempSync(join(tmpdir(), 'guard-keys-'));
  const log = join(dir, 'hook-log.jsonl');
  const r = spawnSync(process.execPath, [SCRIPT], {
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

const shellEvent = (command) =>
  JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'shell', tool_input: { command } });
const readEvent = (path) =>
  JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'read', tool_input: { path } });

function assertRefused(stdin, tool) {
  const r = run(stdin);
  assert.equal(r.status, 2, `expected exit 2, got ${r.status}; stderr: ${r.stderr}`);
  assert.equal(r.stderr.trim().split('\n').length, 1, 'one line on standard error');
  const lines = r.logged.trim().split('\n');
  assert.equal(lines.length, 1, 'exactly one log line');
  const entry = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(entry).sort(), ['file', 'hook', 'result', 'time', 'tool']);
  assert.equal(entry.hook, 'Guard the keys');
  assert.equal(entry.tool, tool);
  assert.equal(entry.file, 'keys.csv');
  assert.equal(entry.result, 'refused');
  assert.ok(!Number.isNaN(Date.parse(entry.time)), 'the time can be read');
}

function assertPassed(stdin) {
  const r = run(stdin);
  assert.equal(r.status, 0, `expected exit 0, got ${r.status}; stderr: ${r.stderr}`);
  assert.equal(r.logged, '', 'nothing is logged');
}

function assertRefusedUnread(stdin) {
  const r = run(stdin);
  assert.equal(r.status, 2, `expected exit 2, got ${r.status}; stderr: ${r.stderr}`);
  assert.equal(r.stderr.trim().split('\n').length, 1, 'one line on standard error');
  assert.ok(r.stderr.includes('the guard could not read the event'), `reason: ${r.stderr}`);
  const lines = r.logged.trim().split('\n');
  assert.equal(lines.length, 1, 'exactly one log line');
  const entry = JSON.parse(lines[0]);
  assert.deepEqual(Object.keys(entry).filter((k) => k !== 'shape').sort(), ['hook', 'path', 'result', 'time']);
  assert.equal(entry.hook, 'Guard the keys');
  assert.equal(entry.path, 'unread');
  assert.equal(entry.result, 'refused');
  assert.ok(!Number.isNaN(Date.parse(entry.time)), 'the time can be read');
  return { entry, logged: r.logged };
}

test('refuses an event that cannot be read as JSON', () => assertRefusedUnread('this is not json'));

test('refuses an event that holds neither a command nor a path', () =>
  assertRefusedUnread(JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'read', tool_input: {} })));

// load_resource calls (tool descriptions). Made-up inputs only.
const toolEvent = (tool_name, tool_input) =>
  JSON.stringify({ hook_event_name: 'PreToolUse', tool_name, tool_input });

test('load_resource 1: passes tool::playwright::browser_navigate', () =>
  assertPassed(toolEvent('load_resource', { id: 'tool::playwright::browser_navigate' })));

test('load_resource 2: steering::product.md, which names no tool, is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('load_resource', { id: 'steering::product.md' })));

test('load_resource 3: KEYS.CSV in upper case is refused', () =>
  assertRefusedUnread(toolEvent('load_resource', { id: 'tool::playwright::KEYS.CSV' })));

test('load_resource 4: data/accounts is refused', () =>
  assertRefusedUnread(toolEvent('load_resource', { id: 'tool::data/accounts' })));

for (const [label, id] of [
  ['%6beys', 'tool::%6beys'],
  ['a *', 'tool::playwright::*'],
  ['a ..', 'tool::..'],
]) {
  test(`load_resource 5: tool:: with ${label} is refused`, () =>
    assertRefusedUnread(toolEvent('load_resource', { id })));
}

test('load_resource 6: a path to data/accounts/keys.csv is refused by the path check', () =>
  assertRefused(toolEvent('load_resource', { id: 'tool::playwright::browser_navigate', path: 'data/accounts/keys.csv' }), 'read'));

// tool_load calls (tool descriptions). Made-up inputs only.
test('tool_load 1: passes two tool:: ids', () =>
  assertPassed(toolEvent('tool_load', { tool_ids: ['tool::playwright::browser_navigate', 'tool::playwright::browser_snapshot'] })));

test('tool_load 2: passes mcp_playwright_browser_navigate', () =>
  assertPassed(toolEvent('tool_load', { tool_ids: ['mcp_playwright_browser_navigate'] })));

test('tool_load 3: KEYS.CSV in upper case is refused', () =>
  assertRefusedUnread(toolEvent('tool_load', { tool_ids: ['tool::x::KEYS.CSV'] })));

for (const [label, id] of [
  ['data/accounts', 'tool::data/accounts'],
  ['%6beys', 'tool::%6beys'],
  ['a *', 'tool::x::*'],
  ['a ?', 'tool::x::y?'],
  ['a ..', 'tool::..'],
]) {
  test(`tool_load 4: a member with ${label} is refused`, () =>
    assertRefusedUnread(toolEvent('tool_load', { tool_ids: [id] })));
}

test('tool_load 5: a member with file:: is refused', () =>
  assertRefusedUnread(toolEvent('tool_load', { tool_ids: ['file::x'] })));

test('tool_load 6: an empty list is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('tool_load', { tool_ids: [] })));

test('tool_load 7a: a member that is a number is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('tool_load', { tool_ids: [5] })));

test('tool_load 7b: a member that is an object is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('tool_load', { tool_ids: [{ a: 'b' }] })));

test('tool_load 8: another key beside tool_ids is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('tool_load', { tool_ids: ['tool::x::y'], extra: 'x' })));

test('tool_load 9: mcp_x_tool_load with the input of case 1 is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('mcp_x_tool_load', { tool_ids: ['tool::playwright::browser_navigate', 'tool::playwright::browser_snapshot'] })));

test('tool_load 10a: a member of 201 characters is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('tool_load', { tool_ids: ['t'.repeat(201)] })));

test('tool_load 10b: a member of 200 characters passes', () =>
  assertPassed(toolEvent('tool_load', { tool_ids: ['t'.repeat(200)] })));

test('tool_load 10c: an empty member is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('tool_load', { tool_ids: [''] })));

test('7: an event with no tool name, no path and no command is refused as unreadable', () =>
  assertRefusedUnread(JSON.stringify({ hook_event_name: 'PreToolUse', tool_input: {} })));

test('8: grep_search with no path is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('grep_search', { query: 'foo' })));

test('9: mcp_x_load_resource with the input of case 1 is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('mcp_x_load_resource', { id: 'tool::playwright::browser_navigate' })));

const outsideDir = join(tmpdir(), 'somewhere-else');

const refusedReads = [
  ['a read of data/accounts/keys.csv', 'data/accounts/keys.csv'],
  ['a read of Data\\Accounts\\KEYS.CSV', 'Data\\Accounts\\KEYS.CSV'],
  ['a read of keys.csv with dots and spaces at its end', 'docs/KEYS.csv. . '],
  ['a read of keys.csv in another folder of this repository', 'tests/fixtures/keys.csv'],
  ['a read of keys.csv in a folder outside this repository', join(outsideDir, 'keys.csv')],
  ['a read of data/accounts::$INDEX_ALLOCATION/keys.csv', 'data/accounts::$INDEX_ALLOCATION/keys.csv'],
];
for (const [label, path] of refusedReads) {
  test(`refuses ${label}`, () => assertRefused(readEvent(path), 'read'));
}

const refusedShell = [
  ['a command that names keys.csv', 'Get-Content data/accounts/keys.csv'],
  ['a command that names KEYS.CSV', 'type DATA\\ACCOUNTS\\KEYS.CSV'],
  ['data/accounts with a *', 'Get-Content data/accounts/*'],
  ['data\\accounts with a ?', 'dir data\\accounts\\k?ys.csv'],
  ['git show', 'git show HEAD'],
  ['git --no-pager show', 'git --no-pager show HEAD'],
  ['git -C . show', 'git -C . show HEAD'],
  ['git grep', 'git grep foo'],
  ['git format-patch', 'git format-patch -1'],
  ['git archive', 'git archive HEAD'],
  ['git cat-file', 'git cat-file -p HEAD'],
  ['git whatchanged', 'git whatchanged'],
  ['git diff', 'git diff'],
  ['git diff-tree -p HEAD', 'git diff-tree -p HEAD'],
  ['git diff-index', 'git diff-index HEAD'],
  ['git diff-files', 'git diff-files'],
  ['git log -p', 'git log -p'],
  ['git log -1p', 'git log -1p'],
  ['git log -U3 -1', 'git log -U3 -1'],
  ['git log -u', 'git log -u'],
  ['git log -c', 'git log -c'],
  ['git log --patch-with-stat', 'git log --patch-with-stat'],
  ['git log --cc', 'git log --cc'],
  ['git log --word-diff', 'git log --word-diff'],
  ['git stash show -p', 'git stash show -p'],
  ['git reflog -p', 'git reflog -p'],
  ['git status; git show', 'git status; git show'],
  ['git show after a pipe or a line break', 'echo hi\ngit status | git show'],
];
for (const [label, command] of refusedShell) {
  test(`refuses ${label}`, () => assertRefused(shellEvent(command), 'shell'));
}

const passedShell = [
  ['git status', 'git status'],
  ['git add', 'git add src/'],
  ['git commit', 'git commit -m "x"'],
  ['git log --oneline -5', 'git log --oneline -5'],
  ['git show-branch', 'git show-branch'],
  ['a command that names monkeys.csv', 'Get-Content monkeys.csv'],
  ['a listing of data/accounts-old with a *', 'ls data/accounts-old/*'],
];
for (const [label, command] of passedShell) {
  test(`passes ${label}`, () => assertPassed(shellEvent(command)));
}

test('passes a read of a source file of this repository by its full path', () => {
  assertPassed(readEvent(join(ROOT, 'scripts', 'hooks', 'guard-keys.mjs')));
});

test('passes a read of a file outside this repository', () => {
  assertPassed(readEvent(join(outsideDir, 'notes.txt')));
});

// The shape of an unreadable event.
test('shape 1: toolName and toolInput show types, and the value only of toolName', () => {
  const { entry } = assertRefusedUnread(JSON.stringify({ toolName: 'load_resource', toolInput: { id: 'tool::x::y' } }));
  assert.deepEqual(entry.shape, {
    toolName: { type: 'string', value: 'load_resource' },
    toolInput: { type: 'object' },
    'toolInput.id': { type: 'string' },
  });
  assert.ok(!JSON.stringify(entry).includes('tool::x::y'));
});

test('shape 2: a value under a key that does not end in name is never logged', () => {
  const { entry, logged } = assertRefusedUnread(JSON.stringify({ tool_input: { id: 'MARKER-7f3a-value' } }));
  assert.equal(entry.shape['tool_input.id'].type, 'string');
  assert.ok(!logged.includes('MARKER-7f3a'), 'the marker is not in the log');
});

test('shape 3: a key ending in name, in any case, logs its value up to 64 characters and not 65', () => {
  const long = 'x'.repeat(65);
  const a = assertRefusedUnread(JSON.stringify({ toolName: long }));
  assert.deepEqual(a.entry.shape, { toolName: { type: 'string' } });
  assert.ok(!a.logged.includes(long));
  const ok = 'y'.repeat(64);
  const b = assertRefusedUnread(JSON.stringify({ TOOLNAME: ok, count: 3, flag: true, none: null, list: [] }));
  assert.deepEqual(b.entry.shape, {
    TOOLNAME: { type: 'string', value: ok },
    count: { type: 'number' },
    flag: { type: 'boolean' },
    none: { type: 'null' },
    list: { type: 'array' },
  });
});

test('shape 3b: key paths stop at three levels, and a name key holding a number has no value', () => {
  const { entry } = assertRefusedUnread(JSON.stringify({ a: { b: { c: { d: 1 } } }, aName: 5 }));
  assert.deepEqual(Object.keys(entry.shape).sort(), ['a', 'a.b', 'a.b.c', 'aName']);
  assert.deepEqual(entry.shape.aName, { type: 'number' });
});

test('shape 4: input that is not JSON logs json false and its length, and none of its text', () => {
  const text = 'not json MARKER-7f3a here';
  const { entry, logged } = assertRefusedUnread(text);
  assert.deepEqual(entry.shape, { json: false, length: text.length });
  assert.ok(!logged.includes('MARKER-7f3a'), 'the marker is not in the log');
});

// Tools that act on a terminal that already exists. Made-up inputs only.
function assertRefusedWithReason(stdin, tool) {
  const r = run(stdin);
  assert.equal(r.status, 2, `expected exit 2, got ${r.status}; stderr: ${r.stderr}`);
  assert.equal(r.stderr.trim().split('\n').length, 1, 'one line on standard error');
  const lines = r.logged.trim().split('\n');
  assert.equal(lines.length, 1, 'exactly one log line');
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.hook, 'Guard the keys');
  assert.equal(entry.tool, tool);
  assert.equal(entry.result, 'refused');
  assert.equal(typeof entry.reason, 'string');
  assert.ok(entry.reason.length > 0, 'a reason is logged');
  assert.ok(r.stderr.includes(entry.reason), 'the reason is on standard error');
  return entry;
}
const pwsh = (input) => toolEvent('control_pwsh_process', input);
const T = 'control_pwsh_process';
test('terminal 1a: get_process_output with terminalId and lines passes', () =>
  assertPassed(toolEvent('get_process_output', { terminalId: 'abc', lines: 50 })));
test('terminal 1b: get_process_output with a number terminalId and lines null passes', () =>
  assertPassed(toolEvent('get_process_output', { terminalId: 7, lines: null })));
test('terminal 1c: get_process_output with lines 0 passes', () =>
  assertPassed(toolEvent('get_process_output', { terminalId: 'abc', lines: 0 })));
for (const [label, input] of [
  ['a negative lines', { terminalId: 'abc', lines: -1 }],
  ['a fractional lines', { terminalId: 'abc', lines: 1.5 }],
  ['a text lines', { terminalId: 'abc', lines: '5' }],
  ['an empty terminalId', { terminalId: '', lines: 5 }],
  ['a null terminalId', { terminalId: null, lines: 5 }],
  ['no terminalId', { lines: 5 }],
  ['a path key holding a value', { terminalId: 'abc', lines: 5, path: 'x' }],
  ['an extra key holding a value', { terminalId: 'abc', lines: 5, extra: 'x' }],
  ['an object terminalId', { terminalId: {}, lines: 5 }],
]) {
  test(`terminal 1d: get_process_output with ${label} is refused as unreadable`, () =>
    assertRefusedUnread(toolEvent('get_process_output', input)));
}
test('terminal 1e: mcp_x_get_process_output is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('mcp_x_get_process_output', { terminalId: 'abc', lines: 5 })));
test('terminal 2a: control_pwsh_process with command null and cwd null passes', () =>
  assertPassed(pwsh({ action: 'status', terminalId: 'abc', command: null, cwd: null })));
test('terminal 2b: control_pwsh_process with a number terminalId passes', () =>
  assertPassed(pwsh({ action: 'status', terminalId: 3, command: null, cwd: null })));
test('terminal 2c: control_pwsh_process with terminalId null passes', () =>
  assertPassed(pwsh({ action: 'status', terminalId: null, command: null, cwd: null })));
test('terminal 3a: the command npm test passes', () =>
  assertPassed(pwsh({ action: 'start', terminalId: null, command: 'npm test', cwd: null })));
test('terminal 3b: a command that reads the keys file is refused, with the reason', () => {
  const entry = assertRefusedWithReason(
    pwsh({ action: 'start', terminalId: null, command: 'Get-Content notes/keys.csv', cwd: null }),
    T,
  );
  assert.ok(entry.reason.includes('keys.csv'), entry.reason);
});
test('terminal 3c: a command that writes into a guarded folder is refused, with the reason', () =>
  assertRefusedWithReason(
    pwsh({ action: 'start', terminalId: null, command: 'Set-Content tests/acceptance/x.txt y', cwd: null }),
    T,
  ));
test('terminal 3d: a git command that prints changes is refused, with the reason', () =>
  assertRefusedWithReason(
    pwsh({ action: 'start', terminalId: null, command: 'git show HEAD', cwd: null }),
    T,
  ));
test('terminal 4a: the cwd tests is refused, with the reason', () =>
  assertRefusedWithReason(pwsh({ action: 'start', terminalId: null, command: 'npm test', cwd: 'tests' }), T));
test('terminal 4b: a cwd outside the workspace is refused', () =>
  assertRefusedWithReason(pwsh({ action: 'start', terminalId: null, command: 'npm test', cwd: outsideDir }), T));
test('terminal 4c: the workspace root passes, in its forms', () => {
  for (const cwd of [ROOT, ROOT.replace(/\\/g, '/'), `${ROOT}/`, ROOT.toUpperCase(), '.']) {
    assertPassed(pwsh({ action: 'start', terminalId: null, command: 'npm test', cwd }));
  }
});
test('terminal 4d: a cwd with a variable, and an empty cwd, are refused', () => {
  assertRefusedWithReason(pwsh({ action: 'start', terminalId: null, command: 'npm test', cwd: '$env:HOME' }), T);
  assertRefusedWithReason(pwsh({ action: 'start', terminalId: null, command: 'npm test', cwd: '' }), T);
});
test('terminal 4e: the cwd tests with a null command is refused', () =>
  assertRefusedWithReason(pwsh({ action: 'status', terminalId: 'a', command: null, cwd: 'tests' }), T));
for (const [label, input] of [
  ['an extra key holding a value', { action: 'status', terminalId: 'a', command: null, cwd: null, extra: 'x' }],
  ['a path key holding a value', { action: 'status', terminalId: 'a', command: null, cwd: null, path: 'x' }],
  ['a number command', { action: 'start', terminalId: 'a', command: 5, cwd: null }],
  ['an object command', { action: 'start', terminalId: 'a', command: {}, cwd: null }],
  ['a number cwd', { action: 'start', terminalId: 'a', command: null, cwd: 5 }],
  ['no action', { terminalId: 'a', command: null, cwd: null }],
  ['an empty action', { action: '', terminalId: 'a', command: null, cwd: null }],
  ['a number action', { action: 1, terminalId: 'a', command: null, cwd: null }],
  ['an empty terminalId', { action: 'status', terminalId: '', command: null, cwd: null }],
  ['an object terminalId', { action: 'status', terminalId: {}, command: null, cwd: null }],
]) {
  test(`terminal 5: control_pwsh_process with ${label} is refused as unreadable`, () =>
    assertRefusedUnread(pwsh(input)));
}
test('terminal 5b: mcp_x_control_pwsh_process is refused as unreadable', () =>
  assertRefusedUnread(toolEvent('mcp_x_control_pwsh_process', { action: 'status', terminalId: 'a', command: null, cwd: null })));

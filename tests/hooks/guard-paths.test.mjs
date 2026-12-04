// Run with: node --test tests/hooks/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SCRIPT = join(ROOT, 'scripts', 'hooks', 'guard-paths.mjs');
const SCRIPT_URL = pathToFileURL(SCRIPT).href;
const TIMEOUT = 10000;
const tmp = mkdtempSync(join(tmpdir(), 'guard-paths-'));
let logCount = 0;
const newLog = () => join(tmp, `hook-${++logCount}.jsonl`);

// Import check first, before anything is imported from the script.
const importCheck = spawnSync(
  process.execPath,
  ['--input-type=module', '-e', `import { normalizePath } from ${JSON.stringify(SCRIPT_URL)}; if (typeof normalizePath !== 'function') process.exit(3);`],
  { input: '', timeout: TIMEOUT, encoding: 'utf8', env: { ...process.env, HOOK_LOG: newLog() } },
);

test('importing the function runs nothing else and ends with code 0', () => {
  assert.equal(importCheck.error, undefined, `child did not end in time: ${importCheck.error}`);
  assert.equal(importCheck.status, 0, importCheck.stderr);
});

const mod = importCheck.status === 0 ? await import(SCRIPT_URL) : null;
const need = () => {
  assert.ok(mod, 'the import check failed, so the function was not imported');
  return mod;
};

function runScript(stdin, log) {
  const r = spawnSync(process.execPath, [SCRIPT], {
    input: stdin,
    timeout: TIMEOUT,
    encoding: 'utf8',
    env: { ...process.env, HOOK_LOG: log },
  });
  assert.equal(r.error, undefined, `script did not end in time: ${r.error}`);
  return r;
}
const event = (path) => JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'fs_write', tool_input: { path, text: 'secret body' } });
const logLines = (log) => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

const base = basename(ROOT);
const rootSlash = ROOT.replace(/\\/g, '/');
const otherDrive = /^c:/i.test(ROOT) ? 'D' : 'C';

const refusedCases = {
  'backslashes': 'data\\accounts\\keys.csv',
  'capital letters': 'DATA/Accounts/Keys.csv',
  './ in front': './data/accounts/keys.csv',
  'doubled slash': 'data//accounts/keys.csv',
  'a part followed by ..': 'data/accounts/x/../keys.csv',
  '. and .. one after the other': 'data/accounts/./../accounts/keys.csv',
  'full path from the drive letter': `${ROOT}\\data\\accounts\\keys.csv`,
  'leaves the repository and comes back': `../${base}/data/accounts/keys.csv`,
  'comes back with a dot at the end of the folder name': `../${base}./data/accounts/keys.csv`,
  'dot at its end': 'data/accounts/keys.csv.',
  'dot at the end of a folder part': 'docs/research./product.md',
  'device path \\\\.\\': `\\\\.\\${ROOT}\\data\\accounts\\keys.csv`,
  'device path \\\\?\\': `\\\\?\\${ROOT}\\data\\accounts\\keys.csv`,
  'part of three dots': 'data/accounts/.../keys.csv',
  'old short name': 'data/ACCOUN~1/keys.csv',
  'colon, index stream': 'data/accounts::$INDEX_ALLOCATION/keys.csv',
  'colon, file stream': 'data/accounts/keys.csv:stream',
  'full path through an index stream': `${rootSlash}/data/accounts::$INDEX_ALLOCATION/keys.csv`,
  'path outside the repository': '../elsewhere/file.txt',
  'full path on another drive': `${otherDrive}:/data/accounts/keys.csv`,
  'research folder': 'docs/research/product.md',
  'timetables folder': 'data/timetables/feed/stops.txt',
  'environment file': 'config/.env.local',
  'pem file': 'certs/site.pem',
  'key file': 'certs/site.key',
  'hook log': 'docs/kiro/hook-log.jsonl',
  'account-join acceptance folder': 'tests/acceptance/account-join',
  'file in the account-join acceptance folder': 'tests/acceptance/account-join/join.test.ts',
  'account-join folder, capitals and backslashes': 'Tests\\Acceptance\\Account-Join\\a.test.ts',
  'postcode-answer acceptance test file': 'tests/acceptance/postcode-answer/answer.test.ts',
  'run.mjs in the postcode-answer acceptance folder': 'tests/acceptance/postcode-answer/run.mjs',
  'file in the closed-branches acceptance folder': 'tests/acceptance/closed-branches/closed.test.ts',
  'file in the bus-reach acceptance folder': 'tests/acceptance/bus-reach/trip.test.ts',
  'acceptance runner': 'scripts/accept.mjs',
  'key checker': 'src/accept/key-checker.ts',
  'acceptance result file': 'accept-result.json',
  'home folder with ~': '~/code/night-teller/docs/research/DATA-NOTE.md',
  'first part begins with ~': '~user/x.ts',
  'percent sign (variable)': 'src/%USERPROFILE%/a.ts',
  'dollar sign (variable)': 'src/$HOME/a.ts',
};

for (const [name, p] of Object.entries(refusedCases)) {
  test(`refused: ${name}`, () => {
    assert.equal(need().decide(p).refused, true, `${p} was let through`);
  });
}

test('normalizePath says why: how the path is written', () => {
  const { normalizePath } = need();
  for (const p of ['\\\\.\\C:\\x', 'a/b:c', 'a/.../b', 'a/ACCOUN~1/b', 'a/ /b']) {
    const r = normalizePath(p);
    assert.equal(r.ok, false, p);
    assert.equal(r.kind, 'syntax', p);
  }
});

test('normalizePath says why: ends outside the repository', () => {
  const { normalizePath } = need();
  for (const p of ['../x', 'a/../../x', `${otherDrive}:/x`]) {
    const r = normalizePath(p);
    assert.equal(r.ok, false, p);
    assert.equal(r.kind, 'outside', p);
  }
});

test('normalizePath gives one form: relative, forward slashes, lower case', () => {
  const { normalizePath } = need();
  assert.deepEqual(normalizePath('.\\Src//A/./B/../C.TS'), { ok: true, path: 'src/a/c.ts' });
  assert.deepEqual(normalizePath(`${ROOT}\\Src\\A.ts`), { ok: true, path: 'src/a.ts' });
});

const passCases = {
  'data/accounts-old/x.csv': 'data/accounts-old/x.csv',
  'docs/research-notes/a.md': 'docs/research-notes/a.md',
  'data/timetables2/x.txt': 'data/timetables2/x.txt',
  'docs/kiro/log.md': 'docs/kiro/log.md',
  'later spec folder under tests/acceptance': 'tests/acceptance/trip/trip.test.ts',
  'folder whose name starts like account-join': 'tests/acceptance/account-join-2/a.test.ts',
  'file in a folder whose name starts like postcode-answer': 'tests/acceptance/postcode-answer-2/run.mjs',
  'file in a folder whose name starts like closed-branches': 'tests/acceptance/closed-branches-2/a.test.ts',
  'file in a folder whose name starts like bus-reach': 'tests/acceptance/bus-reach-2/a.test.ts',
  'other file in src/accept': 'src/accept/other.ts',
  'other file in scripts': 'scripts/other.mjs',
  'source file from the root': 'scripts/hooks/guard-paths.mjs',
  'source file as a full path': SCRIPT,
  'empty part (two slashes)': 'src//a.ts',
  'slash at the end': 'src/a/',
  'first part begins with two dots': '..foo/x.ts',
};
for (const [name, p] of Object.entries(passCases)) {
  test(`passes: ${name}`, () => {
    assert.equal(need().decide(p).refused, false, `${p} was refused`);
  });
}

test('process: a guarded path ends with code 2, a one-line reason, one log line', () => {
  const log = newLog();
  const r = runScript(event('data\\accounts\\keys.csv'), log);
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim().split('\n').length, 1);
  assert.match(r.stderr, /refused/);
  const lines = logLines(log);
  assert.equal(lines.length, 1);
  assert.deepEqual(Object.keys(lines[0]).sort(), ['hook', 'path', 'result', 'time']);
  assert.equal(lines[0].hook, 'Guard research and secrets');
  assert.equal(lines[0].path, 'data/accounts/keys.csv');
  assert.equal(lines[0].result, 'refused');
  assert.ok(!Number.isNaN(Date.parse(lines[0].time)));
  assert.ok(!JSON.stringify(lines[0]).includes('secret body'));
});

test('process: an odd path is logged as "odd"', () => {
  const log = newLog();
  const r = runScript(event('data/accounts::$INDEX_ALLOCATION/keys.csv'), log);
  assert.equal(r.status, 2);
  assert.equal(logLines(log)[0].path, 'odd');
});

test('process: an ordinary source file passes with code 0 and no log', () => {
  const log = newLog();
  const r = runScript(event('src/index.ts'), log);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(logLines(log), []);
});

test('process: an event that is not JSON is refused as unread', () => {
  const log = newLog();
  const r = runScript('not json', log);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /the guard could not read the event/);
  assert.equal(logLines(log)[0].path, 'unread');
});

test('process: an event with no path is refused as unread', () => {
  const log = newLog();
  const r = runScript(JSON.stringify({ tool_name: 'fs_write', tool_input: {} }), log);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /the guard could not read the event/);
  assert.equal(logLines(log)[0].path, 'unread');
});

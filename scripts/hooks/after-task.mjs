// PostTaskExec hook "Tests after task".
// Runs `npm test`, appends one JSON line to the hook log, prints the failing
// test names and exits with the tests' exit code. The line holds only: time,
// hook, task, passed, testsPassed, testsFailed. Nothing else from the event.
// After every run it also replaces after-task-last.txt in the system's
// temporary folder (never in the repository) with the details of that run.
// Importing this file runs nothing but the definitions.
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOOK_NAME = 'Tests after task';
export const REPO_ROOT = realpathSync.native(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'));

// Where the event may name the task. Only a short label such as "3", "2.1" or
// "T4" is kept, so a path or a sentence in the event never reaches the log.
const TASK_KEYS = ['taskId', 'task_id', 'taskNumber', 'task_number', 'task'];
const TASK_LABEL = /^[A-Za-z]{0,3}\d+(?:\.\d+)*$/;

export function extractTask(event) {
  if (!event || typeof event !== 'object') return 'unknown';
  const candidates = [];
  for (const key of TASK_KEYS) {
    const v = event[key];
    if (v && typeof v === 'object') {
      candidates.push(v.id, v.number, v.taskId);
    } else {
      candidates.push(v);
    }
  }
  for (const c of candidates) {
    const s = typeof c === 'number' ? String(c) : c;
    if (typeof s === 'string' && TASK_LABEL.test(s.trim())) return s.trim();
  }
  return 'unknown';
}

const ANSI = /\u001b\[[0-9;?]*[A-Za-z]/g;

/**
 * Reads the counts and the failing test names from the text `npm test`
 * printed. Vitest's counts come from its LAST "Tests ..." line (the earlier
 * ones are progress lines). The Node test runner's "pass N" and "fail N" are
 * added to them. A count that the text does not show is null, never a guess.
 */
export function parseTestOutput(text) {
  const clean = String(text).replace(ANSI, '');
  let passed = null;
  let failed = null;
  const add = (total, n) => (total === null ? n : total + n);
  const summaries = [...clean.matchAll(/^\s*Tests\s+(.+)$/gm)];
  if (summaries.length > 0) {
    const last = summaries[summaries.length - 1][1];
    const p = /(\d+)\s+passed/.exec(last);
    const f = /(\d+)\s+failed/.exec(last);
    passed = add(passed, p ? Number(p[1]) : 0);
    failed = add(failed, f ? Number(f[1]) : 0);
  }
  const nodePass = [...clean.matchAll(/^[^\w\r\n]*pass\s+(\d+)\s*$/gm)].pop();
  const nodeFail = [...clean.matchAll(/^[^\w\r\n]*fail\s+(\d+)\s*$/gm)].pop();
  if (nodePass) passed = add(passed, Number(nodePass[1]));
  if (nodeFail) failed = add(failed, Number(nodeFail[1]));
  const names = new Set();
  for (const line of clean.split(/\r?\n/)) {
    const m = /^\s*FAIL\s+(.+?)\s*$/.exec(line);
    if (m) names.add(m[1]);
  }
  return { passed, failed, failing: [...names] };
}

export function buildLine({ event, exitCode, counts, now = new Date() }) {
  return JSON.stringify({
    time: now.toISOString(),
    hook: HOOK_NAME,
    task: extractTask(event),
    passed: exitCode === 0,
    testsPassed: counts.passed,
    testsFailed: counts.failed,
  });
}

export const SCRATCH_NAME = 'after-task-last.txt';
const TAIL_LINES = 200;

export function scratchDir() {
  return tmpdir();
}

// Names of the fields at every level, never their values. Arrays show as "[]".
export function fieldNames(value, prefix = '') {
  const names = [];
  if (Array.isArray(value)) {
    for (const item of value) names.push(...fieldNames(item, `${prefix}[]`));
  } else if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      const path = prefix ? `${prefix}.${key}` : key;
      names.push(path, ...fieldNames(value[key], path));
    }
  }
  return [...new Set(names)];
}

/**
 * Writes the scratch file, replacing the one before. It holds the time, the
 * two Node versions, the exit code or the start error, the event's field
 * names and the last 200 lines of output. Returns the file's path.
 */
export function writeScratchFile({ dir = scratchDir(), now = new Date(), nodeVersion, nodeVersionCommand, exitCode, startError, event, output }) {
  const lines = String(output ?? '').split(/\r?\n/);
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  const tail = lines.slice(-TAIL_LINES);
  const text = [
    `time: ${now.toISOString()}`,
    `process.version: ${nodeVersion}`,
    `node --version: ${nodeVersionCommand}`,
    startError ? `npm test did not start: ${startError}` : `exit code: ${exitCode}`,
    'event fields (names only):',
    ...fieldNames(event).map((n) => `  ${n}`),
    `last ${tail.length} lines of npm test output:`,
    ...tail,
    '',
  ].join('\n');
  const file = join(dir, SCRATCH_NAME);
  writeFileSync(file, text);
  return file;
}

function logFile() {
  return process.env.HOOK_LOG || join(REPO_ROOT, 'docs', 'kiro', 'hook-log.jsonl');
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  let event;
  try {
    event = JSON.parse(await readStdin());
  } catch {
    event = undefined;
  }

  const run = spawnSync('npm test', {
    cwd: REPO_ROOT,
    shell: true,
    encoding: 'utf8',
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', CI: '1' },
    maxBuffer: 64 * 1024 * 1024,
  });
  const exitCode = typeof run.status === 'number' ? run.status : 1;
  const output = `${run.stdout ?? ''}\n${run.stderr ?? ''}`;
  const counts = parseTestOutput(output);

  const nodeRun = spawnSync('node', ['--version'], { encoding: 'utf8', env: process.env });
  const nodeVersionCommand = nodeRun.error
    ? `error: ${nodeRun.error.message}`
    : String(nodeRun.stdout ?? '').trim() || `no output (exit ${nodeRun.status})`;
  let scratchFile = join(scratchDir(), SCRATCH_NAME);
  try {
    scratchFile = writeScratchFile({
      nodeVersion: process.version,
      nodeVersionCommand,
      exitCode: typeof run.status === 'number' ? run.status : null,
      startError: run.error ? run.error.message : typeof run.status === 'number' ? undefined : `ended by signal ${run.signal ?? 'unknown'}`,
      event,
      output,
    });
  } catch (err) {
    process.stderr.write(`${HOOK_NAME}: could not write ${scratchFile} (${err.code ?? 'error'})\n`);
  }

  const file = logFile();
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${buildLine({ event, exitCode, counts })}\n`);
  } catch (err) {
    process.stderr.write(`${HOOK_NAME}: could not write the log (${err.code ?? 'error'})\n`);
  }

  if (counts.failing.length > 0) {
    process.stdout.write(`${HOOK_NAME}: failing tests\n`);
    for (const name of counts.failing) process.stdout.write(`  ${name}\n`);
  } else if (exitCode !== 0) {
    process.stdout.write(`${HOOK_NAME}: npm test failed (exit ${exitCode}); no failing test name found in its output\n`);
  }
  if (exitCode !== 0) {
    process.stdout.write(`${HOOK_NAME}: details in ${scratchFile}\n`);
  }
  process.exit(exitCode);
}

function startedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) {
  await main();
}

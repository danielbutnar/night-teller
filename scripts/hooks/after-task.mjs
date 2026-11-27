// PostTaskExec hook "Tests after task".
// Runs `npm test`, appends one JSON line to the hook log, prints the failing
// test names and exits with the tests' exit code. The line holds only: time,
// hook, task, passed, testsPassed, testsFailed. Nothing else from the event.
// Importing this file runs nothing but the definitions.
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HOOK_NAME = 'Tests after task';
export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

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
 * printed (Vitest's summary line and its FAIL lines). A count that the text
 * does not show is null, never a guess.
 */
export function parseTestOutput(text) {
  const clean = String(text).replace(ANSI, '');
  let passed = null;
  let failed = null;
  const summary = /^\s*Tests\s+(.+)$/m.exec(clean);
  if (summary) {
    const p = /(\d+)\s+passed/.exec(summary[1]);
    const f = /(\d+)\s+failed/.exec(summary[1]);
    passed = p ? Number(p[1]) : 0;
    failed = f ? Number(f[1]) : 0;
  }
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
  const counts = parseTestOutput(`${run.stdout ?? ''}\n${run.stderr ?? ''}`);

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

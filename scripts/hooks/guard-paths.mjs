// PreToolUse hook "Guard research and secrets".
// Reads the hook event as JSON on stdin and refuses (exit 2) any write tool
// whose target path is guarded or cannot be checked. Importing this file runs
// nothing but the definitions.
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { posix } from 'node:path';

export const HOOK_NAME = 'Guard research and secrets';
export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

const GUARDED_FOLDERS = [
  'docs/research',
  'data/timetables',
  'data/accounts',
  'tests/acceptance/account-join',
  'tests/acceptance/postcode-answer',
  'tests/acceptance/closed-branches',
  'tests/acceptance/bus-reach',
];
const GUARDED_FILES = [
  'docs/kiro/hook-log.jsonl',
  'scripts/accept.mjs',
  'src/accept/key-checker.ts',
  'accept-result.json',
  'tests/acceptance/postcode-answer/answer.test.ts',
];
const PATH_KEYS = ['path', 'file_path', 'filePath', 'target_file', 'targetFile'];

function refuseSyntax(reason) {
  return { ok: false, kind: 'syntax', reason };
}

function splitRoot(root) {
  const s = root.replace(/\\/g, '/').replace(/\/+$/, '');
  const m = /^([A-Za-z]:)(\/.*)?$/.exec(s);
  return m ? { drive: m[1].toLowerCase(), rest: m[2] ?? '' } : { drive: '', rest: s };
}

/**
 * Brings a path into one form: relative to the repository root, forward
 * slashes, lower case. Returns { ok: true, path } or
 * { ok: false, kind: 'syntax' | 'outside', reason }.
 */
export function normalizePath(input, root = REPO_ROOT) {
  if (typeof input !== 'string' || input === '') {
    return refuseSyntax('the path is empty or not text');
  }
  let s = input.replace(/\\/g, '/');

  if (s.startsWith('//')) {
    return refuseSyntax('a device or network path is written with two leading slashes');
  }

  if (s.includes(':')) {
    const onlyDriveColon = s.indexOf(':') === 1 && s.lastIndexOf(':') === 1
      && /^[A-Za-z]$/.test(s[0]) && s[2] === '/';
    if (!onlyDriveColon) {
      return refuseSyntax('a colon outside a drive letter names a second stream');
    }
  }

  if (s.startsWith('~')) {
    return refuseSyntax('a path whose first part begins with ~ may be read as a home folder');
  }
  if (/[%$]/.test(s)) {
    return refuseSyntax('a path holding % or $ may be read as a variable');
  }
  const parts = s.split('/');
  const cleaned = [];
  for (const part of parts) {
    if (part === '.' || part === '..') {
      cleaned.push(part);
      continue;
    }
    const stripped = part.replace(/[. ]+$/, '');
    if (part !== '' && stripped === '') {
      return refuseSyntax('a part of the path is made only of dots and spaces');
    }
    if (/~\d/.test(stripped)) {
      return refuseSyntax('a part of the path holds an old short name (~ and a digit)');
    }
    cleaned.push(stripped);
  }
  s = cleaned.join('/');

  const base = splitRoot(root);
  let drive = base.drive;
  let rest;
  const driveMatch = /^([A-Za-z]:)(\/.*)?$/.exec(s);
  if (driveMatch) {
    drive = driveMatch[1].toLowerCase();
    rest = driveMatch[2] ?? '/';
  } else if (s.startsWith('/')) {
    rest = s;
  } else {
    rest = `${base.rest}/${s}`;
  }
  const abs = posix.normalize(`/${rest}`).replace(/\/+$/, '').toLowerCase();
  const rootRest = posix.normalize(`/${base.rest}`).replace(/\/+$/, '').toLowerCase();

  if (drive !== base.drive) {
    return { ok: false, kind: 'outside', reason: 'the path ends on another drive, outside this repository' };
  }
  let rel;
  if (abs === rootRest) {
    rel = '';
  } else if (abs.startsWith(`${rootRest}/`)) {
    rel = abs.slice(rootRest.length + 1);
  } else {
    return { ok: false, kind: 'outside', reason: 'the path ends outside this repository' };
  }
  return { ok: true, path: rel.toLowerCase() };
}

function guardedReason(rel) {
  for (const folder of GUARDED_FOLDERS) {
    if (rel === folder || rel.startsWith(`${folder}/`)) return `${folder}/ is guarded`;
  }
  if (GUARDED_FILES.includes(rel)) return `${rel} is written only by the hooks' own scripts`;
  const name = rel.split('/').pop();
  if (name.startsWith('.env') || name.endsWith('.pem') || name.endsWith('.key')) {
    return 'environment and key files are guarded';
  }
  return null;
}

/**
 * Decides on one path. Returns { refused: false } or
 * { refused: true, logPath, message } where logPath is the path to log
 * ("odd" when the path could not be brought into one form).
 */
export function decide(input, root = REPO_ROOT) {
  const n = normalizePath(input, root);
  if (!n.ok) {
    return { refused: true, logPath: 'odd', message: `refused, ${n.reason}`, kind: n.kind };
  }
  const why = guardedReason(n.path);
  if (why) {
    return { refused: true, logPath: n.path, message: `refused ${n.path}, ${why}`, kind: 'guarded' };
  }
  return { refused: false, path: n.path };
}

export function extractPath(event) {
  const input = event && typeof event === 'object' ? (event.tool_input ?? event.toolInput) : undefined;
  if (!input || typeof input !== 'object') return undefined;
  for (const key of PATH_KEYS) {
    if (typeof input[key] === 'string' && input[key] !== '') return input[key];
  }
  return undefined;
}

function logRefusal(logPath) {
  const file = process.env.HOOK_LOG || join(REPO_ROOT, 'docs', 'kiro', 'hook-log.jsonl');
  const line = JSON.stringify({
    time: new Date().toISOString(),
    hook: HOOK_NAME,
    path: logPath,
    result: 'refused',
  });
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${line}\n`);
  } catch {
    // A failed log write must not turn a refusal into a pass.
  }
}

function refuse(logPath, message) {
  logRefusal(logPath);
  process.stderr.write(`${HOOK_NAME}: ${message}\n`);
  process.exit(2);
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
    refuse('unread', 'the guard could not read the event');
  }
  const target = extractPath(event);
  if (target === undefined) refuse('unread', 'the guard could not read the event');
  const verdict = decide(target);
  if (verdict.refused) refuse(verdict.logPath, verdict.message);
  process.exit(0);
}

if (import.meta.main) {
  await main();
}

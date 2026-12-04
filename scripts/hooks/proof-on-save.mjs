// PostFileSave hook "Proof check on save".
// Reads the hook event as JSON on stdin and takes the saved file's path.
//   proof/Run.lean            logs "runner", exits 0.
//   no readable path          logs "unread", exits 0.
//   any other file            runs the check of powers/proof-kit/server/ (the code
//                             behind `npm run proof:check`). Verdict "checks": prints
//                             one line, exits 0. Anything else: writes the verdict,
//                             Lean's messages and every reason to stderr, exits 1.
// Each run appends one JSON line to the hook log: time, hook, file, verdict. Nothing
// else from the event. The hook reports; it does not stop the save.
// Importing this file runs nothing but the definitions.
import { appendFileSync, mkdirSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HOOK_NAME = 'Proof check on save';
export const REPO_ROOT = realpathSync.native(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'));
export const UNREAD = 'unread';
export const RUNNER = 'runner';
export const RUNNER_PATH = 'proof/Run.lean';

const PATH_KEYS = ['path', 'file_path', 'filePath', 'target_file', 'targetFile'];
const checkModuleUrl = pathToFileURL(join(REPO_ROOT, 'powers', 'proof-kit', 'server', 'check-module.mjs')).href;

export function logFile(env = process.env) {
  return env.HOOK_LOG || join(REPO_ROOT, 'docs', 'kiro', 'hook-log.jsonl');
}

/** The saved file's path from the event, or null when the event holds none. */
export function extractPath(event) {
  if (!event || typeof event !== 'object') return null;
  for (const key of PATH_KEYS) {
    const v = event[key];
    if (typeof v === 'string' && v.trim() !== '') return v;
  }
  return null;
}

/** A full path: the path itself if it is one, else the path from the repository's top. */
export function toFullPath(p, root = REPO_ROOT) {
  return isAbsolute(p) ? p : resolve(root, p);
}

/** The path relative to the repository, with forward slashes. */
export function relativeToRepo(fullPath, root = REPO_ROOT) {
  return relative(root, fullPath).replace(/\\/g, '/');
}

export function buildLine({ file, verdict, now = new Date() }) {
  return JSON.stringify({ time: now.toISOString(), hook: HOOK_NAME, file, verdict });
}

export function appendLog(line, env = process.env) {
  const target = logFile(env);
  mkdirSync(dirname(target), { recursive: true });
  appendFileSync(target, `${line}\n`);
}

function readStdin() {
  return new Promise((resolveText) => {
    const chunks = [];
    process.stdin.on('data', (c) => chunks.push(c));
    process.stdin.on('end', () => resolveText(Buffer.concat(chunks).toString('utf8')));
    process.stdin.on('error', () => resolveText(''));
  });
}

/**
 * Handles one event text. Returns { code, stdout, stderr, file, verdict }; writes only the log.
 * `check` is the check of the proof-kit (checkPath); it is loaded when not given.
 */
export async function handle(eventText, { env = process.env, root = REPO_ROOT, check, now } = {}) {
  let event = null;
  try {
    event = JSON.parse(eventText);
  } catch {
    event = null;
  }
  const given = extractPath(event);
  if (given === null) {
    appendLog(buildLine({ file: UNREAD, verdict: UNREAD, now }), env);
    return { code: 0, stdout: '', stderr: '', file: UNREAD, verdict: UNREAD };
  }
  const full = toFullPath(given, root);
  const file = relativeToRepo(full, root);
  if (file === RUNNER_PATH) {
    appendLog(buildLine({ file, verdict: RUNNER, now }), env);
    return { code: 0, stdout: '', stderr: '', file, verdict: RUNNER };
  }
  const checkPath = check ?? (await import(checkModuleUrl)).checkPath;
  const result = await checkPath(full);
  if (result.kind === 'verdict' && result.verdict === 'checks') {
    appendLog(buildLine({ file, verdict: 'checks', now }), env);
    return { code: 0, stdout: `${file}: checks\n`, stderr: '', file, verdict: 'checks' };
  }
  let verdict;
  const lines = [];
  if (result.kind === 'verdict') {
    verdict = result.verdict;
    lines.push(`${file}: ${verdict}`);
    for (const reason of result.reasons ?? []) lines.push(reason);
    const s = result.sections ?? {};
    if (s.errorLines) lines.push('Error lines:', s.errorLines);
    if (s.axiomLines) lines.push('Axiom lines:', s.axiomLines);
    if (s.evalOutput) lines.push('Eval output:', s.evalOutput);
  } else {
    verdict = result.kind;
    lines.push(`${file}: ${verdict}`, result.reason);
  }
  appendLog(buildLine({ file, verdict, now }), env);
  return { code: 1, stdout: '', stderr: `${lines.join('\n')}\n`, file, verdict };
}

const isMain = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  const out = await handle(await readStdin());
  if (out.stdout) process.stdout.write(out.stdout);
  if (out.stderr) process.stderr.write(out.stderr);
  process.exit(out.code);
}

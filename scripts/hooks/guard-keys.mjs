// PreToolUse hook "Guard the keys".
// Reads the hook event as JSON on standard input. Exits 2 with a one-line
// reason on standard error when a read tool is about to read a file named
// keys.csv (or a path that cannot be brought into one form), or when the text
// of a shell command names keys.csv, names data/accounts with a * or a ?, or
// holds a git command that prints changes. Otherwise exits 0. Importing this
// file runs nothing but the definitions.
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { normalizePath, REPO_ROOT } from './guard-paths.mjs';
import { judge as judgeShellWrites } from './guard-shell-writes.mjs';

export const HOOK_NAME = 'Guard the keys';

const PATH_KEYS = ['path', 'file_path', 'filePath', 'target_file', 'targetFile'];

// ---------------------------------------------------------------- read tools
/** Every path text the event holds: the known keys at any depth, and lists under "paths". */
export function pathsOf(event) {
  const out = [];
  const seen = new Set();
  const walk = (v, listOfPaths) => {
    if (typeof v === 'string') {
      if (listOfPaths) out.push(v);
      return;
    }
    if (v === null || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) {
      for (const x of v) walk(x, listOfPaths);
      return;
    }
    for (const [k, x] of Object.entries(v)) {
      if (PATH_KEYS.includes(k)) walk(x, true);
      else if (k === 'paths') walk(x, true);
      else walk(x, false);
    }
  };
  walk(event, false);
  return out;
}

/** Returns a one-line reason when a read of this path is refused, else null. */
export function judgeRead(input) {
  const n = normalizePath(input);
  if (!n.ok && n.kind === 'syntax') return `refused, ${n.reason}`;
  const name = String(input)
    .split(/[\\/]/)
    .filter((p) => p !== '')
    .pop()
    ?.replace(/[. ]+$/, '')
    .toLowerCase();
  if (name === 'keys.csv') return 'refused, a read of a file named keys.csv';
  return null;
}

// ------------------------------------------------------------------- shell
const KEYS_NAME = /(?<![a-z0-9._-])keys\.csv/;
const ACCOUNTS_FOLDER = /(?<![a-z0-9._-])data[\\/]+accounts(?![a-z0-9._-])/;

const GIT_ALWAYS = new Set(['show', 'grep', 'format-patch', 'archive', 'cat-file', 'whatchanged']);
const GIT_WITH_OPTION = new Set(['log', 'reflog', 'stash']);
const GIT_OPTION_WITH_VALUE = new Set([
  '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env', '--attr-source',
]);

function isPatchOption(w) {
  if (w === '-p' || w === '-u' || w === '-c') return true;
  if (/^-u\d*$/.test(w)) return true;
  if (/^--(?:patch|cc|word-diff)/.test(w)) return true;
  return /^-(?!-)[a-z0-9]*p[a-z0-9]*$/.test(w);
}

// -C is case-sensitive in git, but the text is lower case here, so -c and -C
// are both skipped with their value.
function gitRefusal(piece) {
  const words = piece
    .split(/\s+/)
    .map((w) => w.replace(/^[("'`{]+|[)"'`}]+$/g, ''))
    .filter((w) => w !== '');
  if (words.length === 0) return null;
  const first = words[0].split(/[\\/]/).pop();
  if (first !== 'git' && first !== 'git.exe') return null;
  let j = 1;
  while (j < words.length && words[j].startsWith('-')) {
    j += GIT_OPTION_WITH_VALUE.has(words[j]) ? 2 : 1;
  }
  if (j >= words.length) return null;
  const sub = words[j];
  if (GIT_ALWAYS.has(sub) || sub.startsWith('diff')) {
    return `refused, git ${sub} prints file contents or changes`;
  }
  if (GIT_WITH_OPTION.has(sub) && words.slice(j + 1).some(isPatchOption)) {
    return `refused, git ${sub} with an option that prints changes`;
  }
  return null;
}

/** Returns a one-line reason when the command text is refused, else null. */
export function judgeShell(text) {
  const t = text.toLowerCase();
  if (KEYS_NAME.test(t)) return 'refused, the command names keys.csv';
  if (ACCOUNTS_FOLDER.test(t) && /[*?]/.test(t)) {
    return 'refused, the command names data/accounts with a wildcard';
  }
  for (const piece of t.split(/[;&|\r\n]/)) {
    const reason = gitRefusal(piece);
    if (reason) return reason;
  }
  return null;
}

// ------------------------------------------------------------- event and exit
function commandOf(event) {
  const seen = new Set();
  const walk = (v) => {
    if (v === null || typeof v !== 'object' || seen.has(v)) return null;
    seen.add(v);
    if (typeof v.command === 'string' && v.command.trim() !== '') return v.command;
    for (const k of Object.keys(v)) {
      const r = walk(v[k]);
      if (r !== null) return r;
    }
    return null;
  };
  return walk(event);
}

/** Returns { tool, reason } for a refused event, or null. */
export function judgeEvent(event) {
  const command = commandOf(event);
  if (command !== null) {
    const reason = judgeShell(command);
    if (reason) return { tool: 'shell', reason };
  }
  for (const p of pathsOf(event)) {
    const reason = judgeRead(p);
    if (reason) return { tool: 'read', reason };
  }
  return null;
}

function logRefusal(tool) {
  const file = process.env.HOOK_LOG || join(REPO_ROOT, 'docs', 'kiro', 'hook-log.jsonl');
  const line = JSON.stringify({
    time: new Date().toISOString(),
    hook: HOOK_NAME,
    tool,
    file: 'keys.csv',
    result: 'refused',
  });
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${line}\n`);
  } catch {
    // A failed log write must not let the call through.
  }
}

const SHAPE_DEPTH = 3;
const SHAPE_VALUE_MAX = 64;

function jsonType(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v === 'object' ? 'object' : typeof v;
}

/**
 * The shape of a parsed event: each key path down to three levels, with its
 * JSON type. The value is written only for a key whose name ends in "name"
 * (any letter case) and whose value is a string of at most 64 characters.
 * Arrays add no level; the keys of their members are listed under the array's path.
 */
export function shapeOf(event) {
  const shape = Object.create(null);
  const seen = new Set();
  const walk = (v, prefix, depth) => {
    if (v === null || typeof v !== 'object' || depth > SHAPE_DEPTH || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) {
      for (const x of v) walk(x, prefix, depth);
    } else {
      for (const [k, x] of Object.entries(v)) {
        const path = prefix === '' ? k : `${prefix}.${k}`;
        const entry = { type: jsonType(x) };
        if (/name$/i.test(k) && typeof x === 'string' && x.length <= SHAPE_VALUE_MAX) entry.value = x;
        if (!(path in shape)) shape[path] = entry;
        walk(x, path, depth + 1);
      }
    }
    seen.delete(v);
  };
  walk(event, '', 1);
  return { ...shape };
}

/** unreadInput: { text } when standard input was not JSON, else { event }. */
function logUnread(unreadInput) {
  const file = process.env.HOOK_LOG || join(REPO_ROOT, 'docs', 'kiro', 'hook-log.jsonl');
  let shape;
  try {
    shape = 'event' in unreadInput
      ? shapeOf(unreadInput.event)
      : { json: false, length: unreadInput.text.length };
  } catch {
    shape = undefined;
  }
  const line = JSON.stringify({
    time: new Date().toISOString(),
    hook: HOOK_NAME,
    path: 'unread',
    result: 'refused',
    shape,
  });
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${line}\n`);
  } catch {
    // A failed log write must not let the call through.
  }
}

const TOOL_LOAD_BARRED = ['keys', 'accounts', '%', '*', '?', '..', 'file:'];

/**
 * True for a call of the tool named exactly load_resource that names no path,
 * holds the text tool:: and none of the barred texts, in any letter case.
 * Such a call loads a tool's description and reads no file.
 */
export function isToolDescriptionLoad(event) {
  if (event === null || typeof event !== 'object' || event.tool_name !== 'load_resource') return false;
  const input = event.tool_input;
  if (input === null || typeof input !== 'object') return false;
  if (pathsOf(input).length > 0 || commandOf(input) !== null) return false;
  const text = JSON.stringify(input).toLowerCase();
  if (!text.includes('tool::')) return false;
  return !TOOL_LOAD_BARRED.some((s) => text.includes(s));
}

const TOOL_LOAD_MEMBER_MAX = 200;

/**
 * True for a call of the tool named exactly tool_load whose input is an object
 * with the single key tool_ids: a non-empty array of strings of 1 to 200
 * characters, none holding a barred text, in any letter case. Such a call
 * loads tool descriptions and reads no file.
 */
export function isToolIdsLoad(event) {
  if (event === null || typeof event !== 'object' || event.tool_name !== 'tool_load') return false;
  const input = event.tool_input;
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return false;
  const keys = Object.keys(input);
  if (keys.length !== 1 || keys[0] !== 'tool_ids') return false;
  const ids = input.tool_ids;
  if (!Array.isArray(ids) || ids.length === 0) return false;
  return ids.every((id) => {
    if (typeof id !== 'string' || id.length < 1 || id.length > TOOL_LOAD_MEMBER_MAX) return false;
    const t = id.toLowerCase();
    return !TOOL_LOAD_BARRED.some((s) => t.includes(s));
  });
}

const isNonEmptyString = (v) => typeof v === 'string' && v !== '';
const isAbsent = (v) => v === null || v === undefined;

/** True when the input is an object whose keys outside `listed` hold no value (null counts as none). */
function holdsOnly(input, listed) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return false;
  return Object.entries(input).every(([k, v]) => listed.includes(k) || isAbsent(v));
}

/**
 * True for a call of the tool named exactly get_process_output whose input
 * holds only terminalId (a non-empty string or a number) and lines (null or a
 * whole number from 0 up). Such a call reads no file.
 */
export function isTerminalOutputRead(event) {
  if (event === null || typeof event !== 'object' || event.tool_name !== 'get_process_output') return false;
  const input = event.tool_input;
  if (!holdsOnly(input, ['terminalId', 'lines'])) return false;
  const id = input.terminalId;
  if (!(isNonEmptyString(id) || (typeof id === 'number' && Number.isFinite(id)))) return false;
  const lines = input.lines;
  return isAbsent(lines) || (Number.isInteger(lines) && lines >= 0);
}

/**
 * For a call of the tool named exactly control_pwsh_process whose input holds
 * only action (non-empty string), terminalId (non-empty string, number or
 * null), command (string or null) and cwd (string or null): returns
 * { command, cwd }. Any other shape returns null.
 */
export function terminalControlInput(event) {
  if (event === null || typeof event !== 'object' || event.tool_name !== 'control_pwsh_process') return null;
  const input = event.tool_input;
  if (!holdsOnly(input, ['action', 'terminalId', 'command', 'cwd'])) return null;
  if (!isNonEmptyString(input.action)) return null;
  const id = input.terminalId;
  if (!(isAbsent(id) || isNonEmptyString(id) || (typeof id === 'number' && Number.isFinite(id)))) return null;
  const { command, cwd } = input;
  if (!(isAbsent(command) || typeof command === 'string')) return null;
  if (!(isAbsent(cwd) || typeof cwd === 'string')) return null;
  return { command: isAbsent(command) ? null : command, cwd: isAbsent(cwd) ? null : cwd };
}

/** Returns a one-line reason when this terminal call is refused, else null. Both judges run here. */
export function judgeTerminalControl({ command, cwd }) {
  if (command !== null) {
    const reason = judgeShell(command) ?? judgeShellWrites(command);
    if (reason) return reason;
  }
  if (cwd !== null) {
    const n = normalizePath(cwd);
    if (!n.ok) return `refused, the working folder: ${n.reason}`;
    if (n.path !== '') return 'refused, the working folder is not the root of this workspace';
  }
  return null;
}

function logTerminalRefusal(reason) {
  const file = process.env.HOOK_LOG || join(REPO_ROOT, 'docs', 'kiro', 'hook-log.jsonl');
  const line = JSON.stringify({
    time: new Date().toISOString(),
    hook: HOOK_NAME,
    tool: 'control_pwsh_process',
    result: 'refused',
    reason,
  });
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${line}\n`);
  } catch {
    // A failed log write must not let the call through.
  }
}

function main() {
  let event = null;
  let text = '';
  let parsed = false;
  try {
    text = readFileSync(0, 'utf8');
    event = JSON.parse(text);
    parsed = true;
  } catch {
    event = null;
  }
  const toolName = event !== null && typeof event === 'object' ? event.tool_name : undefined;
  if (toolName === 'get_process_output' || toolName === 'control_pwsh_process') {
    // These two tools get only the exact shapes judged here; nothing else is read for them.
    const control = terminalControlInput(event);
    if (toolName === 'get_process_output' ? isTerminalOutputRead(event) : control !== null) {
      const reason = control ? judgeTerminalControl(control) : null;
      if (reason) {
        logTerminalRefusal(reason);
        process.stderr.write(`${HOOK_NAME}: ${reason}\n`);
        process.exit(2);
      }
      process.exit(0);
    }
    logUnread({ event });
    process.stderr.write(`${HOOK_NAME}: the guard could not read the event\n`);
    process.exit(2);
  }
  if (
    event === null ||
    (commandOf(event) === null && pathsOf(event).length === 0 && !isToolDescriptionLoad(event) && !isToolIdsLoad(event))
  ) {
    logUnread(parsed ? { event } : { text });
    process.stderr.write(`${HOOK_NAME}: the guard could not read the event\n`);
    process.exit(2);
  }
  const verdict = judgeEvent(event);
  if (verdict) {
    logRefusal(verdict.tool);
    process.stderr.write(`${HOOK_NAME}: ${verdict.reason}\n`);
    process.exit(2);
  }
  process.exit(0);
}

if (import.meta.main) {
  main();
}

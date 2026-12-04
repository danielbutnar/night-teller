// PreToolUse hook "Guard shell writes".
// Reads the hook event as JSON on standard input and takes the text of the
// shell command. Exits 2 with a one-line reason on standard error when the
// command names a guarded place and is not a plain read, when it holds a git
// command other than status, add or ls-files, or when the event cannot be
// read. Otherwise exits 0. Importing this file runs nothing but the
// definitions.
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { normalizePath, REPO_ROOT } from './guard-paths.mjs';

const HOOK_NAME = 'Guard shell writes';

// ---------------------------------------------------------------- text forms

// Quotation marks of any kind: the ASCII ones, the typographic ones (Unicode
// initial and final quotes) and the low and high-reversed ones.
const QUOTE_SRC = '\\p{Pi}\\p{Pf}\'"\\u201A\\u201E\\u201B\\u201F\\uFF02\\uFF07\\u2032\\u2033';
// Signs after which a path starts and at which it ends. A semicolon, an
// ampersand and a pipe end a path too, so that nothing hides behind them.
const DELIM_SRC = `\\s${QUOTE_SRC}<>:,=()\\[\\]{};&|`;
const DELIM_RE = new RegExp(`[${DELIM_SRC}]+`, 'u');
const TOKEN_RE = new RegExp(`[^${DELIM_SRC}]+`, 'gu');
const GIT_WORD_RE = new RegExp(`[\\s${QUOTE_SRC}<>(){};&|]+`, 'u');
// A word that begins with http:// or https:// is not a path.
const URL_RE = new RegExp(`(?<![^${DELIM_SRC}])https?:\\/\\/[^\\s${QUOTE_SRC}<>;&|]*`, 'giu');
// The second reading: backtick, caret, backslash and quotation marks removed.
const STRIP_RE = new RegExp(`[\`^\\\\${QUOTE_SRC}]`, 'gu');

const SINGLE_QUOTES = new Set(["'", '\u2018', '\u2019', '\u201A', '\u201B']);
const DOUBLE_QUOTES = new Set(['"', '\u201C', '\u201D', '\u201E', '\u201F', '\uFF02']);

const blankUrls = (s) => s.replace(URL_RE, (m) => ' '.repeat(m.length));

function tokenize(text) {
  const out = [];
  for (const m of blankUrls(text).matchAll(TOKEN_RE)) out.push({ t: m[0], at: m.index });
  return out;
}

// ------------------------------------------------------------------ scanning

// A redirection whose whole target is $null, nul or /dev/null.
const NULL_REDIRECT = /^>{1,2}\s*(?:\$null|nul|\/dev\/null)(?![^\s;&|<>])/i;

/**
 * Splits the command at ; & | and line ends that stand outside quotation
 * marks. Notes, for each piece, a redirection other than the allowed ones, a
 * bracket outside quotation marks and a backtick or caret outside quotation
 * marks. 2>&1 is not a redirection to a file and does not split.
 */
function scan(text) {
  const fresh = () => ({ text: '', redirect: false, bracket: false, tickCaret: false });
  const pieces = [];
  let cur = fresh();
  let state = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (state === 'single') {
      cur.text += ch;
      if (SINGLE_QUOTES.has(ch)) state = null;
      continue;
    }
    if (state === 'double') {
      cur.text += ch;
      if (ch === '`' && i + 1 < text.length) {
        cur.text += text[++i];
      } else if (DOUBLE_QUOTES.has(ch)) {
        state = null;
      }
      continue;
    }
    if (SINGLE_QUOTES.has(ch)) { state = 'single'; cur.text += ch; continue; }
    if (DOUBLE_QUOTES.has(ch)) { state = 'double'; cur.text += ch; continue; }
    if (text.startsWith('2>&1', i)) { cur.text += '    '; i += 3; continue; }
    if (ch === ';' || ch === '&' || ch === '|' || ch === '\n' || ch === '\r') {
      pieces.push(cur);
      cur = fresh();
      continue;
    }
    if (ch === '>' || ch === '<') {
      const m = ch === '>' ? NULL_REDIRECT.exec(text.slice(i)) : null;
      if (m) {
        cur.text += m[0];
        i += m[0].length - 1;
      } else {
        cur.redirect = true;
        cur.text += ch;
      }
      continue;
    }
    if ('()[]{}'.includes(ch)) cur.bracket = true;
    if (ch === '`' || ch === '^') cur.tickCaret = true;
    cur.text += ch;
  }
  pieces.push(cur);
  return { pieces, unbalanced: state !== null };
}

// ----------------------------------------------------------------- plain read

const PLAIN_START = new RegExp(
  '^(?:get-content|gc|cat|type|select-string|sls|get-childitem|gci|ls|dir|test-path'
  + '|git\\s+status|git\\s+add)(?![^\\s])',
  'i',
);

function isPlainRead(text) {
  if (text.includes('$(')) return false;
  const { pieces, unbalanced } = scan(text);
  if (unbalanced) return false;
  let any = false;
  for (const p of pieces) {
    const t = p.text.trim();
    if (t === '') continue;
    if (p.redirect || p.bracket || p.tickCaret) return false;
    if (!PLAIN_START.test(t)) return false;
    any = true;
  }
  return any;
}

// A plain read of a secret is refused too.
function secretRead(text) {
  for (const tok of blankUrls(text).split(DELIM_RE)) {
    if (tok === '') continue;
    const name = tok.split(/[\\/]/).pop().replace(/[. ]+$/, '').toLowerCase();
    if (name.startsWith('.env') || name.endsWith('.pem') || name.endsWith('.key') || name === 'keys.csv') {
      return 'refused: a plain read of an environment, key or keys.csv file';
    }
  }
  return null;
}

// ------------------------------------------------------------------------ git

const GIT_ALLOWED = new Set(['status', 'add', 'ls-files']);
// Git's own options that take the next word as their value.
const GIT_OPTION_WITH_VALUE = new Set([
  '-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env', '--attr-source',
]);

function gitRefusal(text) {
  const words = text.split(GIT_WORD_RE).filter((w) => w !== '');
  for (let i = 0; i < words.length; i++) {
    const base = words[i].split(/[\\/]/).pop().toLowerCase();
    if (base !== 'git' && base !== 'git.exe') continue;
    let j = i + 1;
    while (j < words.length && words[j].startsWith('-')) {
      j += GIT_OPTION_WITH_VALUE.has(words[j]) ? 2 : 1;
    }
    if (j >= words.length) continue;
    const sub = words[j].toLowerCase();
    if (!GIT_ALLOWED.has(sub)) return 'refused: a git command other than status, add or ls-files';
  }
  return null;
}

// ------------------------------------------------------------- guarded places

const GUARDED_FOLDERS = ['docs/research', 'data/accounts', 'data/timetables', 'tests/acceptance'];
const GUARDED_FILES = ['docs/kiro/hook-log.jsonl'];
const BARE_PLACES = new Set(['data', 'docs', 'tests']);

// A path is text that holds a slash or a backslash, or that is data, docs,
// tests, ., .., or a name that begins with .env or ends in .pem or .key.
function isPathLike(tok) {
  if (/[\\/]/.test(tok)) return true;
  const f = tok.toLowerCase();
  if (f === '.' || f === '..') return true;
  const s = f.replace(/[. ]+$/, '');
  return BARE_PLACES.has(s) || s.startsWith('.env') || s.endsWith('.pem') || s.endsWith('.key');
}

// The result of guard-paths' normalizePath, judged. Returns a reason or null.
function judgeNormalized(n) {
  if (!n.ok) return n.kind === 'syntax' ? `refused: ${n.reason}` : null;
  const p = n.path;
  if (p === '') return 'refused: the command names this repository\'s root';
  if (BARE_PLACES.has(p)) return `refused: the command names ${p}`;
  for (const folder of GUARDED_FOLDERS) {
    if (p === folder || p.startsWith(`${folder}/`)) return `refused: the command names ${folder}`;
  }
  if (GUARDED_FILES.includes(p)) return `refused: the command names ${p}`;
  const name = p.split('/').pop();
  if (name.startsWith('.env') || name.endsWith('.pem') || name.endsWith('.key')) {
    return 'refused: the command names an environment or key file';
  }
  return null;
}

const CD = new Set(['cd', 'set-location', 'sl', 'pushd', 'push-location']);
const PUSH = new Set(['pushd', 'push-location']);
const POP = new Set(['popd', 'pop-location']);
const LISTERS = new Set(['get-childitem', 'gci', 'ls', 'dir', 'find']);

const isAbsolute = (tok) => /^[\\/]/.test(tok);
const joinFrom = (cwd, tok) => (isAbsolute(tok) || cwd === '' ? tok : `${cwd}/${tok}`);

// A word starts a command at the start of a piece or after a bracket, a
// quotation mark or a separator.
function startsCommand(text, at) {
  let k = at - 1;
  while (k >= 0 && /\s/.test(text[k])) k--;
  return k < 0 || '({&;|"\'\u2018\u2019\u201C\u201D\u00AB\u00BB'.includes(text[k]);
}

/** Returns a reason when the text names a guarded place, else null. */
function names(text) {
  let cwd = '';
  let prev = '';
  const stack = [];
  for (const piece of scan(text).pieces) {
    const toks = tokenize(piece.text);
    for (let i = 0; i < toks.length; i++) {
      const { t, at } = toks[i];
      const low = t.toLowerCase();
      const starts = startsCommand(piece.text, at);

      if (starts && CD.has(low)) {
        let j = i + 1;
        while (j < toks.length && (/^-[A-Za-z]/.test(toks[j].t) || toks[j].t.toLowerCase() === '/d')) j++;
        if (j >= toks.length) continue;
        let target = toks[j].t;
        if (target === '-') {
          [cwd, prev] = [prev, cwd];
          i = j;
          continue;
        }
        // A drive letter ends at a colon, so the folder is the next word.
        if (/^[A-Za-z]$/.test(target) && j + 1 < toks.length && isAbsolute(toks[j + 1].t)) {
          j++;
          target = toks[j].t;
        }
        const reason = judgeNormalized(normalizePath(joinFrom(cwd, target)));
        if (reason) return reason;
        if (PUSH.has(low)) stack.push(cwd);
        prev = cwd;
        cwd = joinFrom(cwd, target);
        i = j;
        continue;
      }
      if (starts && POP.has(low)) {
        prev = cwd;
        cwd = stack.pop() ?? cwd;
        continue;
      }
      if (starts && LISTERS.has(low)) {
        const hasPath = toks.slice(i + 1).some((x) => isPathLike(x.t) && !/^\/[A-Za-z?]$/.test(x.t));
        if (!hasPath) {
          const reason = judgeNormalized(normalizePath(cwd === '' ? '.' : cwd));
          if (reason) return reason;
        }
      }
      if (isPathLike(t)) {
        const reason = judgeNormalized(normalizePath(joinFrom(cwd, t)));
        if (reason) return reason;
      }
    }
  }
  return null;
}

// ------------------------------------------------------------------- judging

/** Returns a one-line reason when the command is refused, else null. */
export function judge(text) {
  const second = text.replace(STRIP_RE, '');
  const git = gitRefusal(text) ?? gitRefusal(second);
  if (git) return git;
  if (isPlainRead(text)) return secretRead(text) ?? secretRead(second);
  return names(text) ?? names(second);
}

// ------------------------------------------------------------- event and exit

const isNonEmptyString = (v) => typeof v === 'string' && v !== '';
const isAbsent = (v) => v === null || v === undefined;

/** True when the input is an object whose keys outside `listed` hold no value (null counts as none). */
function holdsOnly(input, listed) {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return false;
  return Object.entries(input).every(([k, v]) => listed.includes(k) || isAbsent(v));
}

const isTerminalId = (id) => isNonEmptyString(id) || (typeof id === 'number' && Number.isFinite(id));

// get_process_output with only terminalId and lines: it runs no command.
function isTerminalOutputRead(event) {
  const input = event.tool_input;
  if (!holdsOnly(input, ['terminalId', 'lines'])) return false;
  if (!isTerminalId(input.terminalId)) return false;
  const lines = input.lines;
  return isAbsent(lines) || (Number.isInteger(lines) && lines >= 0);
}

// control_pwsh_process: { command } to judge (null when it holds none), or
// undefined for any other shape. The cwd is judged by the hook "Guard the
// keys", not here; it must be null or a string.
function terminalControl(event) {
  const input = event.tool_input;
  if (!holdsOnly(input, ['action', 'terminalId', 'command', 'cwd'])) return undefined;
  if (!isNonEmptyString(input.action)) return undefined;
  if (!(isAbsent(input.terminalId) || isTerminalId(input.terminalId))) return undefined;
  const { command, cwd } = input;
  if (isAbsent(command)) return isAbsent(cwd) ? { command: null } : undefined;
  if (!isNonEmptyString(command)) return undefined;
  if (!(isAbsent(cwd) || typeof cwd === 'string')) return undefined;
  return { command };
}

// Shell command text of the event. The known shapes first, then any "command".
function commandOf(event) {
  if (event === null || typeof event !== 'object') return null;
  for (const key of ['tool_input', 'toolInput', 'input', 'args', 'arguments']) {
    const c = event[key]?.command;
    if (typeof c === 'string' && c.trim() !== '') return c;
  }
  if (typeof event.command === 'string' && event.command.trim() !== '') return event.command;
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

function logRefusal() {
  const file = process.env.HOOK_LOG || join(REPO_ROOT, 'docs', 'kiro', 'hook-log.jsonl');
  const line = JSON.stringify({
    time: new Date().toISOString(),
    hook: HOOK_NAME,
    tool: 'shell',
    result: 'refused',
  });
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${line}\n`);
  } catch {
    // A failed log write must not let the command through.
  }
}

function refuse(reason) {
  logRefusal();
  process.stderr.write(`${reason}\n`);
  process.exit(2);
}

function main() {
  let text = null;
  try {
    const event = JSON.parse(readFileSync(0, 'utf8'));
    const tool = event !== null && typeof event === 'object' ? event.tool_name : undefined;
    if (tool === 'get_process_output' || tool === 'control_pwsh_process') {
      // These two tools get only the exact shapes judged here; nothing else is read for them.
      if (tool === 'get_process_output') {
        if (isTerminalOutputRead(event)) process.exit(0);
      } else {
        const control = terminalControl(event);
        if (control && control.command === null) process.exit(0);
        if (control) text = control.command;
      }
    } else {
      text = commandOf(event);
    }
  } catch {
    text = null;
  }
  if (text === null) refuse('the guard could not read the event');
  let reason;
  try {
    reason = judge(text);
  } catch {
    reason = 'refused: the guard could not judge the command';
  }
  if (reason !== null) refuse(reason);
  process.exit(0);
}

if (import.meta.main) {
  main();
}

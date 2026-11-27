// PreToolUse hook "Guard shell writes".
// Reads the hook event as JSON on standard input. Exits 2 with a one-line reason
// on standard error when the shell command names a guarded place together with a
// listed word. Otherwise exits 0.
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HOOK_NAME = 'Guard shell writes';

// A word stands apart when each side is the start/end of the text, a space, a
// quotation mark, a semicolon, a pipe, an ampersand or a bracket.
const EDGE = '\\s"\';|&()\\[\\]{}';
const BEFORE = `(?<![^${EDGE}])`;
const AFTER = `(?![^${EDGE}])`;
const standalone = (src) => `${BEFORE}(?:${src})${AFTER}`;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Guarded places, as whole parts of a path. Either slash, any capitals.
const NOT_NAME_BEFORE = '(?<![A-Za-z0-9_.-])';
const NOT_NAME_AFTER = '(?![A-Za-z0-9_.-])';
const SLASH = '[\\\\/]';
const folder = (path) => path.split('/').map(escapeRe).join(SLASH);
const PLACES = [
  ['docs/research', `${NOT_NAME_BEFORE}${folder('docs/research')}${NOT_NAME_AFTER}`],
  ['data/accounts', `${NOT_NAME_BEFORE}${folder('data/accounts')}${NOT_NAME_AFTER}`],
  ['data/timetables', `${NOT_NAME_BEFORE}${folder('data/timetables')}${NOT_NAME_AFTER}`],
  ['tests/acceptance', `${NOT_NAME_BEFORE}${folder('tests/acceptance')}${NOT_NAME_AFTER}`],
  ['docs/kiro/hook-log.jsonl', `${NOT_NAME_BEFORE}${folder('docs/kiro/hook-log.jsonl')}${NOT_NAME_AFTER}`],
  ['.env file', `${NOT_NAME_BEFORE}\\.env`],
  ['.pem or .key file', `\\.(?:pem|key)${NOT_NAME_AFTER}`],
].map(([label, src]) => [label, new RegExp(src, 'i')]);

const WORDS = [
  'Set-Content', 'Add-Content', 'Out-File', 'New-Item', 'Copy-Item', 'Move-Item',
  'Remove-Item', 'Rename-Item', 'Clear-Content', 'Set-Item', 'Expand-Archive',
  'ni', 'sc', 'ac', 'ri', 'mi', 'cpi', 'tee', 'cp', 'mv', 'rm', 'rmdir', 'rd', 'del',
  'erase', 'copy', 'xcopy', 'robocopy', 'move', 'ren', '-OutFile',
  'curl', 'wget', 'Start-BitsTransfer',
];
const WORD_RES = [
  // Each word counts also with .exe right after it.
  ...WORDS.map((w) => [w, new RegExp(standalone(`${escapeRe(w)}(?:\\.exe)?`), 'i')]),
  ['sed -i', new RegExp(`${standalone('sed')}[\\s\\S]*?${BEFORE}-i`, 'i')],
  ['tar -C/-x', new RegExp(`${standalone('tar')}[\\s\\S]*?${BEFORE}-[cx]`, 'i')],
  ['git checkout', new RegExp(`${standalone('git')}[\\s\\S]*?${standalone('checkout')}`, 'i')],
  ['git restore', new RegExp(`${standalone('git')}[\\s\\S]*?${standalone('restore')}`, 'i')],
];

// Other ways of writing that are not one of the words above. Refused with a
// guarded place, in any capitals.
const WRITE_WAYS = [
  ['::', /::/i],
  ['New-Object', new RegExp(standalone('New-Object'), 'i')],
  ['Tee-Object', new RegExp(standalone('Tee-Object'), 'i')],
  ['Invoke-Expression', new RegExp(standalone('Invoke-Expression'), 'i')],
  ['iex', new RegExp(standalone('iex'), 'i')],
  ['Start-Transcript', new RegExp(standalone('Start-Transcript'), 'i')],
  ['Compress-Archive', new RegExp(standalone('Compress-Archive'), 'i')],
  ['Export-*', new RegExp(`${BEFORE}Export-`, 'i')],
  ['-Redirect*', new RegExp(`${BEFORE}-Redirect`, 'i')],
  ['a method call', /\.[A-Za-z_]\w*\(/],
];
// Refused whatever they name.
const ALWAYS = [
  ['git reset --hard', new RegExp(`${standalone('git')}[\\s\\S]*?${standalone('reset')}[\\s\\S]*?${standalone('--hard')}`, 'i')],
  ['git stash', new RegExp(`${standalone('git')}[\\s\\S]*?${standalone('stash')}`, 'i')],
  ['git clean', new RegExp(`${standalone('git')}[\\s\\S]*?${standalone('clean')}`, 'i')],
];

const NULL_TARGET = new RegExp(`^\\s*(?:\\$null|nul|/dev/null)${AFTER}`, 'i');

// The first redirection sign (> or >>) that does not go to $null, nul or
// /dev/null. 2>&1 is not a redirection to a file.
function findRedirect(text) {
  const t = text.replace(/\d*>&\d/g, '  ');
  const re = />>?/g;
  let m;
  while ((m = re.exec(t)) !== null) {
    const rest = t.slice(m.index + m[0].length);
    if (!NULL_TARGET.test(rest)) return m[0];
  }
  return null;
}

/** Returns a one-line reason when the command is refused, else null. */
export function judge(text) {
  for (const [label, re] of ALWAYS) {
    if (re.test(text)) return `refused: ${label}`;
  }
  const place = PLACES.find(([, re]) => re.test(text));
  if (!place) return null;
  const word = WORD_RES.find(([, re]) => re.test(text));
  if (word) return `refused: "${word[0]}" with ${place[0]}`;
  const way = WRITE_WAYS.find(([, re]) => re.test(text));
  if (way) return `refused: "${way[0]}" with ${place[0]}`;
  const sign = findRedirect(text);
  if (sign) return `refused: "${sign}" with ${place[0]}`;
  return null;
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
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const file = process.env.HOOK_LOG || resolve(root, 'docs', 'kiro', 'hook-log.jsonl');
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
    // A failed log must not let the command through.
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
    text = commandOf(JSON.parse(readFileSync(0, 'utf8')));
  } catch {
    text = null;
  }
  if (text === null) refuse('the guard could not read the event');
  const reason = judge(text);
  if (reason !== null) refuse(reason);
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}

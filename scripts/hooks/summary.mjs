// Prints a table of the hook log: for each hook how often it ran and how often
// it reported a failure, and for each guard how often it refused, by kind.
// Reads the file named in HOOK_LOG, or docs/kiro/hook-log.jsonl. Never writes.
// Importing this file runs nothing but the definitions.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const UNKNOWN = 'unknown';
const GUARDED_FOLDERS = ['docs/research', 'data/timetables', 'data/accounts'];

export function logPath(env = process.env) {
  return env.HOOK_LOG || join(REPO_ROOT, 'docs', 'kiro', 'hook-log.jsonl');
}

// The folder a refused write named: a guarded folder when the path lies in
// one, else the path's own folder. Paths the guard could not bring into one
// form are logged as "odd".
function folderOf(path) {
  if (path === 'odd') return 'odd';
  const p = path.replace(/\\/g, '/');
  for (const f of GUARDED_FOLDERS) {
    if (p === f || p.startsWith(`${f}/`)) return f;
  }
  const i = p.lastIndexOf('/');
  return i < 0 ? '.' : p.slice(0, i);
}

/** The kind of one refusal line. */
export function refusalKind(entry) {
  if (typeof entry.path === 'string') {
    return entry.path === 'unread' ? 'event not read' : `write: ${folderOf(entry.path)}`;
  }
  if (entry.tool === 'read') return 'read';
  if (entry.tool === 'shell') return 'shell command';
  if (entry.tool === 'tool') return 'tool refused whatever it names';
  return UNKNOWN;
}

const isFailure = (e) => e.passed === false || e.result === 'failed' || e.result === 'error';

/**
 * Counts the lines of a log. A line that is not a JSON object, or that carries
 * no hook name, is counted under the hook "unknown". Blank lines are skipped.
 */
export function summarize(text) {
  const hooks = new Map();
  const refusals = new Map();
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === '') continue;
    let entry;
    try {
      entry = JSON.parse(raw);
    } catch {
      entry = null;
    }
    const valid = entry !== null && typeof entry === 'object' && !Array.isArray(entry);
    if (!valid) entry = {};
    const name = typeof entry.hook === 'string' && entry.hook.trim() !== '' ? entry.hook : UNKNOWN;
    const h = hooks.get(name) ?? { ran: 0, failed: 0 };
    h.ran += 1;
    if (isFailure(entry)) h.failed += 1;
    hooks.set(name, h);
    if (entry.result === 'refused') {
      const key = `${name}\u0000${refusalKind(entry)}`;
      refusals.set(key, (refusals.get(key) ?? 0) + 1);
    }
  }
  return {
    hooks: [...hooks].map(([hook, c]) => ({ hook, ...c })).sort((a, b) => a.hook.localeCompare(b.hook)),
    refusals: [...refusals]
      .map(([k, refused]) => {
        const [guard, kind] = k.split('\u0000');
        return { guard, kind, refused };
      })
      .sort((a, b) => a.guard.localeCompare(b.guard) || a.kind.localeCompare(b.kind)),
  };
}

function table(headers, rows) {
  const all = [headers, ...rows.map((r) => r.map(String))];
  const widths = headers.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  const fmt = (r) => r.map((c, i) => (i === 0 || i === 1 && headers.length === 3 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ').trimEnd();
  return [fmt(all[0]), widths.map((w) => '-'.repeat(w)).join('  '), ...all.slice(1).map(fmt)].join('\n');
}

export function render({ hooks, refusals }) {
  const out = [];
  out.push(hooks.length === 0
    ? 'No lines in the log.'
    : table(['Hook', 'Ran', 'Failed'], hooks.map((h) => [h.hook, h.ran, h.failed])));
  out.push('');
  out.push(refusals.length === 0
    ? 'No refusals.'
    : table(['Guard', 'Kind', 'Refused'], refusals.map((r) => [r.guard, r.kind, r.refused])));
  return `${out.join('\n')}\n`;
}

function main() {
  const file = logPath();
  if (!existsSync(file)) {
    process.stderr.write(`hooks:summary: no log at ${file}\n`);
    process.exit(1);
  }
  process.stdout.write(render(summarize(readFileSync(file, 'utf8'))));
}

if (import.meta.main) {
  main();
}

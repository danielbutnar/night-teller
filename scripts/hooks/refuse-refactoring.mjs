// PreToolUse hook "Refuse the refactoring tools".
// Reads the hook event from standard input to its end and uses nothing from it.
// Appends one line to the hook log, then exits 2 with the reason on standard error.
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const HOOK_NAME = 'Refuse the refactoring tools';
const REASON =
  'These tools change files that their event does not name, so the guards cannot check them: ' +
  'move a file with a shell command, and rename a symbol by editing each file.';
try {
  readFileSync(0);
} catch {
  // The event is not used, so a failed read changes nothing.
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const file = process.env.HOOK_LOG || resolve(root, 'docs', 'kiro', 'hook-log.jsonl');
const line = JSON.stringify({
  time: new Date().toISOString(),
  hook: HOOK_NAME,
  tool: 'tool',
  result: 'refused',
});
try {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${line}\n`);
} catch {
  // A failed log must not let the tool through.
}
process.stderr.write(`${REASON}\n`);
process.exit(2);

// Runs the command given as arguments (for example `npm test`) through a shell,
// in this repository's root as the disk spells it (fs.realpathSync.native).
// On Windows a hook may start in the folder with a lower-case drive letter,
// where Vitest fails. Output passes through; the exit code is the command's.
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = realpathSync.native(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'));
const command = process.argv.slice(2).join(' ');
if (!command) {
  console.error('in-root: no command given');
  process.exit(2);
}
const r = spawnSync(command, { cwd: root, shell: true, stdio: 'inherit' });
if (r.error) {
  console.error(`in-root: ${r.error.message}`);
  process.exit(1);
}
process.exit(r.status ?? 1);

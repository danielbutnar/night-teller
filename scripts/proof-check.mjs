// Check_Command: `npm run proof:check <path>`.
// A thin caller of the Check_Module. It holds no rule of its own and writes no file.
import path from 'node:path';

const checkModuleUrl = new URL('../powers/proof-kit/server/check-module.mjs', import.meta.url);

const RUNNER_FILE_NAME = 'run.lean';

const args = process.argv.slice(2);
if (args.length !== 1) {
  process.stderr.write('usage: npm run proof:check -- <path to a Lean file in a proof folder>\n');
  process.exit(2);
}

const fullPath = path.resolve(process.cwd(), args[0]);

// The Runner_File is passed by before any call into the Check_Module.
if (path.basename(fullPath).toLowerCase() === RUNNER_FILE_NAME) {
  process.stdout.write('Run.lean is not checked: it is the runner of a differential test.\n');
  process.exit(0);
}

const { checkPath, VERDICT_COVERAGE } = await import(checkModuleUrl.href);

const result = await checkPath(fullPath);

if (result.kind === 'refused') {
  process.stdout.write(`Refused: ${result.reason}\n`);
  process.exit(1);
}
if (result.kind === 'no-lean') {
  process.stdout.write(`${result.reason}\n`);
  process.exit(1);
}

const lines = [`Verdict: ${result.verdict}`];
if (result.reasons.length > 0) {
  lines.push('Reasons:');
  for (const reason of result.reasons) lines.push(reason);
}
lines.push('Error lines:', result.sections.errorLines);
lines.push('Axiom lines:', result.sections.axiomLines);
lines.push('Eval output:', result.sections.evalOutput);
lines.push(VERDICT_COVERAGE);
process.stdout.write(`${lines.join('\n')}\n`);
process.exit(result.verdict === 'checks' ? 0 : 1);

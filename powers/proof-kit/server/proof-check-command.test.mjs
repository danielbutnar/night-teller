// Requirements 14, 15.4, 17.2, 17.3: the Check_Command (scripts/proof-check.mjs).
// Each run is a separate node process, with the script named by its full path
// (the project root is the script's place) and different working folders.
// Tests that need a verdict use the real Lean named in LEAN_BIN (requireLean()).
// No stand-in. Case_Folders are made under data/derived/proof-kit-tests/ and
// removed in a finally.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  makeCaseFolder,
  copyFixture,
  removeCaseFolder,
  requireLean,
  PROJECT_ROOT,
} from './test-helpers.mjs';

const COMMAND = path.join(PROJECT_ROOT, 'scripts', 'proof-check.mjs');
const MISSING_NAME = 'no-such-lean-program-for-the-test';

function runCommand(args, { cwd, leanBin }) {
  const env = { ...process.env };
  if (leanBin !== undefined) env.LEAN_BIN = leanBin;
  const r = spawnSync(process.execPath, [COMMAND, ...args], {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 180000,
  });
  assert.equal(r.error, undefined, `the command did not start: ${r.error}`);
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

async function inCase(body) {
  const folder = makeCaseFolder();
  try {
    await body(folder);
  } finally {
    removeCaseFolder(folder);
  }
}

test('R14.2: a relative path from a folder inside a Case_Folder and from another folder name the same file', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const fromInside = runCommand(['clean-checks.lean'], {
      cwd: path.join(folder, 'proof'),
      leanBin: lean,
    });
    const fromOther = runCommand([path.relative(PROJECT_ROOT, file)], {
      cwd: PROJECT_ROOT,
      leanBin: lean,
    });
    const fromKiro = runCommand([path.join('..', 'proof', 'clean-checks.lean')], {
      cwd: path.join(folder, '.kiro'),
      leanBin: lean,
    });
    for (const r of [fromInside, fromOther, fromKiro]) {
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.ok(r.stdout.startsWith('Verdict: checks\n'), r.stdout);
    }
    assert.equal(fromInside.stdout, fromOther.stdout);
    assert.equal(fromInside.stdout, fromKiro.stdout);
  });
});

test('R14.3: the output holds the verdict, the reasons and the three sections', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    copyFixture(folder, 'has-error.lean');
    const r = runCommand(['has-error.lean'], { cwd: path.join(folder, 'proof'), leanBin: lean });
    assert.ok(r.stdout.includes('Verdict: does not check'), r.stdout);
    assert.ok(r.stdout.includes('Reasons:'), r.stdout);
    assert.ok(r.stdout.includes('Error lines:'), r.stdout);
    assert.ok(r.stdout.includes('Axiom lines:'), r.stdout);
    assert.ok(r.stdout.includes('Eval output:'), r.stdout);
    // The file has an error, so the Error_Lines section is not the text `none`.
    const afterErrors = r.stdout.split('Error lines:\n')[1].split('\n')[0];
    assert.notEqual(afterErrors, 'none');
    assert.ok(afterErrors.includes('error:'), afterErrors);
  });
});

test('R14.4: exit code 0 for the clean fixture', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    copyFixture(folder, 'clean-checks.lean');
    const r = runCommand(['clean-checks.lean'], { cwd: path.join(folder, 'proof'), leanBin: lean });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(r.stdout.includes('Verdict: checks'));
  });
});

test('R14.5: a code other than 0 for incomplete', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    copyFixture(folder, 'clean-no-print.lean');
    const r = runCommand(['clean-no-print.lean'], { cwd: path.join(folder, 'proof'), leanBin: lean });
    assert.ok(r.stdout.includes('Verdict: incomplete'), r.stdout);
    assert.notEqual(r.status, 0);
  });
});

test('R14.5: a code other than 0 for does not check', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    copyFixture(folder, 'has-error.lean');
    const r = runCommand(['has-error.lean'], { cwd: path.join(folder, 'proof'), leanBin: lean });
    assert.ok(r.stdout.includes('Verdict: does not check'), r.stdout);
    assert.notEqual(r.status, 0);
  });
});

test('R14.5: a code other than 0 for a refusal (a file outside any proof folder)', async () => {
  await inCase(async (folder) => {
    // A copy beside `proof/`, not in it.
    fs.copyFileSync(
      copyFixture(folder, 'clean-checks.lean'),
      path.join(folder, 'outside.lean'),
    );
    const r = runCommand(['outside.lean'], { cwd: folder, leanBin: path.join(folder, MISSING_NAME) });
    assert.notEqual(r.status, 0);
    assert.ok(r.stdout.startsWith('Refused: '), r.stdout);
    assert.equal(r.stdout.includes('Verdict:'), false);
  });
});

test('R14.5: a code other than 0 when no Lean is found (LEAN_BIN set to a missing name)', async () => {
  await inCase(async (folder) => {
    copyFixture(folder, 'clean-checks.lean');
    const missing = path.join(folder, MISSING_NAME);
    const r = runCommand(['clean-checks.lean'], { cwd: path.join(folder, 'proof'), leanBin: missing });
    assert.notEqual(r.status, 0);
    assert.equal(r.stdout.includes('Verdict:'), false, 'no Verdict is given');
    assert.ok(r.stdout.includes(missing), r.stdout);
  });
});

test('R14.6: Run.lean and RUN.LEAN are passed by with exit 0; no Lean start (LEAN_BIN names a missing program)', async () => {
  for (const name of ['Run.lean', 'RUN.LEAN']) {
    await inCase(async (folder) => {
      copyFixture(folder, 'run-lean-name-fixture.lean', { name });
      const missing = path.join(folder, MISSING_NAME);
      const r = runCommand([name], { cwd: path.join(folder, 'proof'), leanBin: missing });
      assert.equal(r.status, 0, r.stdout + r.stderr);
      assert.ok(r.stdout.includes('Run.lean is not checked'), r.stdout);
      assert.equal(r.stdout.includes('Verdict:'), false);
    });
  }
});

test('R14.7: no path gives a usage line and a code other than 0', async () => {
  const r = runCommand([], { cwd: PROJECT_ROOT, leanBin: path.join(PROJECT_ROOT, MISSING_NAME) });
  assert.notEqual(r.status, 0);
  assert.ok(/usage/i.test(r.stderr + r.stdout), r.stderr);
});

test('R14.7: two paths give a usage line and a code other than 0', async () => {
  const r = runCommand(['a.lean', 'b.lean'], {
    cwd: PROJECT_ROOT,
    leanBin: path.join(PROJECT_ROOT, MISSING_NAME),
  });
  assert.notEqual(r.status, 0);
  assert.ok(/usage/i.test(r.stderr + r.stdout), r.stderr);
});

test('R14.1/R14.8: the command imports only checkPath (and the printed coverage text) from the Check_Module and holds no rule of its own', () => {
  const src = fs.readFileSync(COMMAND, 'utf8');

  // Imports: Node's path module, and the Check_Module by its relative place.
  const staticImports = [...src.matchAll(/^\s*import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(staticImports, ['node:path']);
  assert.ok(src.includes('../powers/proof-kit/server/check-module.mjs'));
  const destructured = src.match(/const\s*\{([^}]*)\}\s*=\s*await import\(/);
  assert.ok(destructured, 'the command takes its names from the Check_Module by one import');
  const names = destructured[1].split(',').map((s) => s.trim()).filter(Boolean);
  assert.ok(names.includes('checkPath'));
  assert.deepEqual(names.filter((n) => n !== 'checkPath' && n !== 'VERDICT_COVERAGE'), []);

  // No scan rule: no refused word or refused text, no Library_Root, no section rule.
  for (const word of [
    'readFile', 'implemented_by', 'run_cmd', 'run_elab', 'run_meta', 'include_',
    'keys.csv', 'data/accounts', 'sorry', 'native_decide', 'Lean_Own',
    'REFUSED', 'scanText', 'sectionOutput', 'decideVerdict', 'classifyPath', 'LIBRARY_ROOTS',
  ]) {
    assert.equal(src.includes(word), false, `the command's source holds "${word}"`);
  }
  // The word `axiom` alone (a rule on axioms); `axiomLines` is a field of checkPath's result.
  assert.equal(/\baxiom\b/.test(src), false);

  // No verdict rule: no verdict string but the one that sets the exit code to 0.
  assert.equal(src.includes('does not check'), false);
  assert.equal(src.includes('incomplete'), false);
  assert.deepEqual([...src.matchAll(/['"`]checks['"`]/g)].length, 1);

  // No file-writing call, no file or process module.
  for (const call of [
    'writeFile', 'appendFile', 'createWriteStream', 'mkdir', 'rmSync', 'rename',
    'copyFile', 'openSync', 'writeSync', 'node:fs', 'child_process', 'unlink', 'truncate',
  ]) {
    assert.equal(src.includes(call), false, `the command's source holds "${call}"`);
  }
});

test('R15.4: the scripts block holds proof:check and test:proof-kit, and test does not run test:proof-kit', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['proof:check'], 'node scripts/proof-check.mjs');
  assert.equal(
    pkg.scripts['test:proof-kit'],
    'node --test "powers/proof-kit/server/*.test.mjs"',
  );
  assert.equal(pkg.scripts.test.includes('test:proof-kit'), false);
  assert.equal(pkg.scripts.test.includes('powers/proof-kit'), false);
});

test('R17.2/R17.3: the scripts block holds the eleven earlier keys and only the new ones (proof:check, test:proof-kit, lean-diff); no dependency was added', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
  const eleven = [
    'test', 'build', 'dev', 'check', 'test:examples', 'test:props', 'accept',
    'hooks:summary', 'fetch:register', 'fetch:offices', 'fetch:gazetteer',
  ];
  for (const key of eleven) {
    assert.equal(typeof pkg.scripts[key], 'string', `scripts.${key} is missing`);
  }
  assert.deepEqual(Object.keys(pkg.scripts).sort(), [...eleven, 'proof:check', 'test:proof-kit', 'lean-diff'].sort());
  assert.equal(pkg.scripts['lean-diff'], 'node scripts/lean-diff.mjs');
  // R17.3: the four development packages of the project, and no `dependencies` block.
  assert.deepEqual(Object.keys(pkg.devDependencies).sort(), [
    '@types/node', 'fast-check', 'typescript', 'vitest',
  ]);
  assert.equal('dependencies' in pkg, false);
});

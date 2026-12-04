// Requirement 7: find Lean and run it. Tests that need Lean use requireLean() and the
// real Lean named in LEAN_BIN (or found by the three places). No stand-in for Lean.
// Case_Folders are made under data/derived/proof-kit-tests/ and removed in a finally.
//
// R7.1 note: the real Lean gives no output that shows its working folder (a file cannot
// read the folder: IO is refused, and the path is passed in full). So R7.1 is tested only
// in the part that can be seen: runLean hands `cwd` to the program, seen by a missing
// working folder making the start fail, and a real folder letting the real Lean run.
// That the folder is the Project_Top is not observable with the real Lean and is not
// claimed here.
//
// R7.9 note: the Check_Server and the Check_Command do not exist yet, so only what
// exists now is asserted. The rest is covered when they exist.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  checkPath,
  findLeanProgram,
  runLean,
  RUN_TIMEOUT_MS,
} from './check-module.mjs';
import {
  makeCaseFolder,
  copyFixture,
  removeCaseFolder,
  requireLean,
  PROJECT_ROOT,
} from './test-helpers.mjs';

const EXE = process.platform === 'win32' ? 'lean.exe' : 'lean';
const MISSING_NAME = 'no-such-lean-program-for-the-test';

function touch(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '');
}

// Runs `body(caseFolder)` and always removes the folder.
async function inCase(body) {
  const folder = makeCaseFolder();
  try {
    await body(folder);
  } finally {
    removeCaseFolder(folder);
  }
}

test('R7.1: runLean hands its working folder to the program (a missing folder stops the start; a real one lets real Lean run)', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const missingCwd = path.join(folder, 'no-such-working-folder');
    const bad = await runLean(lean, file, missingCwd, 60000);
    assert.equal(typeof bad.startFailure, 'string', 'a missing working folder must stop the start');

    const good = await runLean(lean, file, folder, RUN_TIMEOUT_MS);
    assert.equal(good.startFailure, undefined);
    assert.equal(good.code, 0);
    assert.equal(good.timedOut, false);
  });
});

test('R7.2: LEAN_BIN is the program used when set and not empty', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    // Made-up places: LEAN_BIN names an empty file; the PATH holds another one.
    const named = path.join(folder, 'named-lean');
    const onPath = path.join(folder, 'bin');
    touch(named);
    touch(path.join(onPath, EXE));
    const found = findLeanProgram({ LEAN_BIN: named, PATH: onPath }, process.platform, folder);
    assert.equal(found.path, named);

    // Real Lean through checkPath, with the real Lean named only by LEAN_BIN.
    const file = copyFixture(folder, 'clean-checks.lean');
    const result = await checkPath(file, {
      env: { LEAN_BIN: lean, PATH: '' },
      homedir: path.join(folder, 'no-home'),
    });
    assert.equal(result.kind, 'verdict');
    assert.equal(result.verdict, 'checks');
  });
});

test('R7.3: with LEAN_BIN unset or empty, the PATH comes first, then the elan place', async () => {
  await inCase(async (folder) => {
    const home = path.join(folder, 'home');
    const pathDir = path.join(folder, 'pathdir');
    const emptyDir = path.join(folder, 'emptydir');
    fs.mkdirSync(emptyDir, { recursive: true });
    const onPath = path.join(pathDir, EXE);
    const elan = path.join(home, '.elan', 'bin', EXE);
    touch(onPath);
    touch(elan);

    // Both exist: the PATH wins. LEAN_BIN unset, and LEAN_BIN empty, behave alike.
    assert.equal(findLeanProgram({ PATH: pathDir }, process.platform, home).path, onPath);
    assert.equal(
      findLeanProgram({ LEAN_BIN: '', PATH: pathDir }, process.platform, home).path,
      onPath,
    );
    // Only the elan place exists: it is used.
    assert.equal(findLeanProgram({ PATH: emptyDir }, process.platform, home).path, elan);
    assert.equal(findLeanProgram({}, process.platform, home).path, elan);
  });
});

test('R7.4: LEAN_BIN set to a missing name gives no Verdict and names that one place', async () => {
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const missing = path.join(folder, MISSING_NAME);
    const result = await checkPath(file, {
      env: { LEAN_BIN: missing, PATH: '' },
      homedir: path.join(folder, 'no-home'),
    });
    assert.equal(result.kind, 'no-lean');
    assert.equal('verdict' in result, false);
    assert.deepEqual(result.searched, [`LEAN_BIN: ${missing}`]);
    assert.ok(result.reason.includes(missing));
  });
});

test('R7.4: LEAN_BIN unset, empty PATH and a made-up home name the three places and give no Verdict', async () => {
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const home = path.join(folder, 'made-up-home');
    fs.mkdirSync(home, { recursive: true });
    const result = await checkPath(file, { env: { PATH: '' }, homedir: home });
    assert.equal(result.kind, 'no-lean');
    assert.equal('verdict' in result, false);
    assert.equal(result.searched.length, 3);
    assert.equal(result.searched[0], 'LEAN_BIN (not set or empty)');
    assert.equal(result.searched[1], `${EXE} on the PATH`);
    assert.ok(result.searched[2].startsWith(path.join(home, '.elan', 'bin', EXE)));
    for (const place of result.searched) assert.ok(result.reason.includes(place));
  });
});

test('R7.5: the Run_Timeout is 120000 milliseconds', () => {
  assert.equal(RUN_TIMEOUT_MS, 120000);
});

test('R7.5: a run that never ends, cut by a short override, does not check with the timeout reason', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'never-ends.lean');
    const result = await checkPath(file, { leanBin: lean, timeoutMs: 3000 });
    assert.equal(result.kind, 'verdict');
    assert.equal(result.verdict, 'does not check');
    assert.ok(
      result.reasons.includes('Lean did not finish in 120 seconds'),
      `reasons were: ${JSON.stringify(result.reasons)}`,
    );
    assert.ok(
      result.reasons.some((r) => r.includes('printed no error line')),
      `reasons were: ${JSON.stringify(result.reasons)}`,
    );
  });
});

test('R7.6: a program that cannot start gives does not check with "Lean failed to run"', async () => {
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const missing = path.join(folder, MISSING_NAME);
    const result = await checkPath(file, { leanBin: missing });
    assert.equal(result.kind, 'verdict');
    assert.equal(result.verdict, 'does not check');
    assert.equal(result.reasons.length, 1);
    assert.ok(result.reasons[0].startsWith('Lean failed to run: '));
    assert.ok(result.reasons[0].length > 'Lean failed to run: '.length, 'the system cause is given');
  });
});

test('R7.7: two calls with different LEAN_BIN values each use their own value', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const home = path.join(folder, 'no-home');
    const missing = path.join(folder, MISSING_NAME);

    const first = await checkPath(file, { env: { LEAN_BIN: lean, PATH: '' }, homedir: home });
    const second = await checkPath(file, { env: { LEAN_BIN: missing, PATH: '' }, homedir: home });
    const third = await checkPath(file, { env: { LEAN_BIN: lean, PATH: '' }, homedir: home });

    assert.equal(first.kind, 'verdict');
    assert.equal(first.verdict, 'checks');
    assert.equal(second.kind, 'no-lean');
    assert.deepEqual(second.searched, [`LEAN_BIN: ${missing}`]);
    assert.equal(third.kind, 'verdict');
    assert.equal(third.verdict, 'checks');
  });
});

test('R7.8: a path with a space and a quote is one argument, not read through a shell', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    // A double quote is not allowed in a Windows file name, so only the single quote is used there.
    const oddName =
      process.platform === 'win32' ? "it's a folder" : 'it\'s a "quoted" folder';
    const dir = path.join(folder, 'proof', oddName);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'clean-checks.lean');
    fs.copyFileSync(
      path.join(path.dirname(copyFixture(folder, 'clean-checks.lean')), 'clean-checks.lean'),
      file,
    );
    const result = await checkPath(file, { leanBin: lean });
    assert.equal(result.kind, 'verdict');
    assert.equal(result.verdict, 'checks');
  });
});

test('R7.9: only checkPath takes a timeout option; the server file, if it exists, offers none', () => {
  const src = checkPath.toString();
  assert.ok(src.includes('timeoutMs'), 'checkPath takes the override');
  // The other entry points a caller would use take no timeout.
  assert.equal(findLeanProgram.length, 3);
  assert.equal(findLeanProgram.toString().includes('timeoutMs'), false);

  // The Check_Server and the Check_Command do not exist yet. Where server.mjs exists,
  // it must not mention the override; the command's check is covered when it exists.
  const serverFile = path.join(PROJECT_ROOT, 'powers', 'proof-kit', 'server', 'server.mjs');
  if (fs.existsSync(serverFile)) {
    const text = fs.readFileSync(serverFile, 'utf8');
    assert.equal(/timeoutMs|timeout/i.test(text), false);
  }

  // The Check_Command offers no timeout input either.
  const commandFile = path.join(PROJECT_ROOT, 'scripts', 'proof-check.mjs');
  const commandText = fs.readFileSync(commandFile, 'utf8');
  assert.equal(/timeoutMs|timeout/i.test(commandText), false);
});

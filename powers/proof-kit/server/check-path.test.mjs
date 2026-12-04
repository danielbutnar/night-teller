// Tests of the path rule of the Check_Module (Requirement 5): Property 1 and the examples.
// Run by: node --test powers/proof-kit/server/check-path.test.mjs
// Expected values are written here from the requirements, not from the module's output.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import childProcess from 'node:child_process';
import fc from 'fast-check';

import { classifyPath } from './check-module.mjs';
import { makeCaseFolder, copyFixture, removeCaseFolder } from './test-helpers.mjs';

const WINDOWS = process.platform === 'win32';

// The reasons, as the requirements word them.
const NOT_FULL = 'the path is not a full path';
const NOT_LEAN = 'the file name does not end in .lean';
const NO_FILE = 'no such file exists';
const NOT_IN_PROOF = 'the file is not in the proof folder of a project';
const RUNNER =
  'Run.lean is the runner of a differential test and is never checked by this tool';

// One probe: can this platform let the test make a file link?
const SYMLINKS_OK = (() => {
  const folder = makeCaseFolder();
  try {
    fs.writeFileSync(path.join(folder, 'target.lean'), '-- t\n');
    fs.symlinkSync(path.join(folder, 'target.lean'), path.join(folder, 'link.lean'), 'file');
    return true;
  } catch {
    return false;
  } finally {
    removeCaseFolder(folder);
  }
})();

function withCase(fn) {
  const folder = makeCaseFolder();
  try {
    return fn(folder);
  } finally {
    removeCaseFolder(folder);
  }
}

// Runs fn while recording every read of a file's contents and every start of a program.
function recording(fn) {
  const seen = [];
  const patches = [
    [fs, ['readFileSync', 'openSync', 'readSync', 'createReadStream', 'readFile', 'open']],
    [
      childProcess,
      ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork'],
    ],
  ];
  const saved = [];
  for (const [owner, names] of patches) {
    for (const name of names) {
      const original = owner[name];
      saved.push([owner, name, original]);
      owner[name] = function recorder(...args) {
        seen.push(name);
        return original.apply(this, args);
      };
    }
  }
  let result;
  try {
    result = fn();
  } finally {
    for (const [owner, name, original] of saved) owner[name] = original;
  }
  return { result, seen };
}

function put(file, text = '-- made up\n') {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
}

function expectRefused(result, reason) {
  assert.equal(result.ok, false, `expected a refusal, got ${JSON.stringify(result)}`);
  assert.equal(result.reason, reason);
}

// ---------------------------------------------------------------------------
// Property 1
// ---------------------------------------------------------------------------

const formArb = fc.constantFrom(
  ...['full', 'full', 'full', 'relative'],
  ...(WINDOWS ? ['driveNoSep'] : []),
);
const placementArb = fc.constantFrom(
  ...['inside', 'inside', 'inside', 'inside', 'noProofPart', 'dotdotOut'],
  ...(SYMLINKS_OK ? ['symlinkOut'] : []),
);

const layoutArb = fc.record({
  form: formArb,
  kiro: fc.constantFrom('dir', 'dir', 'dir', 'file', 'none'),
  placement: placementArb,
  depth: fc.integer({ min: 0, max: 3 }),
  detour: fc.boolean(),
  ext: fc.constantFrom('.lean', '.lean', '.lean', '.LEAN', '.Lean', '.txt', '.leanx', ''),
  baseName: fc.constantFrom('a', 'Run', 'run', 'RUN', 'rUn', 'Run2'),
  exists: fc.constantFrom(true, true, true, false),
  isDir: fc.constantFrom(false, false, false, true),
});

// Builds the layout in a Case_Folder. Returns the candidate and the expected outcome,
// worked out from the layout alone (never from the module).
function build(layout, folder) {
  const { form, kiro, placement, depth, detour, ext, baseName, exists, isDir } = layout;
  const fileName = baseName + ext;

  // `.kiro`: makeCaseFolder made a folder; change it to what the layout says.
  const kiroPath = path.join(folder, '.kiro');
  if (kiro !== 'dir') fs.rmSync(kiroPath, { recursive: true, force: true });
  if (kiro === 'file') fs.writeFileSync(kiroPath, 'not a folder\n');

  let dir = path.join(folder, 'proof');
  const subs = [];
  for (let i = 1; i <= depth; i += 1) subs.push(`d${i}`);
  let target; // the absolute path the candidate is built from
  let outside = null;

  const make = (file) => {
    if (!exists) return;
    if (isDir) fs.mkdirSync(file, { recursive: true });
    else put(file);
  };

  if (placement === 'inside') {
    dir = path.join(dir, ...subs);
    fs.mkdirSync(dir, { recursive: true });
    target = path.join(dir, fileName);
    make(target);
    if (detour && depth > 0) {
      // proof/d1/d2/../d2/<name>: stays inside the proof folder.
      target = path.join(dir, '..', `d${depth}`, fileName);
    }
  } else if (placement === 'noProofPart') {
    dir = path.join(folder, 'other', ...subs);
    fs.mkdirSync(dir, { recursive: true });
    target = path.join(dir, fileName);
    make(target);
  } else if (placement === 'dotdotOut') {
    // The file lies at the top of the case folder; the candidate leaves proof by `..`.
    const inner = path.join(dir, ...subs);
    fs.mkdirSync(inner, { recursive: true });
    outside = path.join(folder, fileName);
    make(outside);
    target = path.join(inner, ...subs.map(() => '..'), '..', fileName);
    // path.join folds the `..` parts; build the text by hand so they stay.
    target = [inner, ...subs.map(() => '..'), '..', fileName].join(path.sep);
  } else {
    // symlinkOut: proof/.../<name> is a link to a file outside proof.
    const inner = path.join(dir, ...subs);
    fs.mkdirSync(inner, { recursive: true });
    outside = path.join(folder, `outside${ext}`);
    target = path.join(inner, fileName);
    if (exists && !isDir) {
      put(outside);
      fs.symlinkSync(outside, target, 'file');
    } else if (exists && isDir) {
      fs.mkdirSync(target, { recursive: true });
    }
  }

  // The candidate's form.
  let candidate = target;
  if (form === 'relative') {
    candidate = path.relative(folder, path.resolve(target)).split(path.sep).join('/');
    // A relative text that still holds the detour/`..` parts is relative all the same.
    if (path.isAbsolute(candidate)) candidate = `rel/${path.basename(target)}`;
  } else if (form === 'driveNoSep') {
    candidate = `${path.parse(path.resolve(target)).root.slice(0, 2)}proof/${fileName}`;
  }

  // The expected outcome, rule by rule, first failed rule wins.
  let expected;
  if (form !== 'full') expected = { ok: false, reason: NOT_FULL };
  else if (ext.toLowerCase() !== '.lean') expected = { ok: false, reason: NOT_LEAN };
  else if (!exists || isDir) expected = { ok: false, reason: NO_FILE };
  else if (placement !== 'inside' || kiro !== 'dir') {
    expected = { ok: false, reason: NOT_IN_PROOF };
  } else if (depth === 0 && fileName.toLowerCase() === 'run.lean') {
    expected = { ok: false, reason: RUNNER };
  } else {
    expected = { ok: true };
  }
  return { candidate, expected };
}

test('R5.1-R5.9 Property 1: path acceptance matches the proof-folder rule exactly', () => {
  // Feature: proof-kit, Property 1: Path acceptance matches the proof-folder rule exactly
  fc.assert(
    fc.property(layoutArb, (layout) => {
      const folder = makeCaseFolder();
      try {
        const { candidate, expected } = build(layout, folder);
        const { result, seen } = recording(() => classifyPath(candidate));
        const note = `layout ${JSON.stringify(layout)}, candidate ${JSON.stringify(candidate)}`;
        assert.equal(result.ok, expected.ok, `${note}: got ${JSON.stringify(result)}`);
        if (expected.ok) {
          // 5.6, 5.8: the Project_Top is the folder that holds `.kiro` and `proof`.
          assert.equal(result.projectTop, fs.realpathSync(folder), note);
          assert.equal(result.resolvedPath, fs.realpathSync(candidate), note);
        } else {
          assert.equal(result.reason, expected.reason, note);
          // 5.9: a refusal reads no file's contents and starts no program.
          assert.deepEqual(seen, [], `${note}: a refusal read a file or started a program`);
        }
      } finally {
        removeCaseFolder(folder);
      }
    }),
    { numRuns: 1000 },
  );
});

// ---------------------------------------------------------------------------
// Examples
// ---------------------------------------------------------------------------

test('R5.1: a relative path is refused as not a full path', () => {
  withCase((folder) => {
    copyFixture(folder, 'clean-checks.lean');
    expectRefused(classifyPath('proof/clean-checks.lean'), NOT_FULL);
    expectRefused(classifyPath('clean-checks.lean'), NOT_FULL);
    expectRefused(classifyPath('./proof/clean-checks.lean'), NOT_FULL);
  });
});

test('R5.1: an empty text and a value that is not a string are refused as not a full path', () => {
  expectRefused(classifyPath(''), NOT_FULL);
  expectRefused(classifyPath(undefined), NOT_FULL);
  expectRefused(classifyPath(42), NOT_FULL);
});

test(
  'R5.1: a path with a drive letter and no separator is refused (platforms with drive letters)',
  { skip: WINDOWS ? false : 'this platform has no drive letters' },
  () => {
    withCase((folder) => {
      copyFixture(folder, 'clean-checks.lean');
      const drive = path.parse(folder).root.slice(0, 2);
      expectRefused(classifyPath(`${drive}proof\\clean-checks.lean`), NOT_FULL);
      expectRefused(classifyPath(`${drive}clean-checks.lean`), NOT_FULL);
    });
  },
);

test('R5.2: a path that does not end in .lean is refused', () => {
  withCase((folder) => {
    const txt = put(path.join(folder, 'proof', 'notes.txt'));
    const noExt = put(path.join(folder, 'proof', 'notes'));
    const leanx = put(path.join(folder, 'proof', 'notes.leanx'));
    expectRefused(classifyPath(txt), NOT_LEAN);
    expectRefused(classifyPath(noExt), NOT_LEAN);
    expectRefused(classifyPath(leanx), NOT_LEAN);
  });
});

test('R5.2, R5.11: a file ending .LEAN and a file ending .Lean are accepted', () => {
  for (const name of ['Thing.LEAN', 'Thing.Lean']) {
    withCase((folder) => {
      const file = put(path.join(folder, 'proof', name));
      const result = classifyPath(file);
      assert.equal(result.ok, true, `${name}: ${JSON.stringify(result)}`);
      assert.equal(result.projectTop, fs.realpathSync(folder));
    });
  }
});

test('R5.3: a path of a file that does not exist is refused', () => {
  withCase((folder) => {
    expectRefused(classifyPath(path.join(folder, 'proof', 'missing.lean')), NO_FILE);
  });
});

test('R5.3: the path of a folder is refused, even one named like a Lean file', () => {
  withCase((folder) => {
    const dir = path.join(folder, 'proof', 'folder.lean');
    fs.mkdirSync(dir);
    expectRefused(classifyPath(dir), NO_FILE);
  });
});

test('R5.4: a full path of a file in a folder that has no proof part is refused', () => {
  withCase((folder) => {
    const file = put(path.join(folder, 'other', 'a.lean'));
    expectRefused(classifyPath(file), NOT_IN_PROOF);
    // Directly in the project folder, beside `.kiro` and `proof`, is not in `proof` either.
    const top = put(path.join(folder, 'top.lean'));
    expectRefused(classifyPath(top), NOT_IN_PROOF);
  });
});

test('R5.4: a proof folder whose parent holds no .kiro folder is refused', () => {
  withCase((folder) => {
    fs.rmSync(path.join(folder, '.kiro'), { recursive: true });
    const file = put(path.join(folder, 'proof', 'a.lean'));
    expectRefused(classifyPath(file), NOT_IN_PROOF);
  });
});

test('R5.4: a .kiro that is a file and not a folder is refused', () => {
  withCase((folder) => {
    fs.rmSync(path.join(folder, '.kiro'), { recursive: true });
    fs.writeFileSync(path.join(folder, '.kiro'), 'a file\n');
    const file = put(path.join(folder, 'proof', 'a.lean'));
    expectRefused(classifyPath(file), NOT_IN_PROOF);
  });
});

test('R5.5: a part `..` that leads out of the proof folder is refused', () => {
  withCase((folder) => {
    put(path.join(folder, 'outside.lean'));
    const candidate = [folder, 'proof', '..', 'outside.lean'].join(path.sep);
    expectRefused(classifyPath(candidate), NOT_IN_PROOF);
  });
});

test('R5.5: a part `..` that stays inside the proof folder is accepted', () => {
  withCase((folder) => {
    put(path.join(folder, 'proof', 'd1', 'a.lean'));
    const candidate = [folder, 'proof', 'd1', '..', 'd1', 'a.lean'].join(path.sep);
    const result = classifyPath(candidate);
    assert.equal(result.ok, true, JSON.stringify(result));
  });
});

test(
  'R5.5: a link under proof that leads to a file outside it is refused (where a link can be made)',
  { skip: SYMLINKS_OK ? false : 'this platform did not let the test make a link' },
  () => {
    withCase((folder) => {
      const outside = put(path.join(folder, 'outside.lean'));
      fs.mkdirSync(path.join(folder, 'proof'), { recursive: true });
      const link = path.join(folder, 'proof', 'link.lean');
      fs.symlinkSync(outside, link, 'file');
      expectRefused(classifyPath(link), NOT_IN_PROOF);
    });
  },
);

test('R5.7: Run.lean directly in the proof folder is refused as the runner', () => {
  withCase((folder) => {
    const file = put(path.join(folder, 'proof', 'Run.lean'));
    expectRefused(classifyPath(file), RUNNER);
  });
});

test('R5.7: the runner name in other letter case is refused as well', () => {
  for (const name of ['run.lean', 'RUN.LEAN']) {
    withCase((folder) => {
      const file = put(path.join(folder, 'proof', name));
      expectRefused(classifyPath(file), RUNNER);
    });
  }
});

test('R5.7: a file named Run.lean deeper than the proof folder is not the runner', () => {
  withCase((folder) => {
    const file = put(path.join(folder, 'proof', 'd1', 'Run.lean'));
    const result = classifyPath(file);
    assert.equal(result.ok, true, JSON.stringify(result));
  });
});

test('R5.8: a file at depth two under proof is accepted, with the project top named', () => {
  withCase((folder) => {
    const file = copyFixture(folder, 'clean-checks.lean', { depth: 2 });
    const result = classifyPath(file);
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.projectTop, fs.realpathSync(folder));
    assert.equal(result.resolvedPath, fs.realpathSync(file));
  });
});

test('R5.8: a file directly in the proof folder is accepted', () => {
  withCase((folder) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const result = classifyPath(file);
    assert.equal(result.ok, true, JSON.stringify(result));
  });
});

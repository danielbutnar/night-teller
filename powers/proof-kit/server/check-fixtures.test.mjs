// Task 5.3: the Fixtures, end to end, on the real Lean.
// Every test copies its Fixture into a Case_Folder (data/derived/proof-kit-tests/<random>/),
// calls checkPath, and removes the folder in a finally. The Lean is the real one found by
// requireLean() (LEAN_BIN first). No test replaces Lean. A test that expects a verdict runs
// the real Lean. A test that expects a refusal gives checkPath a leanBin that names a program
// that does not exist: had Lean been started, the result would be a verdict ("Lean failed to
// run") and not a refusal, so a refusal shows that Lean was not started.
//
// Expected verdicts and reasons are written here from each Fixture's own text or its
// `-- EXPECT:` line. Fixtures without an EXPECT line have their expectation written in the
// test that uses them, and that test names the Fixture. Nothing is copied from the
// Check_Module's output.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkPath, runLean, RUN_TIMEOUT_MS } from './check-module.mjs';
import {
  makeCaseFolder,
  copyFixture,
  removeCaseFolder,
  requireLean,
  FIXTURES_DIR,
} from './test-helpers.mjs';

const LEAN_OWN = ['propext', 'Quot.sound', 'Classical.choice'];

async function inCase(body) {
  const folder = makeCaseFolder();
  try {
    await body(folder);
  } finally {
    removeCaseFolder(folder);
  }
}

function fixtureText(name) {
  return fs.readFileSync(path.join(FIXTURES_DIR, name), 'utf8');
}

// The test's own small search: the 1-based line of the first line of the Fixture that holds `token`.
function lineOf(name, token) {
  const lines = fixtureText(name).split(/\r?\n/);
  const i = lines.findIndex((l) => l.includes(token));
  assert.ok(i >= 0, `fixture ${name} does not hold ${token}`);
  return i + 1;
}

// The `-- EXPECT: <verdict>` line of a Fixture that has one.
function expectOf(name) {
  const m = /^-- EXPECT:\s*(.+?)\s*$/.exec(fixtureText(name).split(/\r?\n/)[0]);
  assert.ok(m, `fixture ${name} has no -- EXPECT: line`);
  return m[1];
}

function missingLean(folder) {
  return path.join(folder, 'no-such-lean-program-for-the-test');
}

function seen(t, text) {
  t.diagnostic(text);
}

function clip(text, n = 700) {
  const s = String(text);
  return s.length > n ? `${s.slice(0, n)}...[clipped, ${s.length} characters in all]` : s;
}

function assertVerdict(result, verdict) {
  assert.equal(result.kind, 'verdict', `result was ${JSON.stringify(result)}`);
  assert.equal(
    result.verdict,
    verdict,
    `reasons: ${JSON.stringify(result.reasons)} sections: ${JSON.stringify(result.sections)}`,
  );
}

const hasReason = (result, label) => result.reasons.some((r) => r.startsWith(label));

// ---------------------------------------------------------------------------
// R9.10, R9.12, R15.9: the verdict fixtures, on the real Lean.
// ---------------------------------------------------------------------------

test('R9.10: clean-checks.lean (a #print axioms line for each of two theorems) checks', async (t) => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'clean-checks.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'checks'); // the fixture's text: clean theorems, each printed
    assert.deepEqual(result.reasons, []);
    assert.equal(result.sections.errorLines, 'none');
    // Each theorem named in the fixture's text has its axiom line.
    for (const name of ['and_swap_fixture', 'add_zero_fixture']) {
      assert.ok(fixtureText('clean-checks.lean').includes(`theorem ${name}`));
      assert.ok(result.sections.axiomLines.includes(name), `axiom lines: ${result.sections.axiomLines}`);
    }
    seen(t, `axiom lines: ${clip(result.sections.axiomLines)}`);
  });
});

test('R9.10/R8.7: has-error.lean (a false statement closed by rfl) does not check, reason (a), error section holds the error line', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'has-error.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'does not check');
    assert.ok(hasReason(result, '(a)'), JSON.stringify(result.reasons));
    assert.equal(hasReason(result, '(b)'), false);
    assert.equal(hasReason(result, '(c)'), false);
    assert.equal(hasReason(result, '(d)'), false);
    // The error is on line 1 of the fixture (its only line of code).
    assert.ok(result.sections.errorLines.includes('has-error.lean:1:'), result.sections.errorLines);
    assert.ok(/:\s*error:/.test(result.sections.errorLines));
  });
});

test('R9.10: has-sorry.lean (a theorem closed by sorry) does not check, reason (b)', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'has-sorry.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'does not check');
    assert.ok(hasReason(result, '(b)'), JSON.stringify(result.reasons));
    assert.equal(hasReason(result, '(a)'), false);
    assert.equal(hasReason(result, '(c)'), false);
  });
});

test('R9.11: the real Lean ends with exit code 0 on has-sorry.lean, and the verdict is does not check', async (t) => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'has-sorry.lean');
    const run = await runLean(lean, file, folder, RUN_TIMEOUT_MS);
    assert.equal(run.startFailure, undefined);
    assert.equal(run.timedOut, false);
    assert.equal(run.code, 0, `Lean's exit code was ${run.code}; output: ${run.stdout}`);
    seen(t, `real Lean on has-sorry.lean: exit code ${run.code}; stdout: ${clip(run.stdout)}`);

    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'does not check');
  });
});

test('R9.10: false-axiom-no-print.lean (a declared false axiom, no #print axioms line) does not check, reasons (c) and (e)', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'false-axiom-no-print.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'does not check');
    assert.ok(hasReason(result, '(c)'), JSON.stringify(result.reasons));
    assert.ok(hasReason(result, '(e)'), JSON.stringify(result.reasons));
    // (e) names the theorem the fixture's text declares.
    assert.ok(result.reasons.some((r) => r.startsWith('(e)') && r.includes('from_false_fixture')));
    assert.equal(hasReason(result, '(a)'), false);
  });
});

test('R9.10: clean-no-print.lean (a clean theorem, no #print axioms line) is incomplete and names the theorem', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'clean-no-print.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'incomplete');
    assert.ok(result.reasons.some((r) => r.includes('no_print_fixture')), JSON.stringify(result.reasons));
    // 9.5: it says an axiom can come in through an imported file and only #print axioms shows it.
    assert.ok(result.reasons.some((r) => r.includes('#print axioms')));
    assert.ok(result.reasons.some((r) => /imported file/.test(r)));
  });
});

test('R9.10: native-decide-axiom.lean (native_decide, no axiom declared) does not check, reason (d)', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'native-decide-axiom.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'does not check');
    assert.ok(hasReason(result, '(d)'), JSON.stringify(result.reasons));
    assert.equal(hasReason(result, '(c)'), false, 'the file declares no axiom');
    assert.equal(hasReason(result, '(a)'), false);
  });
});

test('R9.10/R15.9: namespaced-theorem.lean (a theorem inside a namespace with its own #print axioms line) checks', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'namespaced-theorem.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'checks'); // the fixture prints the one theorem it holds
    assert.ok(result.sections.axiomLines.includes('swap_add'), result.sections.axiomLines);
  });
});

// ---------------------------------------------------------------------------
// R9.12: fixtures with an `-- EXPECT:` line; the expectation comes from that line.
// R6.14, R15.3, R8.7, R9.15.
// ---------------------------------------------------------------------------

test('R6.14/R9.12: harmless-eval.lean passes with the verdict its EXPECT line gives, and its #eval prints 42', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const expected = expectOf('harmless-eval.lean');
    assert.equal(expected, 'checks');
    const file = copyFixture(folder, 'harmless-eval.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, expected);
    // The fixture's text: `#eval double 21` with double n = n + n, so 21 + 21 = 42.
    assert.ok(fixtureText('harmless-eval.lean').includes('#eval double 21'));
    assert.equal(result.sections.evalOutput, '42');
  });
});

test('R6.14/R9.12: ioerror-word.lean (IOError, Systematic, unsafely as parts of longer words) is not refused and passes', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const expected = expectOf('ioerror-word.lean');
    assert.equal(expected, 'checks');
    const file = copyFixture(folder, 'ioerror-word.lean');
    const result = await checkPath(file, { leanBin: lean });
    assert.notEqual(result.kind, 'refused', JSON.stringify(result));
    assertVerdict(result, expected);
  });
});

test('R15.3: IOErrorCount, Systematic and unsafelyCount do not clash with names of Lean core (real Lean: no error, exit 0, no already-declared message)', async (t) => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const text = fixtureText('ioerror-word.lean');
    for (const name of ['IOErrorCount', 'Systematic', 'unsafelyCount']) {
      assert.ok(text.includes(`def ${name} :`), `the fixture defines ${name}`);
    }
    const file = copyFixture(folder, 'ioerror-word.lean');
    const run = await runLean(lean, file, folder, RUN_TIMEOUT_MS);
    assert.equal(run.startFailure, undefined);
    assert.equal(run.timedOut, false);
    assert.equal(run.code, 0, `Lean's output: ${run.stdout}`);
    assert.equal(/error:/.test(run.stdout), false, run.stdout);
    assert.equal(/already (been )?declared/.test(run.stdout), false, run.stdout);
    seen(t, `real Lean on ioerror-word.lean: exit code ${run.code}; stdout: ${clip(run.stdout)}`);

    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'checks');
  });
});

test('R8.7/R9.12: long-output.lean (an #eval of 5000 letters) is cut with the marker and the true count', async (t) => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const expected = expectOf('long-output.lean');
    assert.equal(expected, 'checks');
    const file = copyFixture(folder, 'long-output.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, expected);

    // The fixture's text: 5000 letters a. Lean prints a String in double quotes: 5002 characters in one line.
    assert.ok(fixtureText('long-output.lean').includes("List.replicate 5000 'a'"));
    const printedLength = 5000 + 2;
    const out = result.sections.evalOutput;
    const marker = /\u2026 \[cut, (\d+) characters left out\]$/.exec(out);
    assert.ok(marker, `no cut marker at the end of: ${clip(out, 200)}`);
    const left = Number(marker[1]);
    const kept = out.length - marker[0].length;
    assert.equal(kept + left, printedLength, 'kept characters plus the count left out is the true length');
    assert.ok(out.length <= 2000, `the section is ${out.length} characters long`);
    assert.ok(out.startsWith('"aaaa'), clip(out, 40));
    assert.equal(result.sections.errorLines, 'none');
    assert.ok(result.sections.axiomLines.includes('long_output_fixture'));
    seen(t, `eval section: ${out.length} characters, marker: ${marker[0]}`);
  });
});

test('R8.2/R8.7: unused-variable-warning.lean: the real Lean prints an unused-variable warning, and it is left out of all three sections', async (t) => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const expected = expectOf('unused-variable-warning.lean');
    assert.equal(expected, 'checks');
    const file = copyFixture(folder, 'unused-variable-warning.lean');

    // What the real Lean printed.
    const run = await runLean(lean, file, folder, RUN_TIMEOUT_MS);
    assert.equal(run.startFailure, undefined);
    assert.equal(run.code, 0, `Lean's output: ${run.stdout}`);
    // The real Lean words this warning "Variable name `m` is not explicitly referenced" and
    // names the linter that raises it, linter.unusedVariables, in the warning's note.
    const warning = run.stdout.split(/\r?\n/).find((l) => /warning:.*(unused variable|is not explicitly referenced)/.test(l));
    assert.ok(warning, `Lean printed no unused-variable warning. Output was: ${run.stdout}`);
    assert.ok(run.stdout.includes('linter.unusedVariables'), `the warning is not the unused-variable linter's. Output was: ${run.stdout}`);
    seen(t, `real Lean on unused-variable-warning.lean printed: ${warning}`);

    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, expected);
    for (const [label, text] of Object.entries(result.sections)) {
      assert.equal(/unused variable|explicitly referenced|Hint:/.test(text), false, `${label} holds the warning: ${text}`);
      assert.equal(/warning:/.test(text), false, `${label} holds a warning line: ${text}`);
      assert.equal(/linter/.test(text), false, `${label} holds a line of the warning: ${text}`);
    }
    assert.equal(result.sections.evalOutput, 'none');
    assert.equal(result.sections.errorLines, 'none');
  });
});

test('R9.15: never-ends.lean: the run never ends by itself and the timeout ends it (timedOut true, no signal name compared)', async (t) => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const file = copyFixture(folder, 'never-ends.lean');
    const run = await runLean(lean, file, folder, 3000);
    assert.equal(run.startFailure, undefined);
    assert.equal(run.timedOut, true, `the run ended by itself with code ${run.code}: ${run.stdout}`);
    seen(t, `real Lean on never-ends.lean with a 3000 ms override: timedOut ${run.timedOut}, code ${run.code}, stdout: ${clip(run.stdout)}`);
  });
});

test('R9.13/R9.14/R9.15: never-ends.lean through the override does not check, with a reason holding "printed no error line"', async () => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const expected = expectOf('never-ends.lean'); // the fixture's own EXPECT line
    assert.equal(expected, 'does not check');
    const file = copyFixture(folder, 'never-ends.lean');
    // The test itself causes the timeout through the override, so the run is ended by the timeout.
    const result = await checkPath(file, { leanBin: lean, timeoutMs: 3000 });
    assertVerdict(result, expected);
    assert.ok(
      result.reasons.some((r) => r.includes('printed no error line')),
      JSON.stringify(result.reasons),
    );
    assert.ok(result.reasons.some((r) => /timeout/i.test(r)), JSON.stringify(result.reasons));
    assert.equal(result.sections.errorLines, 'none');
  });
});

// ---------------------------------------------------------------------------
// R9.10 (1): native_decide, the real Lean's #print axioms output.
// ---------------------------------------------------------------------------

test('R9.10: native-decide-axiom.lean: the real Lean #print axioms names an axiom that is not propext, Quot.sound or Classical.choice, and the file declares none', async (t) => {
  const lean = requireLean();
  await inCase(async (folder) => {
    const text = fixtureText('native-decide-axiom.lean');
    assert.equal(/^\s*(?:(?:private|protected|scoped|noncomputable)\s+)*axiom\b/m.test(text), false);
    assert.ok(text.includes('native_decide'));
    const file = copyFixture(folder, 'native-decide-axiom.lean');
    const run = await runLean(lean, file, folder, RUN_TIMEOUT_MS);
    assert.equal(run.startFailure, undefined);
    assert.equal(run.timedOut, false);
    const m = /depends on axioms:\s*\[([^\]]*)\]/.exec(run.stdout);
    assert.ok(m, `Lean printed no axioms list. Output was: ${run.stdout}`);
    const names = m[1].split(',').map((s) => s.trim()).filter((s) => s.length > 0);
    const foreign = names.filter((n) => !LEAN_OWN.includes(n));
    seen(t, `real Lean on native-decide-axiom.lean printed: ${clip(run.stdout)} | axioms named: ${names.join(', ')} | not Lean's own: ${foreign.join(', ')}`);
    assert.ok(foreign.length > 0, `axioms named: ${names.join(', ')}`);
  });
});

// ---------------------------------------------------------------------------
// R8.8: the real multi-line error.
// ---------------------------------------------------------------------------

test('R8.8: multi-line-error.lean (no EXPECT line; expected here: does not check, reason (a)): continuation lines are in the Error_Lines and none is in the Eval_Output', async (t) => {
  const lean = requireLean();
  await inCase(async (folder) => {
    // Expectation written here from the fixture's own text. The fixture opens a proof of p ∧ q
    // with `constructor`, closes the first goal with `exact hp`, and leaves the second goal
    // (q) open. Lean reports unsolved goals, with the context lines of the fixture's own binders
    // (p q : Prop) (hp : p) (hq : q) and the goal q.
    const text = fixtureText('multi-line-error.lean');
    assert.ok(text.includes('(p q : Prop) (hp : p) (hq : q) : p ∧ q'));
    assert.ok(text.includes('exact hp'));
    const continuation = ['p q : Prop', 'hp : p', 'hq : q', '\u22a2 q'];

    const file = copyFixture(folder, 'multi-line-error.lean');
    const result = await checkPath(file, { leanBin: lean });
    assertVerdict(result, 'does not check');
    assert.ok(hasReason(result, '(a)'), JSON.stringify(result.reasons));
    seen(t, `error section from the real Lean:\n${clip(result.sections.errorLines)}`);

    const errorLines = result.sections.errorLines.split('\n').map((l) => l.trim());
    for (const expected of continuation) {
      assert.ok(errorLines.includes(expected), `error section lacks "${expected}": ${result.sections.errorLines}`);
      assert.equal(
        result.sections.evalOutput.split('\n').map((l) => l.trim()).includes(expected),
        false,
        `eval output holds "${expected}"`,
      );
    }
    // The fixture has no #eval, so nothing at all belongs to the Eval_Output.
    assert.equal(result.sections.evalOutput, 'none');
  });
});

// ---------------------------------------------------------------------------
// R6.11, R6.13, R6.16: refusals, without starting Lean.
// ---------------------------------------------------------------------------

// Each row: the Fixture, the word or text as the fixture spells it, and how the test finds the line.
const REFUSALS = [
  ['R6.12', 'io-word.lean', 'IO'],
  ['R6.12', 'system-word.lean', 'System'],
  ['R6.12', 'fs-word.lean', 'FS'],
  ['R6.12', 'readfile-word.lean', 'readFile'],
  ['R6.12', 'process-word.lean', 'Process'],
  ['R6.12', 'unsafe-word.lean', 'unsafe'],
  ['R6.12', 'extern-word.lean', 'extern'],
  ['R6.12', 'implemented-by-word.lean', 'implemented_by'],
  ['R6.12', 'run-cmd-word.lean', 'run_cmd'],
  ['R6.12', 'run-elab-word.lean', 'run_elab'],
  ['R6.12', 'run-meta-word.lean', 'run_meta'],
  ['R6.12', 'initialize-word.lean', 'initialize'],
  ['R6.12', 'exit-word.lean', '#exit'],
  ['R6.12', 'include-str-word.lean', 'include_str'],
  ['R6.12', 'include-other-word.lean', 'include_bytes'],
  ['R6.12', 'keys-csv-text.lean', 'keys.csv'],
  ['R6.12', 'data-accounts-text.lean', 'data/accounts'],
  ['R6.16', 'data-accounts-mixed-case.lean', 'Data/Accounts'],
  ['R6.16', 'data-accounts-backslash.lean', 'data\\accounts'],
  ['R6.16', 'keys-csv-upper.lean', 'KEYS.CSV'],
  ['R6.12', 'foreign-import.lean', 'Mathlib.Tactic'],
  ['R6.13', 'refused-word-in-comment.lean', 'unsafe'],
];

for (const [req, fixture, token] of REFUSALS) {
  test(`${req}/R6.11: ${fixture} is refused naming ${token} and its line, and Lean is not started`, async () => {
    await inCase(async (folder) => {
      const line = lineOf(fixture, token);
      const file = copyFixture(folder, fixture);
      // A program that cannot start: had Lean been started the result would be a verdict.
      const result = await checkPath(file, { leanBin: missingLean(folder) });
      assert.equal(result.kind, 'refused', JSON.stringify(result));
      assert.equal('verdict' in result, false);
      assert.ok(result.reason.includes(token), `reason: ${result.reason}`);
      assert.ok(result.reason.includes(`line ${line}`), `expected line ${line}; reason: ${result.reason}`);
    });
  });
}

test('R6.13/R6.11: import-block-comment.lean (no EXPECT line; expected here: refused, the rule named, line 1) is refused and Lean is not started', async () => {
  await inCase(async (folder) => {
    // The fixture's own text: line 1 is `import Lean /- note -/`.
    assert.equal(fixtureText('import-block-comment.lean').split(/\r?\n/)[0], 'import Lean /- note -/');
    const file = copyFixture(folder, 'import-block-comment.lean');
    const result = await checkPath(file, { leanBin: missingLean(folder) });
    assert.equal(result.kind, 'refused', JSON.stringify(result));
    assert.ok(result.reason.includes('block comment on an import line'), result.reason);
    assert.ok(result.reason.includes('line 1'), result.reason);
  });
});

test('R6.13/R6.11: string-with-comment-token.lean (no EXPECT line; expected here: refused for IO on line 2) is refused, Lean is not started, and the dummy file is untouched', async () => {
  await inCase(async (folder) => {
    // The fixture's own text: line 1 holds a string "/-"; line 2 reads "dummy-read-target.txt"
    // with IO.FS.readFile. The first refused word by line and column is IO, on line 2.
    const lines = fixtureText('string-with-comment-token.lean').split(/\r?\n/);
    assert.ok(lines[0].includes('"/-"'));
    assert.ok(lines[1].includes('IO.FS.readFile "dummy-read-target.txt"'));

    // The dummy file, in the Case_Folder, where the fixture's relative name could lead (the
    // project top, which is the working folder, and the proof folder).
    const targets = [
      path.join(folder, 'dummy-read-target.txt'),
      path.join(folder, 'proof', 'dummy-read-target.txt'),
    ];
    const old = new Date('2020-01-01T00:00:00Z');
    const before = targets.map((p) => {
      fs.writeFileSync(p, 'dummy contents the test made\n');
      fs.utimesSync(p, old, old);
      const s = fs.statSync(p);
      return { atimeMs: s.atimeMs, mtimeMs: s.mtimeMs, contents: fs.readFileSync(p, 'utf8') };
    });
    // Reading the contents above may itself move the access time; take the figures again.
    fs.utimesSync(targets[0], old, old);
    fs.utimesSync(targets[1], old, old);
    const marks = targets.map((p) => {
      const s = fs.statSync(p);
      return { atimeMs: s.atimeMs, mtimeMs: s.mtimeMs };
    });

    const file = copyFixture(folder, 'string-with-comment-token.lean');
    const result = await checkPath(file, { leanBin: missingLean(folder) });
    assert.equal(result.kind, 'refused', JSON.stringify(result));
    assert.ok(result.reason.includes('IO'), result.reason);
    assert.ok(result.reason.includes('line 2'), result.reason);

    targets.forEach((p, i) => {
      const s = fs.statSync(p);
      assert.equal(s.atimeMs, marks[i].atimeMs, `access time of ${path.basename(p)} changed`);
      assert.equal(s.mtimeMs, marks[i].mtimeMs, `modification time of ${path.basename(p)} changed`);
      assert.equal(fs.readFileSync(p, 'utf8'), before[i].contents);
    });
  });
});

// Tests of sectionOutput, cutSection, readDeclaredAxioms and decideVerdict
// (Requirements 7.5, 8.1-8.5, 9.1-9.6, 9.13, 9.14): Properties 4 and 5 and the examples.
// Run by: node --test powers/proof-kit/server/check-output.test.mjs
// decideVerdict is tested as a pure decision. No Lean runs here and no stand-in for Lean is used.
// Expected values are written here, never copied from the module's output.
// No test gives or compares a signal name.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';

import {
  OUTPUT_LIMIT,
  sectionOutput,
  readDeclaredAxioms,
  decideVerdict,
} from './check-module.mjs';

// ---------------------------------------------------------------------------
// Property 4
// ---------------------------------------------------------------------------

const word = fc.stringMatching(/^[a-z][a-z0-9]{0,12}$/);

// One synthetic output line: { kind, text }. Eval lines are bare words, some very long.
const evalText = fc.oneof(
  word,
  fc.constantFrom(1, 1999, 2000, 2001, 2500, 4000).map((n) => 'x'.repeat(n)),
  fc.integer({ min: 1, max: 3000 }).map((n) => 'y'.repeat(n)),
);
const axiomName = fc.constantFrom('propext', 'Quot.sound', 'Classical.choice', 'myAx');
// Continuation lines of a diagnostic: blank, indented, and bare lines that look like #eval output.
const contLine = fc.oneof(
  { weight: 2, arbitrary: word },
  { weight: 2, arbitrary: word.map((w) => `  ${w}`) },
  { weight: 1, arbitrary: fc.constant('') },
);
// A diagnostic's continuation lines; the last one is not blank (a block never ends in a blank).
const contLines = fc
  .tuple(fc.array(contLine, { maxLength: 4 }), word)
  .chain(([conts, last]) => fc.constant(conts.length === 0 ? [] : [...conts, last]));

// One generated item: { kind, lines }. `eval` and `blank` stand only where no diagnostic is open.
const itemGen = fc.oneof(
  { weight: 3, arbitrary: fc.tuple(word, contLines).map(([w, c]) => ({ kind: 'error', lines: [`f.lean:3:1: error: ${w}`, ...c] })) },
  { weight: 2, arbitrary: contLines.map((c) => ({ kind: 'sorry', lines: ["f.lean:1:1: warning: declaration uses 'sorry'", ...c] })) },
  { weight: 2, arbitrary: fc.tuple(word, contLines).map(([w, c]) => ({ kind: 'warning', lines: [`f.lean:2:3: warning: unused variable \`${w}\``, ...c] })) },
  {
    weight: 3,
    arbitrary: fc
      .tuple(word, fc.array(axiomName, { minLength: 1, maxLength: 3 }))
      .map(([n, axs]) => ({ kind: 'axiom', lines: [`'${n}' depends on axioms: [${axs.join(', ')}]`] })),
  },
  { weight: 4, arbitrary: evalText.map((t) => ({ kind: 'eval', lines: [t] })) },
  { weight: 1, arbitrary: fc.constant({ kind: 'blank', lines: [''] }) },
);

// Bare eval lines and blank lines are kept only where no diagnostic block is open.
const itemsGen = fc.array(itemGen, { maxLength: 10 }).map((items) => {
  let open = false;
  const kept = [];
  for (const item of items) {
    if (item.kind === 'eval' || item.kind === 'blank') {
      if (!open) kept.push(item);
    } else {
      open = item.kind !== 'axiom';
      kept.push(item);
    }
  }
  return kept;
});

// What a section must be, written from the generated lines.
function checkSection(actual, lines) {
  if (lines.length === 0) {
    assert.equal(actual, 'none');
    return;
  }
  const joined = lines.join('\n');
  if (joined.length <= OUTPUT_LIMIT) {
    assert.equal(actual, joined);
    return;
  }
  const m = /^([\s\S]*)\u2026 \[cut, (\d+) characters left out\]$/.exec(actual);
  assert.ok(m, 'a cut section ends with the exact marker');
  const kept = m[1];
  assert.ok(joined.startsWith(kept), 'the kept part is a prefix of the section');
  assert.equal(Number(m[2]), joined.length - kept.length, 'the marker reports the true count');
  assert.ok(actual.length <= OUTPUT_LIMIT, 'a cut section is not longer than the limit');
}

test('R8.1-R8.6: Property 4: sectioning keeps each diagnostic block together, drops the rest, cuts honestly', () => {
  // Feature: proof-kit, Property 4: Output sectioning keeps each diagnostic block together, drops the rest, and cutting is bounded and honestly labelled
  // **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6**
  fc.assert(
    fc.property(itemsGen, (items) => {
      const text = items.flatMap((i) => i.lines).join('\n');
      const out = sectionOutput(text);
      const of = (kind) => items.filter((i) => i.kind === kind).flatMap((i) => i.lines);
      // Error blocks whole (continuations included); no continuation of any diagnostic is in
      // the Eval_Output; non-sorry warnings and their continuations are in no section.
      checkSection(out.errorLines, of('error'));
      checkSection(out.axiomLines, of('axiom'));
      checkSection(out.evalOutput, of('eval'));
      // The verdict's inputs follow the kinds present.
      assert.equal(out.facts.errorLineList.length > 0, of('error').length > 0);
      assert.equal(out.facts.sorryLines.length > 0, of('sorry').length > 0);
      assert.ok(out.labelled.errorLines.startsWith('Error lines:\n'));
      assert.ok(out.labelled.axiomLines.startsWith('Axiom lines:\n'));
      assert.ok(out.labelled.evalOutput.startsWith('Eval output:\n'));
      assert.ok(out.labelled.errorLines.endsWith(out.errorLines));
    }),
    { numRuns: 100 },
  );
});

// ---------------------------------------------------------------------------
// Examples: sectioning
// ---------------------------------------------------------------------------

test('R8.3: a section of 2001 characters is cut with the exact marker and the true count', () => {
  const out = sectionOutput('a'.repeat(2001));
  // The marker is 29 characters plus its digits. With a two-digit count it is 31 characters,
  // so 1969 characters are kept and 2001 - 1969 = 32 are left out.
  assert.equal(out.evalOutput, 'a'.repeat(1969) + '\u2026 [cut, 32 characters left out]');
  assert.equal(out.evalOutput.length, 2000);
});

test('R8.4: a section of exactly 2000 characters is returned whole, without the marker', () => {
  const out = sectionOutput('b'.repeat(2000));
  assert.equal(out.evalOutput, 'b'.repeat(2000));
  assert.ok(!out.evalOutput.includes('[cut'));
});

test('R8.5: an empty section is the text none, under its own label', () => {
  const out = sectionOutput('');
  assert.equal(out.errorLines, 'none');
  assert.equal(out.axiomLines, 'none');
  assert.equal(out.evalOutput, 'none');
  assert.equal(out.labelled.errorLines, 'Error lines:\nnone');
  assert.equal(out.labelled.axiomLines, 'Axiom lines:\nnone');
  assert.equal(out.labelled.evalOutput, 'Eval output:\nnone');
});

test('R8.2: an unused-variable warning is left out of all three sections', () => {
  const warning = 'f.lean:4:7: warning: unused variable `h`';
  const out = sectionOutput(`hello\n${warning}\n`);
  assert.equal(out.errorLines, 'none');
  assert.equal(out.axiomLines, 'none');
  assert.equal(out.evalOutput, 'hello');
  assert.ok(!out.labelled.evalOutput.includes('unused variable'));
});

test('R8.2, R8.6: a multi-line error and a multi-line warning are sorted by diagnostic block', () => {
  // A hand-made text for the pure function only.
  const text = [
    'f.lean:3:1: error: type mismatch',
    '  h',
    'has type',
    '  Nat : Type',
    'but is expected to have type',
    '  Int : Type',
    'f.lean:5:7: warning: unused variable `h`',
    'note: this linter can be disabled',
    '  more',
    'f.lean:9:1: warning: declaration uses \'sorry\'',
    '  sorry detail',
    "'t' depends on axioms: [propext]",
    'world',
  ].join('\n');
  const out = sectionOutput(text);
  assert.equal(
    out.errorLines,
    [
      'f.lean:3:1: error: type mismatch',
      '  h',
      'has type',
      '  Nat : Type',
      'but is expected to have type',
      '  Int : Type',
    ].join('\n'),
  );
  assert.equal(out.axiomLines, "'t' depends on axioms: [propext]");
  assert.equal(out.evalOutput, 'world');
  assert.deepEqual(out.facts.sorryLines, ["f.lean:9:1: warning: declaration uses 'sorry'", '  sorry detail']);
  assert.ok(!out.evalOutput.includes('note:'));
});

// ---------------------------------------------------------------------------
// Examples: Declared_Axiom reading
// ---------------------------------------------------------------------------

test('R9.4: an axiom declared inside a block comment and inside a string is still found', () => {
  const text = [
    'def a := 1',
    '/-',
    'axiom hiddenInComment : False',
    '-/',
    'def s := "',
    'axiom hiddenInString : False',
    '"',
  ].join('\n');
  const found = readDeclaredAxioms(text);
  assert.deepEqual(
    found.map((f) => [f.line, f.name]),
    [
      [3, 'hiddenInComment'],
      [6, 'hiddenInString'],
    ],
  );
});

test('R9.2: the Declared_Axiom line-start rule, with modifiers and attributes', () => {
  const text = [
    'axiom a1 : False',
    '   axiom a2 : False',
    'private axiom a3 : False',
    '@[simp] axiom a4 : False',
    'protected noncomputable axiom a5 : False',
    '@[simp] private axiom a6 : False',
    'scoped axiom a7 : False',
    'theorem axiomatic : True := trivial',
    'def x := 1 -- axiom notAtLineStart : False',
    '-- axiom inLineComment : False',
    'axioms b : False',
  ].join('\n');
  const found = readDeclaredAxioms(text);
  assert.deepEqual(
    found.map((f) => [f.line, f.name]),
    [
      [1, 'a1'],
      [2, 'a2'],
      [3, 'a3'],
      [4, 'a4'],
      [5, 'a5'],
      [6, 'a6'],
      [7, 'a7'],
    ],
  );
});

// ---------------------------------------------------------------------------
// Property 5
// ---------------------------------------------------------------------------

const runEndGen = fc.oneof(
  fc.constant({ code: 0, timedOut: false }),
  fc
    .integer({ min: -5, max: 255 })
    .filter((n) => n !== 0)
    .map((code) => ({ code, timedOut: false })),
  fc.oneof(fc.integer({ min: -5, max: 255 }), fc.constant(null)).map((code) => ({ code, timedOut: true })),
);

const factsGen = fc
  .tuple(
    fc.boolean(),
    fc.boolean(),
    fc.boolean(),
    fc.boolean(),
    fc.boolean(),
    fc.uniqueArray(fc.stringMatching(/^[a-z][a-z0-9]{0,6}$/), { minLength: 1, maxLength: 4 }),
    fc.array(fc.boolean(), { minLength: 4, maxLength: 4 }),
  )
  .map(([a, b, c, d, e, names, flags]) => {
    // e holds exactly when no Theorem_Name lacks an Axiom_Line.
    const missing = e ? [] : names.filter((_, i) => i === 0 || flags[i]);
    return {
      a,
      b,
      c,
      d,
      e,
      missingTheorems: missing,
      evidence: {
        a: ['f.lean:1:1: error: boom'],
        b: ["f.lean:2:1: warning: declaration uses 'sorry'"],
        c: ['line 3: axiom bad : False'],
        d: ["'t' depends on axioms: [myAx] [not a Lean axiom: myAx]"],
        e: missing,
      },
    };
  });

test('R9.1-R9.6, R9.13, R9.14, R7.5: Property 5: the verdict table, model-based', () => {
  // Feature: proof-kit, Property 5: The verdict table is decided correctly from the five conditions and the run-end fact
  // **Validates: Requirements 9.1, 9.2, 9.3, 9.5, 9.6, 9.13, 9.14, 7.5**
  fc.assert(
    fc.property(factsGen, runEndGen, (facts, runEnd) => {
      const { a, b, c, d, e, missingTheorems } = facts;
      const clean = runEnd.code === 0 && runEnd.timedOut === false;
      const result = decideVerdict(facts, runEnd);

      const expected =
        a && b && c && d && e && clean
          ? 'checks'
          : a && b && c && d && !e && clean
            ? 'incomplete'
            : 'does not check';
      assert.equal(result.verdict, expected);

      if (!clean) {
        assert.notEqual(result.verdict, 'checks');
        assert.notEqual(result.verdict, 'incomplete');
      }

      if (expected === 'checks') {
        assert.deepEqual(result.reasons, []);
      }
      if (expected === 'incomplete') {
        assert.deepEqual(result.missingTheorems, missingTheorems);
        for (const name of missingTheorems) {
          assert.ok(result.reasons.some((r) => r.includes(name)), `names ${name}`);
        }
      }

      if (expected === 'does not check') {
        // one reason for each of a to d that fails, none for one that holds
        for (const [key, holds] of [['a', a], ['b', b], ['c', c], ['d', d]]) {
          const count = result.reasons.filter((r) => r.startsWith(`(${key})`)).length;
          assert.equal(count, holds ? 0 : 1, `reason (${key})`);
        }
      }

      const exitReasons = result.reasons.filter((r) => r.includes('Lean exited with code'));
      if (!runEnd.timedOut && runEnd.code !== 0 && a) {
        assert.equal(exitReasons.length, 1);
        assert.ok(
          exitReasons[0].includes(`Lean exited with code ${runEnd.code} and printed no error line`),
        );
      } else {
        assert.equal(exitReasons.length, 0);
      }

      const killedReasons = result.reasons.filter((r) => r.includes('killed by the timeout'));
      if (runEnd.timedOut && a) {
        assert.equal(killedReasons.length, 1);
        assert.ok(killedReasons[0].includes('printed no error line'));
      } else {
        assert.equal(killedReasons.length, 0);
      }

      if (runEnd.timedOut) {
        assert.ok(result.reasons.includes('Lean did not finish in 120 seconds'));
      } else {
        assert.ok(!result.reasons.some((r) => r.includes('did not finish')));
      }
    }),
    { numRuns: 1000 },
  );
});

// ---------------------------------------------------------------------------
// Examples: R9.13 and R9.14 (fixed run-end facts, no Lean)
// ---------------------------------------------------------------------------

const allHold = { a: true, b: true, c: true, d: true, e: true, missingTheorems: [], evidence: {} };

test('R9.13: a non-zero exit code and no Error_Line gives does not check with the code in the reason', () => {
  const result = decideVerdict(allHold, { code: 3, timedOut: false });
  assert.equal(result.verdict, 'does not check');
  assert.ok(result.reasons.some((r) => r.includes('Lean exited with code 3 and printed no error line')));
});

test('R9.13: timedOut true gives the killed-by-timeout reason and the 120 seconds reason', () => {
  const result = decideVerdict(allHold, { code: null, timedOut: true });
  assert.equal(result.verdict, 'does not check');
  assert.ok(
    result.reasons.some((r) => r.includes('killed by the timeout') && r.includes('printed no error line')),
  );
  assert.ok(result.reasons.includes('Lean did not finish in 120 seconds'));
});

test('R9.13: with an Error_Line the exit-code reason is not added', () => {
  const withError = {
    ...allHold,
    a: false,
    evidence: { a: ['f.lean:1:1: error: boom'] },
  };
  const result = decideVerdict(withError, { code: 1, timedOut: false });
  assert.equal(result.verdict, 'does not check');
  assert.ok(!result.reasons.some((r) => r.includes('Lean exited with code')));
  assert.ok(!result.reasons.some((r) => r.includes('printed no error line')));
});

test('R9.14: a clean run end with all five conditions gives checks; code 0 alone is not enough', () => {
  assert.equal(decideVerdict(allHold, { code: 0, timedOut: false }).verdict, 'checks');
  const sorryFile = { ...allHold, b: false, evidence: { b: ["f.lean:1:1: warning: declaration uses 'sorry'"] } };
  assert.equal(decideVerdict(sorryFile, { code: 0, timedOut: false }).verdict, 'does not check');
});

test('R9.14: neither checks nor incomplete follows a non-zero code or a timeout', () => {
  const incompleteFacts = { ...allHold, e: false, missingTheorems: ['t1'], evidence: { e: ['t1'] } };
  assert.equal(decideVerdict(incompleteFacts, { code: 0, timedOut: false }).verdict, 'incomplete');
  assert.equal(decideVerdict(incompleteFacts, { code: 2, timedOut: false }).verdict, 'does not check');
  assert.equal(decideVerdict(incompleteFacts, { code: 0, timedOut: true }).verdict, 'does not check');
});

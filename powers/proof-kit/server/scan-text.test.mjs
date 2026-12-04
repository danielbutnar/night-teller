// Tests of scanText (Requirement 6): Properties 2 and 3 and the scanner examples.
// Run by: node --test powers/proof-kit/server/scan-text.test.mjs
// The fixtures are read as text only. Nothing under the accounts data folder is opened.
// Expected words, texts and lines are found by this file's own small search over each
// fixture's own text, never copied from scanText's output.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fc from 'fast-check';

import { scanText } from './check-module.mjs';

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

function fixtureText(name) {
  return fs.readFileSync(path.join(FIXTURES, name), 'utf8');
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

// The test's own search: first whole-Word occurrence of `word`, as { line, column } (1-based),
// or null. A Word is a maximal run of A-Z a-z 0-9 and the underscore.
function findWord(text, word) {
  const re = new RegExp(`(?<![A-Za-z0-9_])${escapeRe(word)}(?![A-Za-z0-9_])`);
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const m = re.exec(lines[i]);
    if (m) return { line: i + 1, column: m.index + 1 };
  }
  return null;
}

// First occurrence of `spelled` exactly as written, as { line, column }, or null.
function findExact(text, spelled) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const at = lines[i].indexOf(spelled);
    if (at >= 0) return { line: i + 1, column: at + 1 };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Examples
// ---------------------------------------------------------------------------

const WORD_FIXTURES = [
  ['io-word.lean', 'IO'],
  ['system-word.lean', 'System'],
  ['fs-word.lean', 'FS'],
  ['readfile-word.lean', 'readFile'],
  ['process-word.lean', 'Process'],
  ['unsafe-word.lean', 'unsafe'],
  ['extern-word.lean', 'extern'],
  ['implemented-by-word.lean', 'implemented_by'],
  ['run-cmd-word.lean', 'run_cmd'],
  ['run-elab-word.lean', 'run_elab'],
  ['run-meta-word.lean', 'run_meta'],
  ['initialize-word.lean', 'initialize'],
  ['exit-word.lean', '#exit'],
];

for (const [file, word] of WORD_FIXTURES) {
  test(`R6.12: ${file} is refused for its Refused_Word, with the word and its line`, () => {
    const text = fixtureText(file);
    const expected = findWord(text, word);
    assert.ok(expected, `the fixture ${file} does not hold the word searched for`);
    const got = scanText(text);
    assert.ok(got, `${file} was not refused`);
    assert.equal(got.kind, 'word');
    assert.equal(got.word, word);
    assert.equal(got.line, expected.line);
    assert.equal(got.column, expected.column);
  });
}

for (const [file, word] of [
  ['include-str-word.lean', 'include_str'],
  ['include-other-word.lean', 'include_bytes'],
]) {
  test(`R6.12: ${file} is refused for a Word that begins with the include prefix`, () => {
    const text = fixtureText(file);
    const expected = findWord(text, word);
    assert.ok(expected, `the fixture ${file} does not hold the word searched for`);
    const got = scanText(text);
    assert.ok(got, `${file} was not refused`);
    assert.equal(got.kind, 'word');
    assert.equal(got.word, word);
    assert.equal(got.line, expected.line);
    assert.equal(got.column, expected.column);
  });
}

// Texts as the fixture spells them. The test finds the line by its own search.
for (const [file, spelled, rule] of [
  ['keys-csv-text.lean', 'keys.csv', 'R6.12'],
  ['data-accounts-text.lean', 'data/accounts', 'R6.12'],
  ['data-accounts-mixed-case.lean', 'Data/Accounts', 'R6.16'],
  ['data-accounts-backslash.lean', 'data\\accounts', 'R6.16'],
  ['keys-csv-upper.lean', 'KEYS.CSV', 'R6.16'],
]) {
  test(`${rule}: ${file} is refused for its Refused_Text, as the file spells it`, () => {
    const text = fixtureText(file);
    const expected = findExact(text, spelled);
    assert.ok(expected, `the fixture ${file} does not hold the text searched for`);
    const got = scanText(text);
    assert.ok(got, `${file} was not refused`);
    assert.equal(got.kind, 'text');
    assert.equal(got.text, spelled);
    assert.equal(got.line, expected.line);
    assert.equal(got.column, expected.column);
  });
}

test('R6.12: foreign-import.lean is refused for the module outside the library, with its line', () => {
  const text = fixtureText('foreign-import.lean');
  const module = 'Mathlib.Tactic';
  const expected = findExact(text, module);
  assert.ok(expected, 'the fixture does not hold the module searched for');
  const got = scanText(text);
  assert.ok(got, 'foreign-import.lean was not refused');
  assert.equal(got.kind, 'import');
  assert.equal(got.module, module);
  assert.equal(got.line, expected.line);
  assert.equal(got.column, expected.column);
});

test('R6.13: a refused word only inside a comment is refused', () => {
  const text = fixtureText('refused-word-in-comment.lean');
  const expected = findWord(text, 'unsafe');
  assert.ok(expected, 'the fixture does not hold the word searched for');
  const got = scanText(text);
  assert.ok(got, 'the comment-only fixture was not refused');
  assert.equal(got.kind, 'word');
  assert.equal(got.word, 'unsafe');
  assert.equal(got.line, expected.line);
});

test('R6.13: the fixture with a string that holds the comment opener is refused, for the word after it', () => {
  const text = fixtureText('string-with-comment-token.lean');
  const expected = findWord(text, 'IO');
  assert.ok(expected, 'the fixture does not hold the word searched for');
  assert.equal(expected.line, 2, 'the word is expected on the line after the string');
  const got = scanText(text);
  assert.ok(got, 'the string fixture was not refused');
  assert.equal(got.kind, 'word');
  assert.equal(got.word, 'IO');
  assert.equal(got.line, expected.line);
  assert.equal(got.column, expected.column);
});

test('R6.14: a harmless #eval gives null', () => {
  const text = fixtureText('harmless-eval.lean');
  assert.ok(text.includes('#eval'), 'the fixture holds no #eval');
  assert.equal(scanText(text), null);
});

test('R6.10, R6.14: a file with only Words that contain a refused word gives null', () => {
  const text = fixtureText('ioerror-word.lean');
  assert.ok(findWord(text, 'IOError'), 'the fixture holds no superstring');
  assert.equal(scanText(text), null);
});

test('R6.18: import-with-comment.lean (a trailing line comment on the import line) is accepted (R6.7)', () => {
  const text = fixtureText('import-with-comment.lean');
  assert.ok(findExact(text, 'import Lean --'), 'the fixture does not hold an import line with a line comment');
  assert.equal(scanText(text), null);
});

test('R6.18: the text `import Lean -- note` is accepted (R6.7)', () => {
  assert.equal(scanText('import Lean -- note'), null);
});

test('R6.18: import-block-comment.lean is refused with the rule and its line (R6.17)', () => {
  const text = fixtureText('import-block-comment.lean');
  const expected = findExact(text, '/-');
  assert.ok(expected, 'the fixture does not hold a block comment opener');
  assert.equal(expected.line, 1, 'the block comment is expected on line 1');
  const got = scanText(text);
  assert.ok(got, 'the block-comment fixture was not refused');
  assert.equal(got.kind, 'import-block-comment');
  assert.match(got.reason, /block comment on an import line is not read as module names/);
  assert.equal(got.line, expected.line);
});

// ---------------------------------------------------------------------------
// Property 2
// ---------------------------------------------------------------------------

const SAFE = ['theorem', 'foo', 'bar', 'Nat', 'add_zero', 'n', 'def', 'rfl', 'x1', 'Lean', 'proof', 'data', 'keys', 'csv', 'accounts', '(n', ':', '+', '=', ':=', 'by'];
const DECOYS = [
  'IOError', 'Systematic', 'unsafely', 'FSx', 'Process2', 'processed', 'xinclude_str', 'unsafe_x',
  'io', 'SYSTEM', 'Unsafe', 'fs', 'Readfile', 'process', 'EXTERN', 'Include_str', 'Initialize',
  'IMPLEMENTED_BY', 'Run_cmd', '#exitx', '#exit_', 'keys_csv', 'keyscsv', 'data_accounts', 'dataaccounts',
];
const PLAIN_WORDS = ['IO', 'System', 'FS', 'readFile', 'Process', 'unsafe', 'extern', 'implemented_by', 'run_cmd', 'run_elab', 'run_meta', 'initialize', '#exit'];

const safeSeg = fc.constantFrom(...SAFE).map((str) => ({ kind: 'safe', str }));
const decoySeg = fc.constantFrom(...DECOYS).map((str) => ({ kind: 'safe', str }));

const wordSeg = fc
  .oneof(
    fc.constantFrom(...PLAIN_WORDS),
    fc.stringMatching(/^[a-z0-9_]{1,6}$/).map((s) => `include_${s}`),
  )
  .map((w) => ({ kind: 'word', str: w, word: w }));

function caseVariant(base, flags) {
  return [...base].map((c, i) => (flags[i % flags.length] ? c.toUpperCase() : c.toLowerCase())).join('');
}

const flagsArb = fc.array(fc.boolean(), { minLength: 13, maxLength: 13 });
const textSeg = fc
  .oneof(
    flagsArb.map((f) => caseVariant('keys.csv', f)),
    fc.tuple(flagsArb, fc.constantFrom('/', '\\')).map(([f, slash]) => {
      const v = caseVariant('data/accounts', f);
      return v.replace('/', slash);
    }),
  )
  .map((s) => ({ kind: 'text', str: s, text: s }));

const segArb = fc.oneof(
  { weight: 6, arbitrary: safeSeg },
  { weight: 3, arbitrary: decoySeg },
  { weight: 1, arbitrary: wordSeg },
  { weight: 1, arbitrary: textSeg },
);

const FOREIGN_MODS = ['Mathlib', 'Batteries.Data', 'Aesop', 'lean', 'Leanx.Foo', 'StdLib', 'InitX', 'Foo.Bar.Baz'];
const LIB_MODS = ['Lean', 'Init', 'Std', 'Lean.Elab.Tactic', 'Init.Data.Nat', 'Std.Data.HashMap'];

const plainLineArb = fc.record({
  style: fc.constantFrom('plain', 'line-comment', 'block-comment', 'string'),
  segs: fc.array(segArb, { minLength: 1, maxLength: 5 }),
});

const importLineArb = fc
  .record({
    lead: fc.array(fc.constantFrom(' ', '\t'), { maxLength: 3 }).map((a) => a.join('')),
    mods: fc.array(
      fc.oneof(fc.constantFrom(...LIB_MODS), fc.constantFrom(...FOREIGN_MODS)),
      { minLength: 1, maxLength: 3 },
    ),
  })
  .map((r) => ({ style: 'import', ...r }));

const lineArb = fc.oneof({ weight: 5, arbitrary: plainLineArb }, { weight: 1, arbitrary: importLineArb });

// Builds one line of text and returns its plants with their 1-based columns.
function buildLine(spec) {
  if (spec.style === 'import') {
    let s = `${spec.lead}import`;
    const plants = [];
    for (const mod of spec.mods) {
      s += ' ';
      if (!['Lean', 'Init', 'Std'].includes(mod.split('.')[0])) {
        plants.push({ kind: 'import', module: mod, column: s.length + 1 });
      }
      s += mod;
    }
    return { text: s, plants };
  }
  const prefix = { plain: '', 'line-comment': '-- ', 'block-comment': '/- ', string: 'def s := "' }[spec.style];
  const suffix = { plain: '', 'line-comment': '', 'block-comment': ' -/', string: '"' }[spec.style];
  let s = prefix;
  const plants = [];
  spec.segs.forEach((seg, i) => {
    if (i > 0) s += ' ';
    if (seg.kind === 'word') plants.push({ kind: 'word', word: seg.word, column: s.length + 1 });
    if (seg.kind === 'text') plants.push({ kind: 'text', text: seg.text, column: s.length + 1 });
    s += seg.str;
  });
  return { text: s + suffix, plants };
}

test('R6.2-R6.6, R6.8-R6.10, R6.16: Property 2: the scanner finds the first planted cause, anywhere in the text', () => {
  // Feature: proof-kit, Property 2: The text scanner finds the first planted refusal cause, anywhere in the text
  // Validates: Requirements 6.2, 6.3, 6.4, 6.5, 6.6, 6.8, 6.9, 6.10, 6.16
  fc.assert(
    fc.property(fc.array(lineArb, { minLength: 1, maxLength: 8 }), (specs) => {
      const built = specs.map(buildLine);
      const text = built.map((b) => b.text).join('\n');
      const all = [];
      built.forEach((b, i) => b.plants.forEach((p) => all.push({ ...p, line: i + 1 })));
      all.sort((x, y) => x.line - y.line || x.column - y.column);
      const got = scanText(text);
      if (all.length === 0) {
        assert.equal(got, null, `unexpected refusal of:\n${text}`);
        return;
      }
      const want = all[0];
      assert.ok(got, `nothing reported for:\n${text}`);
      assert.equal(got.kind, want.kind, `wrong kind for:\n${text}`);
      assert.equal(got.line, want.line, `wrong line for:\n${text}`);
      assert.equal(got.column, want.column, `wrong column for:\n${text}`);
      if (want.kind === 'word') assert.equal(got.word, want.word);
      if (want.kind === 'text') assert.equal(got.text, want.text);
      if (want.kind === 'import') assert.equal(got.module, want.module);
    }),
    { numRuns: 1000 },
  );
});

// ---------------------------------------------------------------------------
// Property 3
// ---------------------------------------------------------------------------

const FILLER_LINE = 'theorem t : True := trivial';

const COMMENT_WORDS = ['note', 'Mathlib', 'Evil.Module', '/-', '-/', 'import', 'Foo.Bar', ':', 'x1'];
const commentTextArb = fc
  .array(fc.constantFrom(...COMMENT_WORDS), { minLength: 1, maxLength: 4 })
  .map((a) => a.join(' '));

const importSetArb = fc.array(
  fc.record({
    filler: fc.boolean(),
    lead: fc.array(fc.constantFrom(' ', '\t'), { maxLength: 4 }).map((a) => a.join('')),
    mods: fc.array(
      fc.record({
        name: fc.oneof(fc.constantFrom(...LIB_MODS), fc.constantFrom(...FOREIGN_MODS)),
        sep: fc.constantFrom(' ', '  ', '\t'),
      }),
      { minLength: 1, maxLength: 4 },
    ),
    // optional trailing line comment: never changes the module names read
    comment: fc.option(fc.record({ gap: fc.constantFrom('', ' ', '  '), text: commentTextArb }), { nil: null }),
  }),
  { minLength: 1, maxLength: 6 },
);

test('R6.4, R6.7, R6.8, R6.17: Property 3: import-line module extraction is complete and exact', () => {
  // Feature: proof-kit, Property 3: Import-line module extraction is complete and exact
  // Validates: Requirements 6.4, 6.7, 6.8, 6.17
  fc.assert(
    fc.property(importSetArb, (specs) => {
      const lines = [];
      const foreign = [];
      for (const spec of specs) {
        if (spec.filler) lines.push(FILLER_LINE);
        let s = `${spec.lead}import`;
        for (const m of spec.mods) {
          s += m.sep;
          if (!['Lean', 'Init', 'Std'].includes(m.name.split('.')[0])) {
            foreign.push({ module: m.name, line: lines.length + 1, column: s.length + 1 });
          }
          s += m.name;
        }
        if (spec.comment) s += `${spec.mods.length > 0 ? ' ' : ''}${spec.comment.gap}-- ${spec.comment.text}`;
        lines.push(s);
      }

      // Take the flagged modules one at a time: scan, compare with the next planted
      // foreign module, replace that module with a library one, scan again.
      const expected = foreign.map((f) => ({ ...f }));
      let flagged = 0;
      for (let guard = 0; guard <= expected.length; guard += 1) {
        const got = scanText(lines.join('\n'));
        if (flagged === expected.length) {
          assert.equal(got, null, `extra module flagged: ${JSON.stringify(got)}\n${lines.join('\n')}`);
          return;
        }
        const want = expected[flagged];
        assert.ok(got, `missed foreign module ${want.module}:\n${lines.join('\n')}`);
        assert.equal(got.kind, 'import');
        assert.equal(got.module, want.module);
        assert.equal(got.line, want.line);
        assert.equal(got.column, want.column);
        const row = lines[want.line - 1];
        const start = want.column - 1;
        lines[want.line - 1] = `${row.slice(0, start)}Init${row.slice(start + want.module.length)}`;
        const delta = 'Init'.length - want.module.length;
        for (const later of expected.slice(flagged + 1)) {
          if (later.line === want.line) later.column += delta;
        }
        flagged += 1;
      }
      assert.fail('the scanner kept flagging modules after every foreign one was replaced');
    }),
    { numRuns: 100 },
  );
});

// Property 3, block-comment half: an import line with `/-` before any `--` is refused with the
// rule and its line, and no module name is read from it (even a foreign one before the `/-`).
// A `/-` that stands only after a `--` is stripped with it and the line is read as module names.
const blockImportArb = fc.record({
  before: fc.array(fc.record({ line: fc.constantFrom(...LIB_MODS), filler: fc.boolean() }), { maxLength: 4 }),
  lead: fc.array(fc.constantFrom(' ', '\t'), { maxLength: 3 }).map((a) => a.join('')),
  mods: fc.array(fc.oneof(fc.constantFrom(...LIB_MODS), fc.constantFrom(...FOREIGN_MODS)), { minLength: 1, maxLength: 3 }),
  opener: fc.constantFrom('/- ', '/-', '/-- '),
  body: commentTextArb,
  tail: fc.option(commentTextArb, { nil: null }),
});

test('R6.17: Property 3: an import line with a block comment before any `--` is refused with the rule and its line', () => {
  // Feature: proof-kit, Property 3: Import-line module extraction is complete and exact
  // Validates: Requirements 6.7, 6.17
  fc.assert(
    fc.property(blockImportArb, (spec) => {
      const lines = [];
      for (const b of spec.before) {
        if (b.filler) lines.push(FILLER_LINE);
        lines.push(`import ${b.line}`);
      }
      const line = lines.length + 1;
      let s = `${spec.lead}import ${spec.mods.join(' ')} ${spec.opener}${spec.body} -/`;
      if (spec.tail !== null) s += ` -- ${spec.tail}`;
      lines.push(s);
      const got = scanText(lines.join('\n'));
      assert.ok(got, `not refused:\n${lines.join('\n')}`);
      assert.equal(got.kind, 'import-block-comment', `wrong kind for:\n${lines.join('\n')}`);
      assert.match(got.reason, /block comment on an import line is not read as module names/);
      assert.equal(got.line, line);
    }),
    { numRuns: 100 },
  );
});

test('R6.7: a `/-` that stands only after `--` is stripped with it and the line is read as module names', () => {
  assert.equal(scanText('import Lean -- /- note -/'), null);
  const got = scanText('import Mathlib -- /- note');
  assert.ok(got);
  assert.equal(got.kind, 'import');
  assert.equal(got.module, 'Mathlib');
  assert.equal(got.line, 1);
});

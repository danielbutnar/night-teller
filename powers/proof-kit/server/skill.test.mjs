// Tests of the Skill (Requirements 11, 12 and 13 of the proof-kit spec).
// Plain Node, node:test, no package. Run: node --test powers/proof-kit/server/skill.test.mjs
//
// "The Skill names no person" (R11.5, second part) has no test: a test would have to hold the
// text it forbids. It is checked by reading SKILL.md before the commit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------------------------
// THE MAINTAINER'S SETTINGS, all in one place. Adjust them here.
// ---------------------------------------------------------------------------------------------

// R11.4: the longest line, in characters, that a step (its numbered line or a line under it) may have.
const MAX_STEP_LINE = 220;

// R11.5: the Banned_Words, matched case-insensitively as whole words or phrases.
const BANNED_WORDS = [
  'free',
  'no fee',
  'no minimum',
  'certified',
  'guaranteed',
  'every account',
  'all banks',
  'door to door',
];

// R11.3: the description must hold one of these alternatives.
const DESCRIPTION_PHRASES = [
  'when asked to prove a property of a function of this project in lean',
  'when asked to prove a property of one of this project\'s functions in lean',
];

// R12 and R13: one entry for each criterion. `sets` is a list of phrase sets; each set is a list of
// alternatives. The test passes when, in every set, at least one alternative is present in the
// skill's text. The comparison ignores letter case and treats any run of white space as one space.
// Most criteria have one set; a criterion that lists several things has one set for each thing.
const STEP_PHRASES = {
  'R12.1': {
    step: 'read the function and its spec first; take the intent from the spec, the design and the code, and from no outside file',
    sets: [
      ['read the function and its spec', 'read the function and the spec'],
      ['use no outside file', 'from no outside file', 'no outside file'],
    ],
  },
  'R12.2': {
    step: 'write the model in a file under proof/ that keeps the structure of the source, with a header that names the source file and the lines',
    sets: [
      ['file under `proof/`', 'file under proof/'],
      ['keep the structure of the source', 'keeps the structure of the source'],
      ['header that names the source file and the lines', 'header naming the source file and the lines'],
    ],
  },
  'R12.3': {
    step: 'state the intent as theorems, each with one comment line in plain words above it',
    sets: [
      ['state the intent as theorems'],
      ['one comment line in plain words above each theorem', 'one comment line above each theorem'],
    ],
  },
  'R12.4': {
    step: 'give each theorem one concrete input that meets all its assumptions, checked in Lean, so that no theorem is empty',
    sets: [
      ['one concrete witness', 'one concrete input'],
      ['meets all of the theorem\'s assumptions', 'meets all the theorem\'s assumptions'],
      ['check it in lean', 'checked in lean'],
      ['empty of content', 'no theorem is empty'],
    ],
  },
  'R12.5': {
    step: 'use only Lean\'s own core library',
    sets: [['use only lean\'s own core library', 'only lean\'s own core library']],
  },
  'R12.6': {
    step: 'write no sorry, no admit and no axiom of this project\'s own',
    sets: [
      ['no `sorry`'],
      ['no `admit`'],
      ['no axiom of this project\'s own', 'no axiom of your own'],
    ],
  },
  'R12.7': {
    step: 'write one #print axioms line for each theorem',
    sets: [['one `#print axioms` line for each theorem', 'one `#print axioms` line per theorem']],
  },
  'R12.8': {
    step: 'a proof file reads no file and runs no IO',
    sets: [['reads no file and runs no io', 'reads no file and runs no i/o']],
  },
  'R12.9': {
    step: 'check the file with the lean_check tool after every change, with its full path, never with a shell command',
    sets: [
      ['`lean_check` tool after every change', '`lean_check` after every change'],
      ['full path'],
      ['never check with a shell command', 'never with a shell command'],
    ],
  },
  'R13.1': {
    step: 'write a differential test that runs the same generated inputs, aimed at the boundaries, through the model and through the project\'s own function, the model by way of the runner',
    sets: [
      ['differential test'],
      ['same generated inputs'],
      ['boundaries'],
      ['through the model and through'],
      ['by way of the runner', 'through the runner'],
    ],
  },
  'R13.2': {
    step: 'the runner lies in proof/Run.lean; it is the one Lean text that may use IO; no import, no Lean project file; does not check by itself; reads only standard input and writes only standard output; never given to lean_check',
    sets: [
      ['`proof/run.lean`', 'proof/run.lean'],
      ['the one lean text that may use io'],
      ['no import'],
      ['no lean project file'],
      ['does not check by itself'],
      ['reads only standard input and writes only standard output'],
      ['never give it to the `lean_check` tool', 'never given to the `lean_check` tool'],
    ],
  },
  'R13.3': {
    step: 'the test command joins the model\'s text and the runner\'s text in a temporary file outside this repository and runs Lean on that file',
    sets: [
      ['joins the model\'s text and the runner\'s text'],
      ['temporary file outside this repository'],
      ['runs lean on that file'],
    ],
  },
  'R13.4': {
    step: 'the differential test writes its result to a file with the fields cases, agree and firstMismatch, and fails on the first difference',
    sets: [
      ['writes its result to a file'],
      ['`cases`, `agree` and `firstmismatch`'],
      ['fails on the first difference'],
    ],
  },
  'R13.5': {
    step: 'when a proof is stuck at an input that breaks the property, state that input as a theorem named bug_ plus the property, check it in Lean, run a script on the real unmodified code, report what it shows',
    sets: [
      ['theorem named `bug_`'],
      ['check that theorem in lean', 'check it in lean'],
      ['real, unmodified code', 'real unmodified code'],
      ['report what the script shows'],
    ],
  },
  'R13.6': {
    step: 'stop after eight failed checks of a file, say which theorem did not go through and what Lean said',
    sets: [
      ['stop after eight failed checks'],
      ['say which theorem did not go through'],
      ['say what lean said'],
    ],
  },
  'R13.7': {
    step: 'never weaken a theorem to make it pass',
    sets: [['never weaken a theorem to make it pass', 'never weaken a theorem']],
  },
};

// R13.9: the statement that must be present (each set: one alternative must be present).
const MODEL_VS_CODE_SETS = [
  ['a theorem is about the model'],
  ['the differential test ties the model to the code only as far as the inputs it ran'],
];

// R13.9: phrasings that would claim a model proves the real function. Only a sentence that is not
// negated is checked. A sentence counts as negated when it holds one of the NEGATION words below
// (for example "Write no sentence that says a model proves the real function."). The check is
// deliberately simple: it covers only these phrasings, and a claim in other words is not found.
const FORBIDDEN_CLAIMS = [
  'proves the real function',
  'proves the real code',
  'proves the code',
  'proves the function is correct',
  'proves that the real function',
  'proves that the code',
  'proof of the real function',
];
const NEGATION = /\b(no|not|never|cannot|can't|isn't|doesn't|does not)\b/i;

// ---------------------------------------------------------------------------------------------

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const powerDir = path.resolve(serverDir, '..');
const skillPath = path.join(powerDir, 'skills', 'prove-in-lean', 'SKILL.md');

function readSkill() {
  assert.ok(fs.existsSync(skillPath), 'missing file: skills/prove-in-lean/SKILL.md');
  return fs.readFileSync(skillPath, 'utf8').replace(/\r\n/g, '\n');
}

// Front matter: the block between the first "---" line and the next "---" line.
function frontMatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert.ok(m, 'SKILL.md does not begin with a front matter block');
  const fields = {};
  for (const line of m[1].split('\n')) {
    const f = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line);
    if (f) fields[f[1]] = f[2].trim();
  }
  return { fields, end: m[0].length };
}

function normal(text) {
  return text.toLowerCase().replace(/\s+/g, ' ');
}

// The steps: lines from a numbered line "N. " up to the next numbered line or the next heading.
function steps(text) {
  const body = text.slice(frontMatter(text).end).split('\n');
  const out = [];
  let cur = null;
  for (const line of body) {
    const n = /^(\d+)\.\s+\S/.exec(line);
    if (n) {
      cur = { number: Number(n[1]), lines: [line] };
      out.push(cur);
    } else if (/^#/.test(line)) {
      cur = null;
    } else if (cur && /^\s+\S/.test(line)) {
      cur.lines.push(line);
    } else if (cur && line.trim() === '') {
      // a blank line may end the list
      cur = null;
    }
  }
  return out;
}

function wholeRegex(word) {
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
  return new RegExp(`(^|[^a-z0-9_])${esc}($|[^a-z0-9_])`, 'i');
}

test('R11.1: SKILL.md begins with a front matter block that holds the fields name and description', () => {
  const text = readSkill();
  assert.ok(text.startsWith('---\n'), 'SKILL.md does not begin with a front matter block');
  const { fields } = frontMatter(text);
  for (const f of ['name', 'description']) {
    assert.ok(Object.hasOwn(fields, f) && fields[f].length > 0, `SKILL.md front matter is missing the field: ${f}`);
  }
});

test('R11.2: the front matter name is prove-in-lean', () => {
  const { fields } = frontMatter(readSkill());
  assert.equal(fields.name, 'prove-in-lean', 'SKILL.md front matter field name is not "prove-in-lean"');
});

test('R11.3: the description says to use the skill when asked to prove a property of a function of this project in Lean', () => {
  const { fields } = frontMatter(readSkill());
  const d = normal(fields.description ?? '');
  assert.ok(d.length > 0, 'SKILL.md front matter is missing the field: description');
  assert.ok(/\buse\b/.test(d), 'SKILL.md description does not say to use the skill');
  assert.ok(
    DESCRIPTION_PHRASES.some((p) => d.includes(p)),
    `SKILL.md description says none of: ${DESCRIPTION_PHRASES.join(' | ')}`,
  );
});

test('R11.4: the steps are a numbered list 1, 2, 3 ... and each line of a step is at most the ceiling long', () => {
  const list = steps(readSkill());
  assert.ok(list.length > 0, 'SKILL.md holds no numbered list of steps');
  list.forEach((s, i) => {
    assert.equal(s.number, i + 1, `SKILL.md step list is not numbered in order: found ${s.number} where ${i + 1} was expected`);
    for (const line of s.lines) {
      assert.ok(
        line.length <= MAX_STEP_LINE,
        `SKILL.md step ${s.number} has a line of ${line.length} characters, more than ${MAX_STEP_LINE}`,
      );
    }
  });
});

test('R11.5: the skill text holds no Banned_Word (the "names no person" part is checked by reading)', () => {
  const text = readSkill();
  for (const word of BANNED_WORDS) {
    assert.ok(!wholeRegex(word).test(text), `SKILL.md holds the banned word: ${word}`);
  }
});

for (const [id, { step, sets }] of Object.entries(STEP_PHRASES)) {
  test(`${id}: the skill gives the step: ${step}`, () => {
    const text = normal(readSkill());
    for (const alternatives of sets) {
      assert.ok(
        alternatives.some((a) => text.includes(a.toLowerCase())),
        `SKILL.md is missing the step (${id}): ${step}. None of these phrases is present: ${alternatives.join(' | ')}`,
      );
    }
  });
}

test('R13.9: the skill says a theorem is about the model and the differential test ties it to the code, and claims no model proves the real function', () => {
  const raw = readSkill();
  const text = normal(raw);
  for (const alternatives of MODEL_VS_CODE_SETS) {
    assert.ok(
      alternatives.some((a) => text.includes(a.toLowerCase())),
      `SKILL.md is missing the model-versus-code statement (R13.9). None of these phrases is present: ${alternatives.join(' | ')}`,
    );
  }
  // Sentences that are not negated and hold a forbidden phrasing.
  const sentences = raw
    .slice(frontMatter(raw).end)
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/);
  for (const s of sentences) {
    if (NEGATION.test(s)) continue;
    const low = s.toLowerCase();
    for (const bad of FORBIDDEN_CLAIMS) {
      assert.ok(!low.includes(bad), `SKILL.md has a sentence that claims a model proves the real function (R13.9): "${s}"`);
    }
  }
});

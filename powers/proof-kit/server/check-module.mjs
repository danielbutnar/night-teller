// Check_Module: the one rule set behind the lean_check tool and the proof:check command.
// Plain Node ESM. Imports only node: modules.
// This part holds the constants and the path rule (Requirement 5).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

/** Longest length, in characters, of each returned section (Requirement 8.3). */
export const OUTPUT_LIMIT = 2000;

/** Time one run of Lean may take, in milliseconds: 120 seconds (Requirement 7.5). */
export const RUN_TIMEOUT_MS = 120000;

/** First parts of module names that belong to Lean's own library (Requirement 6.8). */
export const LIBRARY_ROOTS = Object.freeze(['Lean', 'Init', 'Std']);

/**
 * Refused Words: whole Words, exact in case (Requirement 6.2, Glossary).
 * Two more kinds are handled by the text scanner: every Word that begins with
 * REFUSED_WORD_PREFIX, and REFUSED_EXIT_TEXT when the next character is not part of a Word.
 */
export const REFUSED_WORDS = Object.freeze([
  'IO',
  'System',
  'FS',
  'readFile',
  'Process',
  'unsafe',
  'extern',
  'implemented_by',
  'run_cmd',
  'run_elab',
  'run_meta',
  'initialize',
]);

/** Every Word that begins with this text is refused. */
export const REFUSED_WORD_PREFIX = 'include_';

/** Refused when the next character is not part of a Word. */
export const REFUSED_EXIT_TEXT = '#exit';

/**
 * Refused Texts: matched anywhere as substrings, ignoring letter case,
 * with a forward slash or a backslash taken as the slash of data/accounts.
 * One entry per text: the canonical text and its case-insensitive pattern.
 */
export const REFUSED_TEXTS = Object.freeze([
  Object.freeze({ text: 'keys.csv', pattern: /keys\.csv/i }),
  Object.freeze({ text: 'data/accounts', pattern: /data[/\\]accounts/i }),
]);

const RUNNER_FILE_NAME = 'run.lean';

function refuse(reason) {
  return { ok: false, reason };
}

// A Full_Path names a place with no reference to a current folder.
// Windows: a drive letter and a separator, or two separators. Elsewhere: one separator.
// Decided by the text alone, never by the current folder.
function isFullPath(candidate) {
  if (process.platform === 'win32') {
    return /^[A-Za-z]:[\\/]/.test(candidate) || /^[\\/]{2}/.test(candidate);
  }
  return candidate.startsWith('/');
}

function isDirectory(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Requirement 5. Judges the Resolved_Path. Reads no file contents, starts no program,
 * writes no file, and never uses the current folder for the rules.
 * Returns { ok: true, resolvedPath, projectTop } or { ok: false, reason }.
 */
export function classifyPath(candidate) {
  // 5.1
  if (typeof candidate !== 'string' || !isFullPath(candidate)) {
    return refuse('the path is not a full path');
  }
  // 5.2
  if (!candidate.toLowerCase().endsWith('.lean')) {
    return refuse('the file name does not end in .lean');
  }
  // 5.3
  let stat;
  try {
    stat = fs.statSync(candidate);
  } catch {
    return refuse('no such file exists');
  }
  if (stat.isDirectory()) {
    return refuse('no such file exists');
  }
  // 5.5: judge the Resolved_Path, not the Candidate.
  let resolvedPath;
  try {
    resolvedPath = fs.realpathSync(candidate);
  } catch {
    return refuse('no such file exists');
  }
  if (!resolvedPath.toLowerCase().endsWith('.lean')) {
    return refuse('the file name does not end in .lean');
  }

  // 5.4 and 5.6: look among the parts of the Resolved_Path only.
  const root = path.parse(resolvedPath).root;
  const parts = resolvedPath.slice(root.length).split(/[\\/]/).filter((s) => s.length > 0);
  const folderOf = (count) => path.join(root, ...parts.slice(0, count));

  let proofIndex = -1;
  // The file's own name is the last part and is not a folder; parts before it may be.
  for (let i = parts.length - 2; i >= 0; i -= 1) {
    if (parts[i] !== 'proof') continue;
    if (isDirectory(path.join(folderOf(i), '.kiro'))) {
      proofIndex = i;
      break;
    }
  }
  if (proofIndex < 0) {
    return refuse('the file is not in the proof folder of a project');
  }
  const projectTop = folderOf(proofIndex);

  // 5.7: the Runner_File sits directly in the Proof_Folder; the name is compared ignoring case.
  if (
    parts.length === proofIndex + 2 &&
    parts[parts.length - 1].toLowerCase() === RUNNER_FILE_NAME
  ) {
    return refuse(
      'Run.lean is the runner of a differential test and is never checked by this tool',
    );
  }

  // 5.8: any other file in the Proof_Folder, at any depth, is accepted as far as this goes.
  return { ok: true, resolvedPath, projectTop };
}

// ---------------------------------------------------------------------------
// Requirement 6: the text scan. Pure: reads no file and writes nothing.
// ---------------------------------------------------------------------------

const WORD_PATTERN = /[A-Za-z0-9_]+/g;
const IMPORT_LINE = /^\s*import(?![A-Za-z0-9_])/;
const EXIT_PATTERN = /#exit(?![A-Za-z0-9_])/g;

function splitLines(text) {
  return String(text).split('\n');
}

function isRefusedWord(word) {
  return REFUSED_WORDS.includes(word) || word.startsWith(REFUSED_WORD_PREFIX);
}

// Every Refused_Text hit, as the file spells it, with 1-based line and column.
function textHits(lines) {
  const hits = [];
  lines.forEach((lineText, i) => {
    for (const entry of REFUSED_TEXTS) {
      const re = new RegExp(entry.pattern.source, 'gi');
      let m;
      while ((m = re.exec(lineText)) !== null) {
        hits.push({ text: m[0], line: i + 1, column: m.index + 1 });
        if (m[0].length === 0) re.lastIndex += 1;
      }
    }
  });
  return hits;
}

/**
 * Requirement 6.2 to 6.10, 6.16. Reads the whole text, comments and strings included.
 * Returns the first cause by line, then column, or null:
 *   { kind: 'word',   word,   line, column }
 *   { kind: 'text',   text,   line, column }   (text as the file spells it)
 *   { kind: 'import', module, line, column }
 *   { kind: 'import-block-comment', reason, line, column }   (Requirement 6.17)
 */
export function scanText(text) {
  const lines = splitLines(text);
  const causes = [];

  lines.forEach((lineText, i) => {
    const line = i + 1;

    let m;
    const words = new RegExp(WORD_PATTERN.source, 'g');
    while ((m = words.exec(lineText)) !== null) {
      if (isRefusedWord(m[0])) {
        causes.push({ kind: 'word', word: m[0], line, column: m.index + 1 });
      }
    }

    const exits = new RegExp(EXIT_PATTERN.source, 'g');
    while ((m = exits.exec(lineText)) !== null) {
      causes.push({ kind: 'word', word: REFUSED_EXIT_TEXT, line, column: m.index + 1 });
    }

    const imp = IMPORT_LINE.exec(lineText);
    if (imp) {
      // Requirement 6.7: strip `--` and the rest of the line before reading module names.
      // Requirement 6.17: a `/-` that stands before any `--` is a block comment on an import
      // line; the line is refused and no module name is read from it.
      const dashAt = lineText.indexOf('--');
      const blockAt = lineText.indexOf('/-');
      if (blockAt >= 0 && (dashAt < 0 || blockAt < dashAt)) {
        causes.push({
          kind: 'import-block-comment',
          reason: 'a block comment on an import line is not read as module names',
          line,
          column: blockAt + 1,
        });
      } else {
        const readable = dashAt >= 0 ? lineText.slice(0, dashAt) : lineText;
        const names = /\S+/g;
        names.lastIndex = imp[0].length;
        while ((m = names.exec(readable)) !== null) {
          const root = m[0].split('.')[0];
          if (!LIBRARY_ROOTS.includes(root)) {
            causes.push({ kind: 'import', module: m[0], line, column: m.index + 1 });
          }
        }
      }
    }
  });

  for (const hit of textHits(lines)) {
    causes.push({ kind: 'text', text: hit.text, line: hit.line, column: hit.column });
  }

  if (causes.length === 0) return null;
  causes.sort((x, y) => x.line - y.line || x.column - y.column);
  return causes[0];
}

/**
 * Requirement 16.4. The Refused_Texts hits only, by the case and slash rule:
 * each as { text, line }, the text as spelled in the input and the 1-based line number.
 */
export function findRefusedText(text) {
  return textHits(splitLines(text)).map(({ text: spelled, line }) => ({ text: spelled, line }));
}

// ---------------------------------------------------------------------------
// Requirement 8: sectioning of Lean's output. Pure: reads no file, starts no process.
// ---------------------------------------------------------------------------

/** The Lean_Own_Axioms (Glossary). */
export const LEAN_OWN_AXIOMS = Object.freeze(['propext', 'Quot.sound', 'Classical.choice']);

/** The label of each returned section (Requirement 8.5). */
export const SECTION_LABELS = Object.freeze({
  errorLines: 'Error lines',
  axiomLines: 'Axiom lines',
  evalOutput: 'Eval output',
});

const ERROR_LINE = /:\s*error:/;
const BARE_ERROR = /^\s*error:/;
// A diagnostic line: the file's path, a line number, a column number, then error: or warning:.
const DIAGNOSTIC_LINE = /^\S.*?:\d+:\d+:\s*(error|warning):/;
const SORRY_WARNING = /:\s*warning:.*sorry/i;
const AXIOMS_HEADER = /depends on axioms:/;
const NO_AXIOMS_LINE = /does not depend on any axioms/;
const AXIOMS_HEADER_PARTS = /^\s*'?([^'\s]+)'?\s+depends on axioms:\s*(.*)$/;

/** Splits a list text such as "[propext, Classical.choice]" into names. */
function axiomNamesIn(text) {
  return String(text)
    .replace(/[[\]]/g, ' ')
    .split(/[,\s]+/)
    .filter((s) => s.length > 0);
}

/**
 * Requirement 8.3. Cuts a section's text to OUTPUT_LIMIT. A section that is not longer
 * than the limit is returned whole. A longer one is the kept prefix plus the trailer
 * `… [cut, N characters left out]`, where original.length === kept.length + N and the
 * kept prefix plus the trailer is not longer than OUTPUT_LIMIT.
 */
export function cutSection(text) {
  const whole = String(text);
  if (whole.length <= OUTPUT_LIMIT) return whole;
  const trailerFor = (n) => `\u2026 [cut, ${n} characters left out]`;
  let kept = OUTPUT_LIMIT;
  for (;;) {
    const trailer = trailerFor(whole.length - kept);
    if (kept + trailer.length <= OUTPUT_LIMIT) {
      return whole.slice(0, kept) + trailer;
    }
    kept = OUTPUT_LIMIT - trailer.length;
  }
}

/**
 * Requirements 8.1, 8.2, 8.3, 8.5 and the design's line classification.
 * Takes Lean's standard output only (never its standard error).
 * Returns:
 *   errorLines, axiomLines, evalOutput  the three sections, each cut and 'none' when empty;
 *   labelled                            the same, each under its own label;
 *   facts                               what the verdict reads, from the whole output (uncut):
 *     errorLineList  every Error_Line
 *     sorryLines     every sorry warning line, and every axioms line that names sorryAx
 *     axiomEntries   one { name, axioms, line } per `#print axioms` header
 */
export function sectionOutput(stdout) {
  const errorList = [];
  const axiomList = [];
  const evalList = [];
  const sorryLines = [];
  const axiomEntries = [];
  // Lines that the verdict must still see as errors or sorry warnings although the display
  // rule put them elsewhere (fail closed): the verdict rests on the five conditions.
  const extraErrors = [];
  const extraSorry = [];

  let block = null; // the axioms entry that indented lines still belong to
  let cur = null; // the open diagnostic: { target: 'error' | 'sorry' | 'drop', lines }

  const flush = () => {
    if (cur === null) return;
    while (cur.lines.length > 0 && cur.lines[cur.lines.length - 1].trim().length === 0) {
      cur.lines.pop();
    }
    if (cur.target === 'error') errorList.push(...cur.lines);
    else if (cur.target === 'sorry') sorryLines.push(...cur.lines);
    cur = null;
  };

  const text = String(stdout);
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');

    if (DIAGNOSTIC_LINE.test(line)) {
      flush();
      block = null;
      const dm = DIAGNOSTIC_LINE.exec(line);
      let target = 'drop';
      if (dm[1] === 'error') target = 'error';
      else if (SORRY_WARNING.test(line)) target = 'sorry';
      cur = { target, lines: [line] };
      continue;
    }

    if (AXIOMS_HEADER.test(line)) {
      flush();
      const parts = AXIOMS_HEADER_PARTS.exec(line);
      block = {
        name: parts ? parts[1] : '',
        axioms: parts ? axiomNamesIn(parts[2]) : [],
        line,
      };
      axiomEntries.push(block);
      axiomList.push(line);
      continue;
    }
    if (NO_AXIOMS_LINE.test(line)) {
      flush();
      block = null;
      const m = /^\s*'?([^'\s]+)'?\s+does not depend/.exec(line);
      axiomEntries.push({ name: m ? m[1] : '', axioms: [], line });
      axiomList.push(line);
      continue;
    }

    if (line.trim().length === 0) {
      block = null;
      if (cur !== null) cur.lines.push(line); // a blank inside a diagnostic belongs to it
      continue;
    }

    if (block !== null && /^\s/.test(line)) {
      axiomList.push(line);
      block.axioms.push(...axiomNamesIn(line));
      continue;
    }
    block = null;

    if (cur !== null) {
      cur.lines.push(line); // a continuation line of the open diagnostic
      if (cur.target !== 'error' && (ERROR_LINE.test(line) || BARE_ERROR.test(line))) {
        extraErrors.push(line);
      }
      if (cur.target !== 'sorry' && SORRY_WARNING.test(line)) extraSorry.push(line);
    } else {
      evalList.push(line);
      if (ERROR_LINE.test(line) || BARE_ERROR.test(line)) extraErrors.push(line);
      if (SORRY_WARNING.test(line)) extraSorry.push(line);
    }
  }
  flush();
  sorryLines.push(...extraSorry);

  for (const entry of axiomEntries) {
    if (entry.axioms.includes('sorryAx')) sorryLines.push(entry.line);
  }

  const section = (lines) => (lines.length === 0 ? 'none' : cutSection(lines.join('\n')));
  const errorLines = section(errorList);
  const axiomLines = section(axiomList);
  const evalOutput = section(evalList);

  return {
    errorLines,
    axiomLines,
    evalOutput,
    labelled: {
      errorLines: `${SECTION_LABELS.errorLines}:\n${errorLines}`,
      axiomLines: `${SECTION_LABELS.axiomLines}:\n${axiomLines}`,
      evalOutput: `${SECTION_LABELS.evalOutput}:\n${evalOutput}`,
    },
    facts: { errorLineList: [...errorList, ...extraErrors], sorryLines, axiomEntries },
  };
}

// ---------------------------------------------------------------------------
// Requirement 9: readers of the file's own text. Every line is read, comments and
// strings included, so that a text cannot hide a declaration from the reading.
// ---------------------------------------------------------------------------

const DECLARATION_PREFIX =
  '(?:(?:@\\[[^\\]]*\\]|(?:private|protected|scoped|noncomputable)(?![A-Za-z0-9_]))\\s*)*';
const AXIOM_LINE = new RegExp(`^\\s*${DECLARATION_PREFIX}axiom(?![A-Za-z0-9_])\\s*([^\\s:({\\[]*)`);
const THEOREM_LINE = new RegExp(
  `^\\s*${DECLARATION_PREFIX}theorem(?![A-Za-z0-9_])\\s*([^\\s:({\\[]*)`,
);
const NAMESPACE_LINE = /^\s*namespace(?![A-Za-z0-9_])\s+(\S+)/;
const SECTION_LINE = /^\s*section(?![A-Za-z0-9_])(?:\s+(\S+))?/;
const END_LINE = /^\s*end(?![A-Za-z0-9_])(?:\s+(\S+))?/;

/**
 * Declared_Axioms: every line that, after white space, modifiers (`private`, `protected`,
 * `scoped`, `noncomputable`) and attributes (`@[...]`), begins with the Word `axiom`.
 * Returns [{ line, name, text }] with 1-based line numbers.
 */
export function readDeclaredAxioms(text) {
  const found = [];
  splitLines(text).forEach((lineText, i) => {
    const m = AXIOM_LINE.exec(lineText.replace(/\r$/, ''));
    if (m) found.push({ line: i + 1, name: m[1], text: lineText.replace(/\r$/, '').trim() });
  });
  return found;
}

/**
 * Theorem_Names: the name of each declaration opened with the keyword `theorem`,
 * with the namespaces that enclose it. Returns [{ name, line }], 1-based lines.
 * A name that starts with `_root_.` leaves the enclosing namespaces out.
 */
export function readTheoremNames(text) {
  const found = [];
  const stack = []; // { kind: 'namespace' | 'section', label, prefix }
  splitLines(text).forEach((raw, i) => {
    const lineText = raw.replace(/\r$/, '');
    const ns = NAMESPACE_LINE.exec(lineText);
    if (ns) {
      stack.push({ kind: 'namespace', label: ns[1], prefix: ns[1] });
      return;
    }
    const sec = SECTION_LINE.exec(lineText);
    if (sec) {
      stack.push({ kind: 'section', label: sec[1] ?? '', prefix: '' });
      return;
    }
    const end = END_LINE.exec(lineText);
    if (end) {
      stack.pop();
      return;
    }
    const th = THEOREM_LINE.exec(lineText);
    if (th && th[1].length > 0) {
      const own = th[1];
      let name;
      if (own.startsWith('_root_.')) {
        name = own.slice('_root_.'.length);
      } else {
        const prefixes = stack.map((e) => e.prefix).filter((p) => p.length > 0);
        name = [...prefixes, own].join('.');
      }
      found.push({ name, line: i + 1 });
    }
  });
  return found;
}

/**
 * Builds the five conditions and their evidence from the file's text and the sectioned
 * output (Requirement 9.2, 9.3). The result is the `facts` argument of decideVerdict.
 */
export function deriveFacts(text, sectioned) {
  const declared = readDeclaredAxioms(text);
  const theorems = readTheoremNames(text);
  const { errorLineList, sorryLines, axiomEntries } = sectioned.facts;

  const foreign = [];
  for (const entry of axiomEntries) {
    const bad = entry.axioms.filter((n) => n !== 'sorryAx' && !LEAN_OWN_AXIOMS.includes(n));
    if (bad.length > 0) foreign.push(`${entry.line} [not a Lean axiom: ${bad.join(', ')}]`);
  }

  const printed = new Set(axiomEntries.map((entry) => entry.name));
  const missingTheorems = theorems.filter((t) => !printed.has(t.name)).map((t) => t.name);

  return {
    a: errorLineList.length === 0,
    b: sorryLines.length === 0,
    c: declared.length === 0,
    d: foreign.length === 0,
    e: missingTheorems.length === 0,
    missingTheorems,
    evidence: {
      a: errorLineList,
      b: sorryLines,
      c: declared.map((d) => `line ${d.line}: ${d.text}`),
      d: foreign,
      e: missingTheorems,
    },
  };
}

// ---------------------------------------------------------------------------
// Requirement 9: the verdict. Pure: reads no file, starts no process.
// ---------------------------------------------------------------------------

/** The statement that goes with every verdict (Requirement 9.9). */
export const VERDICT_COVERAGE =
  'This verdict covers the file as it was read at this call. It says nothing about what the theorems mean.';

/** The text of the incomplete verdict's warning (Requirement 9.5). */
export const INCOMPLETE_NOTE =
  'An axiom can come in through an imported file, and only a `#print axioms` line shows it.';

function withEvidence(message, lines) {
  if (!Array.isArray(lines) || lines.length === 0) return message;
  const more = lines.length > 1 ? ` (and ${lines.length - 1} more)` : '';
  return `${message}: ${lines[0]}${more}`;
}

/**
 * Requirements 7.5, 9.1 to 9.6, 9.13, 9.14.
 * facts   = { a, b, c, d, e, missingTheorems?, evidence?: { a, b, c, d, e } }
 *           the five conditions (true means the condition holds) and the lines that show a failure.
 * runEnd  = { code, timedOut }. `timedOut` is set by the timer that ended the run and is the
 *           only thing that says the timeout ended it; no signal name is read here.
 * Returns { verdict, reasons, missingTheorems, coverage }.
 */
export function decideVerdict(facts, runEnd) {
  const timedOut = runEnd?.timedOut === true;
  const code = runEnd?.code;
  const abnormal = timedOut || code !== 0;
  const evidence = facts.evidence ?? {};
  const missing = Array.isArray(facts.missingTheorems) ? facts.missingTheorems : [];

  const reasons = [];
  if (!facts.a) reasons.push(withEvidence('(a) Lean printed an error', evidence.a));
  if (!facts.b) reasons.push(withEvidence('(b) the file uses sorry', evidence.b));
  if (!facts.c) reasons.push(withEvidence('(c) the file declares an axiom', evidence.c));
  if (!facts.d) {
    reasons.push(withEvidence('(d) a theorem rests on an axiom that is not one of Lean\'s own', evidence.d));
  }

  if (timedOut) {
    reasons.push(`Lean did not finish in ${RUN_TIMEOUT_MS / 1000} seconds`);
    if (facts.a) reasons.push('(f) Lean was killed by the timeout and printed no error line');
  } else if (code !== 0 && facts.a) {
    reasons.push(`(f) Lean exited with code ${code} and printed no error line`);
  }

  const failedAtoD = !(facts.a && facts.b && facts.c && facts.d);

  if (failedAtoD || abnormal) {
    if (!facts.e) {
      reasons.push(
        missing.length > 0
          ? `(e) no #print axioms line for: ${missing.join(', ')}`
          : '(e) not every theorem has its own #print axioms line',
      );
    }
    return { verdict: 'does not check', reasons, missingTheorems: missing, coverage: VERDICT_COVERAGE };
  }

  if (!facts.e) {
    return {
      verdict: 'incomplete',
      reasons: [
        missing.length > 0
          ? `(e) no #print axioms line for: ${missing.join(', ')}`
          : '(e) not every theorem has its own #print axioms line',
        INCOMPLETE_NOTE,
      ],
      missingTheorems: missing,
      coverage: VERDICT_COVERAGE,
    };
  }

  return { verdict: 'checks', reasons: [], missingTheorems: [], coverage: VERDICT_COVERAGE };
}

// ---------------------------------------------------------------------------
// Requirement 7: find Lean and run it. No file is written and no network is opened.
// ---------------------------------------------------------------------------

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

/**
 * Requirement 7.2 to 7.4, 7.7. Reads only its arguments: the caller gives the environment,
 * the platform and the home folder, and nothing is held from one call to the next.
 * Returns { path, searched }: `path` is the program found, or null; `searched` names the
 * places looked at (only the LEAN_BIN value when LEAN_BIN is set and not empty).
 */
export function findLeanProgram(env, platform, homedir) {
  const names = platform === 'win32' ? path.win32 : path.posix;
  const fileName = platform === 'win32' ? 'lean.exe' : 'lean';
  const source = env ?? {};

  const leanBin = source.LEAN_BIN;
  if (typeof leanBin === 'string' && leanBin.length > 0) {
    return {
      path: isFile(leanBin) ? leanBin : null,
      searched: [`LEAN_BIN: ${leanBin}`],
    };
  }

  // The PATH variable is called Path on some Windows set-ups.
  const pathKey = Object.keys(source).find((k) => k.toUpperCase() === 'PATH');
  const pathText = pathKey === undefined ? '' : String(source[pathKey] ?? '');
  const folders = pathText.split(names.delimiter).filter((s) => s.length > 0);
  for (const folder of folders) {
    const candidate = names.join(folder, fileName);
    if (isFile(candidate)) {
      return { path: candidate, searched: [] };
    }
  }

  const elan = names.join(String(homedir ?? ''), '.elan', 'bin', fileName);
  const searched = [
    'LEAN_BIN (not set or empty)',
    `${fileName} on the PATH`,
    `${elan} (elan's own place)`,
  ];
  return { path: isFile(elan) ? elan : null, searched };
}

/**
 * Requirements 7.1, 7.5, 7.6, 7.8. Starts the program with an argument array and no shell,
 * with `cwd` as the working folder. Ends the run with child.kill() at the timeout; the timer
 * that kills sets `timedOut`, and no signal name is read.
 * Returns { stdout, code, timedOut }, or { startFailure } when the program could not start.
 */
export function runLean(leanBin, filePath, cwd, timeoutMs = RUN_TIMEOUT_MS) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(leanBin, [filePath], {
        cwd,
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
    } catch (err) {
      resolve({ startFailure: String(err?.message ?? err) });
      return;
    }

    const chunks = [];
    let timedOut = false;
    let settled = false;
    let timer = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer !== null) clearTimeout(timer);
      resolve(result);
    };

    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.on('error', (err) => {
      finish({ startFailure: String(err?.message ?? err) });
    });
    child.on('close', (code) => {
      finish({ stdout: Buffer.concat(chunks).toString('utf8'), code, timedOut });
    });

    timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
  });
}

function refusalReason(cause) {
  switch (cause.kind) {
    case 'word':
      return `the file holds the refused word ${cause.word} at line ${cause.line}`;
    case 'text':
      return `the file holds the refused text ${cause.text} at line ${cause.line}`;
    case 'import':
      return `the file imports ${cause.module}, which is not part of Lean's own library, at line ${cause.line}`;
    default:
      return `${cause.reason}, at line ${cause.line}`;
  }
}

/**
 * Requirements 5 to 9. The one call behind the tool and the command.
 * Returns { kind: 'refused', reason }
 *       | { kind: 'no-lean', reason, searched }
 *       | { kind: 'verdict', verdict, reasons, sections }.
 * `timeoutMs` is for the tests only. `leanBin`, `env`, `platform` and `homedir` default to the
 * real ones, read at each call.
 */
export async function checkPath(candidate, options = {}) {
  const { timeoutMs, leanBin, env, platform, homedir } = options;

  const classified = classifyPath(candidate);
  if (!classified.ok) return { kind: 'refused', reason: classified.reason };

  // The text is read once, and only after classifyPath accepted the path.
  let text;
  try {
    text = fs.readFileSync(classified.resolvedPath, 'utf8');
  } catch (err) {
    return { kind: 'refused', reason: `the file could not be read: ${err?.message ?? err}` };
  }

  const cause = scanText(text);
  if (cause !== null) return { kind: 'refused', reason: refusalReason(cause) };

  let program = leanBin;
  if (program === undefined || program === null) {
    const found = findLeanProgram(
      env ?? process.env,
      platform ?? process.platform,
      homedir ?? os.homedir(),
    );
    if (found.path === null) {
      return {
        kind: 'no-lean',
        reason: `no Lean was found; looked at: ${found.searched.join('; ')}`,
        searched: found.searched,
      };
    }
    program = found.path;
  }

  const run = await runLean(
    program,
    classified.resolvedPath,
    classified.projectTop,
    timeoutMs ?? RUN_TIMEOUT_MS,
  );

  if (run.startFailure !== undefined) {
    return {
      kind: 'verdict',
      verdict: 'does not check',
      reasons: [`Lean failed to run: ${run.startFailure}`],
      sections: { errorLines: 'none', axiomLines: 'none', evalOutput: 'none' },
    };
  }

  const sectioned = sectionOutput(run.stdout);
  const facts = deriveFacts(text, sectioned);
  const decided = decideVerdict(facts, { code: run.code, timedOut: run.timedOut });
  return {
    kind: 'verdict',
    verdict: decided.verdict,
    reasons: decided.reasons,
    sections: {
      errorLines: sectioned.errorLines,
      axiomLines: sectioned.axiomLines,
      evalOutput: sectioned.evalOutput,
    },
  };
}

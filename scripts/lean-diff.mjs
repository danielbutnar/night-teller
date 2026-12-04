// The differential test of the proved-rules spec (`npm run lean-diff`).
// Feature: proved-rules, Property 9: The model agrees with the real code on generated inputs.
// It runs the Lean model of steps 3 to 6 of computeAnswer (proof/answer-offering.lean, driven by
// proof/Run.lean) and the real computeAnswer on the same generated cases and compares the two.
// Cases are made up in memory. This script reads no account file, makes no network
// call, and changes nothing under src/. It writes the report docs/kiro/evidence/lean-diff.json
// and removes its scratch file (the Joined_File, under data/derived/) when it ends.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fc from 'fast-check';

// The files under src/ import each other with `.js` specifiers; the hook of scripts/ maps them to
// `.ts`. Under Vitest the bundler does that itself, so the hook is not loaded there.
if (!process.env.VITEST) await import('./ts-specifier-hook.mjs');
const { computeAnswer } = await import('../src/answer/answer.ts');
const { distanceKm } = await import('../src/distance/great-circle.ts');
const { findLeanProgram } = await import('../powers/proof-kit/server/check-module.mjs');

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, '..');

/** How many generated cases the run compares: at least 1000. */
export const CASE_COUNT = 1500;
/** The seed of the generator, so a run can be repeated. */
export const SEED = 20261126;
export const REPORT_PATH = join('docs', 'kiro', 'evidence', 'lean-diff.json');
const LEAN_TIMEOUT_MS = 600000;

// ---------------------------------------------------------------------------------------------
// The case shape: { offices: [{ cert, officeNumber, openFullService, dist }],
//                   rows: [{ cert, rowId }], reach }   (any number of rows for one cert)
// ---------------------------------------------------------------------------------------------

const officeArb = fc.record({
  cert: fc.integer({ min: 1, max: 8 }),
  officeNumber: fc.integer({ min: 1, max: 3 }),
  openFullService: fc.oneof(
    { weight: 4, arbitrary: fc.constant(true) },
    { weight: 1, arbitrary: fc.constant(false) },
  ),
  dist: fc.integer({ min: 0, max: 7 }),
});

// A case before its row ids are given: the certs of its rows only.
const baseArb = fc.record({
  reach: fc.integer({ min: 1, max: 6 }),
  offices: fc.array(officeArb, { maxLength: 10 }),
  rowCerts: fc.array(fc.integer({ min: 1, max: 8 }), { maxLength: 10 }),
});

// No candidate: every office is closed, whatever the rows are.
const noCandidatesArb = baseArb.map((b) => ({
  ...b,
  offices: b.offices.map((o) => ({ ...o, openFullService: false })),
}));

// Exactly n banks have a row and an open office within the reach; each has one to three rows.
const nCandidatesArb = (n) =>
  fc
    .record({
      reach: fc.integer({ min: 1, max: 6 }),
      certs: fc.uniqueArray(fc.integer({ min: 1, max: 9 }), { minLength: n, maxLength: n }),
      dists: fc.array(fc.integer({ min: 0, max: 6 }), { minLength: n, maxLength: n }),
      rowCounts: fc.array(fc.integer({ min: 1, max: 3 }), { minLength: n, maxLength: n }),
      extra: fc.array(officeArb, { maxLength: 3 }),
    })
    .map((b) => {
      const offices = b.certs.map((cert, i) => ({
        cert,
        officeNumber: 1,
        openFullService: true,
        dist: Math.min(b.dists[i], b.reach),
      }));
      // Extra offices are only closed ones or belong to a bank with no row, so the count holds.
      const extra = b.extra
        .filter((o) => !b.certs.includes(o.cert) || !o.openFullService)
        .map((o) => (b.certs.includes(o.cert) ? o : { ...o, cert: 20 + o.cert }));
      const rowCerts = b.certs.flatMap((cert, i) => Array(b.rowCounts[i]).fill(cert));
      return { reach: b.reach, offices: [...offices, ...extra], rowCerts };
    });

// An open office whose dist equals the reach, for a bank that has a row.
const distEqualsReachArb = baseArb.map((b) => ({
  ...b,
  offices: [...b.offices, { cert: 3, officeNumber: 1, openFullService: true, dist: b.reach }],
  rowCerts: [...b.rowCerts, 3],
}));

// A closed office nearer than an open one of the same bank.
const closedOfficeArb = baseArb.map((b) => ({
  ...b,
  offices: [
    ...b.offices,
    { cert: 1, officeNumber: 1, openFullService: false, dist: 0 },
    { cert: 1, officeNumber: 2, openFullService: true, dist: Math.min(3, b.reach) },
  ],
  rowCerts: [...b.rowCerts, 1],
}));

// Two open offices of one bank at the same dist, with different office numbers.
const twoOfficesArb = baseArb.map((b) => ({
  ...b,
  offices: [
    ...b.offices,
    { cert: 2, officeNumber: 2, openFullService: true, dist: Math.min(2, b.reach) },
    { cert: 2, officeNumber: 1, openFullService: true, dist: Math.min(2, b.reach) },
  ],
  rowCerts: [...b.rowCerts, 2, 2],
}));

/** The generator of one case, weighted toward the boundary cases, with an ordinary random tail. */
export const caseArbitrary = fc
  .oneof(
    { weight: 3, arbitrary: baseArb },
    { weight: 1, arbitrary: noCandidatesArb },
    { weight: 2, arbitrary: nCandidatesArb(5) },
    { weight: 2, arbitrary: nCandidatesArb(6) },
    { weight: 2, arbitrary: distEqualsReachArb },
    { weight: 1, arbitrary: closedOfficeArb },
    { weight: 1, arbitrary: twoOfficesArb },
  )
  .chain((b) =>
    fc
      .uniqueArray(fc.integer({ min: 1, max: 99 }), {
        minLength: b.rowCerts.length,
        maxLength: b.rowCerts.length,
      })
      .map((ids) => ({
        offices: b.offices,
        rows: b.rowCerts.map((cert, i) => ({ cert, rowId: ids[i] })),
        reach: b.reach,
      })),
  );

/** Which boundary cases a case belongs to, read from the case alone. */
export function boundaryTags(c) {
  const rowCerts = new Set(c.rows.map((r) => r.cert));
  let reachable = 0;
  for (const cert of rowCerts) {
    const near = c.offices.filter((o) => o.cert === cert && o.openFullService).map((o) => o.dist);
    if (near.length > 0 && Math.min(...near) <= c.reach) reachable += 1;
  }
  const perCert = new Map();
  for (const o of c.offices) perCert.set(o.cert, (perCert.get(o.cert) ?? 0) + 1);
  const rowsPerCert = new Map();
  for (const r of c.rows) rowsPerCert.set(r.cert, (rowsPerCert.get(r.cert) ?? 0) + 1);
  return {
    noCandidates: reachable === 0,
    exactlyFive: reachable === 5,
    exactlySix: reachable === 6,
    distEqualsReach: c.offices.some((o) => o.dist === c.reach),
    closedOffice: c.offices.some((o) => !o.openFullService),
    twoOfficesOneCert: [...perCert.values()].some((n) => n >= 2),
    severalRowsOneCert: [...rowsPerCert.values()].some((n) => n >= 2),
  };
}

// ---------------------------------------------------------------------------------------------
// Encoding for proof/Run.lean, answer parsing, comparison and the report
// ---------------------------------------------------------------------------------------------

/** One line of whole numbers, each list led by its length (see the header of proof/Run.lean). */
export function encodeCase(c) {
  const parts = [c.offices.length];
  for (const o of c.offices) parts.push(o.cert, o.officeNumber, o.openFullService ? 1 : 0, o.dist);
  parts.push(c.rows.length);
  for (const r of c.rows) parts.push(r.cert, r.rowId);
  parts.push(c.reach);
  return parts.join(' ');
}

/** The row ids of one answer line of Run.lean, or null when the line is not a list of whole numbers. */
export function parseLeanLine(line) {
  if (typeof line !== 'string') return null;
  const text = line.replace(/\r$/, '').trim();
  if (text === '') return [];
  const tokens = text.split(/\s+/);
  if (!tokens.every((t) => /^-?\d+$/.test(t))) return null;
  return tokens.map(Number);
}

/** True only when both lists of row ids are the same numbers in the same order. A null (a line that could not be read) never agrees. */
export function compareResults(leanRowIds, codeRowIds) {
  if (leanRowIds === null || leanRowIds === undefined) return false;
  if (!Array.isArray(codeRowIds) || leanRowIds.length !== codeRowIds.length) return false;
  return leanRowIds.every((id, i) => id === codeRowIds[i]);
}

/**
 * The report of a run, from its outcomes in order: { case, agree, lean, code } each.
 * The run stops at the first disagreement: outcomes after it are not counted.
 * Exactly the fields cases, agree, firstMismatch (null when none disagreed).
 */
export function buildReport(outcomes) {
  let cases = 0;
  let agree = 0;
  let firstMismatch = null;
  for (const o of outcomes) {
    cases += 1;
    if (o.agree) {
      agree += 1;
    } else {
      firstMismatch = { case: o.case, lean: o.lean ?? null, code: o.code ?? null };
      break;
    }
  }
  return { cases, agree, firstMismatch };
}

// ---------------------------------------------------------------------------------------------
// The translation of a case into what computeAnswer reads, and the translation check
// ---------------------------------------------------------------------------------------------

const POSTCODE = '89169';
const CENTRE = { lat: 36.17, lon: -115.14 };
/** One model step of dist is this many degrees of latitude (about 1.1 km), due north of the centre. */
const STEP_DEGREES = 0.01;
/** Two distances that the model keeps apart must differ by more than this many km. */
const MIN_SEPARATION_KM = 1e-6;

/** A translation fault: the translation broke the model's order. It is not a mismatch. */
export class TranslationFault extends Error {
  constructor(message) {
    super(message);
    this.name = 'TranslationFault';
  }
}

function officePosition(dist) {
  return { lat: CENTRE.lat + dist * STEP_DEGREES, lon: CENTRE.lon };
}

/** The offices, rows, join result, gazetteer, centre and reach in km that computeAnswer needs for steps 3 to 6. */
export function caseToFixtures(c) {
  const offices = c.offices.map((o) => ({
    cert: o.cert,
    officeNumber: o.officeNumber,
    ...officePosition(o.dist),
    address: { street: '', city: '', zip: '' },
    openFullService: o.openFullService,
  }));
  const rows = c.rows.map((r) => ({
    row: r.rowId,
    bankNameOnPage: '',
    legalNameOnPage: '',
    accountName: '',
    pageAddress: '',
    monthlyFee: '',
    feeWaivedHow: '',
    openingDeposit: '',
    overdraftRule: '',
    pageSaysMeetsStandards: '',
    whoMayOpenOnPage: '',
    dateRead: '',
  }));
  const joinResults = new Map(
    c.rows.map((r) => [r.rowId, { outcome: 'tied', institution: { cert: r.cert }, addressMissing: false }]),
  );
  // The reach: where an office stands at the reach, it is the value distanceKm gives for that office.
  const atReach = offices.find((_, i) => c.offices[i].dist === c.reach);
  const reachKm = atReach !== undefined ? distanceKm(CENTRE, atReach) : distanceKm(CENTRE, officePosition(c.reach));
  return {
    postcode: POSTCODE,
    centre: CENTRE,
    reachKm,
    gazetteer: { centres: new Map([[POSTCODE, CENTRE]]), leftOut: 0 },
    joinResults,
    offices,
    rows,
  };
}

function sameOrder(modelDelta, kmDelta) {
  return Math.sign(modelDelta) === Math.sign(kmDelta);
}

/**
 * Asserts that the distances of the translated offices, and the reach, keep the model's order:
 * smaller dist gives strictly smaller km, equal dist gives equal km, and unequal values stand
 * apart by more than MIN_SEPARATION_KM so the source's rounding allowance cannot change a comparison.
 * Raises a TranslationFault when it fails. `distance` is distanceKm unless a test gives another.
 */
export function translationCheck(c, fx, distance = distanceKm) {
  const km = fx.offices.map((o) => distance(fx.centre, o));
  const fail = (what) => {
    throw new TranslationFault(`translation fault: ${what}; case ${JSON.stringify(c)}`);
  };
  const compare = (modelA, kmA, modelB, kmB, what) => {
    if (!sameOrder(modelA - modelB, kmA - kmB)) fail(what);
    if (modelA !== modelB && !(Math.abs(kmA - kmB) > MIN_SEPARATION_KM)) fail(`${what}, too close`);
  };
  for (let i = 0; i < c.offices.length; i += 1) {
    for (let j = i + 1; j < c.offices.length; j += 1) {
      compare(c.offices[i].dist, km[i], c.offices[j].dist, km[j], `offices ${i} and ${j} are out of order`);
    }
    compare(c.offices[i].dist, km[i], c.reach, fx.reachKm, `office ${i} and the reach are out of order`);
  }
}

/** The row ids that computeAnswer lists for the translated case, in order. */
export function codeRowIds(fx) {
  const answer = computeAnswer(
    fx.postcode,
    fx.reachKm,
    fx.gazetteer,
    fx.joinResults,
    fx.offices,
    fx.rows,
    { registerReadAt: '', officesReadAt: '', gazetteerReadAt: '' },
    { offices: 0, gazetteerRows: 0 },
  );
  if (answer.kind === 'listed') return answer.listed.map((l) => l.row);
  if (answer.kind === 'none-nearby') return [];
  throw new Error(`computeAnswer gave ${answer.kind} for a case that should be answerable`);
}

// ---------------------------------------------------------------------------------------------
// The comparison, the Lean run and the main loop
// ---------------------------------------------------------------------------------------------

/**
 * Compares each case with its Lean answer line (null for a case Lean gave no line for).
 * For each case the translation check runs first. A translation fault stops the run: it is returned
 * apart, and the case is not in the outcomes. A disagreement stops the run too.
 * Returns { outcomes } or { outcomes, fault }.
 */
export function compareAll(cases, leanLines) {
  const outcomes = [];
  for (let i = 0; i < cases.length; i += 1) {
    const c = cases[i];
    const fx = caseToFixtures(c);
    try {
      translationCheck(c, fx);
    } catch (error) {
      if (error instanceof TranslationFault) return { outcomes, fault: { case: c, message: error.message } };
      throw error;
    }
    const lean = parseLeanLine(leanLines[i]);
    const code = codeRowIds(fx);
    const agree = compareResults(lean, code);
    outcomes.push({ case: c, agree, lean, code });
    if (!agree) break;
  }
  return { outcomes };
}

/** The path of a fresh Joined_File, under data/derived/ of the project. */
export function joinedFilePath(root = ROOT) {
  return join(root, 'data', 'derived', `lean-diff-${randomUUID()}.lean`);
}

/** The model file's text and the runner file's text, one after the other. */
export function joinedText(root = ROOT) {
  const model = readFileSync(join(root, 'proof', 'answer-offering.lean'), 'utf8');
  const runner = readFileSync(join(root, 'proof', 'Run.lean'), 'utf8');
  return `${model}\n${runner}`;
}

function runLeanOnFile(leanBin, file, input) {
  return new Promise((resolvePromise) => {
    let child;
    try {
      child = spawn(leanBin, ['--run', file], {
        cwd: ROOT,
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (error) {
      resolvePromise({ startFailure: String(error?.message ?? error) });
      return;
    }
    const out = [];
    const err = [];
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, LEAN_TIMEOUT_MS);
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => err.push(d));
    child.stdin.on('error', () => {});
    child.on('error', (error) => {
      clearTimeout(timer);
      resolvePromise({ startFailure: String(error?.message ?? error) });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolvePromise({
        stdout: Buffer.concat(out).toString('utf8'),
        stderr: Buffer.concat(err).toString('utf8'),
        code,
        timedOut,
      });
    });
    child.stdin.end(input);
  });
}

/**
 * The answer lines of a Lean run, one per case, or null for each when the run failed. The model
 * file's own output (its checks, printed while the file is read) comes first: only the last
 * `count` lines are answers.
 */
export function answerLines(run, count) {
  if (run.startFailure !== undefined || run.timedOut || run.code !== 0) return Array(count).fill(null);
  const lines = run.stdout.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  if (lines.length < count) return Array(count).fill(null);
  return lines.slice(lines.length - count);
}

async function main() {
  const found = findLeanProgram(process.env, process.platform, os.homedir());
  if (found.path === null) {
    console.log(`lean-diff not run: Lean was not found (${found.searched.join('; ')})`);
    process.exit(2);
  }
  const cases = fc.sample(caseArbitrary, { numRuns: CASE_COUNT, seed: SEED });
  const input = `${cases.map(encodeCase).join('\n')}\n`;
  const joined = joinedFilePath();
  let run;
  try {
    mkdirSync(dirname(joined), { recursive: true });
    writeFileSync(joined, joinedText(), 'utf8');
    run = await runLeanOnFile(found.path, joined, input);
  } finally {
    rmSync(joined, { force: true });
  }
  const lines = answerLines(run, cases.length);
  const result = compareAll(cases, lines);
  if (result.fault !== undefined) {
    console.log(`lean-diff stopped on a translation fault (not a mismatch): ${result.fault.message}`);
    process.exit(3);
  }
  const report = buildReport(result.outcomes);
  mkdirSync(dirname(join(ROOT, REPORT_PATH)), { recursive: true });
  writeFileSync(join(ROOT, REPORT_PATH), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(report));
  if (lines.every((l) => l === null)) {
    console.log(`Lean gave no answer lines (code ${run.code}, ${run.startFailure ?? run.stderr ?? ''})`.slice(0, 600));
  }
  process.exit(report.firstMismatch === null ? 0 : 1);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await main();
}

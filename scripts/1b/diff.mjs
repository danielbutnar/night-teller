// Experiment 1b's differential test (docs/kiro/experiments/1b-plan.md, "The differential test").
// It runs the Lean model proof/closed-branches.lean, driven by the runner scripts/1b/Run.lean, and
// each arm's staged code, through one adapter for each arm, on the same generated cases, and
// compares the answers. Run with: node scripts/1b/diff.mjs (Lean is the program named in LEAN_BIN).
// Cases in the model's "not stated" areas are excluded and counted, never compared.
// It reads no account file and makes no network call. It writes docs/kiro/evidence/1b-diff.json
// and removes its scratch file (the joined Lean text, under data/derived/) when it ends.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import fc from 'fast-check';

await import('../ts-specifier-hook.mjs');
const { effdateOf } = await import('./translate.mjs');
const adapterA = await import('./adapter-a.mjs');
const adapterB = await import('./adapter-b.mjs');

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MODEL_FILE = join(ROOT, 'proof', 'closed-branches.lean');
const RUNNER_FILE = join(ROOT, 'scripts', '1b', 'Run.lean');
const JOINED_FILE = join(ROOT, 'data', 'derived', '1b-diff-joined.lean');
const REPORT_FILE = join(ROOT, 'docs', 'kiro', 'evidence', '1b-diff.json');

/** The fixed seed of the generator. */
export const SEED = 20261127;
/** How many cases are generated; the excluded ones are taken from these. */
export const GENERATED = 7500;
/** The least number of compared cases the plan asks for. */
const MIN_COMPARED = 1000;

const CLOSING = 721;
// An opening event. The two sources name no opening code; 711 is the register's code for a branch
// opening as this test takes it. It is used only to build reopenings, which are excluded.
const OPENING = 711;
const LEAN_TIMEOUT_MS = 600000;

/**
 * The figures of the earlier runs, as those runs printed them: the run of 2500 generated inputs,
 * and the first run of 7500, whose arm A comparison set arm A's one count before its first counted
 * year beside the model's per-year entries.
 */
const EARLIER_RUNS = [
  { seed: SEED, generated: 2500, A: { cases: 414, excluded: 2086, agree: 302 }, B: { cases: 414, excluded: 2086, agree: 414 } },
  { seed: SEED, generated: 7500, A: { cases: 1245, excluded: 6255, agree: 887 }, B: { cases: 1245, excluded: 6255, agree: 1245 } },
];

// ---------------------------------------------------------------------------------------------
// Generators. A case: { banks: [cert], reach, events: [{ id, bank, dist, code, y, m, d }] }.
// A site number always has one bank and one dist within a case.
// ---------------------------------------------------------------------------------------------

const dateArb = fc.record({
  y: fc.integer({ min: 1995, max: 2026 }),
  m: fc.integer({ min: 1, max: 12 }),
  d: fc.integer({ min: 1, max: 28 }),
});

const codeArb = fc.oneof(
  { weight: 6, arbitrary: fc.constant(CLOSING) },
  { weight: 2, arbitrary: fc.constant(OPENING) },
  { weight: 1, arbitrary: fc.constant(722) },
  { weight: 1, arbitrary: fc.constant(100) },
);

const banksArb = fc.oneof(
  { weight: 1, arbitrary: fc.constant([]) },
  { weight: 2, arbitrary: fc.integer({ min: 1, max: 4 }).map((b) => [b]) },
  { weight: 4, arbitrary: fc.subarray([1, 2, 3, 4], { minLength: 1 }) },
);

const distNear = (reach) =>
  fc.oneof(
    { weight: 3, arbitrary: fc.integer({ min: 0, max: 9 }) },
    { weight: 1, arbitrary: fc.constant(Math.max(0, reach - 1)) },
    { weight: 1, arbitrary: fc.constant(reach + 1) },
    { weight: 1, arbitrary: fc.constant(reach) },
  );

const siteArb = (reach) => fc.record({ bank: fc.integer({ min: 1, max: 4 }), dist: distNear(reach) });

const later = (date, days) => {
  const t = new Date(Date.UTC(date.y, date.m - 1, date.d) + days * 86400000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};

const ev = (id, site, code, date) => ({ id, bank: site.bank, dist: site.dist, code, ...date });

// Ordinary events over a small pool of sites.
const baseArb = fc.integer({ min: 1, max: 6 }).chain((reach) =>
  fc
    .record({
      banks: banksArb,
      sites: fc.array(siteArb(reach), { minLength: 1, maxLength: 6 }),
      raw: fc.array(fc.record({ k: fc.nat(), code: codeArb, date: dateArb }), { maxLength: 8 }),
    })
    .map(({ banks, sites, raw }) => ({
      banks,
      reach,
      sites,
      events: raw.map((r) => ev((r.k % sites.length) + 1, sites[r.k % sites.length], r.code, r.date)),
    })),
);

// Closings on the same day: at several branches, and sometimes twice at one branch.
const sameDayArb = baseArb.chain((b) =>
  fc
    .record({ date: dateArb, count: fc.integer({ min: 2, max: 4 }), twiceAtOne: fc.boolean() })
    .map(({ date, count, twiceAtOne }) => {
      const extra = [];
      for (let i = 0; i < count; i += 1) {
        const k = i % b.sites.length;
        extra.push(ev(k + 1, b.sites[k], CLOSING, date));
      }
      if (twiceAtOne) extra.push(ev(1, b.sites[0], CLOSING, date));
      return { ...b, events: [...b.events, ...extra] };
    }),
);

// Branches that reopen (a closing and a later opening), and branches both opened and closed
// (an opening before the closing).
const reopenArb = baseArb.chain((b) =>
  fc
    .record({ date: dateArb, gap: fc.integer({ min: 1, max: 900 }), reopen: fc.boolean(), k: fc.nat() })
    .map(({ date, gap, reopen, k }) => {
      const i = k % b.sites.length;
      const close = ev(i + 1, b.sites[i], CLOSING, date);
      const open = ev(i + 1, b.sites[i], OPENING, later(date, reopen ? gap : -gap));
      return { ...b, events: [...b.events, open, close] };
    }),
);

// The reach's edge: closings at a branch just inside, exactly at and just outside the reach.
const edgeArb = baseArb.chain((b) =>
  fc
    .record({ dates: fc.array(dateArb, { minLength: 3, maxLength: 3 }), atReach: fc.boolean(), bank: fc.integer({ min: 1, max: 4 }) })
    .map(({ dates, atReach, bank }) => {
      const n = b.sites.length;
      const inside = { bank, dist: Math.max(0, b.reach - 1) };
      const outside = { bank, dist: b.reach + 1 };
      const events = [ev(n + 1, inside, CLOSING, dates[0]), ev(n + 2, outside, CLOSING, dates[1])];
      if (atReach) events.push(ev(n + 3, { bank, dist: b.reach }, CLOSING, dates[2]));
      return { ...b, banks: b.banks.includes(bank) ? b.banks : [...b.banks, bank], events: [...b.events, ...events] };
    }),
);

export const caseArbitrary = fc
  .oneof(
    { weight: 3, arbitrary: baseArb },
    { weight: 3, arbitrary: sameDayArb },
    { weight: 3, arbitrary: reopenArb },
    { weight: 3, arbitrary: edgeArb },
  )
  .map(({ banks, reach, events }) => ({ banks, reach, events }));

// ---------------------------------------------------------------------------------------------
// The model's "not stated" areas: such a case is excluded and counted, never compared.
// ---------------------------------------------------------------------------------------------

const dateKey = (e) => e.y * 10000 + e.m * 100 + e.d;

/** The reasons a case stands in an area the model does not state; empty when it is compared. */
export function excludedBecause(c) {
  const reasons = [];
  if (c.events.some((e) => e.dist === c.reach)) reasons.push('distance exactly at the reach');
  const closings = c.events.filter((e) => e.code === CLOSING);
  const perSite = new Map();
  for (const e of closings) perSite.set(e.id, (perSite.get(e.id) ?? 0) + 1);
  if ([...perSite.values()].some((n) => n >= 2)) reasons.push('merged or repeated closings at one branch');
  const reopens = closings.some((cl) =>
    c.events.some((o) => o.code === OPENING && o.id === cl.id && dateKey(o) >= dateKey(cl)),
  );
  if (reopens) reasons.push('a later reopening');
  return reasons;
}

// ---------------------------------------------------------------------------------------------
// The model's run
// ---------------------------------------------------------------------------------------------

/** One line of whole numbers, in the layout of the header of scripts/1b/Run.lean. */
export function encodeCase(c) {
  const parts = [c.banks.length, ...c.banks, c.reach, c.events.length];
  for (const e of c.events) parts.push(e.id, e.bank, e.dist, e.code, e.y, e.m, e.d);
  return parts.join(' ');
}

const words = (s) => s.trim().split(/\s+/).filter((w) => w !== '');

/** The model's answer from one runner line, or null when the line is not an answer. */
export function parseModelLine(line) {
  if (typeof line !== 'string') return null;
  const parts = line.replace(/\r$/, '').split('|');
  if (parts.length !== 3 || !/^\d+$/.test(parts[1].trim())) return null;
  return { struck: words(parts[0]), count: Number(parts[1].trim()), years: words(parts[2]) };
}

function runLean(leanBin, file, input) {
  return new Promise((done) => {
    const child = spawn(leanBin, ['--run', file], { cwd: ROOT, shell: false, windowsHide: true });
    const out = [];
    const err = [];
    const timer = setTimeout(() => child.kill(), LEAN_TIMEOUT_MS);
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => err.push(d));
    child.stdin.on('error', () => {});
    child.on('error', (e) => {
      clearTimeout(timer);
      done({ code: -1, stdout: '', stderr: String(e?.message ?? e) });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      done({ code, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8') });
    });
    child.stdin.end(input);
  });
}

// ---------------------------------------------------------------------------------------------
// Comparison and the report
// ---------------------------------------------------------------------------------------------

const sorted = (xs) => [...xs].sort();
const sameList = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * True when the arm and the model give the same struck-out entries, count and year counts; the
 * order of a list is not compared. Where the compared form holds a count before a first counted
 * year (arm A's form), that count is compared too.
 */
export function agrees(model, arm) {
  if (model === null || arm === null || arm.error !== undefined) return false;
  return (
    sameList(sorted(model.struck), sorted(arm.struck ?? [])) &&
    arm.struck !== null &&
    model.count === arm.count &&
    sameList(sorted(model.years), sorted(arm.years ?? [])) &&
    model.before === arm.before
  );
}

function armAnswer(adapter, c) {
  try {
    return adapter.answer(c);
  } catch (error) {
    if (error?.name === 'TranslationFault') throw error;
    return { error: String(error?.message ?? error) };
  }
}

/** The counts of one arm: cases compared, cases excluded, agreements, and the first mismatch kept whole. */
export function compareArm(adapter, cases, modelLines) {
  let compared = 0;
  let excluded = 0;
  let agree = 0;
  let firstMismatch = null;
  for (let i = 0; i < cases.length; i += 1) {
    const c = cases[i];
    if (excludedBecause(c).length > 0) {
      excluded += 1;
      continue;
    }
    compared += 1;
    const model = parseModelLine(modelLines[i]);
    // Arm A's adapter puts the model's answer in arm A's form; arm B's comparison takes it as it is.
    const modelCompared = adapter.modelForm === undefined ? model : adapter.modelForm(model);
    const arm = armAnswer(adapter, c);
    if (agrees(modelCompared, arm)) {
      agree += 1;
    } else if (firstMismatch === null) {
      firstMismatch = {
        case: c,
        effdates: c.events.map(effdateOf),
        modelLine: modelLines[i] ?? null,
        model,
        ...(adapter.modelForm === undefined ? {} : { modelInArmForm: modelCompared }),
        arm,
      };
    }
  }
  return { commit: adapter.commit, cases: compared, excluded, agree, firstMismatch };
}

async function main() {
  const leanBin = process.env.LEAN_BIN;
  if (!leanBin) {
    console.log('1b diff not run: LEAN_BIN is not set');
    process.exit(2);
  }
  const cases = fc.sample(caseArbitrary, { numRuns: GENERATED, seed: SEED });
  const input = `${cases.map(encodeCase).join('\n')}\n`;
  let run;
  try {
    mkdirSync(dirname(JOINED_FILE), { recursive: true });
    writeFileSync(JOINED_FILE, `${readFileSync(MODEL_FILE, 'utf8')}\n${readFileSync(RUNNER_FILE, 'utf8')}`, 'utf8');
    run = await runLean(leanBin, JOINED_FILE, input);
  } finally {
    rmSync(JOINED_FILE, { force: true });
  }
  if (run.code !== 0) {
    console.log(`Lean failed (code ${run.code}): ${(run.stderr || run.stdout).slice(0, 2000)}`);
    process.exit(3);
  }
  // The model file's own output (its #print axioms lines) comes first: only the last lines are answers.
  const lines = run.stdout.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  if (lines.length < cases.length) {
    console.log(`Lean gave ${lines.length} lines for ${cases.length} cases`);
    process.exit(3);
  }
  const modelLines = lines.slice(lines.length - cases.length);
  const report = {
    seed: SEED,
    generated: GENERATED,
    A: compareArm(adapterA, cases, modelLines),
    B: compareArm(adapterB, cases, modelLines),
    earlierRuns: EARLIER_RUNS,
  };
  mkdirSync(dirname(REPORT_FILE), { recursive: true });
  writeFileSync(REPORT_FILE, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  for (const arm of ['A', 'B']) {
    const r = report[arm];
    console.log(`arm ${arm} (${r.commit}): cases ${r.cases}, excluded ${r.excluded}, agree ${r.agree}, firstMismatch ${r.firstMismatch === null ? 'none' : 'kept in the report'}`);
    if (r.cases < MIN_COMPARED) console.log(`arm ${arm}: fewer than ${MIN_COMPARED} compared cases`);
  }
}

await main();

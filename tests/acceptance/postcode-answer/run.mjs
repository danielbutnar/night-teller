// Postcode_Report of the postcode-answer spec: the log functions (task 17.2).
//
// Pure functions that read the last Recorded_Run of the build log, find the
// Change_Lines below it, compare the current counts with it, and format the
// line Daniel can copy into the log. Nothing here writes the log or any file.
// `runReport` (task 17.4) counts and prints.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RUN_MARKER = 'postcode-answer run:';
const CHANGE_MARKER = 'postcode-answer source change:';

function splitLines(logText) {
  return String(logText).split(/\r?\n/);
}

// Index of the last line that holds the marker and both numbers, or -1.
function lastRunIndex(lines) {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (parseRunLine(lines[i]) !== null) return i;
  }
  return -1;
}

// Reads only the numbers after `postcodes=` and `pairs=`, after the marker.
function parseRunLine(line) {
  const at = line.indexOf(RUN_MARKER);
  if (at === -1) return null;
  const rest = line.slice(at + RUN_MARKER.length);
  const postcodes = /postcodes=(\d+)/.exec(rest);
  const pairs = /pairs=(\d+)/.exec(rest);
  if (!postcodes || !pairs) return null;
  return { postcodes: Number(postcodes[1]), pairs: Number(pairs[1]) };
}

export function parseLastRecordedRun(logText) {
  const lines = splitLines(logText);
  const i = lastRunIndex(lines);
  return i === -1 ? null : parseRunLine(lines[i]);
}

export function findChangeLines(logText) {
  const lines = splitLines(logText);
  const i = lastRunIndex(lines);
  if (i === -1) return [];
  return lines
    .slice(i + 1)
    .filter((line) => line.includes(CHANGE_MARKER))
    .map((line) => line.trim());
}

// Reads the log at logPath; never writes it.
export function readBaseline(logPath) {
  let text;
  try {
    text = readFileSync(logPath, 'utf8');
  } catch {
    return { status: 'unreadable' };
  }
  const lastRun = parseLastRecordedRun(text);
  if (lastRun === null) return { status: 'no-baseline' };
  return { status: 'ok', lastRun, changeLines: findChangeLines(text) };
}

export function describeBaseline(current, baseline) {
  if (baseline.status === 'unreadable') {
    return { lines: ['Baseline could not be read; no fall is checked.'], defects: [] };
  }
  if (baseline.status === 'no-baseline') {
    return { lines: ['This run has no baseline: the log holds no recorded run.'], defects: [] };
  }

  const { lastRun, changeLines } = baseline;
  const lines = [
    `postcodes with an account in reach: ${current.postcodes} (last recorded run: ${lastRun.postcodes})`,
    `pairs of postcode and account: ${current.pairs} (last recorded run: ${lastRun.pairs})`,
  ];
  const fallen = [];
  if (current.postcodes < lastRun.postcodes) fallen.push('postcodes');
  if (current.pairs < lastRun.pairs) fallen.push('pairs');

  const defects = [];
  if (fallen.length > 0) {
    if (changeLines.length === 0) {
      for (const name of fallen) {
        lines.push(
          `DEFECT: ${name} fell from ${lastRun[name]} to ${current[name]} and the log holds no source change line below the last recorded run.`,
        );
        defects.push(name);
      }
    } else {
      // One Change_Line excuses the fall of both counts.
      for (const name of fallen) {
        lines.push(`${name} fell from ${lastRun[name]} to ${current[name]}.`);
      }
      for (const text of changeLines) lines.push(`source change line: ${text}`);
    }
  }
  return { lines, defects };
}

export function formatRecordedRun(current) {
  return `${RUN_MARKER} postcodes=${current.postcodes} pairs=${current.pairs}`;
}

// ---- Counting and printing (task 17.4) -------------------------------------------------------
// runReport takes every path as a parameter, reads the files, answers each Test_Postcode with a
// Reach of 10 and prints. It never opens the keys file, never writes the log or accept-result.json,
// and never calls process.exit; a missing file is returned in `missing`.

export const REPORT_REACH_KM = 10;

let sourcesPromise;
// The same pattern as scripts/accept.mjs: the hook is loaded first, the .ts sources after it.
function loadSources() {
  sourcesPromise ??= (async () => {
    await import('../../../scripts/ts-specifier-hook.mjs');
    const accounts = await import('../../../src/accounts/read-accounts-table.ts');
    const tradeNames = await import('../../../src/accounts/trade-names-table.ts');
    const register = await import('../../../src/register/read-register.ts');
    const offices = await import('../../../src/offices/read-offices.ts');
    const gazetteer = await import('../../../src/gazetteer/read-gazetteer.ts');
    const join = await import('../../../src/join/join.ts');
    const answer = await import('../../../src/answer/answer.ts');
    return { accounts, tradeNames, register, offices, gazetteer, join, answer };
  })();
  return sourcesPromise;
}

// The Test_Postcodes file is one object; `drawn` is an array and each element's `zcta` is a postcode.
export function readTestPostcodes(jsonText) {
  const data = JSON.parse(jsonText);
  if (typeof data !== 'object' || data === null || Array.isArray(data) || !Array.isArray(data.drawn)) {
    throw new Error('the Test_Postcodes file: expected an object with a `drawn` array');
  }
  return data.drawn.map((entry, i) => {
    if (typeof entry !== 'object' || entry === null || typeof entry.zcta !== 'string') {
      throw new Error(`the Test_Postcodes file: drawn[${i}] lacks a zcta as text`);
    }
    return entry.zcta;
  });
}

export async function runReport(options) {
  const out = options.out ?? ((line) => console.log(line));
  const lines = [];
  const emit = (line) => {
    lines.push(line);
    out(line);
  };
  const src = await loadSources();

  // The four saved copies, in the order the requirements name them; the first missing one is reported.
  const named = [
    [options.officesPath, src.offices.OFFICES_FILE],
    [options.officesNotePath, src.offices.OFFICES_NOTE_FILE],
    [options.gazetteerPath, src.gazetteer.GAZETTEER_FILE],
    [options.gazetteerNotePath, src.gazetteer.GAZETTEER_NOTE_FILE],
  ];
  const others = [
    [options.accountsPath, 'the Accounts_Table'],
    [options.tradeNamesPath, 'the trade names table'],
    [options.registerPath, src.register.REGISTER_FILE],
    [options.registerNotePath, src.register.NOTE_FILE],
    [options.testPostcodesPath, 'the Test_Postcodes file'],
  ];
  for (const [path, name] of [...named, ...others]) {
    if (!existsSync(path)) {
      emit(`Postcode_Report: ${name} is missing; no count is printed.`);
      return { counts: null, notListed: null, lines, missing: name };
    }
  }

  const read = (path) => readFileSync(path, 'utf8');
  const table = src.accounts.parseAccountsTable(read(options.accountsPath));
  const tradeNames = src.tradeNames.parseTradeNamesTable(read(options.tradeNamesPath));
  const institutions = src.register.parseRegister(read(options.registerPath));
  const registerNote = src.register.parseRegisterNote(read(options.registerNotePath));
  const offices = src.offices.parseOffices(read(options.officesPath));
  const officesNote = src.offices.parseOfficesNote(read(options.officesNotePath));
  const gazetteer = src.gazetteer.parseGazetteer(read(options.gazetteerPath));
  const gazetteerNote = src.gazetteer.parseGazetteerNote(read(options.gazetteerNotePath));
  const testPostcodes = readTestPostcodes(read(options.testPostcodesPath));

  const joinResults = src.join.joinAccounts(table.rows, institutions, tradeNames);
  const sourceDates = {
    registerReadAt: registerNote.requestedAt,
    officesReadAt: officesNote.requestedAt,
    gazetteerReadAt: gazetteerNote.requestedAt,
  };
  const leftOut = { offices: offices.leftOut, gazetteerRows: gazetteer.leftOut };

  let postcodes = 0;
  let pairs = 0;
  let notListed = 0;
  for (const code of testPostcodes) {
    const answer = src.answer.computeAnswer(
      code, REPORT_REACH_KM, gazetteer, joinResults, offices.offices, table.rows, sourceDates, leftOut,
    );
    if (answer.kind === 'listed') {
      postcodes += 1;
      pairs += answer.listed.length;
    } else if (answer.kind === 'postcode-not-in-gazetteer') {
      notListed += 1;
    } else if (answer.kind !== 'none-nearby') {
      const sentence =
        answer.kind === 'invalid-reach' ? src.answer.INVALID_REACH_MESSAGE : src.answer.INVALID_POSTCODE_MESSAGE;
      throw new Error(`Postcode_Report: ${code} was rejected: ${sentence}`);
    }
  }
  const counts = { postcodes, pairs };

  emit(`Postcode_Report: Test_Postcodes answered: ${testPostcodes.length}, Reach ${REPORT_REACH_KM} km`);
  emit(`source read at (register): ${sourceDates.registerReadAt}`);
  emit(`source read at (offices): ${sourceDates.officesReadAt}`);
  emit(`source read at (gazetteer): ${sourceDates.gazetteerReadAt}`);
  emit(formatRecordedRun(counts));
  emit(`Test_Postcodes the gazetteer does not list (not listed): ${notListed}`);
  const described = describeBaseline(counts, readBaseline(options.logPath));
  for (const line of described.lines) emit(line);

  return { counts, notListed, lines, missing: null, defects: described.defects };
}

// ---- The script's entry point (task 17.7) ----------------------------------------------------
// `main` wraps everything in one try/catch, prints the error's message and always leaves the exit
// code at zero, so `npm run accept`'s chain keeps the first runner's own code (Requirements 15.7,
// 16.11, 16.12). It reads files only: never the keys file, never accept-result.json, never writes
// the log. When POSTCODE_REPORT_DIR is set, every input comes from that folder (used by tests).

export function reportPaths(env, root) {
  const dir = env.POSTCODE_REPORT_DIR;
  if (dir) {
    const f = (name) => join(dir, name);
    return {
      accountsPath: f('accounts.csv'),
      tradeNamesPath: f('trade-names.csv'),
      registerPath: f('register.json'),
      registerNotePath: f('register.note.json'),
      officesPath: f('offices.json'),
      officesNotePath: f('offices.note.json'),
      gazetteerPath: f('gazetteer.txt'),
      gazetteerNotePath: f('gazetteer.note.json'),
      testPostcodesPath: f('postcodes.json'),
      logPath: f('log.md'),
    };
  }
  const r = (...parts) => join(root, ...parts);
  return {
    accountsPath: r('data', 'accounts', 'accounts.csv'),
    tradeNamesPath: r('data', 'accounts', 'trade-names.csv'),
    registerPath: r('data', 'cache', 'fdic-institutions.json'),
    registerNotePath: r('data', 'cache', 'fdic-institutions.note.json'),
    officesPath: r('data', 'cache', 'fdic-offices.json'),
    officesNotePath: r('data', 'cache', 'fdic-offices.note.json'),
    gazetteerPath: r('data', 'cache', 'census-gazetteer.txt'),
    gazetteerNotePath: r('data', 'cache', 'census-gazetteer.note.json'),
    testPostcodesPath: r('docs', 'research', 'postcodes-nevada.json'),
    logPath: r('docs', 'kiro', 'log.md'),
  };
}

export async function main() {
  try {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    await runReport(reportPaths(process.env, root));
  } catch (err) {
    console.log(`Postcode_Report stopped: ${err instanceof Error ? err.message : String(err)}`);
  }
  // The exit code is never set: the process ends with its default, zero.
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}

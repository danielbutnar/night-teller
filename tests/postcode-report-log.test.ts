// Tests of the log functions of the Postcode_Report (Requirements 15.1 to 15.6, 15.9, 15.10, 15.12 to 15.15).
//
// Only made-up log text, written to made-up paths in a temporary folder. The real
// docs/kiro/log.md is never read.
//
// The functions come from tests/acceptance/postcode-answer/run.mjs (task 17.2). Until that
// file exists these tests fail on import; that is expected for task 17.1.
//
// Names and shapes this file fixes for task 17.2 (the design does not fix them):
//   parseLastRecordedRun(logText): { postcodes: number; pairs: number } | null
//       The last line holding `postcode-answer run:`, with the numbers after `postcodes=` and `pairs=`.
//   findChangeLines(logText): string[]
//       The trimmed text of each line below the last Recorded_Run that holds
//       `postcode-answer source change:`. Empty when there is no Recorded_Run.
//   readBaseline(logPath): { status: 'ok'; lastRun; changeLines: string[] }
//                        | { status: 'no-baseline' }
//                        | { status: 'unreadable' }
//       Reads the file at logPath (never writes it). A missing file or a path that cannot
//       be read as text is 'unreadable'; a readable file without a Recorded_Run is 'no-baseline'.
//   describeBaseline(current, baseline): { lines: string[]; defects: Array<'postcodes' | 'pairs'> }
//       `lines` is what the report prints about the baseline. `defects` names the counts
//       stated as a defect. The word "defect" appears in `lines` only when `defects` is not empty.
//       'no-baseline' prints a line holding "no baseline"; 'unreadable' prints a line holding
//       "baseline could not be read".
//   formatRecordedRun(current): string
//       One line: `postcode-answer run: postcodes=<n> pairs=<m>`.

import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import fc from 'fast-check';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

type Counts = { postcodes: number; pairs: number };
type Baseline =
  | { status: 'ok'; lastRun: Counts; changeLines: string[] }
  | { status: 'no-baseline' }
  | { status: 'unreadable' };

interface RunModule {
  parseLastRecordedRun(logText: string): Counts | null;
  findChangeLines(logText: string): string[];
  readBaseline(logPath: string): Baseline;
  describeBaseline(
    current: Counts,
    baseline: Baseline,
  ): { lines: string[]; defects: Array<'postcodes' | 'pairs'> };
  formatRecordedRun(current: Counts): string;
}

const RUN = 'postcode-answer run:';
const CHANGE = 'postcode-answer source change:';

let run: RunModule;
let dir: string;
let counter = 0;

beforeAll(async () => {
  const url = pathToFileURL(
    join(process.cwd(), 'tests', 'acceptance', 'postcode-answer', 'run.mjs'),
  ).href;
  run = (await import(/* @vite-ignore */ url)) as RunModule;
  dir = mkdtempSync(join(tmpdir(), 'postcode-report-log-'));
});

afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

function writeLog(text: string): string {
  const path = join(dir, `log-${counter++}.md`);
  writeFileSync(path, text, 'utf8');
  return path;
}

function baselineOf(text: string): Baseline {
  return run.readBaseline(writeLog(text));
}

const joined = (lines: string[]) => lines.join('\n');

describe('the last Recorded_Run (Requirements 15.1, 15.12)', () => {
  it('the last Recorded_Run is found, also when it stands inside a row of a table, and only the numbers after `postcodes=` and `pairs=` are read', () => {
    const log = [
      '# Build log',
      '',
      '| date | note |',
      '|---|---|',
      `| 2026-12-01 | ${RUN} postcodes=3 pairs=4 |`,
      'postcodes=99 pairs=99 stands on a line without the marker and is ignored',
      // Other numbers on the line, before and after, must not be read.
      `| 2026-12-02 | task 17, 31 files, ${RUN} run 8 of 40, postcodes=12 pairs=27 (read 2026-12-02, 5 sources) | ok |`,
      '| 2026-12-03 | a later row without a run |',
      '',
    ].join('\n');

    expect(run.parseLastRecordedRun(log)).toEqual({ postcodes: 12, pairs: 27 });
    // The same through a file, as the report reads it.
    expect(baselineOf(log)).toMatchObject({ status: 'ok', lastRun: { postcodes: 12, pairs: 27 } });
  });

  it('reads the last of several runs, not the largest or the first', () => {
    const log = [`${RUN} postcodes=20 pairs=50`, `${RUN} postcodes=2 pairs=3`].join('\n');
    expect(run.parseLastRecordedRun(log)).toEqual({ postcodes: 2, pairs: 3 });
  });
});

describe('a count below the last run (Requirements 15.3, 15.4, 15.15)', () => {
  const lastRun = { postcodes: 10, pairs: 30 };

  it('a count below the last run, with no Change_Line, is printed as a defect', () => {
    const baseline = baselineOf(`${RUN} postcodes=10 pairs=30\n`);
    const { lines, defects } = run.describeBaseline({ postcodes: 9, pairs: 30 }, baseline);
    expect(defects).toEqual(['postcodes']);
    expect(joined(lines)).toMatch(/defect/i);
    // The last run's numbers stand beside the current ones (15.2).
    expect(joined(lines)).toContain('10');
    expect(joined(lines)).toContain('9');
  });

  it('both counts falling with no Change_Line are both printed as defects', () => {
    const baseline = baselineOf(`${RUN} postcodes=10 pairs=30\n`);
    const { defects } = run.describeBaseline({ postcodes: 1, pairs: 2 }, baseline);
    expect([...defects].sort()).toEqual(['pairs', 'postcodes']);
  });

  it('a Change_Line above the last Recorded_Run does not excuse a fall', () => {
    const log = [`${CHANGE} 2026-11-30 a source changed`, `${RUN} postcodes=10 pairs=30`].join('\n');
    expect(run.findChangeLines(log)).toEqual([]);
    const { defects } = run.describeBaseline({ postcodes: 9, pairs: 30 }, baselineOf(log));
    expect(defects).toEqual(['postcodes']);
  });

  it('a count below the last run, with a Change_Line, prints the fall and the line\'s text and no defect', () => {
    const text = 'the gazetteer was replaced on 2026-12-05 by the 2027 edition';
    const log = [`${RUN} postcodes=10 pairs=30`, '', `| 2026-12-05 | ${CHANGE} ${text} |`].join('\n');

    const changeLines = run.findChangeLines(log);
    expect(changeLines).toHaveLength(1);
    expect(changeLines[0]).toContain(text);

    const baseline = baselineOf(log);
    expect(baseline).toMatchObject({ status: 'ok', lastRun });
    const { lines, defects } = run.describeBaseline({ postcodes: 7, pairs: 30 }, baseline);
    expect(defects).toEqual([]);
    const printed = joined(lines);
    expect(printed).toContain(text);
    expect(printed).toContain('7');
    expect(printed).toContain('10');
    expect(printed).not.toMatch(/defect/i);
  });

  it('a Change_Line that names only one of two falling counts excuses both', () => {
    const log = [
      `${RUN} postcodes=10 pairs=30`,
      `| 2026-12-05 | ${CHANGE} the offices copy was read again; pairs dropped after the fetch |`,
    ].join('\n');
    const { lines, defects } = run.describeBaseline({ postcodes: 4, pairs: 12 }, baselineOf(log));
    expect(defects).toEqual([]);
    expect(joined(lines)).not.toMatch(/defect/i);
    // Both falls are still printed.
    expect(joined(lines)).toContain('4');
    expect(joined(lines)).toContain('12');
  });
});

describe('no fall (Requirement 15.5)', () => {
  it('a count equal to or above the last run states no defect', () => {
    const baseline = baselineOf(`${RUN} postcodes=10 pairs=30\n`);
    for (const current of [
      { postcodes: 10, pairs: 30 },
      { postcodes: 11, pairs: 30 },
      { postcodes: 10, pairs: 45 },
      { postcodes: 25, pairs: 99 },
    ]) {
      const { lines, defects } = run.describeBaseline(current, baseline);
      expect(defects).toEqual([]);
      expect(joined(lines)).not.toMatch(/defect/i);
    }
  });
});

describe('no baseline, an unreadable log (Requirements 15.6, 15.10)', () => {
  it("no Recorded_Run: 'no baseline', no defect", () => {
    const log = ['# Build log', '| 2026-12-01 | a row |', `${CHANGE} something`, 'postcodes=1 pairs=1'].join('\n');
    expect(run.parseLastRecordedRun(log)).toBeNull();
    expect(run.findChangeLines(log)).toEqual([]);

    const baseline = baselineOf(log);
    expect(baseline.status).toBe('no-baseline');
    const { lines, defects } = run.describeBaseline({ postcodes: 0, pairs: 0 }, baseline);
    expect(defects).toEqual([]);
    expect(joined(lines)).toMatch(/no baseline/i);
    expect(joined(lines)).not.toMatch(/defect/i);
  });

  it("a missing or unreadable log: 'baseline could not be read', no defect", () => {
    const missing = run.readBaseline(join(dir, 'there-is-no-such-log.md'));
    // A folder where a file is expected cannot be read as text.
    const folder = join(dir, 'a-folder-not-a-log');
    mkdirSync(folder);
    const unreadable = run.readBaseline(folder);

    for (const baseline of [missing, unreadable]) {
      expect(baseline.status).toBe('unreadable');
      const { lines, defects } = run.describeBaseline({ postcodes: 5, pairs: 5 }, baseline);
      expect(defects).toEqual([]);
      expect(joined(lines)).toMatch(/baseline could not be read/i);
      expect(joined(lines)).not.toMatch(/defect/i);
    }
  });
});

describe('the line printed for the current run (Requirement 15.9)', () => {
  it('the printed line for the current run is a valid Recorded_Run that the parser reads back', () => {
    const current = { postcodes: 17, pairs: 41 };
    const line = run.formatRecordedRun(current);
    expect(line).toContain(RUN);
    expect(run.parseLastRecordedRun(line)).toEqual(current);
    // Also once Daniel pastes it into a table row of the log.
    expect(run.parseLastRecordedRun(`| 2026-12-06 | ${line} |`)).toEqual(current);

    fc.assert(
      fc.property(fc.nat(100000), fc.nat(100000), (postcodes, pairs) => {
        const text = run.formatRecordedRun({ postcodes, pairs });
        const back = run.parseLastRecordedRun(`| a | ${text} |\n`);
        return back !== null && back.postcodes === postcodes && back.pairs === pairs;
      }),
      { numRuns: 100 },
    );
  });
});

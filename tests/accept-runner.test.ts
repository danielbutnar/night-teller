// Task 10.1 (spec: account-join). Exercises scripts/accept.mjs (written in 10.2) as a child process.
//
// Convention these tests fix for the runner (10.2 must honour it):
//  - every project path (data/accounts/..., data/cache/..., accept-result.json, tests/acceptance/)
//    is resolved against process.cwd(), the project root when run through `npm run accept`;
//  - the runner may be absent of tests/acceptance/ and must then still finish the key check;
//  - ACCEPT_KEYS, when set, names the keys file; otherwise the default is data/accounts/<keys file>
//    under the working folder; when the file is missing the output says `keys file missing`
//    and names that default path.
// Each test runs in a temporary folder with made-up files. The real keys file is never opened:
// the working folder is the temporary one, which holds only what the test writes.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

const RUNNER = fileURLToPath(new URL('../scripts/accept.mjs', import.meta.url));
const KEYS_NAME = ['keys', 'csv'].join('.');
const REGISTER_FILE = 'data/cache/fdic-institutions.json';
const NOTE_FILE = 'data/cache/fdic-institutions.note.json';
const HEADER =
  'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,' +
  'opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';

// Made-up institutions and rows. Rows 1 and 2 tie by domain to CERT 90001 and 90002.
// Rows 3 and 4 fit nothing, so they are Untied.
const REGISTER = [
  { NAME: 'Placeholder Alpha Institution', CERT: 90001, WEBADDR: 'alpha.example.test', CITY: 'Testville', STALP: 'ZZ' },
  { NAME: 'Placeholder Beta Institution', CERT: 90002, WEBADDR: 'beta.example.test', CITY: 'Testville', STALP: 'ZZ' },
  { NAME: 'Placeholder Gamma Institution', CERT: 90003, WEBADDR: 'gamma.example.test', CITY: 'Testville', STALP: 'ZZ' },
];
const REQUESTED_AT = '2026-01-02T03:04:05.000Z';
const NOTE = { requestedAt: REQUESTED_AT, institutionsReceived: 3 };
const row = (n: number, legal: string, address: string) =>
  `${n},Page ${n},${legal},Account ${n},${address},,,,,,,2026-01-01`;
const TABLE = [
  HEADER,
  row(1, 'Made Up Legal One', 'https://www.alpha.example.test/page'),
  row(2, 'Made Up Legal Two', 'https://beta.example.test/'),
  row(3, 'Nothing Fits Three', 'https://nowhere-three.example.test/'),
  row(4, 'Nothing Fits Four', 'https://nowhere-four.example.test/'),
].join('\n') + '\n';
const TRADE_NAMES = 'page_name,register_legal_name,where_read\n';

// Wrong-looking keys with nine digits, so no row is tied as its key says and none can hide in a count.
const NINE_A = '912345678';
const NINE_B = '923456789';
const NINE_C = '934567890';

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

interface Opts {
  register?: string | null;
  note?: string | null;
  table?: string;
  tradeNames?: string;
}

function project(opts: Opts = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'accept-runner-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'data', 'accounts'), { recursive: true });
  mkdirSync(join(dir, 'data', 'cache'), { recursive: true });
  writeFileSync(join(dir, 'data', 'accounts', 'accounts.csv'), opts.table ?? TABLE);
  writeFileSync(join(dir, 'data', 'accounts', 'trade-names.csv'), opts.tradeNames ?? TRADE_NAMES);
  if (opts.register !== null) writeFileSync(join(dir, REGISTER_FILE), opts.register ?? JSON.stringify(REGISTER));
  if (opts.note !== null) writeFileSync(join(dir, NOTE_FILE), opts.note ?? JSON.stringify(NOTE));
  return dir;
}

function keysFile(dir: string, text: string, name = 'made-up-keys.csv'): string {
  const path = join(dir, name);
  writeFileSync(path, text);
  return path;
}

function run(dir: string, acceptKeys?: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.ACCEPT_KEYS;
  if (acceptKeys !== undefined) env.ACCEPT_KEYS = acceptKeys;
  const r = spawnSync(process.execPath, [RUNNER], { cwd: dir, env, encoding: 'utf8', timeout: 90_000 });
  const resultPath = join(dir, 'accept-result.json');
  const resultText = existsSync(resultPath) ? readFileSync(resultPath, 'utf8') : null;
  return {
    status: r.status,
    stdout: r.stdout ?? '',
    out: `${r.stdout ?? ''}\n${r.stderr ?? ''}`,
    resultText,
    result: resultText === null ? null : JSON.parse(resultText),
  };
}

function snapshot(dir: string): Map<string, string> {
  const seen = new Map<string, string>();
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else seen.set(relative(dir, p).replace(/\\/g, '/'), readFileSync(p, 'utf8'));
    }
  };
  walk(dir);
  return seen;
}

const PASSING_KEYS = '1,90001\n2,90002\n3,none\n4,none\n';
// Row 1 tied wrongly (key 90003, tie 90001), row 2 right, row 3 unchecked, row 4 Untied with a nine-digit key.
const FAILING_KEYS = `1,90003\n2,90002\n3,none\n4,${NINE_A}\n`;

describe('acceptance runner (child process, made-up files)', { timeout: 90_000 }, () => {
  // Written first. Requirements 9.14, 10.6, 11.6
  it('prints and writes none of the nine-digit keys, also when the two columns of the keys file are swapped', () => {
    const forms: Record<string, string> = {
      'as written': `1,${NINE_A}\n2,${NINE_B}\n3,${NINE_C}\n4,none\n`,
      'columns swapped': `${NINE_A},1\n${NINE_B},2\n${NINE_C},3\nnone,4\n`,
    };
    for (const [form, text] of Object.entries(forms)) {
      const dir = project();
      const r = run(dir, keysFile(dir, text));
      for (const key of [NINE_A, NINE_B, NINE_C]) {
        expect(r.out, `${form}: output`).not.toContain(key);
        expect(r.resultText ?? '', `${form}: result file`).not.toContain(key);
      }
      expect(r.status, form).not.toBe(0);
    }
  });

  // Requirements 9.1, 13.1, 13.2
  it('exits non-zero, says `keys file missing`, and writes no accept-result.json when ACCEPT_KEYS names a missing file', () => {
    const dir = project();
    const before = snapshot(dir);
    const r = run(dir, join(dir, 'no-such-keys.csv'));
    expect(r.status).not.toBe(0);
    expect(r.out).toContain('keys file missing');
    expect(existsSync(join(dir, 'accept-result.json'))).toBe(false);
    expect(snapshot(dir)).toEqual(before);
  });

  // Requirement 9.12
  it('takes the keys file from ACCEPT_KEYS when set and from data/accounts/ under the working folder when unset', () => {
    const dir = project();
    // The default file holds failing keys; the file ACCEPT_KEYS names holds passing keys.
    keysFile(dir, FAILING_KEYS, join('data', 'accounts', KEYS_NAME));
    const chosen = keysFile(dir, PASSING_KEYS, 'chosen-keys.csv');
    expect(run(dir, chosen).result.pass).toBe(true);
    expect(run(dir).result.pass).toBe(false);
  });

  // Requirement 9.12, 13.1 (asserts on the resolved default path in the message; the default file is absent)
  it('names the default path data/accounts/<keys file> when ACCEPT_KEYS is unset and that file is missing', () => {
    const dir = project();
    const r = run(dir);
    expect(r.status).not.toBe(0);
    expect(r.out).toContain('keys file missing');
    expect(r.out.replace(/\\/g, '/')).toContain(`data/accounts/${KEYS_NAME}`);
    expect(existsSync(join(dir, 'accept-result.json'))).toBe(false);
  });

  // The first line of every run names the keys file as given, and shows nothing from that file.
  describe('the first line printed is `keys file: ` and the path as given', () => {
    it('names the file ACCEPT_KEYS sets, as given, and prints no key', () => {
      const dir = project();
      const chosen = keysFile(dir, `1,${NINE_A}\n2,${NINE_B}\n3,${NINE_C}\n4,none\n`, 'chosen-keys.csv');
      const r = run(dir, chosen);
      expect(r.stdout.split('\n')[0].trimEnd()).toBe(`keys file: ${chosen}`);
      for (const key of [NINE_A, NINE_B, NINE_C]) expect(r.out).not.toContain(key);
    });

    it('names data/accounts/<keys file> when ACCEPT_KEYS is unset, and prints no key', () => {
      const dir = project();
      keysFile(dir, `1,${NINE_A}\n2,${NINE_B}\n3,${NINE_C}\n4,none\n`, join('data', 'accounts', KEYS_NAME));
      const r = run(dir);
      expect(r.stdout.split('\n')[0].trimEnd()).toBe(`keys file: data/accounts/${KEYS_NAME}`);
      for (const key of [NINE_A, NINE_B, NINE_C]) expect(r.out).not.toContain(key);
    });

    it('prints the line first also when the keys file is missing', () => {
      const dir = project();
      const missing = join(dir, 'no-such-keys.csv');
      expect(run(dir, missing).stdout.split('\n')[0].trimEnd()).toBe(`keys file: ${missing}`);
      expect(run(dir).stdout.split('\n')[0].trimEnd()).toBe(`keys file: data/accounts/${KEYS_NAME}`);
    });
  });

  // Requirements 2.5, 2.6, 2.7 (the runner's file-reading helper; cited in 4.1)
  describe('a missing or unreadable register or note file fails the run and names that file', () => {
    const cases: Array<[string, Opts, string, string]> = [
      ['register missing', { register: null }, REGISTER_FILE, NOTE_FILE],
      ['register not valid JSON', { register: '{ not json' }, REGISTER_FILE, NOTE_FILE],
      ['note missing', { note: null }, NOTE_FILE, REGISTER_FILE],
      ['note not valid JSON', { note: 'not json at all' }, NOTE_FILE, REGISTER_FILE],
    ];
    for (const [label, opts, named, other] of cases) {
      it(label, () => {
        const dir = project(opts);
        const r = run(dir, keysFile(dir, PASSING_KEYS));
        expect(r.status).not.toBe(0);
        expect(r.out.replace(/\\/g, '/')).toContain(named);
        expect(r.out.replace(/\\/g, '/')).not.toContain(other);
      });
    }

    it('register path is a folder, so unreadable', () => {
      const dir = project({ register: null });
      mkdirSync(join(dir, REGISTER_FILE));
      const r = run(dir, keysFile(dir, PASSING_KEYS));
      expect(r.status).not.toBe(0);
      expect(r.out.replace(/\\/g, '/')).toContain(REGISTER_FILE);
    });

    it('note path is a folder, so unreadable', () => {
      const dir = project({ note: null });
      mkdirSync(join(dir, NOTE_FILE));
      const r = run(dir, keysFile(dir, PASSING_KEYS));
      expect(r.status).not.toBe(0);
      expect(r.out.replace(/\\/g, '/')).toContain(NOTE_FILE);
    });
  });

  // Requirement 2.4
  it("puts the register's requestedAt in accept-result.json as registerReadAt", () => {
    const dir = project();
    const r = run(dir, keysFile(dir, PASSING_KEYS));
    expect(r.result.registerReadAt).toBe(REQUESTED_AT);
  });

  // Requirements 11.2, 11.3, 11.4, 11.5, 11.6
  it('writes pass or fail, the four counts, the unchecked rows and failing rows as the checker names them, and no key', () => {
    const dir = project();
    const r = run(dir, keysFile(dir, FAILING_KEYS));
    expect(r.result.pass).toBe(false);
    expect(r.result.counts).toEqual({ tableRows: 4, keyLines: 4, compared: 3, unchecked: 1 });
    expect(r.result.unchecked).toEqual([3]);
    expect(r.result.failures).toEqual([
      { row: 1, status: 'failed', reason: 'wrong-tie', tie: 90001 },
      { row: 4, status: 'failed', reason: 'untied' },
    ]);
    // 90003 and the nine-digit key are keys; 90002 is a right key. None may appear.
    for (const key of ['90003', '90002', NINE_A]) {
      expect(r.resultText).not.toContain(key);
      expect(r.out).not.toContain(key);
    }
  });

  // Requirements 11.2, 11.3, 11.4 on a pass
  it('writes pass: true with the four counts when every keyed row is tied as its key says', () => {
    const dir = project();
    const r = run(dir, keysFile(dir, PASSING_KEYS));
    expect(r.result.pass).toBe(true);
    expect(r.result.counts).toEqual({ tableRows: 4, keyLines: 4, compared: 2, unchecked: 2 });
    expect(r.result.unchecked).toEqual([3, 4]);
    expect(r.result.failures).toEqual([]);
  });

  // Requirements 11.8, 11.9
  it('exits non-zero when a row failed or the run failed, and zero when all conditions pass', () => {
    const okDir = project();
    expect(run(okDir, keysFile(okDir, PASSING_KEYS)).status).toBe(0);

    const rowFailDir = project();
    expect(run(rowFailDir, keysFile(rowFailDir, FAILING_KEYS)).status).not.toBe(0);

    const runFailDir = project();
    expect(run(runFailDir, keysFile(runFailDir, '1,90001\n2,90002\n3,none\n')).status).not.toBe(0); // row 4 has no line
  });

  // Requirement 13.3
  it('does not claim a pass when no row was compared', () => {
    const dir = project();
    const r = run(dir, keysFile(dir, '1,none\n2,none\n3,none\n4,none\n'));
    expect(r.status).not.toBe(0);
    if (r.result !== null) {
      expect(r.result.pass).toBe(false);
      expect(r.result.counts.compared).toBe(0);
    }
  });

  // Requirements 12.3, 12.4
  it('writes only accept-result.json: the accounts table and the trade-names table stay as they were', () => {
    for (const keys of [PASSING_KEYS, FAILING_KEYS]) {
      const dir = project();
      const keysPath = keysFile(dir, keys);
      const before = snapshot(dir);
      run(dir, keysPath);
      const after = snapshot(dir);
      const added = [...after.keys()].filter((k) => !before.has(k));
      expect(added).toEqual(['accept-result.json']);
      for (const [path, text] of before) expect(after.get(path), path).toBe(text);
    }
  });
});

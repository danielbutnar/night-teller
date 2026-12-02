import { describe, it, expect } from 'vitest';
import { FILE_ORDER, firstFailure } from '../src/page/loading.js';

const ACCOUNTS = 'data/accounts/accounts.csv';
const TRADE_NAMES = 'data/accounts/trade-names.csv';
const RULE_FILE = 'data/accounts/low-cost-rule.txt';

// Made-up texts only: one distinct text per path.
function allPresent(): Map<string, string | Error> {
  const m = new Map<string, string | Error>();
  FILE_ORDER.forEach((p, i) => {
    m.set(p, p === RULE_FILE ? 'made up rule words\n' : `made up text ${i}`);
  });
  return m;
}

function failing(
  base: Map<string, string | Error>,
  ...entries: Array<[string, string | Error]>
): Map<string, string | Error> {
  const m = new Map(base);
  for (const [p, v] of entries) m.set(p, v);
  return m;
}

function expectFailure(
  r: ReturnType<typeof firstFailure>,
  path: string,
): { path: string; message: string } {
  expect(r.ok).toBe(false);
  if (r.ok) throw new Error('unreachable');
  expect(r.path).toBe(path);
  expect(r.message).toContain(path);
  return r;
}

describe('page loading: which saved file to name', () => {
  it('Req 10.7: FILE_ORDER holds nine paths and the Rule_File is the third, right after the trade-names table', () => {
    expect(FILE_ORDER).toHaveLength(9);
    expect(new Set(FILE_ORDER).size).toBe(9);
    expect(FILE_ORDER[1]).toBe(TRADE_NAMES);
    expect(FILE_ORDER[2]).toBe(RULE_FILE);
  });

  it('Req 10.1: all nine files present give ok: true with every text', () => {
    const attempts = allPresent();
    const r = firstFailure(attempts);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.byPath.size).toBe(9);
    for (const p of FILE_ORDER) {
      expect(r.byPath.get(p)).toBe(attempts.get(p));
    }
  });

  it('Req 10.1, 10.2: each file in turn failing is named, with no none-nearby wording', () => {
    for (const p of FILE_ORDER) {
      const r = firstFailure(failing(allPresent(), [p, new Error('made up failure')]));
      const f = expectFailure(r, p);
      expect(f.message.toLowerCase()).not.toContain('none nearby');
      expect(f.message.toLowerCase()).not.toContain('no low-cost account');
      expect(f.message.toLowerCase()).not.toContain('nearby');
    }
  });

  it('Req 10.3: several failing files name the first in FILE_ORDER', () => {
    const r = firstFailure(
      failing(
        allPresent(),
        [FILE_ORDER[7]!, new Error('later')],
        [FILE_ORDER[4]!, new Error('middle')],
        [FILE_ORDER[5]!, new Error('middle two')],
      ),
    );
    expectFailure(r, FILE_ORDER[4]!);

    const all = new Map<string, string | Error>();
    for (const p of FILE_ORDER) all.set(p, new Error('made up failure'));
    expectFailure(firstFailure(all), FILE_ORDER[0]!);
  });

  it('Req 10.6: a refusal and an invalid-content Error give the same message shape', () => {
    const path = FILE_ORDER[5]!;
    const refused = firstFailure(failing(allPresent(), [path, new Error('request refused: 403')]));
    const invalid = firstFailure(failing(allPresent(), [path, new Error('content is not valid JSON')]));
    const a = expectFailure(refused, path);
    const b = expectFailure(invalid, path);
    expect(a.message).toBe(b.message);
  });

  it('Req 10.5: the accounts table or the trade-names table failing is named', () => {
    expectFailure(firstFailure(failing(allPresent(), [ACCOUNTS, new Error('made up')])), ACCOUNTS);
    expectFailure(firstFailure(failing(allPresent(), [TRADE_NAMES, new Error('made up')])), TRADE_NAMES);
  });

  it('Req 10.7, 10.8: the Rule_File missing, holding no character, and holding only whitespace are each named', () => {
    for (const bad of [new Error('missing'), '', ' \t\r\n  \n']) {
      const f = expectFailure(firstFailure(failing(allPresent(), [RULE_FILE, bad])), RULE_FILE);
      expect(f.message.toLowerCase()).not.toContain('nearby');
    }
  });

  it('Req 10.7, 10.8: the Rule_File failing with an earlier file names the earlier file, and with a later file names the Rule_File', () => {
    for (const earlier of [ACCOUNTS, TRADE_NAMES]) {
      const r = firstFailure(failing(allPresent(), [earlier, new Error('made up')], [RULE_FILE, '']));
      expectFailure(r, earlier);
    }
    for (const later of FILE_ORDER.slice(3)) {
      const r = firstFailure(failing(allPresent(), [later, new Error('made up')], [RULE_FILE, '  \n']));
      expectFailure(r, RULE_FILE);
    }
  });
});

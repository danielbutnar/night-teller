import { describe, it, expect, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { joinRow, joinAccounts, type JoinResult } from '../src/join/join.js';
import { normaliseName, LEGAL_TAILS } from '../src/join/normalise-name.js';
import { reduceDomain } from '../src/join/domain.js';
import { parseRegister, type Institution } from '../src/register/read-register.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import type { TradeNameLine } from '../src/accounts/trade-names-table.js';

// Every Institution is built at test time from the saved register through parseRegister.
// No bank name is typed here. The only literals are made-up placeholders that fit no
// register name (checked below). No network, no keys file.
const registerText = readFileSync('data/cache/fdic-institutions.json', 'utf8');
const register: Institution[] = parseRegister(registerText);

const NOWHERE = 'no-such-host.invalid'; // a made-up address no institution holds
const BRAND = 'Zzqx Brandname'; // a made-up brand
const NOTHING = 'Zzqx Nothingname'; // a made-up legal name

function count<T>(items: T[], key: (t: T) => string | null): Map<string, number> {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k !== null) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}
const domainCount = count(register, (i) => reduceDomain(i.webAddr));
const nameCount = count(register, (i) => normaliseName(i.name) || null);

const uniqueName = (i: Institution): boolean => {
  const n = normaliseName(i.name);
  return n !== '' && nameCount.get(n) === 1;
};
const withDomain = register.filter((i) => {
  const d = reduceDomain(i.webAddr);
  return d !== null && domainCount.get(d) === 1 && uniqueName(i);
});
const withoutDomain = register.filter((i) => i.webAddr === '' && uniqueName(i));

const [A, B, C] = withDomain as [Institution, Institution, Institution];
const E = withoutDomain[0] as Institution;
const domainOf = (i: Institution): string => reduceDomain(i.webAddr) as string;

function row(over: Partial<AccountRow> = {}): AccountRow {
  return {
    row: 1,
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
    ...over,
  };
}

function tiedTo(r: JoinResult): Institution {
  if (r.outcome !== 'tied') throw new Error('expected tied, got untied');
  return r.institution;
}
function fittingOf(r: JoinResult): Institution[] {
  if (r.outcome !== 'untied') throw new Error('expected untied, got tied');
  return r.fitting;
}

describe('test setup draws on the saved register', () => {
  it('finds three institutions with a unique domain and name, and one with no web address', () => {
    expect(A).toBeDefined();
    expect(B).toBeDefined();
    expect(C).toBeDefined();
    expect(E).toBeDefined();
    expect(new Set([A.cert, B.cert, C.cert]).size).toBe(3);
  });

  it('the made-up placeholders fit no register name', () => {
    expect(nameCount.has(normaliseName(BRAND))).toBe(false);
    expect(nameCount.has(normaliseName(NOTHING))).toBe(false);
    expect(domainCount.has(NOWHERE)).toBe(false);
  });
});

describe('domain step', () => {
  it('a row whose address equals exactly one institution\'s domain is tied to it', () => {
    // Requirement 4.1
    const r = joinRow(row({ pageAddress: `https://www.${domainOf(A)}/open-an-account` }), [A, B, C], []);
    expect(tiedTo(r)).toEqual(A);
    expect(r.addressMissing).toBe(false);
  });

  it('an institution with an empty WEBADDR is never tied by domain', () => {
    // Requirement 4.2. Names are empty, so only the domain step could tie.
    for (const address of [NOWHERE, 'not a host!', '']) {
      const r = joinRow(row({ pageAddress: address }), [E, A], []);
      expect(r.outcome).toBe('untied');
      expect(fittingOf(r)).toEqual([]);
    }
  });

  it('a row on a sub-domain is not tied by that domain', () => {
    // Requirement 4.4, design example (c). Names are empty, so only the domain step could tie.
    const r = joinRow(row({ pageAddress: `portal.${domainOf(A)}` }), [A, B, C], []);
    expect(r.outcome).toBe('untied');
    expect(fittingOf(r)).toEqual([]);
  });

  it('two institutions with the same reduced domain leave the row Untied naming both, in ascending CERT order', () => {
    // Requirements 4.5, 5.4. Listed in descending CERT so the order must come from the join.
    const twin: Institution = { ...B, webAddr: `HTTP://WWW.${domainOf(A).toUpperCase()}/` };
    const input = [A, twin].sort((x, y) => y.cert - x.cert);
    const r = joinRow(row({ pageAddress: domainOf(A) }), input, []);
    const fitting = fittingOf(r);
    expect(fitting).toHaveLength(2);
    expect(fitting.map((i) => i.cert)).toEqual([A.cert, twin.cert].sort((x, y) => x - y));
    expect(fitting).toContainEqual(A);
    expect(fitting).toContainEqual(twin);
  });

  it('a row with an empty page address is matched by names only and carries addressMissing: true', () => {
    // Requirement 4.6
    const tied = joinRow(row({ pageAddress: '', legalNameOnPage: A.name }), [A, B, C], []);
    expect(tiedTo(tied)).toEqual(A);
    expect(tied.addressMissing).toBe(true);

    const untied = joinRow(row({ pageAddress: '', legalNameOnPage: NOTHING }), [A, B, C], []);
    expect(fittingOf(untied)).toEqual([]);
    expect(untied.addressMissing).toBe(true);
  });
});

describe('legal-name and trade-name steps', () => {
  it('a row whose address fits nothing is tied by its legal name', () => {
    // Requirement 5.1, design example (b)
    const r = joinRow(row({ pageAddress: NOWHERE, legalNameOnPage: B.name }), [A, B, C], []);
    expect(tiedTo(r)).toEqual(B);
    expect(r.addressMissing).toBe(false);
  });

  it('N.A. against National Association ties', () => {
    // Requirement 3.1, design example (d). The pair is built from a register name that
    // closes with one form, rewritten to the other form.
    const toNA = /[\s,]+National Association\.?$/i;
    const toLong = /[\s,]+N\.?\s?A\.?$/i;
    const cand = register.find((i) => uniqueName(i) && (toNA.test(i.name) || toLong.test(i.name)));
    expect(cand).toBeDefined();
    const inst = cand as Institution;
    const variant = toNA.test(inst.name)
      ? inst.name.replace(toNA, ' N.A.')
      : inst.name.replace(toLong, ' National Association');
    expect(variant).not.toBe(inst.name);
    const r = joinRow(row({ pageAddress: NOWHERE, legalNameOnPage: variant }), [A, inst], []);
    expect(tiedTo(r)).toEqual(inst);
  });

  it('a brand the register holds under another name stays Untied until a made-up trade-names line holds it, then ties to the parent', () => {
    // Requirements 5.2, 3.8, design example (a)
    const page = row({ bankNameOnPage: BRAND, legalNameOnPage: '', pageAddress: '' });
    const before = joinRow(page, [A, B, C], []);
    expect(fittingOf(before)).toEqual([]);

    const line: TradeNameLine = { pageName: BRAND, registerLegalName: B.name, whereRead: 'made up for this test' };
    const after = joinRow(page, [A, B, C], [line]);
    expect(tiedTo(after)).toEqual(B);
  });

  it('an empty legal_name_on_page skips the legal-name step', () => {
    // Requirement 5.6. An institution whose name normalises to empty is in the list,
    // and an empty legal name must not fit it.
    const emptyNamed: Institution = { name: LEGAL_TAILS[0] as string, cert: 999999999, webAddr: '' };
    expect(normaliseName(emptyNamed.name)).toBe('');
    const r = joinRow(row({ legalNameOnPage: '', pageAddress: NOWHERE }), [emptyNamed, A], []);
    expect(fittingOf(r)).toEqual([]);
  });
});

describe('step order', () => {
  it('once a step ties a row no later step runs', () => {
    // Requirements 5.3, 5.7
    const line: TradeNameLine = { pageName: BRAND, registerLegalName: C.name, whereRead: 'made up for this test' };

    // Domain ties A; a legal name that would tie B and a trade-name line that would tie C do not run.
    const byDomain = joinRow(
      row({ pageAddress: domainOf(A), legalNameOnPage: B.name, bankNameOnPage: BRAND }),
      [A, B, C],
      [line],
    );
    expect(tiedTo(byDomain)).toEqual(A);

    // Legal name ties B; the trade-name line that would tie C does not run.
    const byName = joinRow(
      row({ pageAddress: NOWHERE, legalNameOnPage: B.name, bankNameOnPage: BRAND }),
      [A, B, C],
      [line],
    );
    expect(tiedTo(byName)).toEqual(B);

    // Domain fits two: the row stays untied naming both, and the legal name does not break the tie.
    const twin: Institution = { ...B, webAddr: A.webAddr };
    const multi = joinRow(row({ pageAddress: domainOf(A), legalNameOnPage: C.name }), [A, twin, C], []);
    expect(fittingOf(multi).map((i) => i.cert).sort((x, y) => x - y)).toEqual(
      [A.cert, twin.cert].sort((x, y) => x - y),
    );
  });

  it('no step ties a row: Untied with fitting: [], no guess', () => {
    // Requirement 5.5
    const lineToNothing: TradeNameLine = { pageName: BRAND, registerLegalName: NOTHING, whereRead: 'made up for this test' };
    const r = joinRow(
      row({ pageAddress: NOWHERE, legalNameOnPage: NOTHING, bankNameOnPage: BRAND }),
      [A, B, C],
      [lineToNothing],
    );
    expect(r).toEqual({ outcome: 'untied', fitting: [], addressMissing: false });
  });
});

describe('edge cases of fitting', () => {
  it('two institutions sharing a CERT both fit and the row names both', () => {
    const sibling: Institution = { ...A, name: A.name.toUpperCase(), webAddr: '' };
    const r = joinRow(row({ pageAddress: '', legalNameOnPage: A.name }), [A, sibling], []);
    const fitting = fittingOf(r);
    expect(fitting).toHaveLength(2);
    expect(fitting).toContainEqual(A);
    expect(fitting).toContainEqual(sibling);
    expect(new Set(fitting.map((i) => i.cert)).size).toBe(1);
  });

  it('a name that normalises to empty fits no institution', () => {
    // Requirement 6.3
    const emptyNamed: Institution = { name: LEGAL_TAILS[0] as string, cert: 999999999, webAddr: '' };
    const r = joinRow(row({ pageAddress: NOWHERE, legalNameOnPage: LEGAL_TAILS[0] as string }), [emptyNamed, A], []);
    expect(fittingOf(r)).toEqual([]);
    const viaTrade = joinRow(
      row({ pageAddress: NOWHERE, bankNameOnPage: BRAND }),
      [emptyNamed, A],
      [{ pageName: BRAND, registerLegalName: LEGAL_TAILS[0] as string, whereRead: 'made up for this test' }],
    );
    expect(fittingOf(viaTrade)).toEqual([]);
  });

  it('CITY and STALP varied on otherwise identical institutions never change a tie', () => {
    // Requirement 2.3. The raw records are re-written with different CITY and STALP, then parsed.
    const raw = JSON.parse(registerText) as Array<Record<string, unknown>>;
    const pick = (inst: Institution): Record<string, unknown> =>
      raw.find((r) => r.CERT === inst.cert) as Record<string, unknown>;
    const variants = [
      { CITY: 'Madeupcity', STALP: 'ZZ' },
      { CITY: 'Otherplace', STALP: 'QQ' },
    ].map((place) => parseRegister(JSON.stringify([A, B, C].map((i) => ({ ...pick(i), ...place })))));

    const rows = [
      row({ row: 1, pageAddress: domainOf(A) }),
      row({ row: 2, pageAddress: NOWHERE, legalNameOnPage: B.name }),
      row({ row: 3, pageAddress: NOWHERE, legalNameOnPage: NOTHING }),
    ];
    const [first, second] = variants.map((insts) => joinAccounts(rows, insts, []));
    expect(first).toEqual(second);
    expect(tiedTo(first!.get(1) as JoinResult).cert).toBe(A.cert);
    expect(tiedTo(first!.get(2) as JoinResult).cert).toBe(B.cert);
    expect(fittingOf(first!.get(3) as JoinResult)).toEqual([]);
  });
});

describe('no network', () => {
  it('the join makes no network call and src/ imports no network module', async () => {
    // Requirement 2.2
    const spy = vi.spyOn(globalThis, 'fetch');
    try {
      joinRow(row({ pageAddress: domainOf(A), legalNameOnPage: B.name }), [A, B, C], []);
      joinAccounts([row()], [A, B, C], []);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }

    const modules = ['http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns', 'undici', 'node-fetch', 'axios'];
    const importPattern = new RegExp(
      `(?:from\\s+|import\\s*\\(\\s*|require\\s*\\(\\s*)['"](?:node:)?(?:${modules.join('|')})(?:/[^'"]*)?['"]`,
    );
    const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const text = readFileSync(`src/${f}`, 'utf8');
      expect(importPattern.test(text), `src/${f} imports a network module`).toBe(false);
      expect(/\bfetch\s*\(/.test(text), `src/${f} calls fetch`).toBe(false);
    }
  });
});

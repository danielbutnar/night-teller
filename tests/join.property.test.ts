import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fc from 'fast-check';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as joinPath } from 'node:path';
import { joinRow, joinAccounts, type JoinResult } from '../src/join/join.js';
import { normaliseName, LEGAL_TAILS } from '../src/join/normalise-name.js';
import { reduceDomain } from '../src/join/domain.js';
import { parseRegister, type Institution } from '../src/register/read-register.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import type { TradeNameLine } from '../src/accounts/trade-names-table.js';

// Names and addresses come from the saved register copy (data/cache), read through
// parseRegister. No bank name is typed here. No network. No keys file of Daniel's:
// Property 10 writes its own made-up keys files in a temp folder.
const fullRegister: Institution[] = parseRegister(readFileSync('data/cache/fdic-institutions.json', 'utf8'));

// A fixed, evenly spread slice of the register keeps each generated case fast.
const pool: Institution[] = fullRegister.filter((_, i) => i % 8 === 0);

const BRAND = 'Zzqx Brandname'; // made-up brand, on no list
const NOWHERE = 'no-such-host.invalid'; // made-up address no institution holds
const NOTHING = 'Zzqx Nothingname'; // made-up legal name

function tally(items: Institution[], key: (i: Institution) => string | null): Map<string, number> {
  const m = new Map<string, number>();
  for (const i of items) {
    const k = key(i);
    if (k !== null) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}
const poolDomains = tally(pool, (i) => reduceDomain(i.webAddr));
const poolNames = tally(pool, (i) => normaliseName(i.name) || null);
const domainOf = (i: Institution): string => reduceDomain(i.webAddr) as string;

const uniqueDomain = pool.filter((i) => {
  const d = reduceDomain(i.webAddr);
  return d !== null && poolDomains.get(d) === 1;
});
const noAddress = pool.filter((i) => reduceDomain(i.webAddr) === null);
const namedPool = pool.filter((i) => normaliseName(i.name) !== '');
const uniqueName = namedPool.filter((i) => poolNames.get(normaliseName(i.name)) === 1);

let nextCert = Math.max(...fullRegister.map((i) => i.cert)) + 1;
const freshCert = (): number => nextCert++;

// Pool plus a few same-domain clones (fresh CERTs), so multiple fits occur.
const clones: Institution[] = uniqueDomain
  .slice(0, 3)
  .map((i) => ({ name: i.name + ' ' + NOTHING, cert: freshCert(), webAddr: i.webAddr }));
const registerWithClones: Institution[] = [...pool, ...clones];

function cmp(a: Institution, b: Institution): number {
  if (a.cert !== b.cert) return a.cert - b.cert;
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  if (a.webAddr !== b.webAddr) return a.webAddr < b.webAddr ? -1 : 1;
  return 0;
}
const iKey = (i: Institution): string => `${i.cert}|${i.name}|${i.webAddr}`;
function resKey(r: JoinResult): string {
  return r.outcome === 'tied'
    ? `T:${iKey(r.institution)}:${r.addressMissing}`
    : `U:${r.fitting.map(iKey).join(';')}:${r.addressMissing}`;
}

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
const tradeLine = (pageName: string, registerLegalName: string): TradeNameLine => ({
  pageName,
  registerLegalName,
  whereRead: 'made up',
});

function shuffle<T>(items: T[], seed: number): T[] {
  const a = [...items];
  let s = (seed >>> 0) || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

function flipCase(text: string, flips: boolean[]): string {
  let i = 0;
  return text.replace(/[A-Za-z]/g, (c) => {
    const f = flips[i++ % flips.length] ?? false;
    return f ? (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()) : c;
  });
}

// A variant of a name differing only in case, punctuation and approved legal tails.
interface Variation {
  flips: boolean[];
  seps: string[];
  tails: string[];
  trailing: string;
}
const variation: fc.Arbitrary<Variation> = fc.record({
  flips: fc.array(fc.boolean(), { minLength: 1, maxLength: 8 }),
  seps: fc.array(fc.constantFrom(' ', ', ', ' - ', '. ', ' / '), { minLength: 1, maxLength: 5 }),
  tails: fc.array(fc.constantFrom(...LEGAL_TAILS), { minLength: 0, maxLength: 2 }),
  trailing: fc.constantFrom('', '.', ',', ';'),
});
function vary(name: string, v: Variation): string {
  let k = 0;
  const punctuated = name.replace(/ +/g, () => v.seps[k++ % v.seps.length] as string);
  return (
    flipCase(punctuated, v.flips) + v.tails.map((t) => ', ' + flipCase(t, v.flips)).join('') + v.trailing
  );
}

// Written-out forms of one host: scheme, www., port, path, case.
const hostForm = fc.record({
  scheme: fc.constantFrom('', 'http://', 'https://', 'HTTPS://'),
  www: fc.constantFrom('', 'www.', 'WWW.'),
  port: fc.constantFrom('', ':80', ':8443'),
  path: fc.constantFrom('', '/', '/a/b', '/x?y=1#z'),
  upper: fc.boolean(),
});
function writeHost(host: string, f: { scheme: string; www: string; port: string; path: string; upper: boolean }): string {
  return f.scheme + f.www + (f.upper ? host.toUpperCase() : host) + f.port + f.path;
}

const pick = <T>(items: T[]): fc.Arbitrary<T> => fc.constantFrom(...items);

describe('test setup draws on the saved register', () => {
  it('the slice holds the institutions the generators need', () => {
    expect(uniqueDomain.length).toBeGreaterThan(5);
    expect(noAddress.length).toBeGreaterThan(0);
    expect(uniqueName.length).toBeGreaterThan(5);
    expect(clones.length).toBe(3);
  });
});

describe('join properties', () => {
  // Feature: account-join, Property 6: Domain reduction and exact-match tying.
  // Validates: Requirements 4.1, 4.2, 4.3, 4.4
  it('property 6: an address equal to exactly one institution domain ties to it, however written', () => {
    fc.assert(
      fc.property(pick(uniqueDomain), hostForm, (x, form) => {
        const r = joinRow(row({ pageAddress: writeHost(domainOf(x), form), legalNameOnPage: NOTHING }), pool, []);
        expect(r.outcome).toBe('tied');
        if (r.outcome === 'tied') expect(iKey(r.institution)).toBe(iKey(x));
      }),
      { numRuns: 100 },
    );
  });

  it('property 6: an institution with an empty web address is never tied by domain', () => {
    fc.assert(
      fc.property(pick(noAddress), fc.constantFrom('', NOWHERE, 'https://' + NOWHERE + '/a'), (x, addr) => {
        const r = joinRow(row({ pageAddress: addr, legalNameOnPage: NOTHING }), pool, []);
        if (r.outcome === 'tied') expect(iKey(r.institution)).not.toBe(iKey(x));
        // An empty address on the page never matches an empty WEBADDR either.
        expect(r.outcome).toBe('untied');
      }),
      { numRuns: 100 },
    );
  });

  it('property 6: a strict sub-domain of an institution host is not tied to it by domain', () => {
    fc.assert(
      fc.property(pick(uniqueDomain), fc.constantFrom('sub', 'a.b', 'zzqx'), hostForm, (x, label, form) => {
        const r = joinRow(
          row({ pageAddress: writeHost(label + '.' + domainOf(x), form), legalNameOnPage: NOTHING }),
          pool,
          [],
        );
        if (r.outcome === 'tied') expect(iKey(r.institution)).not.toBe(iKey(x));
        else expect(r.fitting.map(iKey)).not.toContain(iKey(x));
      }),
      { numRuns: 100 },
    );
  });

  // Feature: account-join, Property 7: A step that fits two or more narrows the next step, and the row is
  // tied when exactly one remains.
  // Validates: Requirements 4.5, 5.3, 5.4, 5.8, 5.9, 5.10
  describe('property 7', () => {
    const sameCert = fc.boolean();
    const seed = fc.integer();

    const check = (r: JoinResult, expected: Institution[]): void => {
      expect(expected.length).toBeGreaterThanOrEqual(2);
      expect(r.outcome).toBe('untied');
      if (r.outcome !== 'untied') return;
      expect(r.fitting.map(iKey)).toEqual([...expected].sort(cmp).map(iKey));
      for (let k = 1; k < r.fitting.length; k++) {
        expect((r.fitting[k] as Institution).cert).toBeGreaterThanOrEqual((r.fitting[k - 1] as Institution).cert);
      }
    };

    // A made-up group of 2 to 4 institutions on one made-up web address, with different names.
    const WORDS = ['Alpha', 'Beta', 'Gamma', 'Delta'] as const;
    const groupSpec = fc.record({
      size: fc.integer({ min: 2, max: 4 }),
      host: fc.integer({ min: 0, max: 999999 }),
      sameCert: fc.boolean(),
      j: fc.integer({ min: 0, max: 3 }),
      seed: fc.integer(),
      form: hostForm,
      v: variation,
    });
    interface GroupSpec {
      size: number;
      host: number;
      sameCert: boolean;
      j: number;
      seed: number;
      form: { scheme: string; www: string; port: string; path: string; upper: boolean };
      v: Variation;
    }
    const madeGroup = (g: GroupSpec): { host: string; members: Institution[]; j: number } => {
      const host = `zzqx-grp-${g.host}.invalid`;
      const shared = freshCert();
      const members = Array.from({ length: g.size }, (_, k) => ({
        name: `Zzqx ${WORDS[k]} ${g.host}`,
        cert: g.sameCert ? shared : freshCert(),
        webAddr: k % 2 === 0 ? host : `HTTPS://WWW.${host.toUpperCase()}/x`,
      }));
      return { host, members, j: g.j % g.size };
    };

    it('the legal name narrows the institutions that share the domain to one, and the row is tied to it', () => {
      fc.assert(
        fc.property(groupSpec, (g) => {
          const { host, members, j } = madeGroup(g);
          const reg = shuffle([...pool, ...members], g.seed);
          const r = joinRow(row({ pageAddress: writeHost(host, g.form), legalNameOnPage: vary((members[j] as Institution).name, g.v) }), reg, []);
          expect(r.outcome).toBe('tied');
          if (r.outcome === 'tied') expect(iKey(r.institution)).toBe(iKey(members[j] as Institution));
        }),
        { numRuns: 100 },
      );
    });

    it('the trade name narrows the institutions that share the domain to one, and the row is tied to it', () => {
      fc.assert(
        fc.property(groupSpec, (g) => {
          const { host, members, j } = madeGroup(g);
          const reg = shuffle([...pool, ...members], g.seed);
          const r = joinRow(
            row({ pageAddress: writeHost(host, g.form), bankNameOnPage: BRAND }),
            reg,
            [tradeLine(BRAND, (members[j] as Institution).name)],
          );
          expect(r.outcome).toBe('tied');
          if (r.outcome === 'tied') expect(iKey(r.institution)).toBe(iKey(members[j] as Institution));
        }),
        { numRuns: 100 },
      );
    });

    it('a later step that fits none of the institutions it looks among leaves the row untied, naming the fits of the step before', () => {
      fc.assert(
        fc.property(groupSpec, pick(namedPool), (g, outsider) => {
          const { host, members } = madeGroup(g);
          const reg = shuffle([...pool, ...members], g.seed);
          const address = writeHost(host, g.form);
          // legal name held only outside the group
          check(joinRow(row({ pageAddress: address, legalNameOnPage: outsider.name }), reg, []), members);
          // trade-name line to a name held by nobody
          check(joinRow(row({ pageAddress: address, bankNameOnPage: BRAND }), reg, [tradeLine(BRAND, NOTHING)]), members);
        }),
        { numRuns: 100 },
      );
    });

    it('two that remain after the legal name, and a trade name that fits none of them, are named, not the whole domain', () => {
      fc.assert(
        fc.property(groupSpec, (g) => {
          const { host, members, j } = madeGroup({ ...g, size: Math.max(g.size, 3) });
          const chosen = members[j % members.length] as Institution;
          const other = members[(j + 1) % members.length] as Institution;
          const twin: Institution = { name: chosen.name + ' Inc.', cert: freshCert(), webAddr: chosen.webAddr };
          const reg = shuffle([...pool, ...members, twin], g.seed);
          const r = joinRow(
            row({ pageAddress: writeHost(host, g.form), legalNameOnPage: chosen.name, bankNameOnPage: BRAND }),
            reg,
            [tradeLine(BRAND, other.name)],
          );
          check(r, [chosen, twin]);
        }),
        { numRuns: 100 },
      );
    });

    it('domain step with no later input: the institutions that share the domain remain and are named', () => {
      fc.assert(
        fc.property(groupSpec, (g) => {
          const { host, members } = madeGroup(g);
          const reg = shuffle([...pool, ...members], g.seed);
          check(joinRow(row({ pageAddress: writeHost(host, g.form) }), reg, []), members);
        }),
        { numRuns: 100 },
      );
    });

    it('domain step, then a legal name that fits none of the domain\'s fits: those fits are named', () => {
      fc.assert(
        fc.property(pick(uniqueDomain), sameCert, seed, hostForm, (x, same, s, form) => {
          const y: Institution = { name: x.name + ' ' + NOTHING, cert: same ? x.cert : freshCert(), webAddr: x.webAddr };
          const reg = shuffle([...pool, y], s);
          const expected = reg.filter((i) => reduceDomain(i.webAddr) === domainOf(x));
          check(joinRow(row({ pageAddress: writeHost(domainOf(x), form), legalNameOnPage: NOTHING }), reg, []), expected);
        }),
        { numRuns: 100 },
      );
    });

    it('legal-name step fits two or more across the whole register and nothing after it narrows them: all are named', () => {
      fc.assert(
        fc.property(pick(namedPool), sameCert, seed, variation, (x, same, s, v) => {
          const y: Institution = { name: x.name, cert: same ? x.cert : freshCert(), webAddr: '' };
          const reg = shuffle([...pool, y], s);
          const want = normaliseName(x.name);
          const expected = reg.filter((i) => normaliseName(i.name) === want);
          check(joinRow(row({ legalNameOnPage: vary(x.name, v) }), reg, []), expected);
        }),
        { numRuns: 100 },
      );
    });

    it('trade-name step fits two or more across the whole register and is the last step: all are named', () => {
      fc.assert(
        fc.property(pick(namedPool), sameCert, seed, (x, same, s) => {
          const y: Institution = { name: x.name, cert: same ? x.cert : freshCert(), webAddr: '' };
          const reg = shuffle([...pool, y], s);
          const want = normaliseName(x.name);
          const expected = reg.filter((i) => normaliseName(i.name) === want);
          check(joinRow(row({ bankNameOnPage: BRAND }), reg, [tradeLine(BRAND, x.name)]), expected);
        }),
        { numRuns: 100 },
      );
    });
  });

  // Feature: account-join, Property 8: The three steps run in order, each over the Candidates the steps before left.
  // Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9
  it('property 8: the result equals trying domain, then legal name (if not empty), then trade name, each among the institutions the steps before kept', () => {
    const reg = registerWithClones;
    const byName = (n: string, scope: Institution[]): Institution[] => {
      const w = normaliseName(n);
      return w === '' ? [] : scope.filter((i) => normaliseName(i.name) === w);
    };
    // The test's own reference of the three steps, in order, each over a scope.
    const reference = (r: AccountRow, lines: TradeNameLine[]): JoinResult => {
      const addressMissing = r.pageAddress.trim() === '';
      const d = reduceDomain(r.pageAddress);
      const steps: Array<((scope: Institution[]) => Institution[]) | null> = [
        d === null ? null : (scope) => scope.filter((i) => reduceDomain(i.webAddr) === d),
        r.legalNameOnPage === '' ? null : (scope) => byName(r.legalNameOnPage, scope),
        (scope) => {
          const seen = new Set<Institution>();
          for (const l of lines) if (l.pageName === r.bankNameOnPage) byName(l.registerLegalName, scope).forEach((i) => seen.add(i));
          return [...seen];
        },
      ];
      let kept: Institution[] | null = null; // null: still the whole register
      for (const step of steps) {
        if (step === null) continue;
        const fits = step(kept ?? reg);
        if (fits.length === 0) {
          if (kept !== null) break; // fits none of those already narrowed: they are named
          continue; // nothing has fitted yet: the next step looks at the whole register
        }
        kept = fits;
        if (fits.length === 1) break;
      }
      if (kept === null) return { outcome: 'untied', fitting: [], addressMissing };
      if (kept.length === 1) return { outcome: 'tied', institution: kept[0] as Institution, addressMissing };
      return { outcome: 'untied', fitting: [...kept].sort(cmp), addressMissing };
    };

    // Rows that reach a domain shared by a clone and its source are generated on purpose.
    const bases = uniqueDomain.slice(0, 3);
    const addr = fc.oneof(
      fc.constant(''),
      fc.constant(NOWHERE),
      pick(registerWithClones.filter((i) => reduceDomain(i.webAddr) !== null)).map(domainOf),
      pick(clones).map(domainOf),
    );
    const legal = fc.oneof(
      fc.constant(''),
      fc.constant(NOTHING),
      pick(namedPool).map((i) => i.name),
      pick(bases).map((i) => i.name),
      pick(clones).map((i) => i.name),
    );
    const tradeTarget = fc.oneof(
      pick(namedPool).map((i) => i.name),
      pick(bases).map((i) => i.name),
      pick(clones).map((i) => i.name),
      fc.constant(NOTHING),
    );
    fc.assert(
      fc.property(addr, legal, fc.boolean(), tradeTarget, (a, l, useBrand, t) => {
        const r = row({ pageAddress: a, legalNameOnPage: l, bankNameOnPage: useBrand ? BRAND : '' });
        const lines = [tradeLine(BRAND, t)];
        expect(resKey(joinRow(r, reg, lines))).toBe(resKey(reference(r, lines)));
      }),
      { numRuns: 100 },
    );
  });

  // Feature: account-join, Property 9: End-to-end confluence, case/punctuation/tail invariance,
  // valid ties, and idempotence.
  // Validates: Requirements 6.1, 6.2, 6.3, 6.4
  describe('property 9', () => {
    interface Spec {
      addr: number; // 0 none, 1 nowhere, 2.. an institution's domain
      legal: number; // 0 empty, 1 made-up, 2 only-tails, 3.. an institution's name
      brand: boolean;
      tradeTarget: number;
      v: Variation;
      form: { scheme: string; www: string; port: string; path: string; upper: boolean };
    }
    const domainHolders = registerWithClones.filter((i) => reduceDomain(i.webAddr) !== null);
    const spec: fc.Arbitrary<Spec> = fc.record({
      addr: fc.integer({ min: 0, max: domainHolders.length + 1 }),
      legal: fc.integer({ min: 0, max: namedPool.length + 2 }),
      brand: fc.boolean(),
      tradeTarget: fc.integer({ min: 0, max: namedPool.length - 1 }),
      v: variation,
      form: hostForm,
    });
    const tradeFor = (specs: Spec[]): TradeNameLine[] =>
      specs.map((s, k) => tradeLine(BRAND + ' ' + k, (namedPool[s.tradeTarget] as Institution).name));
    const rowsFor = (specs: Spec[], varied: boolean): { rows: AccountRow[]; lines: TradeNameLine[] } => {
      const lines = tradeFor(specs);
      const rows = specs.map((s, k) => {
        const pageAddress = s.addr === 0 ? '' : s.addr === 1 ? NOWHERE : writeHost(domainOf(domainHolders[s.addr - 2] as Institution), s.form);
        const legalName = s.legal === 0 ? '' : s.legal === 1 ? NOTHING : s.legal === 2 ? ' N.A. ' : (namedPool[s.legal - 3] as Institution).name;
        const bank = s.brand ? BRAND + ' ' + k : '';
        return row({
          row: k + 1,
          pageAddress,
          legalNameOnPage: varied && legalName.trim() !== '' && s.legal !== 2 ? vary(legalName, s.v) : legalName,
          bankNameOnPage: varied && bank !== '' ? vary(bank, s.v) : bank,
        });
      });
      if (varied) {
        // The trade-names line keeps its page_name in step with the varied page name (exact match).
        specs.forEach((s, k) => {
          if (s.brand) (lines[k] as TradeNameLine).pageName = rows[k]!.bankNameOnPage;
        });
      }
      return { rows, lines };
    };
    const dump = (m: Map<number, JoinResult>): Array<[number, string]> =>
      [...m.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => [k, resKey(v)]);

    let tiedSeen = 0;
    let rowsSeen = 0;

    it('(a) confluence, (b) invariance, (c) valid ties, (d) idempotence', () => {
      fc.assert(
        fc.property(fc.array(spec, { minLength: 0, maxLength: 4 }), fc.integer(), fc.integer(), (specs, s1, s2) => {
          const { rows, lines } = rowsFor(specs, false);
          const base = joinAccounts(rows, registerWithClones, lines);

          // (a) permuting rows and register changes no row's result.
          const permuted = joinAccounts(shuffle(rows, s1), shuffle(registerWithClones, s2), shuffle(lines, s1 ^ s2));
          expect(dump(permuted)).toEqual(dump(base));

          // (b) case, punctuation and tails change nothing.
          const varied = rowsFor(specs, true);
          expect(dump(joinAccounts(varied.rows, registerWithClones, varied.lines))).toEqual(dump(base));

          // (c) every row has exactly one outcome; a tie is an institution of the register.
          expect(base.size).toBe(rows.length);
          for (const r of rows) {
            const res = base.get(r.row) as JoinResult;
            rowsSeen++;
            if (res.outcome === 'tied') {
              tiedSeen++;
              expect(registerWithClones).toContain(res.institution);
            } else {
              for (const f of res.fitting) expect(registerWithClones).toContain(f);
            }
            if (r.legalNameOnPage === ' N.A. ' && r.pageAddress === '' && r.bankNameOnPage === '') {
              expect(res).toEqual({ outcome: 'untied', fitting: [], addressMissing: true });
            }
          }

          // (d) the same inputs give the same result.
          expect(dump(joinAccounts(rows, registerWithClones, lines))).toEqual(dump(base));
        }),
        { numRuns: 1000 },
      );
      // Part (b) is not a pass unless some generated names tied.
      expect(rowsSeen).toBeGreaterThan(0);
      expect(tiedSeen).toBeGreaterThan(0);
    }, 120000);
  });

  // Feature: account-join, Property 10: The join's result does not depend on any keys file.
  // Validates: Requirements 8.3, 8.4, 8.5, 8.6
  describe('property 10', () => {
    let dir = '';
    let madeUp = '';
    let wrong = '';
    let absent = '';
    beforeAll(() => {
      dir = mkdtempSync(joinPath(tmpdir(), 'night-teller-keys-'));
      madeUp = joinPath(dir, 'made-up-keys.txt');
      wrong = joinPath(dir, 'wrong-keys.txt');
      absent = joinPath(dir, 'absent-keys.txt');
      writeFileSync(madeUp, pool.slice(0, 4).map((i, k) => `${k + 1},${i.cert}`).join('\n') + '\n');
      writeFileSync(wrong, [1, 2, 3, 4].map((k) => `${k},0`).join('\n') + '\n');
    });
    afterAll(() => {
      rmSync(dir, { recursive: true, force: true });
    });

    it('gives the same results with a made-up keys file, none, and wrong keys', () => {
      const before = process.env['ACCEPT_KEYS'];
      const rowSpec = fc.record({
        a: fc.integer({ min: 0, max: uniqueDomain.length }),
        l: fc.integer({ min: 0, max: namedPool.length }),
        brand: fc.boolean(),
        t: fc.integer({ min: 0, max: namedPool.length - 1 }),
      });
      try {
        fc.assert(
          fc.property(fc.array(rowSpec, { minLength: 0, maxLength: 4 }), (specs) => {
            const rows = specs.map((s, k) =>
              row({
                row: k + 1,
                pageAddress: s.a === 0 ? NOWHERE : domainOf(uniqueDomain[s.a - 1] as Institution),
                legalNameOnPage: s.l === 0 ? NOTHING : (namedPool[s.l - 1] as Institution).name,
                bankNameOnPage: s.brand ? BRAND + ' ' + k : '',
              }),
            );
            const lines = specs.map((s, k) => tradeLine(BRAND + ' ' + k, (namedPool[s.t] as Institution).name));
            const run = (keysPath: string): Array<[number, string]> => {
              process.env['ACCEPT_KEYS'] = keysPath;
              return [...joinAccounts(rows, registerWithClones, lines).entries()].map(([k, v]) => [k, resKey(v)]);
            };
            const withMadeUp = run(madeUp);
            const withNone = run(absent);
            const withWrong = run(wrong);
            expect(withNone).toEqual(withMadeUp);
            expect(withWrong).toEqual(withMadeUp);
          }),
          { numRuns: 100 },
        );
      } finally {
        if (before === undefined) delete process.env['ACCEPT_KEYS'];
        else process.env['ACCEPT_KEYS'] = before;
      }
    });
  });

  // Feature: account-join, Property 14: A trade-names line ties its own rows and no others.
  // Validates: Requirements 5.2, 5.3, 12.1, 12.2
  it('property 14: a new trade-names line ties only rows it reaches, and changes no other row', () => {
    const rowSpec = fc.record({
      a: fc.integer({ min: 0, max: uniqueDomain.length }),
      l: fc.integer({ min: 0, max: namedPool.length }),
      brand: fc.constantFrom('same', 'other', 'none'),
    });
    fc.assert(
      fc.property(pick(uniqueName), fc.array(rowSpec, { minLength: 0, maxLength: 5 }), (x, specs) => {
        const NEW = BRAND + ' new';
        const rows = specs.map((s, k) =>
          row({
            row: k + 1,
            pageAddress: s.a === 0 ? '' : domainOf(uniqueDomain[s.a - 1] as Institution),
            legalNameOnPage: s.l === 0 ? NOTHING : (namedPool[s.l - 1] as Institution).name,
            bankNameOnPage: s.brand === 'same' ? NEW : s.brand === 'other' ? BRAND + ' other' : '',
          }),
        );
        const before = joinAccounts(rows, pool, []);
        const after = joinAccounts(rows, pool, [tradeLine(NEW, x.name)]);
        for (const r of rows) {
          const b = before.get(r.row) as JoinResult;
          const a = after.get(r.row) as JoinResult;
          const reached = b.outcome === 'untied' && b.fitting.length === 0 && r.bankNameOnPage === NEW;
          if (reached) {
            expect(a.outcome).toBe('tied');
            if (a.outcome === 'tied') expect(iKey(a.institution)).toBe(iKey(x));
          } else {
            expect(resKey(a)).toBe(resKey(b));
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});

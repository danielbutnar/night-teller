import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { normaliseName, LEGAL_TAILS } from '../src/join/normalise-name.js';
import { parseRegister, type Institution } from '../src/register/read-register.js';

// Names come from the saved register copy (data/cache), read through parseRegister.
// No bank name is typed in this file. No network.
const institutions: Institution[] = parseRegister(
  readFileSync('data/cache/fdic-institutions.json', 'utf8'),
);
const names: string[] = institutions.map((i) => i.name);

// The test's own plain tokeniser, written from the requirement (case, punctuation),
// so the expected values do not come from the code under test.
function plainWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.'\u2019]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter((w) => w.length > 0);
}

const tailWords: string[][] = LEGAL_TAILS.map(plainWords);

// Register names that end in two approved tails, found at run time (3.4).
function twoTailRemainder(name: string): string[] | null {
  const w = plainWords(name);
  for (const b of tailWords) {
    for (const a of tailWords) {
      const k = a.length + b.length;
      if (k > w.length) continue;
      const tail = [...a, ...b];
      if (tail.every((t, i) => w[w.length - k + i] === t)) return w.slice(0, w.length - k);
    }
  }
  return null;
}
const twoTailNames: string[] = names.filter((n) => twoTailRemainder(n) !== null);

// True when `words` is a run of one or more approved tails, end to end.
function isTailRun(words: string[]): boolean {
  if (words.length === 0) return true;
  return tailWords.some(
    (t) => t.length <= words.length && t.every((x, i) => words[i] === x) && isTailRun(words.slice(t.length)),
  );
}

// True when two names differ only in case, punctuation and a closing run of tails.
function differOnlyInAllowedWays(a: string, b: string): boolean {
  const wa = plainWords(a);
  const wb = plainWords(b);
  let common = 0;
  while (common < wa.length && common < wb.length && wa[common] === wb[common]) common++;
  for (let p = 0; p <= common; p++) {
    if (isTailRun(wa.slice(p)) && isTailRun(wb.slice(p))) return true;
  }
  return false;
}

const FOREIGN = 'zzqx'; // made-up closing word, on no list

const baseName = fc.oneof(
  { arbitrary: fc.constantFrom(...names), weight: 4 },
  { arbitrary: fc.constantFrom(...twoTailNames), weight: 1 },
);
const separator = fc.constantFrom(' ', ', ', ' - ', '. ', ' / ', ' ,  ');
const tailSeq = fc.array(fc.constantFrom(...LEGAL_TAILS), { minLength: 0, maxLength: 2 });

function flipAsciiCase(text: string, flips: boolean[]): string {
  let i = 0;
  return text.replace(/[A-Za-z]/g, (c) => {
    const f = flips[i++ % flips.length] ?? false;
    return f ? (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()) : c;
  });
}

describe('normaliseName properties', () => {
  it('register copy yields names, including some that end in two approved tails', () => {
    expect(names.length).toBeGreaterThan(0);
    expect(twoTailNames.length).toBeGreaterThan(0);
  });

  // Feature: account-join, Property 3: Normalisation collapses case, punctuation and an approved legal tail.
  // Validates: Requirements 3.1, 3.5, 3.6
  it('collapses case, punctuation and approved legal tails; leaves a closing word off the list', () => {
    fc.assert(
      fc.property(
        baseName,
        fc.array(fc.boolean(), { minLength: 1, maxLength: 8 }),
        fc.array(separator, { minLength: 1, maxLength: 6 }),
        tailSeq,
        fc.constantFrom('', '.', ',', ' .', ';'),
        (name, flips, seps, tails, trailing) => {
          const expected = normaliseName(name);

          // Punctuation: replace each run of spaces with a punctuated separator.
          let k = 0;
          const punctuated = name.replace(/ +/g, () => seps[k++ % seps.length] as string);
          // Case, and approved tails appended after a separator, then trailing punctuation.
          const variant =
            flipAsciiCase(punctuated, flips) +
            tails.map((t) => ', ' + flipAsciiCase(t, flips)).join('') +
            trailing;
          expect(normaliseName(variant)).toBe(expected);

          // 3.5: a name that ends in two approved tails loses both.
          const rest = twoTailRemainder(name);
          if (rest !== null) expect(normaliseName(name)).toBe(normaliseName(rest.join(' ')));

          // 3.6: a closing word not on the list stays, as part of the name.
          const kept = normaliseName(name + ' ' + FOREIGN);
          expect(kept).toBe([...plainWords(name), FOREIGN].join(' '));
        },
      ),
      { numRuns: 1000 },
    );
  });

  // Feature: account-join, Property 4: Normalisation is idempotent.
  // Validates: Requirements 3.3
  it('applying the normaliser to its own output returns the same output', () => {
    fc.assert(
      fc.property(baseName, tailSeq, fc.array(fc.boolean(), { minLength: 1, maxLength: 8 }), (name, tails, flips) => {
        const input = flipAsciiCase(name, flips) + tails.map((t) => ' ' + t).join('');
        const once = normaliseName(input);
        expect(normaliseName(once)).toBe(once);
      }),
      { numRuns: 500 },
    );
  });

  // Feature: account-join, Property 5: Distinct institutions normalise to distinct names.
  // Validates: Requirements 3.2
  it('two names that differ in more than case, punctuation and a legal tail never share a normalised name', () => {
    // Every pair that does share a normalised name (found over the whole register).
    const groups = new Map<string, number[]>();
    names.forEach((n, i) => {
      const key = normaliseName(n);
      const g = groups.get(key);
      if (g) g.push(i);
      else groups.set(key, [i]);
    });
    const collidingPairs: Array<[number, number]> = [];
    for (const g of groups.values()) {
      for (let x = 0; x < g.length; x++) {
        for (let y = x + 1; y < g.length; y++) collidingPairs.push([g[x] as number, g[y] as number]);
      }
    }

    // A failing pair is reported, not skipped.
    const check = (i: number, j: number): void => {
      const a = names[i] as string;
      const b = names[j] as string;
      if (normaliseName(a) === normaliseName(b)) {
        expect(
          differOnlyInAllowedWays(a, b),
          `institutions at register index ${i} and ${j} share the normalised name ${JSON.stringify(normaliseName(a))} ` +
            `but differ in more than case, punctuation and a legal tail: ${JSON.stringify(a)} | ${JSON.stringify(b)}`,
        ).toBe(true);
      }
    };

    // Every colliding pair, then generated pairs (random, and drawn from the colliding ones).
    for (const [i, j] of collidingPairs) check(i, j);
    const idx = fc.integer({ min: 0, max: names.length - 1 });
    const pair: fc.Arbitrary<[number, number]> =
      collidingPairs.length > 0
        ? fc.oneof(fc.tuple(idx, idx), fc.constantFrom(...collidingPairs))
        : fc.tuple(idx, idx);
    fc.assert(
      fc.property(pair, ([i, j]) => {
        check(i, j);
      }),
      { numRuns: 500 },
    );
  });
});

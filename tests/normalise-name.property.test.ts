// Property tests for src/join/normalise-name.ts (spec: account-join, task 5.3).
// Names are drawn from the saved register at run time. No bank name is written here.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { LEGAL_TAILS, normaliseName } from '../src/join/normalise-name.js';
import { parseRegister } from '../src/register/read-register.js';

const registerPath = fileURLToPath(
  new URL('../data/cache/fdic-institutions.json', import.meta.url),
);
const institutions = parseRegister(readFileSync(registerPath, 'utf8'));
const names = institutions.map((i) => i.name);

// Test-side reading of a name: lower-case, punctuation gone, single spaces. Tails kept.
function plain(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.'\u2019]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
const tailTokens = LEGAL_TAILS.map((t) => plain(t).split(' '));

// Does a token list end with one of the approved tails? Returns the tail length, or 0.
function closingTailLength(words: string[]): number {
  for (const tail of tailTokens) {
    if (tail.length <= words.length) {
      const off = words.length - tail.length;
      if (tail.every((t, i) => words[off + i] === t)) return tail.length;
    }
  }
  return 0;
}

// Register names whose closing words are at least two approved tails in a row.
function endsInTwoTails(name: string): boolean {
  const words = plain(name).split(' ').filter(Boolean);
  for (const tail of tailTokens) {
    if (tail.length > words.length) continue;
    const off = words.length - tail.length;
    if (!tail.every((t, i) => words[off + i] === t)) continue;
    if (closingTailLength(words.slice(0, off)) > 0) return true;
  }
  return false;
}
const twoTailNames = names.filter(endsInTwoTails);

const nameArb = fc.constantFrom(...names);
const tailArb = fc.constantFrom(...LEGAL_TAILS);
const sepArb = fc.constantFrom(' ', ', ', ' - ', '. ', '  ');
const caseArb = fc.constantFrom('same', 'upper', 'lower');

function applyCase(text: string, mode: string): string {
  return mode === 'upper' ? text.toUpperCase() : mode === 'lower' ? text.toLowerCase() : text;
}

// Re-spell a name: change case, vary what stands between words.
function respell(name: string, mode: string, seps: string[], trailing: string): string {
  let k = 0;
  const out = name.replace(/ +/g, () => seps[k++ % seps.length]);
  return applyCase(out, mode) + trailing;
}

const spellArb = fc.record({
  mode: caseArb,
  seps: fc.array(sepArb, { minLength: 1, maxLength: 30 }),
  trailing: fc.constantFrom('', ',', '.', ' '),
});

describe('register used by the generators', () => {
  it('holds names, and names that end in two approved tails (Requirement 3.4)', () => {
    expect(names.length).toBeGreaterThan(0);
    expect(twoTailNames.length).toBeGreaterThan(0);
  });
});

describe('normaliseName properties', () => {
  // Feature: account-join, Property 3: Normalisation collapses case, punctuation and an approved legal tail
  // Validates: Requirements 3.1, 3.5, 3.6
  it('Property 3: case, punctuation and approved tails do not change the result', () => {
    fc.assert(
      fc.property(
        nameArb,
        spellArb,
        fc.array(fc.tuple(tailArb, sepArb), { maxLength: 2 }),
        (name, spell, tails) => {
          const withTails = tails.reduce((acc, [tail, sep]) => acc + sep + tail, name);
          const variant = respell(withTails, spell.mode, spell.seps, spell.trailing);
          expect(normaliseName(variant)).toBe(normaliseName(name));
        },
      ),
      { numRuns: 1000 },
    );
  });

  // Feature: account-join, Property 3: Normalisation collapses case, punctuation and an approved legal tail
  // Validates: Requirements 3.1, 3.5 (names that end in two approved tails lose both)
  it('Property 3: a register name that ends in two approved tails loses them', () => {
    fc.assert(
      fc.property(fc.constantFrom(...twoTailNames), spellArb, (name, spell) => {
        const result = normaliseName(name);
        const words = plain(name).split(' ');
        const kept = result === '' ? [] : result.split(' ');
        expect(kept.length).toBeLessThanOrEqual(words.length - 2);
        expect(plain(name).startsWith(result)).toBe(true);
        expect(closingTailLength(kept)).toBe(0);
        expect(normaliseName(respell(name, spell.mode, spell.seps, spell.trailing))).toBe(result);
      }),
      { numRuns: 1000 },
    );
  });

  // Feature: account-join, Property 3: Normalisation collapses case, punctuation and an approved legal tail
  // Validates: Requirements 3.6 (a closing word not on the list stays in place)
  it('Property 3: a closing word that is not an approved tail stays', () => {
    const wordArb = fc
      .stringMatching(/^[a-z]{4,10}$/)
      .map((w) => `zq${w}`); // "zq" prefix: never an approved tail
    fc.assert(
      fc.property(nameArb, wordArb, spellArb, (name, word, spell) => {
        const variant = respell(`${name} ${word}`, spell.mode, [' '], '');
        const expected = [plain(name), word].filter(Boolean).join(' ');
        expect(normaliseName(variant)).toBe(expected);
      }),
      { numRuns: 1000 },
    );
  });

  // Feature: account-join, Property 4: Normalisation is idempotent
  // Validates: Requirements 3.3
  it('Property 4: normalising a normalised name changes nothing', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          nameArb,
          fc.tuple(nameArb, spellArb, tailArb).map(([n, s, t]) =>
            respell(`${n} ${t}`, s.mode, s.seps, s.trailing),
          ),
          fc.string(),
        ),
        (name) => {
          const once = normaliseName(name);
          expect(normaliseName(once)).toBe(once);
        },
      ),
      { numRuns: 500 },
    );
  });

  // Feature: account-join, Property 5: Distinct institutions normalise to distinct names
  // Validates: Requirements 3.2
  it('Property 5: institutions that differ in more than case, punctuation and a tail get different names', () => {
    // Test-side view: letters and digits only, approved tails stripped from the end.
    // Over-stripping here only removes pairs from the precondition, never adds them.
    const compactTails = tailTokens.map((t) => t.join('')).sort((a, b) => b.length - a.length);
    const compact = (name: string): string => {
      let c = plain(name).replace(/ /g, '');
      for (;;) {
        const tail = compactTails.find((t) => t.length < c.length && c.endsWith(t));
        if (!tail) return c;
        c = c.slice(0, -tail.length);
      }
    };
    const normalised = institutions.map((i) => normaliseName(i.name));
    const groups = new Map<string, number[]>();
    normalised.forEach((n, i) => groups.set(n, [...(groups.get(n) ?? []), i]));
    // Every pair that the normaliser sets equal, so none is left to chance.
    const collidingPairs: [number, number][] = [];
    for (const idx of groups.values()) {
      for (let a = 0; a < idx.length; a++) {
        for (let b = a + 1; b < idx.length; b++) collidingPairs.push([idx[a], idx[b]]);
      }
    }
    const randomPair = fc.tuple(
      fc.nat({ max: institutions.length - 1 }),
      fc.nat({ max: institutions.length - 1 }),
    );
    const pairArb =
      collidingPairs.length > 0
        ? fc.oneof(fc.constantFrom(...collidingPairs), randomPair)
        : randomPair;

    fc.assert(
      fc.property(pairArb, ([i, j]) => {
        fc.pre(i !== j);
        fc.pre(compact(names[i]) !== compact(names[j]));
        expect(
          normalised[i],
          `pair: "${names[i]}" (CERT ${institutions[i].cert}) and "${names[j]}" (CERT ${institutions[j].cert})`,
        ).not.toBe(normalised[j]);
      }),
      { numRuns: 1000 },
    );
  });
});

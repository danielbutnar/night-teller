// Example tests for src/join/normalise-name.ts (spec: account-join, task 5.1).
// Names below are made-up placeholders, not bank names.
import { describe, expect, it } from 'vitest';
import { LEGAL_TAILS, normaliseName } from '../src/join/normalise-name.js';

// The list Daniel approved at the design review (design.md, normalise-name.ts).
const APPROVED_TAILS = [
  'National Association',
  'N.A.',
  'N A',
  'Incorporated',
  'Inc.',
  'Inc',
  'Corporation',
  'Corp.',
  'Corp',
  'Company',
  'Co.',
  'Co',
  'FSB',
  'F.S.B.',
  'SSB',
  'S.S.B.',
];

const BASE = 'Zorblat Quux Harbour';
const BASE_NORMALISED = 'zorblat quux harbour';

describe('normaliseName', () => {
  // Requirement 3.1
  it('National Association and N.A. normalise alike', () => {
    expect(normaliseName(`${BASE} National Association`)).toBe(
      normaliseName(`${BASE} N.A.`),
    );
    expect(normaliseName(`${BASE} National Association`)).toBe(BASE_NORMALISED);
  });

  // Requirements 3.1, 3.5
  describe('every entry of the approved legal-tail list is removed when it closes the name', () => {
    it('the exported list holds exactly the approved entries', () => {
      expect([...LEGAL_TAILS].sort()).toEqual([...APPROVED_TAILS].sort());
    });

    for (const tail of APPROVED_TAILS) {
      it(`removes "${tail}" at the end`, () => {
        expect(normaliseName(`${BASE} ${tail}`)).toBe(BASE_NORMALISED);
      });

      it(`removes "${tail}" at the end, in other case`, () => {
        expect(normaliseName(`${BASE.toUpperCase()} ${tail.toLowerCase()}`)).toBe(
          BASE_NORMALISED,
        );
      });
    }

    it('removes two tails in a row', () => {
      expect(normaliseName(`${BASE} Co. Inc.`)).toBe(BASE_NORMALISED);
      expect(normaliseName(`${BASE}, FSB, National Association`)).toBe(
        BASE_NORMALISED,
      );
      expect(normaliseName(`${BASE} Corporation N A`)).toBe(BASE_NORMALISED);
    });
  });

  // Requirement 3.6
  it('a closing word not on the list (made-up) stays in place', () => {
    expect(normaliseName(`${BASE} Wibblewick`)).toBe(
      `${BASE_NORMALISED} wibblewick`,
    );
    expect(normaliseName(`${BASE} Wibblewick Inc`)).toBe(
      `${BASE_NORMALISED} wibblewick`,
    );
  });

  // Requirement 3.5
  it('a tail in the middle of a name stays', () => {
    expect(normaliseName('Zorblat Inc Quux Harbour')).toBe(
      'zorblat inc quux harbour',
    );
    expect(normaliseName('Zorblat Co Quux Harbour Corp')).toBe(
      'zorblat co quux harbour',
    );
  });

  // Requirement 3.5
  it('a name that normalises to empty returns the empty string', () => {
    expect(normaliseName('Inc.')).toBe('');
    expect(normaliseName('N.A. Inc')).toBe('');
    expect(normaliseName('')).toBe('');
  });

  // Requirement 3.7
  it('the approved list holds no distinguishing word such as Bank or Trust', () => {
    const distinguishing = [
      'bank',
      'trust',
      'savings',
      'federal',
      'credit',
      'union',
      'financial',
      'national',
    ];
    expect(LEGAL_TAILS.length).toBeGreaterThan(0);
    for (const tail of LEGAL_TAILS) {
      const words = tail.toLowerCase().split(/[^a-z]+/).filter(Boolean);
      for (const word of distinguishing) {
        // "National" only occurs as part of the generic form "National Association".
        if (word === 'national' && tail === 'National Association') continue;
        expect(words, `tail "${tail}"`).not.toContain(word);
      }
    }
  });
});

// Requirement 3.8 (a row whose closing words are not on the list and that no step
// ties is reported Untied) is checked through the join in tests/join.test.ts (task 7.1).

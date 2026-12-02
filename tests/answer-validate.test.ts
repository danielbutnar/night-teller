import { describe, it, expect } from 'vitest';
import {
  validateReach,
  validatePostcodeText,
  computeAnswer,
  INVALID_REACH_MESSAGE,
  INVALID_POSTCODE_MESSAGE,
  type SourceDates,
  type LeftOutCounts,
} from '../src/answer/answer.js';

const sourceDates: SourceDates = {
  registerReadAt: '2026-01-01T00:00:00Z',
  officesReadAt: '2026-01-02T00:00:00Z',
  gazetteerReadAt: '2026-01-03T00:00:00Z',
};
const leftOut: LeftOutCounts = { offices: 0, gazetteerRows: 0 };

function run(postcodeText: string, reach: number) {
  return computeAnswer(
    postcodeText,
    reach,
    { centres: new Map(), leftOut: 0 },
    new Map(),
    [],
    [],
    sourceDates,
    leftOut,
  );
}

describe('request validation', () => {
  it('validateReach is true only for a finite number greater than zero; NaN, Infinity, 0 and negative numbers are rejected', () => {
    // Requirements 1.5, 1.6
    expect(validateReach(0.001)).toBe(true);
    expect(validateReach(10)).toBe(true);
    expect(validateReach(NaN)).toBe(false);
    expect(validateReach(Infinity)).toBe(false);
    expect(validateReach(-Infinity)).toBe(false);
    expect(validateReach(0)).toBe(false);
    expect(validateReach(-0)).toBe(false);
    expect(validateReach(-1)).toBe(false);
    expect(validateReach('10')).toBe(false);
    expect(validateReach(undefined)).toBe(false);
    expect(validateReach(null)).toBe(false);
  });

  it('validatePostcodeText is true only for exactly five characters, each 0 to 9, no trimming or normalisation (leading space, trailing newline, nine-digit text, letters rejected)', () => {
    // Requirements 2.5, 2.8
    expect(validatePostcodeText('12345')).toBe(true);
    expect(validatePostcodeText('00501')).toBe(true);
    expect(validatePostcodeText(' 1234')).toBe(false);
    expect(validatePostcodeText('1234\n')).toBe(false);
    expect(validatePostcodeText('12345\n')).toBe(false);
    expect(validatePostcodeText(' 12345')).toBe(false);
    expect(validatePostcodeText('123456789')).toBe(false);
    expect(validatePostcodeText('12345-6789')).toBe(false);
    expect(validatePostcodeText('1234a')).toBe(false);
    expect(validatePostcodeText('abcde')).toBe(false);
    expect(validatePostcodeText('1234')).toBe(false);
    expect(validatePostcodeText('')).toBe(false);
    expect(validatePostcodeText('１２３４５')).toBe(false);
  });

  it('computeAnswer returns invalid-postcode before invalid-reach when both are wrong', () => {
    // Design, computeAnswer step 1
    const both = run('abc', 0);
    expect(both).toMatchObject({ kind: 'invalid-postcode' });
    expect(run('12345', 0)).toMatchObject({ kind: 'invalid-reach' });
    expect(run('abc', 10)).toMatchObject({ kind: 'invalid-postcode' });
  });

  it("a rejected request names the exact sentences 'the Reach must be a number greater than zero' and 'a five-digit postcode is needed'", () => {
    // Requirements 1.6, 2.5
    // Design: RejectedRequest is its kind alone; the caller says the sentence.
    expect(run('12345', NaN)).toEqual({ kind: 'invalid-reach' });
    expect(run('1234', 10)).toEqual({ kind: 'invalid-postcode' });
    expect(INVALID_REACH_MESSAGE).toBe('the Reach must be a number greater than zero');
    expect(INVALID_POSTCODE_MESSAGE).toBe('a five-digit postcode is needed');
  });
});

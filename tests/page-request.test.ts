import { describe, it, expect } from 'vitest';
import {
  trimPostcodeText,
  parseReachInput,
  validatePostcodeText,
  validateReach,
  INVALID_POSTCODE_MESSAGE,
  INVALID_REACH_MESSAGE,
} from '../src/page/request.js';
import {
  INVALID_POSTCODE_MESSAGE as ANSWER_POSTCODE_MESSAGE,
  INVALID_REACH_MESSAGE as ANSWER_REACH_MESSAGE,
} from '../src/answer/answer.js';

// Spec: plain-screen, task 3.1. Tests for src/page/request.ts (written in task 3.2).

describe('page request', () => {
  it('Req 9.6: five digits with spaces, tabs and a line break at the two ends are passed as the five digits alone', () => {
    // Requirements 9.6, 9.9
    const cases = [
      ' 89169',
      '89169 ',
      '  89169  ',
      '\t89169\t',
      '\n89169\n',
      '\r\n89169\r\n',
      ' \t\n89169 \t\r\n',
    ];
    for (const raw of cases) {
      const trimmed = trimPostcodeText(raw);
      expect(trimmed).toBe('89169');
      expect(validatePostcodeText(trimmed)).toBe(true);
    }
  });

  it('Req 9.6: a space between two digits, and five digits of another script, are passed as typed and rejected by `validatePostcodeText`', () => {
    // Requirements 9.6, 9.9
    const inner = '89 169';
    expect(trimPostcodeText(inner)).toBe(inner);
    expect(validatePostcodeText(trimPostcodeText(inner))).toBe(false);

    const arabicIndic = '\u0668\u0669\u0661\u0666\u0669';
    expect(trimPostcodeText(arabicIndic)).toBe(arabicIndic);
    expect(validatePostcodeText(trimPostcodeText(arabicIndic))).toBe(false);
  });

  it('Req 9.3: four digits, six digits, letters and nothing are rejected', () => {
    // Requirements 9.3, 9.9
    for (const raw of ['8916', '891691', 'abcde', 'Las V', '']) {
      expect(validatePostcodeText(trimPostcodeText(raw))).toBe(false);
    }
  });

  it('Req 9.4: `parseReachInput` gives NaN for an empty text, and `validateReach` rejects 0, a negative number, `abc` and NaN', () => {
    // Requirements 9.4, 9.9
    expect(parseReachInput('')).toBeNaN();
    expect(validateReach(parseReachInput(''))).toBe(false);
    expect(validateReach(parseReachInput('0'))).toBe(false);
    expect(validateReach(parseReachInput('-5'))).toBe(false);
    expect(validateReach(parseReachInput('abc'))).toBe(false);
    expect(validateReach(NaN)).toBe(false);
    expect(validateReach(parseReachInput('10'))).toBe(true);
  });

  it('Req 9.3, 9.4: `INVALID_POSTCODE_MESSAGE` and `INVALID_REACH_MESSAGE` exported by `request.ts` are the very values of `src/answer/answer.ts`', () => {
    // Requirements 9.3, 9.4
    expect(INVALID_POSTCODE_MESSAGE).toBe(ANSWER_POSTCODE_MESSAGE);
    expect(INVALID_REACH_MESSAGE).toBe(ANSWER_REACH_MESSAGE);
  });
});

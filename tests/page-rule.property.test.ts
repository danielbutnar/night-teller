import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { readRuleText, RULE_FILE_PATH } from '../src/page/rule.js';

const NUM_RUNS = 100;

const nonSpace = fc
  .string({ minLength: 1, maxLength: 1 })
  .filter((c) => c.trim() !== '');

// A body with at least one non-whitespace character, so the text is not "empty".
// It does not end in a carriage return, so "body + \n" has no other reading.
const body = fc
  .tuple(fc.string({ maxLength: 40 }), nonSpace, fc.string({ maxLength: 40 }))
  .map(([a, b, c]) => a + b + c)
  .filter((s) => !s.endsWith('\r'));

const lineBreak = fc.constantFrom('\n', '\r\n');

const whitespaceOnly = fc
  .array(fc.constantFrom(' ', '\t', '\n', '\r', '\u00a0', '\u2003', '\f', '\v'), { maxLength: 30 })
  .map((chars) => chars.join(''));

// Feature: plain-screen, Property 16 (reading half): the rule text is read back unchanged
// except for one final line break; whitespace-only text reports no text.
// Validates: Requirements 15.2, 10.7, 11.10
describe('Property 16 (reading half): readRuleText', () => {
  it('Req 15.2: for any text ending in a line break, only that one final line break is removed', () => {
    fc.assert(
      fc.property(body, lineBreak, (text, br) => {
        const result = readRuleText(text + br);
        expect(result).toEqual({ ok: true, ruleText: text });
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('Req 10.7: for any text of whitespace only, it reports no text and names the file', () => {
    fc.assert(
      fc.property(whitespaceOnly, (text) => {
        const result = readRuleText(text);
        expect(result.ok).toBe(false);
        if (!result.ok) {
          expect(result.message).toContain(RULE_FILE_PATH);
          expect(result.message).toContain('no text');
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('Req 11.10: for any text with a non-whitespace character, the returned text is a prefix of the input and differs by at most one line break', () => {
    fc.assert(
      fc.property(body, fc.option(lineBreak, { nil: '' }), (text, br) => {
        const input = text + br;
        const result = readRuleText(input);
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(input.startsWith(result.ruleText)).toBe(true);
          expect(input.length - result.ruleText.length).toBe(br.length);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

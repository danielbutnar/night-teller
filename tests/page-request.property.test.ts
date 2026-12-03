import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { trimPostcodeText } from '../src/page/request.js';

const EDGE = [' ', '\t', '\r', '\n'];
const edge = fc.array(fc.constantFrom(...EDGE), { maxLength: 6 }).map((a) => a.join(''));
// Any text, including characters that look like space but are not one of the four (e.g. NBSP).
const anyText = fc.string({ unit: 'binary', maxLength: 30 });
const oddSpaces = fc.constantFrom('\u00a0', '\u2003', '\f', '\v', '\u3000', '\ufeff');

// Feature: plain-screen, Property 9: only the two ends of the postcode text are trimmed
// Validates: Requirements 9.6
describe('Property 9: only the two ends of the postcode text are trimmed', () => {
  it('Req 9.6: spaces, tabs and line breaks at both ends are removed; the middle is unchanged', () => {
    fc.assert(
      fc.property(edge, anyText, edge, (pre, mid, post) => {
        // Make the core start and end with a non-edge character so the expected result is exact.
        const core = mid.replace(/^[ \t\r\n]+/, '').replace(/[ \t\r\n]+$/, '');
        expect(trimPostcodeText(pre + core + post)).toBe(core);
      }),
      { numRuns: 200 },
    );
  });

  it('Req 9.6: interior characters and other whitespace-like characters are never changed', () => {
    fc.assert(
      fc.property(edge, oddSpaces, anyText, oddSpaces, edge, (pre, a, mid, b, post) => {
        const core = a + mid + b;
        expect(trimPostcodeText(pre + core + post)).toBe(core);
      }),
      { numRuns: 200 },
    );
  });

  it('Req 9.6: trimming is idempotent and the result is always a substring of the input', () => {
    fc.assert(
      fc.property(anyText, (s) => {
        const t = trimPostcodeText(s);
        expect(trimPostcodeText(t)).toBe(t);
        expect(s.includes(t)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});

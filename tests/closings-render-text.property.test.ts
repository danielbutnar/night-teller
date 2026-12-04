import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { renderClosed } from '../src/closings/render.js';
import { allElements, makePage } from './page-fake-dom.js';

// Feature: closed-branches, Property 9: No field of a closing is ever rendered as markup or a link
// Validates: Requirements 5.5, 10.4

const NASTY = ['<', '>', '&', '<script>x</script>', '<a href="http://x.test">y</a>', 'https://example.test/p?q=1&r=2', '"', "'"];
const fieldArb = fc
  .array(fc.oneof(fc.constantFrom(...NASTY), fc.string({ maxLength: 6 })), { minLength: 1, maxLength: 5 })
  .map((parts) => parts.join(' '));

describe('closed branches rendered as text', () => {
  it('Requirement 5.5 and 10.4 (Property 9): a field holding markup or a web address appears only as text, in no anchor and no href', () => {
    fc.assert(
      fc.property(fieldArb, fieldArb, fieldArb, fc.boolean(), (name, address, zip, notRecorded) => {
        const { doc, root } = makePage('closings');
        renderClosed(doc as unknown as Document, root as unknown as HTMLElement, {
          kind: 'shown',
          branches: [{ instName: name, addressLine: address, offZip: zip, closingDate: '2020-01-01', positionNotRecorded: notRecorded }],
          summary: { closedTotalLine: 'Branch closings within reach: 1', beforeLine: 'before 2019: 0', yearLines: [] },
          dateLabel: 'FDIC branch history, read on made-up',
          noneClosedStatement: null,
        });
        for (const el of allElements(root)) {
          expect(['a', 'script', 'b', 'img', 'iframe']).not.toContain(el.tagName);
          expect(Object.keys(el.attributes).some((k) => k.toLowerCase() === 'href' || k.toLowerCase().startsWith('on'))).toBe(false);
        }
        expect(root.textContent).toContain(name);
        expect(root.textContent).toContain(address);
      }),
      { numRuns: 200 },
    );
  });
});

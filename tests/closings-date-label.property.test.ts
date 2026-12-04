import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildClosedView } from '../src/closings/view-model.js';
import { parseClosingsNote } from '../src/closings/read-closings.js';

// Feature: closed-branches, Property 12: The Closings_Date_Label carries the note's date unchanged
// Validates: Requirements 8.4

describe('Closings_Date_Label', () => {
  it('Requirement 8.4 (Property 12): the label is the fixed words and the note\'s requestedAt, character for character', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }), (requestedAt) => {
        const note = parseClosingsNote(JSON.stringify({ requestedAt, recordsReceived: 1 }));
        const v = buildClosedView({
          answerKind: 'located',
          closingsUsable: true,
          result: { list: [], summary: { closedTotal: 0, beforeCount: 0, yearCounts: [] }, unplacedCount: 0 },
          requestedAt: note.requestedAt,
          notLoadedPath: null,
          postcodeAsTyped: '00001',
          reachAsTyped: '10',
        });
        if (v.kind !== 'shown') throw new Error('expected shown');
        expect(v.dateLabel).toBe(`FDIC branch history, read on ${requestedAt}`);
        expect(v.dateLabel.endsWith(requestedAt)).toBe(true);
      }),
      { numRuns: 200 },
    );
  });
});

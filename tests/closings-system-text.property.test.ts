import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildClosedView, closedLabel, positionNote, type ClosedView } from '../src/closings/view-model.js';
import { closingWorldArb, runClosed } from './closings-generators.js';

// Feature: closed-branches, Property 13: System_Text stays inside the allowed claims
// Validates: Requirements 11.1, 11.2, 11.3, 11.5, 11.6, 11.7

const BANNED = ['free', 'no fee', 'no minimum', 'certified', 'guaranteed', 'every account', 'all banks', 'door to door'];
const FORBIDDEN_FIELDS = ['FRM_', 'CHANGECODE', 'TRANSNUM', 'UNINUM', 'ORG_ROLE_CDE', 'Left_Out', 'Unplaced'];
const PATHS = ['data/cache/fdic-closings.json', 'data/cache/fdic-closings.note.json'];

// The sentences the System itself writes for a view (not the INSTNAME, address or date fields of a History_Event).
function systemText(v: ClosedView): string[] {
  if (v.kind === 'hidden') return [];
  if (v.kind === 'not-loaded') return [v.message];
  const lines = [v.dateLabel, v.summary.closedTotalLine, v.summary.beforeLine];
  if (v.noneClosedStatement !== null) lines.push(v.noneClosedStatement);
  return lines;
}

function checkAllowed(sentences: string[]): void {
  for (const s of sentences) {
    const lower = s.toLowerCase();
    for (const w of BANNED) expect(lower).not.toContain(w);
    for (const f of FORBIDDEN_FIELDS) expect(s).not.toContain(f);
    expect(lower).not.toMatch(/\bclosed\b/);
    for (const m of lower.matchAll(/accounts?\b/g)) {
      expect(lower.slice(Math.max(0, (m.index ?? 0) - 9), m.index)).toBe('low-cost ');
    }
  }
}

const typed = fc.stringMatching(/^[0-9.]{1,8}$/);

describe('System_Text of the closed branches', () => {
  it('Requirement 11.1, 11.2, 11.3 and 11.6 (Property 13): every view of every Answer kind and loadability stays inside the allowed words', () => {
    fc.assert(
      fc.property(
        closingWorldArb,
        fc.constantFrom<'located' | 'not-located'>('located', 'not-located'),
        fc.boolean(),
        fc.constantFrom(...PATHS),
        typed,
        typed,
        fc.stringMatching(/^[0-9TZ:.-]{1,24}$/),
        (w, answerKind, usable, path, pc, reach, requestedAt) => {
          const real = runClosed(w, 10, w.records).closed;
          const view = buildClosedView({
            answerKind,
            closingsUsable: usable,
            result: usable ? real : null,
            requestedAt: usable ? requestedAt : null,
            notLoadedPath: usable ? null : path,
            postcodeAsTyped: pc,
            reachAsTyped: reach,
          });
          checkAllowed(systemText(view));
          // The view holds no field beyond those of Requirement 11.5, and no count the run did not make.
          const json = JSON.stringify(view);
          for (const f of FORBIDDEN_FIELDS) expect(json).not.toContain(f);
          if (view.kind === 'shown') {
            for (const b of view.branches) {
              expect(Object.keys(b).sort()).toEqual(['addressLine', 'closingDate', 'instName', 'offZip', 'positionNotRecorded']);
            }
          }
        },
      ),
      { numRuns: 200 },
    );
  });

  it('Requirement 11.1 (Property 13): "closed" stands in the Closed_Label with its date, and the Position_Note holds no banned word', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/), fc.stringMatching(/^[0-9]{5}$/), (date, zip) => {
        expect(closedLabel(date)).toBe(`closed in the FDIC register on ${date}`);
        checkAllowed([positionNote(zip)]);
      }),
      { numRuns: 100 },
    );
  });
});

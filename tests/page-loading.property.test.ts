import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { CORE_FILES, FILE_ORDER, firstFailure } from '../src/page/loading.js';
import { RULE_FILE_PATH } from '../src/page/rule.js';

const NUM_RUNS = 100;

type Slot =
  | { kind: 'text'; text: string }
  | { kind: 'error'; reason: string }
  | { kind: 'absent' };

const goodText = fc
  .string({ minLength: 1, maxLength: 30 })
  .filter((s) => s.trim() !== '');

const emptyLike = fc
  .array(fc.constantFrom('', ' ', '\t', '\n', '\r\n', '\u00a0'), { maxLength: 6 })
  .map((a) => a.join(''));

const failReason = fc.string({ maxLength: 30 });

// Any file: readable text (possibly empty for non-rule files), an Error, or no entry.
const slotFor = (path: string): fc.Arbitrary<Slot> => {
  const text =
    path === RULE_FILE_PATH
      ? fc.oneof(goodText, emptyLike).map((t) => ({ kind: 'text', text: t }) as Slot)
      : fc.oneof(goodText, fc.constant('')).map((t) => ({ kind: 'text', text: t }) as Slot);
  return fc.oneof(
    { weight: 4, arbitrary: text },
    { weight: 2, arbitrary: failReason.map((reason) => ({ kind: 'error', reason }) as Slot) },
    { weight: 1, arbitrary: fc.constant({ kind: 'absent' } as Slot) },
  );
};

const scenario = fc.tuple(...CORE_FILES.map(slotFor));

function build(slots: Slot[]): Map<string, string | Error> {
  const m = new Map<string, string | Error>();
  FILE_ORDER.forEach((p, i) => {
    const s = slots[i];
    if (s === undefined) m.set(p, 'text'); // the two closings files: present, and never a reason to fail
    else if (s.kind === 'text') m.set(p, s.text);
    else if (s.kind === 'error') m.set(p, new Error(s.reason));
  });
  return m;
}

// Independent statement of which file fails: not text, or the Rule_File with no non-space text.
function expectedFirst(slots: Slot[]): string | undefined {
  for (let i = 0; i < CORE_FILES.length; i++) {
    const s = slots[i];
    if (s.kind !== 'text') return CORE_FILES[i];
    if (CORE_FILES[i] === RULE_FILE_PATH && s.text.trim() === '') return CORE_FILES[i];
  }
  return undefined;
}

// Feature: plain-screen, Property 10: the first file to fail, in FILE_ORDER, is the one named by firstFailure
// Validates: Requirements 10.1, 10.2, 10.3, 10.5, 10.7
describe('Property 10: firstFailure names the first failing file in FILE_ORDER', () => {
  it('Req 10.1: the nine paths are the ones checked, and none failing gives ok with all nine', () => {
    fc.assert(
      fc.property(fc.tuple(...CORE_FILES.map(() => goodText)), (texts) => {
        const m = new Map<string, string | Error>();
        FILE_ORDER.forEach((p, i) => m.set(p, texts[i] ?? 'closings text'));
        const r = firstFailure(m);
        expect(r.ok).toBe(true);
        if (r.ok) {
          expect(r.byPath.size).toBe(9);
          CORE_FILES.forEach((p, i) => expect(r.byPath.get(p)).toBe(texts[i]));
        }
      }),
      { numRuns: NUM_RUNS },
    );
    expect(FILE_ORDER.length).toBe(11);
    expect(CORE_FILES.length).toBe(9);
  });

  it('Req 10.2: the failure names the first failing path in FILE_ORDER, whatever follows it', () => {
    fc.assert(
      fc.property(scenario, (slots) => {
        const r = firstFailure(build(slots));
        const want = expectedFirst(slots);
        if (want === undefined) expect(r.ok).toBe(true);
        else {
          expect(r.ok).toBe(false);
          if (!r.ok) expect(r.path).toBe(want);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('Req 10.3: the failure message names the failing file', () => {
    fc.assert(
      fc.property(scenario, (slots) => {
        const r = firstFailure(build(slots));
        if (!r.ok) {
          expect(r.message).toContain(r.path);
          expect(r.message.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('Req 10.5: a path with no entry, or an Error, fails like any other unreadable file', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: CORE_FILES.length - 1 }),
        fc.boolean(),
        failReason,
        (idx, useError, reason) => {
          const m = new Map<string, string | Error>();
          FILE_ORDER.forEach((p) => m.set(p, 'text'));
          if (useError) m.set(CORE_FILES[idx], new Error(reason));
          else m.delete(CORE_FILES[idx]);
          const r = firstFailure(m);
          expect(r.ok).toBe(false);
          if (!r.ok) expect(r.path).toBe(CORE_FILES[idx]);
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });

  it('Req 10.7: a Rule_File with empty or whitespace-only text fails, and is named', () => {
    fc.assert(
      fc.property(emptyLike, (blank) => {
        const m = new Map<string, string | Error>();
        FILE_ORDER.forEach((p) => m.set(p, 'text'));
        m.set(RULE_FILE_PATH, blank);
        const r = firstFailure(m);
        expect(r.ok).toBe(false);
        if (!r.ok) expect(r.path).toBe(RULE_FILE_PATH);
      }),
      { numRuns: NUM_RUNS },
    );
  });
});

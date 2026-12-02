// Task 15.1 (spec: postcode-answer). Made-up institutions, rows, offices and gazetteer values only.
import { describe, expect, it } from 'vitest';
import { compute, inst, office, row, makeGazetteer } from './answer-generators.js';

const FORBIDDEN = ['free', 'no fee', 'no minimum', 'certified', 'guaranteed', 'every account', 'all banks'];

function holdsNone(text: string): string[] {
  const lower = text.toLowerCase();
  return FORBIDDEN.filter((w) => lower.includes(w));
}

describe('answer wording', () => {
  // Requirements 9.1, 7.4, 9.7
  it("the sentences the System writes for a list, for none nearby, and for a postcode not in the gazetteer hold none of 'free', 'no fee', 'no minimum', 'certified', 'guaranteed', 'every account', 'all banks'", () => {
    const institutions = [inst(1), inst(2)];
    const rows = [row(1, 1), row(2, 2)];

    // Listed: neutral cells, so everything in the answer is the System's own text or made-up data.
    const listed = compute(rows, institutions, [office(1, 11, 0.01), office(2, 21, 0.02)]);
    expect(listed.kind).toBe('listed');
    expect(holdsNone(JSON.stringify(listed))).toEqual([]);

    // None nearby: the offices lie far beyond the reach.
    const none = compute(rows, institutions, [office(1, 11, 5), office(2, 21, 6)], 10);
    expect(none.kind).toBe('none-nearby');
    expect(holdsNone(JSON.stringify(none))).toEqual([]);
    if (none.kind === 'none-nearby') expect(none.statement.length).toBeGreaterThan(0);

    // Postcode not in the gazetteer.
    const missing = compute(rows, institutions, [office(1, 11, 0.01)], 10, '00002', makeGazetteer());
    expect(missing.kind).toBe('postcode-not-in-gazetteer');
    expect(holdsNone(JSON.stringify(missing))).toEqual([]);
    if (missing.kind === 'postcode-not-in-gazetteer') expect(missing.statement.length).toBeGreaterThan(0);
  });

  // Requirement 11.11 of plain-screen (Low_Cost_Name), allowed by Daniel under its Requirement 13.10
  it('Req 11.11: the statement of a none-nearby Answer begins with "no low-cost account of the table is at a bank"', () => {
    const none = compute([row(1, 1)], [inst(1)], [office(1, 11, 5)], 10);
    expect(none.kind).toBe('none-nearby');
    if (none.kind === 'none-nearby') {
      expect(none.statement.startsWith('no low-cost account of the table is at a bank')).toBe(true);
    }
  });
  // Requirements 9.6, 9.7
  it('a made-up account name that contains one of those words is carried unchanged in a listed answer', () => {
    const names = FORBIDDEN.map((w) => `Made-up ${w.toUpperCase()} and ${w} Plan`);
    names.forEach((name, i) => {
      const cert = i + 1;
      const answer = compute([row(1, cert, { accountName: name })], [inst(cert)], [office(cert, 100 + i, 0.01)]);
      expect(answer.kind).toBe('listed');
      if (answer.kind === 'listed') {
        expect(answer.listed).toHaveLength(1);
        expect(answer.listed[0].accountName).toBe(name);
      }
    });
  });
});

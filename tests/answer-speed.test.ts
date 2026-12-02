import { describe, expect, it } from 'vitest';
import { computeAnswer } from '../src/answer/answer.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import type { JoinResult } from '../src/join/join.js';
import type { Office } from '../src/offices/read-offices.js';

// A small deterministic generator, so the made-up inputs are the same on every run.
function makeRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('computeAnswer speed (Requirement 13.8)', () => {
  it('computeAnswer over made-up copies of 40,000 gazetteer rows and 5,000 offices, both built in memory and already read, takes under one second', () => {
    const random = makeRandom(12345);

    // 40,000 made-up gazetteer rows, already read.
    const centres = new Map<string, { lat: number; lon: number }>();
    for (let i = 0; i < 40000; i++) {
      centres.set(String(i).padStart(5, '0'), {
        lat: 35 + random() * 5,
        lon: -120 + random() * 6,
      });
    }

    // 5,000 made-up offices of 200 made-up institutions, already read.
    const offices: Office[] = [];
    for (let i = 0; i < 5000; i++) {
      offices.push({
        cert: 1000 + (i % 200),
        officeNumber: 900000 + i,
        lat: 35 + random() * 5,
        lon: -120 + random() * 6,
        address: { street: `${i} Made-up Street`, city: 'Madeup', zip: '00000' },
        openFullService: random() < 0.9,
      });
    }

    // 200 made-up account rows, each tied to one made-up institution.
    const rows: AccountRow[] = [];
    const joinResults = new Map<number, JoinResult>();
    for (let i = 0; i < 200; i++) {
      rows.push({
        row: i + 1,
        bankNameOnPage: `Made-up Bank ${i}`,
        legalNameOnPage: '',
        accountName: `Made-up Account ${i}`,
        pageAddress: `made-up-${i}.example`,
        monthlyFee: '',
        feeWaivedHow: '',
        openingDeposit: '',
        overdraftRule: '',
        pageSaysMeetsStandards: '',
        whoMayOpenOnPage: '',
        dateRead: '2026-01-01',
      });
      joinResults.set(i + 1, {
        outcome: 'tied',
        institution: { name: `Made-up Institution ${i}`, cert: 1000 + i, webAddr: '' },
        addressMissing: false,
      });
    }

    const sourceDates = {
      registerReadAt: '2026-01-01',
      officesReadAt: '2026-01-01',
      gazetteerReadAt: '2026-01-01',
    };
    const leftOut = { offices: 0, gazetteerRows: 0 };

    // Only computeAnswer is timed; the inputs above are already built.
    const start = performance.now();
    const answer = computeAnswer('20000', 500, { centres, leftOut: 0 }, joinResults, offices, rows, sourceDates, leftOut);
    const elapsedMs = performance.now() - start;

    expect(answer.kind).toBe('listed');
    expect(elapsedMs).toBeLessThan(1000);
  });
});

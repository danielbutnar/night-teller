import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAccountsTable } from '../src/accounts/read-accounts-table.js';
import { parseTradeNamesTable } from '../src/accounts/trade-names-table.js';
import { parseRegister, parseRegisterNote } from '../src/register/read-register.js';
import { parseOffices, parseOfficesNote } from '../src/offices/read-offices.js';
import { parseGazetteer, parseGazetteerNote } from '../src/gazetteer/read-gazetteer.js';
import { joinAccounts } from '../src/join/join.js';
import { computeAnswer, type Answer } from '../src/answer/answer.js';

// Feature: postcode-answer, integration test. Validates: Requirements 7.5, 10.1, 10.2, 10.3.
// Reads the real saved copies and tables, read only. Writes no file, opens no network
// connection and never opens the keys file.

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...parts: string[]) => readFileSync(join(root, ...parts), 'utf8');

const HANDFUL = 5;
const REACH_KM = 10;

describe('computeAnswer over the real saved copies and the real tables', () => {
  it('completes and returns one of the three answer kinds for a handful of Nevada postcodes', () => {
    const table = parseAccountsTable(read('data', 'accounts', 'accounts.csv'));
    const tradeNames = parseTradeNamesTable(read('data', 'accounts', 'trade-names.csv'));
    const institutions = parseRegister(read('data', 'cache', 'fdic-institutions.json'));
    const registerNote = parseRegisterNote(read('data', 'cache', 'fdic-institutions.note.json'));
    const offices = parseOffices(read('data', 'cache', 'fdic-offices.json'));
    const officesNote = parseOfficesNote(read('data', 'cache', 'fdic-offices.note.json'));
    const gazetteer = parseGazetteer(read('data', 'cache', 'census-gazetteer.txt'));
    const gazetteerNote = parseGazetteerNote(read('data', 'cache', 'census-gazetteer.note.json'));

    const postcodeFile = JSON.parse(read('docs', 'research', 'postcodes-nevada.json'));
    expect(Array.isArray(postcodeFile.drawn)).toBe(true);
    const postcodes: string[] = postcodeFile.drawn
      .slice(0, HANDFUL)
      .map((d: { zcta: string }) => d.zcta);
    expect(postcodes.length).toBeGreaterThan(0);

    const joinResults = joinAccounts(table.rows, institutions, tradeNames);
    const sourceDates = {
      registerReadAt: registerNote.requestedAt,
      officesReadAt: officesNote.requestedAt,
      gazetteerReadAt: gazetteerNote.requestedAt,
    };
    const leftOut = { offices: offices.leftOut, gazetteerRows: gazetteer.leftOut };

    for (const code of postcodes) {
      const answer = computeAnswer(
        code, REACH_KM, gazetteer, joinResults, offices.offices, table.rows, sourceDates, leftOut,
      );
      expect(['listed', 'none-nearby', 'postcode-not-in-gazetteer']).toContain(answer.kind);
      const a = answer as Answer;
      expect(a.sourceDates).toEqual(sourceDates);
      if (a.kind === 'listed') {
        expect(a.listed.length).toBeGreaterThanOrEqual(1);
        expect(a.listed.length).toBeLessThanOrEqual(5);
        expect(new Set(a.listed.map((l) => l.cert)).size).toBe(a.listed.length);
        for (const l of a.listed) expect(l.bankDistanceKm).toBeLessThanOrEqual(REACH_KM);
      }
    }
  });
});

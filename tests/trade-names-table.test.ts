import { describe, expect, it } from 'vitest';
import { parseTradeNamesTable } from '../src/accounts/trade-names-table.js';

// Made-up tables only. The names below are placeholders, not banks.
const HEADER = 'page_name,register_legal_name,where_read';

describe('parseTradeNamesTable', () => {
  // Requirement 12.1
  it('reads the three columns in order', () => {
    const text = [
      HEADER,
      'Alpha Brand,Alpha Holding Corporation,page one',
      'Beta Brand,Beta Holding Company,page two',
    ].join('\n');

    expect(parseTradeNamesTable(text)).toEqual([
      {
        pageName: 'Alpha Brand',
        registerLegalName: 'Alpha Holding Corporation',
        whereRead: 'page one',
      },
      {
        pageName: 'Beta Brand',
        registerLegalName: 'Beta Holding Company',
        whereRead: 'page two',
      },
    ]);
  });

  // Requirement 12.1 (comma-separated, quoted cells)
  it('keeps a comma inside a double-quoted cell in that cell', () => {
    const text = `${HEADER}\nAlpha Brand,"Alpha Holding, Corporation",page one`;

    expect(parseTradeNamesTable(text)).toEqual([
      {
        pageName: 'Alpha Brand',
        registerLegalName: 'Alpha Holding, Corporation',
        whereRead: 'page one',
      },
    ]);
  });

  // Requirement 12.2
  it('returns an empty table for a file holding only the header line', () => {
    expect(parseTradeNamesTable(HEADER)).toEqual([]);
    expect(parseTradeNamesTable(`${HEADER}\n`)).toEqual([]);
    expect(parseTradeNamesTable(`${HEADER}\r\n`)).toEqual([]);
  });

  // Requirements 12.5, 12.6
  it('throws and names line 1 when the header is wrong', () => {
    const text = 'page_name,legal_name,where_read\nAlpha Brand,Alpha Holding Corporation,page one';

    expect(() => parseTradeNamesTable(text)).toThrow(/\b1\b/);
  });

  // Requirements 12.5, 12.6
  it('throws when the header has a wrong number of cells, naming line 1', () => {
    const text = 'page_name,register_legal_name\nAlpha Brand,Alpha Holding Corporation';

    expect(() => parseTradeNamesTable(text)).toThrow(/\b1\b/);
  });

  // Requirements 12.5, 12.6
  it('throws when the header line is missing, naming line 1', () => {
    const text = 'Alpha Brand,Alpha Holding Corporation,page one';

    expect(() => parseTradeNamesTable(text)).toThrow(/\b1\b/);
  });

  // Requirements 12.5, 12.6
  it('throws and names the line when a line has too few cells', () => {
    const text = [
      HEADER,
      'Alpha Brand,Alpha Holding Corporation,page one',
      'Beta Brand,Beta Holding Company',
    ].join('\n');

    expect(() => parseTradeNamesTable(text)).toThrow(/\b3\b/);
  });

  // Requirements 12.5, 12.6
  it('throws and names the line when a line has too many cells', () => {
    const text = [
      HEADER,
      'Alpha Brand,Alpha Holding Corporation,page one,extra',
      'Beta Brand,Beta Holding Company,page two',
    ].join('\n');

    expect(() => parseTradeNamesTable(text)).toThrow(/\b2\b/);
  });
});

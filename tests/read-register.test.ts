import { describe, expect, it } from 'vitest';
import { parseRegister, parseRegisterNote } from '../src/register/read-register.js';

const REGISTER_FILE = 'data/cache/fdic-institutions.json';
const NOTE_FILE = 'data/cache/fdic-institutions.note.json';

// Made-up institutions. No bank name from the project's tables.
const made = (over: Record<string, unknown> = {}) => ({
  NAME: 'Example Test Institution',
  CERT: 90001,
  WEBADDR: 'www.example.test',
  CITY: 'Testville',
  STALP: 'ZZ',
  ...over,
});

function message(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    return (e as Error).message;
  }
  return '';
}

describe('parseRegister', () => {
  // Requirements 2.1, 2.3
  it('keeps NAME, CERT, WEBADDR and drops CITY and STALP', () => {
    const out = parseRegister(JSON.stringify([made()]));
    expect(out).toEqual([{ name: 'Example Test Institution', cert: 90001, webAddr: 'www.example.test' }]);
    expect(Object.keys(out[0]).sort()).toEqual(['cert', 'name', 'webAddr']);
  });

  // Requirement 2.3
  it('returns the same institutions when only CITY and STALP differ', () => {
    const a = parseRegister(JSON.stringify([made({ CITY: 'Alpha', STALP: 'AA' })]));
    const b = parseRegister(JSON.stringify([made({ CITY: 'Beta', STALP: 'BB' })]));
    expect(a).toEqual(b);
  });

  // Requirement 2.1
  it('keeps an empty WEBADDR as an empty string', () => {
    const out = parseRegister(JSON.stringify([made({ WEBADDR: '' })]));
    expect(out[0].webAddr).toBe('');
  });

  // Requirements 2.1, 4.2
  it('reads a null WEBADDR as an empty string', () => {
    const out = parseRegister(JSON.stringify([made({ WEBADDR: null })]));
    expect(out[0].webAddr).toBe('');
  });

  // Requirements 2.5, 2.7
  it('throws naming the register file when the text is not valid JSON', () => {
    expect(message(() => parseRegister('{not json'))).toContain(REGISTER_FILE);
  });

  // Requirements 2.5, 2.7
  it('throws naming the register file when the JSON is not an array', () => {
    expect(message(() => parseRegister(JSON.stringify({ NAME: 'x' })))).toContain(REGISTER_FILE);
  });

  // Requirements 2.5, 2.7
  it('throws naming the register file when an element is not an object', () => {
    expect(message(() => parseRegister(JSON.stringify([made(), 7])))).toContain(REGISTER_FILE);
  });

  // Requirements 2.5, 2.7
  it.each(['NAME', 'CERT', 'WEBADDR'])(
    'throws naming the register file when an object lacks %s',
    (field) => {
      const o: Record<string, unknown> = made();
      delete o[field];
      expect(message(() => parseRegister(JSON.stringify([o])))).toContain(REGISTER_FILE);
    },
  );
});

describe('parseRegisterNote', () => {
  // Requirement 2.4
  it('returns requestedAt', () => {
    const note = { requestedAt: '2026-01-02T03:04:05.000Z', institutionsReceived: 1 };
    expect(parseRegisterNote(JSON.stringify(note)).requestedAt).toBe('2026-01-02T03:04:05.000Z');
  });

  // Requirements 2.6, 2.7
  it('throws naming the note file when the text is not valid JSON', () => {
    expect(message(() => parseRegisterNote('nope'))).toContain(NOTE_FILE);
  });

  // Requirements 2.6, 2.7
  it('throws naming the note file when requestedAt is missing', () => {
    expect(message(() => parseRegisterNote(JSON.stringify({ institutionsReceived: 1 })))).toContain(NOTE_FILE);
  });

  // Requirements 2.6, 2.7
  it('throws naming the note file when the JSON is not an object', () => {
    expect(message(() => parseRegisterNote('[]'))).toContain(NOTE_FILE);
  });
});

// Requirements 2.5, 2.6, 2.7 for made-up missing and unreadable files:
// the runner's file-reading helper is tested in task 10.1 (tests/accept-runner.test.ts) and only cited here.

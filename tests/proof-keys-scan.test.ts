import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { REFUSED_TEXTS, findRefusedText } from '../powers/proof-kit/server/check-module.mjs';
import {
  PROJECT_ROOT,
  makeCaseFolder,
  removeCaseFolder,
} from '../powers/proof-kit/server/test-helpers.mjs';
import { folderExists, walkForRefusedTexts } from './proof-keys-walk.js';

// Spec proof-kit, task 9.2 (Requirement 16). Made-up folders only, under
// data/derived/proof-kit-tests/. Nothing here opens data/accounts/.

const PROOF_FOLDER = path.join(PROJECT_ROOT, 'proof');
const OTHER_TEXT = 'ZZ-other-words-on-the-line';

const made: string[] = [];
afterEach(() => {
  for (const folder of made.splice(0)) removeCaseFolder(folder);
});

function newCase(): string {
  const folder = makeCaseFolder() as string;
  made.push(folder);
  return path.join(folder, 'proof');
}

function plant(proof: string, depth: 1 | 2, text: string): string {
  const dir = depth === 1 ? proof : path.join(proof, 'sub');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'Planted.lean');
  fs.writeFileSync(file, `-- first line\n${OTHER_TEXT} ${text} ${OTHER_TEXT}\n`);
  return file;
}

// The failure message the Keys_Scan_Test gives: the file and the line, nothing else.
function failureMessage(hits: Array<{ file: string; line: number }>): string {
  return hits.map((h) => `${h.file}:${h.line}`).join('\n');
}

describe('Keys_Scan_Test on the repository proof folder', () => {
  const exists = folderExists(PROOF_FOLDER);
  const name = exists
    ? 'R16.1: no file under proof/, the Runner_File included, holds a Refused_Text'
    : 'R16.3: no proof folder was found, so there is nothing to scan (the test passes)';
  it(name, () => {
    const hits = walkForRefusedTexts(PROOF_FOLDER);
    expect(failureMessage(hits)).toBe('');
    if (!exists) expect(folderExists(PROOF_FOLDER)).toBe(false);
  });

  it('R16.3: the walk makes no proof folder when there is none', () => {
    const before = folderExists(PROOF_FOLDER);
    walkForRefusedTexts(PROOF_FOLDER);
    expect(folderExists(PROOF_FOLDER)).toBe(before);
  });
});

describe('Keys_Scan_Test failure message', () => {
  it('R16.2: names the file and the line and none of the line\'s other text', () => {
    const proof = newCase();
    const file = plant(proof, 2, REFUSED_TEXTS[0].text);
    const hits = walkForRefusedTexts(proof);
    expect(hits).toEqual([{ file, line: 2 }]);
    const message = failureMessage(hits);
    expect(message).toContain(file);
    expect(message).toContain(':2');
    expect(message).not.toContain(OTHER_TEXT);
    expect(message).not.toContain(REFUSED_TEXTS[0].text);
  });
});

describe('Keys_Scan_Test scan on made-up folders', () => {
  for (const depth of [1, 2] as const) {
    for (const entry of REFUSED_TEXTS) {
      it(`R16.6: finds the Refused_Text ${entry.text} in a file at depth ${depth}`, () => {
        const proof = newCase();
        const file = plant(proof, depth, entry.text);
        expect(walkForRefusedTexts(proof)).toEqual([{ file, line: 2 }]);
      });
    }
    for (const spelling of ['Data/Accounts', 'data\\accounts', 'KEYS.CSV']) {
      it(`R16.6: finds the spelling ${spelling} in a file at depth ${depth}`, () => {
        const proof = newCase();
        const file = plant(proof, depth, spelling);
        expect(walkForRefusedTexts(proof)).toEqual([{ file, line: 2 }]);
      });
    }
  }

  it('R16.6: a folder that holds none gives no hit', () => {
    const proof = newCase();
    plant(proof, 1, 'harmless words');
    plant(proof, 2, 'more harmless words');
    expect(walkForRefusedTexts(proof)).toEqual([]);
  });

  it('R16.6: an empty folder gives no hit', () => {
    const proof = newCase();
    expect(folderExists(proof)).toBe(true);
    expect(walkForRefusedTexts(proof)).toEqual([]);
  });

  it('R16.6: each made-up folder is removed after the case', () => {
    const proof = newCase();
    const top = path.dirname(proof);
    removeCaseFolder(top);
    made.length = 0;
    expect(fs.existsSync(top)).toBe(false);
  });
});

describe('Keys_Scan_Test matcher', () => {
  it('R16.4: uses the Check_Module matcher and its one list', () => {
    expect(typeof findRefusedText).toBe('function');
    expect(REFUSED_TEXTS.length).toBeGreaterThan(0);
    for (const entry of REFUSED_TEXTS) {
      expect(findRefusedText(`x ${entry.text} y`)).toEqual([{ text: entry.text, line: 1 }]);
    }
  });
});

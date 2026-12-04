import fs from 'node:fs';
import path from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { REFUSED_TEXTS } from '../powers/proof-kit/server/check-module.mjs';
import { makeCaseFolder, removeCaseFolder } from '../powers/proof-kit/server/test-helpers.mjs';
import { walkForRefusedTexts } from './proof-keys-walk.js';

// Feature: proof-kit, Property 10: The keys/accounts-folder scan finds a planted occurrence at any
// depth in any file. The walk reports exactly the planted file and line, file and line only, and
// nothing for a tree with no planted text.
// Validates: Requirements 16.1, 16.2, 16.4, 16.6.
//
// Made-up trees only, in folders made by makeCaseFolder under data/derived/proof-kit-tests/ and
// removed after each run. Nothing here opens data/accounts/ or the repository's proof/.
// The base texts come from the Check_Module's one list; the case and slash variants are made by
// transforming them.

const BASE_TEXTS: string[] = (REFUSED_TEXTS as ReadonlyArray<{ text: string }>).map((entry) => entry.text);

interface FileSpec {
  dirs: string[]; // folder names below the root, depth = dirs.length
  lines: string[]; // harmless lines
}

interface Tree {
  files: FileSpec[];
  eol: '\n' | '\r\n';
  finalEol: boolean;
}

interface Plant {
  fileIndex: number;
  lineIndex: number; // position in the file's lines where the planted line is inserted
  textIndex: number;
  caseBits: boolean[];
  backslash: boolean;
  before: string;
  after: string;
}

// Harmless text: letters, digits and spaces only, so it cannot hold a dot or a slash.
const harmless = fc.stringMatching(/^[a-zA-Z0-9 ]{0,20}$/);
const dirName = fc.constantFrom('d1', 'd2', 'd3', 'sub', 'deep');

const fileSpec: fc.Arbitrary<FileSpec> = fc.record({
  dirs: fc.array(dirName, { minLength: 0, maxLength: 4 }),
  lines: fc.array(harmless, { minLength: 0, maxLength: 6 }),
});

const tree: fc.Arbitrary<Tree> = fc.record({
  files: fc.array(fileSpec, { minLength: 0, maxLength: 6 }),
  eol: fc.constantFrom('\n' as const, '\r\n' as const),
  finalEol: fc.boolean(),
});

function plantFor(fileCount: number): fc.Arbitrary<Plant> {
  return fc.record({
    fileIndex: fc.nat({ max: Math.max(0, fileCount - 1) }),
    lineIndex: fc.nat({ max: 10 }),
    textIndex: fc.nat({ max: BASE_TEXTS.length - 1 }),
    caseBits: fc.array(fc.boolean(), { minLength: 32, maxLength: 32 }),
    backslash: fc.boolean(),
    before: harmless,
    after: harmless,
  });
}

// A tree and, when it has a file, a plant for it.
const treeAndPlant: fc.Arbitrary<{ tree: Tree; plant: Plant }> = tree
  .filter((t) => t.files.length > 0)
  .chain((t) => plantFor(t.files.length).map((plant) => ({ tree: t, plant })));

/** The base text with letter case varied bit by bit, and the slash turned to a backslash if asked. */
function variant(base: string, caseBits: boolean[], backslash: boolean): string {
  let out = '';
  for (let i = 0; i < base.length; i++) {
    let c = base[i];
    if (c === '/' && backslash) c = '\\';
    out += caseBits[i % caseBits.length] ? c.toUpperCase() : c.toLowerCase();
  }
  return out;
}

interface Written {
  root: string;
  plantedFile?: string;
  plantedLine?: number;
  plantedText?: string;
}

function writeTree(root: string, t: Tree, plant?: Plant): Written {
  const written: Written = { root };
  t.files.forEach((spec, i) => {
    const dir = path.join(root, ...spec.dirs);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `f${i}.txt`);
    const lines = spec.lines.slice();
    if (plant && plant.fileIndex === i) {
      const text = variant(BASE_TEXTS[plant.textIndex], plant.caseBits, plant.backslash);
      const at = Math.min(plant.lineIndex, lines.length);
      lines.splice(at, 0, `${plant.before} ${text} ${plant.after}`);
      written.plantedFile = file;
      written.plantedLine = at + 1;
      written.plantedText = text;
    }
    let content = lines.join(t.eol);
    if (t.finalEol && lines.length > 0) content += t.eol;
    fs.writeFileSync(file, content);
  });
  return written;
}

function inCase<T>(run: (root: string) => T): T {
  const folder = makeCaseFolder() as string;
  try {
    const root = path.join(folder, 'proof');
    fs.mkdirSync(root, { recursive: true });
    return run(root);
  } finally {
    removeCaseFolder(folder);
  }
}

function expectOnlyThePlant(t: Tree, plant: Plant): void {
  inCase((root) => {
    const written = writeTree(root, t, plant);
    const hits = walkForRefusedTexts(root);
    expect(hits).toEqual([{ file: written.plantedFile, line: written.plantedLine }]);
    for (const hit of hits) {
      expect(Object.keys(hit).sort()).toEqual(['file', 'line']);
      expect(JSON.stringify(hit)).not.toContain(written.plantedText as string);
    }
  });
}

const plantAt = (over: Partial<Plant>): Plant => ({
  fileIndex: 0,
  lineIndex: 0,
  textIndex: 0,
  caseBits: Array.from({ length: 32 }, () => false),
  backslash: false,
  before: 'before',
  after: 'after',
  ...over,
});

describe('Keys_Scan_Test walk properties', () => {
  it('Property 10: the walk reports exactly the planted file and line, and nothing else', () => {
    fc.assert(
      fc.property(treeAndPlant, ({ tree: t, plant }) => {
        expectOnlyThePlant(t, plant);
      }),
      { numRuns: 100 },
    );
  });

  it('Property 10: a tree with no planted text gives no hit', () => {
    fc.assert(
      fc.property(tree, (t) => {
        inCase((root) => {
          writeTree(root, t);
          expect(walkForRefusedTexts(root)).toEqual([]);
        });
      }),
      { numRuns: 100 },
    );
  });
});

describe('Keys_Scan_Test walk, awkward trees', () => {
  const oneFile = (lines: string[], eol: '\n' | '\r\n', finalEol: boolean): Tree => ({
    files: [{ dirs: [], lines }],
    eol,
    finalEol,
  });

  it('R16.6: an empty tree gives no hit', () => {
    inCase((root) => {
      expect(walkForRefusedTexts(root)).toEqual([]);
    });
  });

  it('R16.6: a tree of one empty file gives no hit', () => {
    inCase((root) => {
      writeTree(root, oneFile([], '\n', false));
      expect(walkForRefusedTexts(root)).toEqual([]);
    });
  });

  it('R16.1: the text on the first line is found at line 1', () => {
    expectOnlyThePlant(oneFile(['a', 'b'], '\n', true), plantAt({ lineIndex: 0 }));
  });

  it('R16.1: the text on the last line with no trailing newline is found', () => {
    expectOnlyThePlant(oneFile(['a', 'b', 'c'], '\n', false), plantAt({ lineIndex: 3, textIndex: BASE_TEXTS.length - 1 }));
  });

  it('R16.1: CRLF line endings keep the line number', () => {
    for (let textIndex = 0; textIndex < BASE_TEXTS.length; textIndex++) {
      expectOnlyThePlant(
        oneFile(['a', 'b', 'c'], '\r\n', true),
        plantAt({ lineIndex: 2, textIndex, backslash: true }),
      );
      expectOnlyThePlant(oneFile(['a', 'b'], '\r\n', false), plantAt({ lineIndex: 2, textIndex }));
    }
  });
});

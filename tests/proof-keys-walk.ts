// Walk helper for the Keys_Scan_Test (spec: proof-kit, Requirement 16). Not a test file.
// It carries no list and no matcher of its own: findRefusedText of the Check_Module decides.
// It never makes a folder and never returns or prints any text of a matched line.
import fs from 'node:fs';
import path from 'node:path';
import { findRefusedText } from '../powers/proof-kit/server/check-module.mjs';

export interface RefusedTextHit {
  file: string; // the file's path, built from the folder that was given
  line: number; // 1-based
}

/** True when `folder` exists and is a folder. Makes nothing. */
export function folderExists(folder: string): boolean {
  try {
    return fs.statSync(folder).isDirectory();
  } catch {
    return false;
  }
}

function filesUnder(folder: string, found: string[]): void {
  const entries = fs.readdirSync(folder, { withFileTypes: true });
  entries.sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
  for (const entry of entries) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      filesUnder(full, found);
    } else if (entry.isFile()) {
      found.push(full);
    } else if (entry.isSymbolicLink()) {
      // A link to a file is read; a link to a folder is not followed, so a loop cannot occur.
      try {
        if (fs.statSync(full).isFile()) found.push(full);
      } catch {
        // a broken link holds no text
      }
    }
  }
}

/**
 * Every file under `folder`, at any depth, read as text (a binary file is read as text too).
 * Returns { file, line } for each line that findRefusedText reports, in file order then line
 * order. A missing folder gives an empty result; folderExists tells the two cases apart.
 */
export function walkForRefusedTexts(folder: string): RefusedTextHit[] {
  if (!folderExists(folder)) return [];
  const files: string[] = [];
  filesUnder(folder, files);
  const hits: RefusedTextHit[] = [];
  for (const file of files) {
    const text = fs.readFileSync(file).toString('utf8');
    for (const hit of findRefusedText(text) as Array<{ line: number }>) {
      hits.push({ file, line: hit.line });
    }
  }
  return hits;
}

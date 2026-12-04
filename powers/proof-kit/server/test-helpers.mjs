// Shared helpers for the tests of the proof-kit power. This file is not a test.
// Plain Node, no package. It holds its own way of finding Lean (Requirements
// 7.2 and 7.3) and does not import the Check_Module.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

// powers/proof-kit/server -> project root (three levels up). Never process.cwd().
export const PROJECT_ROOT = path.resolve(HERE, "..", "..", "..");
export const FIXTURES_DIR = path.join(HERE, "fixtures");
export const CASE_ROOT = path.join(PROJECT_ROOT, "data", "derived", "proof-kit-tests");

// Makes data/derived/proof-kit-tests/<random>/ holding `.kiro/` and `proof/`.
// Parent folders are created as needed. Returns the absolute path of the folder.
export function makeCaseFolder() {
  const folder = path.join(CASE_ROOT, crypto.randomBytes(8).toString("hex"));
  fs.mkdirSync(path.join(folder, ".kiro"), { recursive: true });
  fs.mkdirSync(path.join(folder, "proof"), { recursive: true });
  return folder;
}

// Copies a Fixture (a file name inside server/fixtures/) into the case folder's
// `proof/` folder. `depth` is the number of folders below `proof/` (0 puts the
// file directly in `proof/`; 1 puts it in `proof/d1/`; 2 in `proof/d1/d2/`).
// `name` is the file name it gets (default: the fixture's own name).
// Returns the absolute path of the copy.
export function copyFixture(caseFolder, fixtureName, { depth = 0, name = fixtureName } = {}) {
  if (!Number.isInteger(depth) || depth < 0) {
    throw new Error(`copyFixture: depth must be a whole number of 0 or more, got ${depth}`);
  }
  const source = path.join(FIXTURES_DIR, fixtureName);
  let dir = path.join(caseFolder, "proof");
  for (let i = 1; i <= depth; i++) dir = path.join(dir, `d${i}`);
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, name);
  fs.copyFileSync(source, target);
  return target;
}

// Removes a case folder. Refuses any folder that is not directly inside
// data/derived/proof-kit-tests/, so it can never remove anything else.
export function removeCaseFolder(caseFolder) {
  const resolved = path.resolve(caseFolder);
  if (path.dirname(resolved) !== CASE_ROOT) {
    throw new Error(`removeCaseFolder: not a case folder of the tests: ${resolved}`);
  }
  fs.rmSync(resolved, { recursive: true, force: true });
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

// Finds the real Lean by the three places of Requirements 7.2 and 7.3.
// Reads LEAN_BIN, PATH and the home folder from its arguments (defaults: the
// real ones), at each call. Returns { found, searched }:
//   found    the program's path, or null
//   searched the places looked at (only the named one when LEAN_BIN is set
//            and not empty)
export function findLean({
  env = process.env,
  platform = process.platform,
  homedir = os.homedir(),
} = {}) {
  const leanBin = env.LEAN_BIN;
  if (typeof leanBin === "string" && leanBin !== "") {
    return { found: isFile(leanBin) ? leanBin : null, searched: [`LEAN_BIN: ${leanBin}`] };
  }

  const searched = [];
  const windows = platform === "win32";
  const exeName = windows ? "lean.exe" : "lean";
  const delimiter = windows ? ";" : ":";

  // Place 2: `lean` on the PATH.
  const pathVar = env.PATH ?? env.Path ?? "";
  searched.push(`PATH: ${pathVar === "" ? "(empty)" : pathVar}`);
  for (const dir of pathVar.split(delimiter)) {
    if (dir === "") continue;
    const candidate = path.join(dir.replace(/^"(.*)"$/, "$1"), exeName);
    if (isFile(candidate)) return { found: candidate, searched };
  }

  // Place 3: elan's own place in the home folder.
  const elan = path.join(homedir, ".elan", "bin", exeName);
  searched.push(`elan: ${elan}`);
  if (isFile(elan)) return { found: elan, searched };

  return { found: null, searched };
}

// Message of Requirement 7.4: no Lean found, with the places looked at.
export function noLeanMessage(searched) {
  return `No Lean was found. Places looked at: ${searched.join("; ")}. No verdict is given.`;
}

// Returns the path of the real Lean, or throws the Requirement 7.4 message.
// It never skips a test (Requirement 7.11).
export function requireLean(options) {
  const { found, searched } = findLean(options);
  if (found === null) throw new Error(noLeanMessage(searched));
  return found;
}

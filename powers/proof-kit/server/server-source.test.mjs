// Task 6.4: the source scan of the Check_Server and every file it imports.
// Requirements 3.1, 3.4, 3.5, 3.6, 3.12. Reads source texts as text; runs nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isBuiltin } from 'node:module';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const powerFolder = path.resolve(serverDir, '..');
const serverFile = path.join(serverDir, 'server.mjs');

// ---------------------------------------------------------------------------
// Scanners (pure functions over a text).
// ---------------------------------------------------------------------------

// Every module specifier of a source text: static, re-export, dynamic and require forms.
// A dynamic import or require whose argument is not a plain string is reported as dynamic.
function readSpecifiers(text) {
  const found = [];
  const staticRe = /^\s*(?:import|export)\b(?:[^'"`;]*?\bfrom\s*)?\s*(['"])([^'"]+)\1/gm;
  let m;
  while ((m = staticRe.exec(text)) !== null) found.push({ specifier: m[2], dynamic: false });
  const callRe = /\b(?:import|require)\s*\(\s*(['"])([^'"]+)\1\s*\)/g;
  while ((m = callRe.exec(text)) !== null) found.push({ specifier: m[2], dynamic: false });
  // `(?` cannot begin a call's argument; it is the start of a regex group (as in /import(?!x)/).
  const anyCall = /\b(?:import|require)\s*\((?!\?)/g;
  const plain = /\b(?:import|require)\s*\(\s*(['"])[^'"]+\1\s*\)/g;
  const anyCount = [...text.matchAll(anyCall)].length;
  const plainCount = [...text.matchAll(plain)].length;
  if (anyCount > plainCount) found.push({ specifier: '(computed)', dynamic: true });
  return found;
}

const NETWORK_MODULES = ['net', 'http', 'https', 'dgram', 'tls', 'dns'];

function bareName(specifier) {
  return specifier.startsWith('node:') ? specifier.slice(5) : specifier;
}

function isNetworkModule(specifier) {
  const name = bareName(specifier);
  return NETWORK_MODULES.some((n) => name === n || name.startsWith(`${n}/`));
}

// Names of calls that write a file or change the file system, in plain and Sync forms.
const WRITE_NAMES = [
  'writeFile',
  'appendFile',
  'createWriteStream',
  'mkdir',
  'mkdtemp',
  'rm',
  'rmdir',
  'rename',
  'copyFile',
  'cp',
  'truncate',
  'unlink',
  'symlink',
  'link',
  'writeSync',
];

function findWriteCalls(text) {
  const hits = [];
  const names = WRITE_NAMES.join('|');
  const re = new RegExp(`(?<![A-Za-z0-9_$])(?:${names})(?:Sync)?\\s*\\(`, 'g');
  let m;
  while ((m = re.exec(text)) !== null) hits.push(m[0]);
  // fs.open / openSync / open with a flag that writes: w, a or +.
  const openRe = /(?<![A-Za-z0-9_$])open(?:Sync)?\s*\([^,()]*,\s*(['"])([^'"]*)\1/g;
  while ((m = openRe.exec(text)) !== null) {
    if (/[wa+]/.test(m[2])) hits.push(m[0]);
  }
  return hits;
}

function findFetchUse(text) {
  const hits = [];
  const re = /(?<![A-Za-z0-9_$.])fetch\s*\(|\b(?:globalThis|window|self)\s*\.\s*fetch\b/g;
  let m;
  while ((m = re.exec(text)) !== null) hits.push(m[0]);
  return hits;
}

// A top-level `let` or `var`: the declaration starts in the first column.
function findTopLevelMutables(text) {
  const hits = [];
  const re = /^(?:let|var)\s+[A-Za-z_$][\w$]*/gm;
  let m;
  while ((m = re.exec(text)) !== null) hits.push(m[0]);
  return hits;
}

// ---------------------------------------------------------------------------
// The sources: the server and every file it imports, followed from its own import lines.
// ---------------------------------------------------------------------------

function insidePowerFolder(file) {
  const rel = path.relative(powerFolder, file);
  return rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function collectSources() {
  const sources = new Map(); // absolute path -> text
  const problems = []; // import lines that break R3.1
  const queue = [serverFile];
  while (queue.length > 0) {
    const file = queue.pop();
    if (sources.has(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    sources.set(file, text);
    for (const { specifier, dynamic } of readSpecifiers(text)) {
      const rel = path.relative(powerFolder, file);
      if (dynamic) {
        problems.push(`${rel}: a computed import or require`);
      } else if (specifier.startsWith('./') || specifier.startsWith('../')) {
        const target = path.resolve(path.dirname(file), specifier);
        if (!insidePowerFolder(target)) {
          problems.push(`${rel}: ${specifier} leaves the Power_Folder`);
        } else if (!fs.existsSync(target)) {
          problems.push(`${rel}: ${specifier} names no file`);
        } else {
          queue.push(target);
        }
      } else if (!(specifier.startsWith('node:') ? isBuiltin(specifier) : isBuiltin(specifier))) {
        problems.push(`${rel}: ${specifier} is not a Node module or a relative file`);
      }
    }
  }
  return { sources, problems };
}

const { sources, problems } = collectSources();

test('R3.1: the scan reaches the server and check-module.mjs', () => {
  const names = [...sources.keys()].map((f) => path.basename(f)).sort();
  assert.ok(names.includes('server.mjs'), 'server.mjs was not scanned');
  assert.ok(names.includes('check-module.mjs'), 'check-module.mjs was not scanned');
});

test('R3.1: the server and every file it imports import only Node modules and relative files of the Power_Folder', () => {
  assert.deepEqual(problems, []);
});

test('R3.5/R3.12: no source imports a network module or uses fetch', () => {
  const found = [];
  for (const [file, text] of sources) {
    const rel = path.relative(powerFolder, file);
    for (const { specifier } of readSpecifiers(text)) {
      if (isNetworkModule(specifier)) found.push(`${rel}: imports ${specifier}`);
    }
    for (const hit of findFetchUse(text)) found.push(`${rel}: uses ${hit}`);
  }
  assert.deepEqual(found, []);
});

test('R3.4/R3.12: no source holds a call that writes a file', () => {
  const found = [];
  for (const [file, text] of sources) {
    const rel = path.relative(powerFolder, file);
    for (const hit of findWriteCalls(text)) found.push(`${rel}: ${hit}`);
  }
  assert.deepEqual(found, []);
});

test('R3.6: no source holds a top-level let or var', () => {
  const found = [];
  for (const [file, text] of sources) {
    const rel = path.relative(powerFolder, file);
    for (const hit of findTopLevelMutables(text)) found.push(`${rel}: ${hit}`);
  }
  assert.deepEqual(found, []);
});

// ---------------------------------------------------------------------------
// Negative checks: each scanner catches a violation planted in a made-up string.
// ---------------------------------------------------------------------------

test('R3.1 negative: a planted foreign import is read as a specifier the rule refuses', () => {
  const planted = [
    "import lodash from 'lodash';",
    "import x from '../../outside.mjs';",
    "const y = await import('left-pad');",
    "const z = require('express');",
    'const w = await import(name);',
  ].join('\n');
  const specs = readSpecifiers(planted);
  const bare = specs.filter((s) => !s.dynamic).map((s) => s.specifier);
  assert.deepEqual(bare, ['lodash', '../../outside.mjs', 'left-pad', 'express']);
  assert.ok(specs.some((s) => s.dynamic));
  assert.equal(readSpecifiers('const re = /^\\s*import(?![A-Za-z])/;').length, 0);
  assert.equal(isBuiltin('lodash'), false);
  assert.equal(isBuiltin('node:fs'), true);
  assert.equal(isBuiltin('fs'), true);
});

test('R3.5/R3.12 negative: planted network imports and fetch calls are caught', () => {
  for (const name of ['node:net', 'net', 'node:http', 'http', 'node:https', 'node:dgram', 'dgram', 'node:tls', 'tls', 'node:dns', 'dns', 'node:dns/promises']) {
    const specs = readSpecifiers(`import a from '${name}';`);
    assert.ok(specs.some((s) => isNetworkModule(s.specifier)), name);
  }
  assert.equal(isNetworkModule('node:fs'), false);
  assert.equal(isNetworkModule('node:path'), false);
  assert.ok(findFetchUse("const r = await fetch('https://example.invalid');").length > 0);
  assert.ok(findFetchUse('await globalThis.fetch(u)').length > 0);
  assert.equal(findFetchUse('const prefetch = 1; refetch(2);').length, 0);
});

test('R3.4/R3.12 negative: planted file-writing calls are caught', () => {
  const calls = [
    "fs.writeFileSync(p, 'x')",
    'await fs.promises.writeFile(p, d)',
    'fs.appendFile(p, d, cb)',
    'fs.createWriteStream(p)',
    'fs.mkdirSync(p)',
    'await mkdir(p)',
    'fs.rmSync(p)',
    'fs.rename(a, b, cb)',
    'fs.copyFileSync(a, b)',
    "fs.openSync(p, 'w')",
    "fs.open(p, 'a+', cb)",
  ];
  for (const call of calls) {
    assert.ok(findWriteCalls(call).length > 0, call);
  }
  // Reading is not writing.
  assert.equal(findWriteCalls("fs.readFileSync(p, 'utf8'); fs.statSync(p); fs.openSync(p, 'r');").length, 0);
  assert.equal(findWriteCalls('process.stdout.write(line); process.stderr.write(line);').length, 0);
});

test('R3.6 negative: a planted top-level let or var is caught, an inner one is not', () => {
  const planted = 'let counter = 0;\nvar cache = {};\nfunction f() {\n  counter += 1;\n}\n';
  assert.deepEqual(findTopLevelMutables(planted), ['let counter', 'var cache']);
  assert.deepEqual(findTopLevelMutables('function f() {\n  let local = 0;\n  return local;\n}\nconst k = 1;\n'), []);
});

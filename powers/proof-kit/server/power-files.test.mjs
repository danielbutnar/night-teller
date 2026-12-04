// Tests of the power's own files (Requirements 1 and 2 of the proof-kit spec).
// Plain Node, node:test, no package. Run: node --test powers/proof-kit/server/power-files.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The power folder is found from this file's own place, never from process.cwd().
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const powerDir = path.resolve(serverDir, '..');

const pluginPath = path.join(powerDir, 'plugin.json');
const mcpPath = path.join(powerDir, 'mcp.json');

function readJson(file, label) {
  assert.ok(fs.existsSync(file), `missing file: ${label}`);
  const text = fs.readFileSync(file, 'utf8');
  try {
    return { text, json: JSON.parse(text) };
  } catch (e) {
    assert.fail(`${label} is not valid JSON: ${e.message}`);
  }
}

function plugin() {
  return readJson(pluginPath, 'plugin.json').json;
}
function mcp() {
  return readJson(mcpPath, 'mcp.json');
}

// Every file and folder below a folder, as paths relative to the power folder, with a "/" separator.
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(powerDir, full).split(path.sep).join('/');
    out.push({ rel, isDir: entry.isDirectory(), name: entry.name });
    if (entry.isDirectory()) out.push(...walk(full));
  }
  return out;
}

const BANNED_WORDS = [
  'free',
  'no fee',
  'no minimum',
  'certified',
  'guaranteed',
  'every account',
  'all banks',
  'door to door',
];

test('R1.1: plugin.json is valid JSON with the fields $schema, name, version, description, author, keywords', () => {
  const p = plugin();
  for (const field of ['$schema', 'name', 'version', 'description', 'author', 'keywords']) {
    assert.ok(Object.hasOwn(p, field), `plugin.json is missing the field: ${field}`);
  }
});

test('R1.2: name is "proof-kit", author.name is "Night Teller project", version is major.minor.patch', () => {
  const p = plugin();
  assert.equal(p.name, 'proof-kit', 'plugin.json field name is not "proof-kit"');
  assert.ok(
    p.author && typeof p.author === 'object' && !Array.isArray(p.author),
    'plugin.json field author is not an object',
  );
  assert.equal(p.author.name, 'Night Teller project', 'plugin.json field author.name is wrong');
  assert.equal(typeof p.version, 'string', 'plugin.json field version is not a string');
  assert.match(p.version, /^\d+\.\d+\.\d+$/, 'plugin.json field version is not major.minor.patch');
});

test('R1.3: keywords list lean, prove, proof, theorem, axiom and lean_check', () => {
  const p = plugin();
  assert.ok(Array.isArray(p.keywords), 'plugin.json field keywords is not an array');
  for (const k of ['lean', 'prove', 'proof', 'theorem', 'axiom', 'lean_check']) {
    assert.ok(p.keywords.includes(k), `plugin.json field keywords is missing: ${k}`);
  }
});

const EXACT_DESCRIPTION =
  "Checks one Lean 4 file of this project with a verdict that reads the file's text and Lean's output, not Lean's exit code, so sorry, a false axiom or an imported axiom cannot pass as proved.";

test('R1.4: description equals the exact text, is one or two sentences and holds no Banned_Word', () => {
  const p = plugin();
  assert.equal(typeof p.description, 'string', 'plugin.json field description is not a string');
  assert.equal(p.description, EXACT_DESCRIPTION, 'plugin.json field description is not the exact required text');
  assert.ok(p.description.trim().length > 0, 'plugin.json field description is empty');
  const sentences = p.description.split(/[.!?](?:\s+|$)/).filter((s) => s.trim().length > 0);
  assert.ok(
    sentences.length >= 1 && sentences.length <= 2,
    `plugin.json field description has ${sentences.length} sentences, expected one or two`,
  );
  const lower = p.description.toLowerCase();
  for (const word of BANNED_WORDS) {
    const re = new RegExp(`(^|[^a-z0-9_])${word.replace(/ /g, '\\s+')}($|[^a-z0-9_])`, 'i');
    assert.ok(!re.test(lower), `plugin.json field description holds the banned word: ${word}`);
  }
});

test('R1.7: the power holds no folder for the server other than server/', () => {
  const top = fs.readdirSync(powerDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  assert.ok(top.includes('server'), 'missing folder: server');
  const extra = top.filter((n) => n !== 'server' && n !== 'skills');
  assert.deepEqual(extra, [], `unexpected top-level folder(s) in the power: ${extra.join(', ')}`);
});

test('R1.8: the power holds no package.json, no node_modules and no lock file', () => {
  const lockNames = ['package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'bun.lock'];
  for (const e of walk(powerDir)) {
    const n = e.name.toLowerCase();
    assert.notEqual(n, 'package.json', `forbidden file in the power: ${e.rel}`);
    assert.notEqual(n, 'node_modules', `forbidden folder in the power: ${e.rel}`);
    assert.ok(!lockNames.includes(n) && !/\.lock$/.test(n), `forbidden lock file in the power: ${e.rel}`);
  }
});

// R1.9 (no person named in any file of the power) has no test. It is checked by reading
// every file of the power before the commit, because a test would have to hold the forbidden text.

test('R2.1: mcp.json is valid JSON and holds exactly one server, named lean-check', () => {
  const { json } = mcp();
  assert.ok(json.mcpServers && typeof json.mcpServers === 'object', 'mcp.json is missing the field: mcpServers');
  assert.deepEqual(Object.keys(json.mcpServers), ['lean-check'], 'mcp.json mcpServers must hold exactly one server: lean-check');
});

test('R2.2: the server has type stdio, command node and exactly one argument, server/server.mjs', () => {
  const s = mcp().json.mcpServers?.['lean-check'];
  assert.ok(s, 'mcp.json is missing the server: lean-check');
  assert.equal(s.type, 'stdio', 'mcp.json field type is not "stdio"');
  assert.equal(s.command, 'node', 'mcp.json field command is not "node"');
  assert.ok(Array.isArray(s.args), 'mcp.json field args is not an array');
  assert.deepEqual(s.args, ['server/server.mjs'], 'mcp.json field args is not exactly ["server/server.mjs"]');
});

test('R2.3: mcp.json holds no drive letter, backslash, leading "/", ".." part or home folder ($schema allowed)', () => {
  const { text, json } = mcp();
  assert.ok(!text.includes('\\'), 'mcp.json holds a backslash');
  // Every string value of the file, except the value of the "$schema" key.
  const values = [];
  const collect = (node, where) => {
    if (typeof node === 'string') values.push({ where, v: node });
    else if (Array.isArray(node)) node.forEach((x, i) => collect(x, `${where}[${i}]`));
    else if (node && typeof node === 'object') {
      for (const [k, x] of Object.entries(node)) {
        if (k === '$schema') continue;
        collect(x, where ? `${where}.${k}` : k);
      }
    }
  };
  collect(json, '');
  assert.ok(values.length > 0, 'mcp.json holds no string values');
  for (const { where, v } of values) {
    assert.ok(!/^[A-Za-z]:/.test(v) && !/(^|[^A-Za-z0-9_])[A-Za-z]:[\\/]/.test(v), `mcp.json field ${where} holds a drive letter: ${v}`);
    assert.ok(!v.includes('\\'), `mcp.json field ${where} holds a backslash: ${v}`);
    assert.ok(!v.startsWith('/'), `mcp.json field ${where} begins with "/": ${v}`);
    assert.ok(!v.split(/[\\/]/).includes('..'), `mcp.json field ${where} holds a ".." part: ${v}`);
    assert.ok(!v.startsWith('~') && !/(^|[\\/])(Users|home)[\\/]/i.test(v), `mcp.json field ${where} names a home folder: ${v}`);
  }
});

test('R1.6: the Check_Server is at server/server.mjs, with its tests and fixtures in server/ beside it', () => {
  assert.ok(fs.existsSync(path.join(serverDir, 'server.mjs')), 'missing file: server/server.mjs');
  const tests = fs.readdirSync(serverDir).filter((n) => n.endsWith('.test.mjs'));
  assert.ok(tests.length > 0, 'missing files: server/*.test.mjs (the tests of the Check_Server)');
  const fixtures = path.join(serverDir, 'fixtures');
  assert.ok(fs.existsSync(fixtures) && fs.statSync(fixtures).isDirectory(), 'missing folder: server/fixtures');
  const leans = fs.readdirSync(fixtures).filter((n) => n.endsWith('.lean'));
  assert.ok(leans.length > 0, 'missing files: server/fixtures/*.lean');
});

test('R2.5: the file named by the argument of mcp.json exists in the Power_Folder', () => {
  const s = mcp().json.mcpServers?.['lean-check'];
  assert.ok(s && Array.isArray(s.args) && typeof s.args[0] === 'string', 'mcp.json is missing the argument of the server lean-check');
  const target = path.join(powerDir, s.args[0]);
  assert.ok(fs.existsSync(target), `missing file named by mcp.json: ${s.args[0]}`);
});

test('R2.4: mcp.json holds no env field and no "${" in its text ($schema allowed)', () => {
  const { text, json } = mcp();
  const s = json.mcpServers?.['lean-check'];
  assert.ok(s, 'mcp.json is missing the server: lean-check');
  assert.ok(!Object.hasOwn(s, 'env'), 'mcp.json holds an env field');
  assert.ok(!Object.hasOwn(json, 'env'), 'mcp.json holds an env field at its top');
  assert.ok(!text.includes('${'), 'mcp.json holds "${"');
});

test('R1.5: the power holds exactly one skill, at skills/prove-in-lean/SKILL.md', () => {
  const skillsDir = path.join(powerDir, 'skills');
  assert.ok(fs.existsSync(skillsDir) && fs.statSync(skillsDir).isDirectory(), 'missing folder: skills');
  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  assert.deepEqual(
    entries.map((e) => e.name),
    ['prove-in-lean'],
    'skills/ must hold exactly one entry: the folder prove-in-lean',
  );
  assert.ok(entries[0].isDirectory(), 'skills/prove-in-lean is not a folder');
  assert.ok(fs.existsSync(path.join(skillsDir, 'prove-in-lean', 'SKILL.md')), 'missing file: skills/prove-in-lean/SKILL.md');
});

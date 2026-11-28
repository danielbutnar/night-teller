// The acceptance runner (spec: account-join, task 10.2; `npm run accept`).
// The only code that opens the keys file. Every project path is resolved against process.cwd().
// It prints no Key and no institution named by a Key, and writes only accept-result.json.
import './ts-specifier-hook.mjs';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Static imports run before this body, so the sources of src/ are loaded after the hook is registered.
const { parseAccountsTable } = await import('../src/accounts/read-accounts-table.ts');
const { parseTradeNamesTable } = await import('../src/accounts/trade-names-table.ts');
const { parseRegister, parseRegisterNote, REGISTER_FILE, NOTE_FILE } = await import('../src/register/read-register.ts');
const { joinAccounts } = await import('../src/join/join.ts');
const { checkKeys } = await import('../src/accept/key-checker.ts');

const ROOT = process.cwd();
const ACCOUNTS_FILE = 'data/accounts/accounts.csv';
const TRADE_NAMES_FILE = 'data/accounts/trade-names.csv';
const DEFAULT_KEYS_FILE = 'data/accounts/keys.csv';
const RESULT_FILE = 'accept-result.json';

class RunFailure extends Error {}

// Reads one input file; a missing or unreadable file fails the run and names that file (2.5, 2.6, 2.7).
function readInput(path, displayName = path) {
  try {
    return readFileSync(join(ROOT, path), 'utf8');
  } catch (error) {
    throw new RunFailure(`${displayName}: cannot be read (${error?.code ?? 'unreadable'})`);
  }
}

// Runs a parser on a file's text; whatever it throws is reported with the file's name.
function parseInput(file, parse, text) {
  try {
    return parse(text);
  } catch (error) {
    const message = String(error?.message ?? error);
    throw new RunFailure(message.includes(file) ? message : `${file}: ${message}`);
  }
}

// Keeps a line's number in a report equal to its line in the file: every line, blank ones too.
function splitLines(text) {
  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return body.split('\n');
}

async function runAcceptanceTests(data) {
  const dir = join(ROOT, 'tests', 'acceptance');
  const folders = existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()
    : [];
  if (folders.length === 0) {
    console.log('acceptance tests: none found under tests/acceptance/');
    return true;
  }
  const { startVitest } = await import('vitest/node');
  const vitest = await startVitest('test', [], {
    root: ROOT,
    watch: false,
    run: true,
    config: false,
    include: folders.map((f) => `tests/acceptance/${f}/**/*.test.ts`),
    provide: { acceptData: data },
  });
  if (!vitest) throw new RunFailure('acceptance tests: the test runner did not start');
  const failed = vitest.state.getCountOfFailedTests() > 0 || (vitest.state.getUnhandledErrors?.().length ?? 0) > 0;
  const noFiles = vitest.state.getFiles().length === 0;
  await vitest.close();
  return !failed && !noFiles;
}

async function main() {
  const keysPath = process.env.ACCEPT_KEYS || DEFAULT_KEYS_FILE;
  console.log(`keys file: ${keysPath}`);
  const keysAbsolute = resolve(ROOT, keysPath);
  if (!existsSync(keysAbsolute)) {
    console.error(`keys file missing: ${keysPath}`);
    process.exitCode = 1;
    return;
  }

  const table = parseInput(ACCOUNTS_FILE, parseAccountsTable, readInput(ACCOUNTS_FILE));
  const tradeNames = parseInput(TRADE_NAMES_FILE, parseTradeNamesTable, readInput(TRADE_NAMES_FILE));
  const institutions = parseInput(REGISTER_FILE, parseRegister, readInput(REGISTER_FILE));
  const note = parseInput(NOTE_FILE, parseRegisterNote, readInput(NOTE_FILE));

  let keysText;
  try {
    keysText = readFileSync(keysAbsolute, 'utf8');
  } catch {
    throw new RunFailure(`keys file unreadable: ${keysPath}`);
  }
  const keyLines = splitLines(keysText);

  const joinResults = joinAccounts(table.rows, institutions, tradeNames);
  const tableRowNumbers = [
    ...table.rows.map((r) => r.row),
    ...table.rejected.filter((r) => r.row !== null).map((r) => r.row),
  ];
  const checked = checkKeys(tableRowNumbers, table.rejected, joinResults, keyLines);
  const result = { ...checked, registerReadAt: note.requestedAt };
  writeFileSync(join(ROOT, RESULT_FILE), `${JSON.stringify(result, null, 2)}\n`);

  console.log(`key check: ${result.pass ? 'PASS' : 'FAIL'}`);
  const c = result.counts;
  console.log(`table rows ${c.tableRows}, keys lines ${c.keyLines}, compared ${c.compared}, unchecked ${c.unchecked}`);
  if (result.unchecked.length > 0) console.log(`unchecked rows: ${result.unchecked.join(', ')}`);
  for (const f of result.failures) {
    const how = f.reason === 'wrong-tie' ? `tied to cert ${f.tie}` : f.reason === 'rejected' ? `rejected (${f.cellsFound} cells found)` : 'untied';
    console.log(`row ${f.row} failed: ${how}`);
  }
  if (result.rowsWithoutNumber.length > 0) console.log(`rows without a number, at table line(s): ${result.rowsWithoutNumber.join(', ')}`);
  if (result.runFailureReason) console.log(`run failed: ${result.runFailureReason}`);
  console.log(`register read at ${note.requestedAt}`);

  const data = {
    rows: table.rows,
    rejected: table.rejected,
    tradeNames,
    keyLines,
    joinResults: [...joinResults.entries()],
    result,
  };
  const testsPassed = await runAcceptanceTests(data);
  if (!testsPassed) console.log('acceptance tests: FAIL');
  if (!result.pass || !testsPassed) process.exitCode = 1;
}

try {
  await main();
} catch (error) {
  console.error(error instanceof RunFailure ? error.message : `accept: ${error?.message ?? error}`);
  process.exitCode = 1;
}

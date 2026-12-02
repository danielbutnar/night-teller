// Run with: node --test tests/hooks/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const HOOK = resolve(ROOT, '.kiro', 'hooks', 'key-check-on-matcher-save.json');
const config = JSON.parse(readFileSync(HOOK, 'utf8'));
const matcher = new RegExp(config.hooks[0].matcher);

const SIX = [
  'accounts/read-accounts-table.ts',
  'accounts/trade-names-table.ts',
  'register/read-register.ts',
  'join/normalise-name.ts',
  'join/join.ts',
  'join/domain.ts',
];

// A source path written four ways: relative or absolute, "/" or "\".
function forms(under, file) {
  const rel = `${under}/${file}`;
  return [
    ['relative /', rel],
    ['relative \\', rel.replaceAll('/', '\\')],
    ['absolute /', `C:/Users/someone/code/night-teller/${rel}`],
    ['absolute \\', `C:\\Users\\someone\\code\\night-teller\\${rel.replaceAll('/', '\\')}`],
    ['absolute posix /', `/home/someone/night-teller/${rel}`],
  ];
}

for (const file of SIX) {
  for (const [label, path] of forms('src', file)) {
    test(`matches ${label}: ${path}`, () => {
      assert.equal(matcher.test(path), true);
    });
  }
  const lookAlikes = [
    ['other ending .tsx', 'src', file.replace(/\.ts$/, '.tsx')],
    ['other ending .ts.bak', 'src', `${file}.bak`],
    ['other ending .js', 'src', file.replace(/\.ts$/, '.js')],
    ['folder mysrc', 'mysrc', file],
    ['folder src2 is not src', 'src2', file],
    ['folder old-src', 'old-src', file],
  ];
  for (const [why, under, name] of lookAlikes) {
    for (const [label, path] of forms(under, name)) {
      test(`does not match (${why}) ${label}: ${path}`, () => {
        assert.equal(matcher.test(path), false);
      });
    }
  }
}

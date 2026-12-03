// Feature: plain-screen, Property 15: Every address the page or its build asks for is relative.
// Validates: Requirements 13.14, 13.15, 13.16 (task 11.4).
// Made-up base paths only. No server is started and no file but index.html is read.
import { readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { resolveFileUrl, resolveModuleUrl } from '../src/page/dom.js';
import { FILE_ORDER } from '../src/page/loading.js';
import { SERVED } from '../scripts/dev-server.mjs';

const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scriptMatch = /<script\b[^>]*\bsrc="([^"]*)"/i.exec(indexHtml);
const SCRIPT_SRC = scriptMatch === null ? '' : (scriptMatch[1] as string);

const MODULE_PATHS = [SCRIPT_SRC, './dist/page/dom.js', 'dist/page/loading.js', './dist/page/rule.js'];

// Any base path the page might be served under, '/night-teller/' included.
const segment = fc.stringMatching(/^[a-z][a-z0-9-]{0,8}$/);
const basePrefix = fc.oneof(
  fc.constant('/night-teller/'),
  fc.constant('/'),
  fc.array(segment, { minLength: 1, maxLength: 3 }).map((s) => `/${s.join('/')}/`),
);

function isRelative(address: string): boolean {
  return (
    address.length > 0 &&
    !address.startsWith('/') &&
    !address.includes('\\') &&
    !address.includes('../') &&
    !/^[a-z][a-z0-9+.-]*:/i.test(address) &&
    !address.startsWith('//')
  );
}

function isServed(remainder: string): boolean {
  return SERVED.some((e) =>
    'urlPath' in e && e.urlPath !== undefined
      ? e.urlPath === remainder
      : remainder.startsWith(e.prefix as string) && remainder.length > (e.prefix as string).length,
  );
}

function check(address: string, prefix: string): void {
  const base = new URL(`http://127.0.0.1:5173${prefix}index.html`);
  const resolved = new URL(address, base);
  expect(resolved.origin).toBe(base.origin);
  expect(resolved.pathname.startsWith(prefix)).toBe(true);
  const remainder = '/' + resolved.pathname.slice(prefix.length);
  expect(isServed(remainder), `${address} -> ${remainder}`).toBe(true);
}

describe('Property 15: every address is relative', () => {
  it('Req 13.14: the script source of index.html was found', () => {
    expect(SCRIPT_SRC).not.toBe('');
  });

  it('Req 13.14, 13.15, 13.16: file and module addresses are relative, stay under the base path and name a served entry', () => {
    fc.assert(
      fc.property(basePrefix, (prefix) => {
        const addresses = [
          SCRIPT_SRC,
          ...FILE_ORDER.map((p) => resolveFileUrl(p)),
          ...MODULE_PATHS.map((p) => resolveModuleUrl(p)),
        ];
        for (const address of addresses) {
          expect(isRelative(address), address).toBe(true);
          check(address, prefix);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('Req 13.15, 13.16: every address in index.html that is a src or href is relative', () => {
    const found = [...indexHtml.matchAll(/\b(?:src|href|action)="([^"]*)"/gi)].map((m) => m[1] as string);
    fc.assert(
      fc.property(fc.constantFrom(...found), (address) => {
        expect(isRelative(address), address).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});

import { describe, expect, it } from 'vitest';
import { reduceDomain } from '../src/join/domain.js';

// Spec account-join, task 6.1. Made-up addresses only (example.test style).

describe('reduceDomain', () => {
  // Requirement 4.3
  it('scheme, port, path, leading www. and case are ignored', () => {
    const host = 'bank.example.test';
    expect(reduceDomain('bank.example.test')).toBe(host);
    expect(reduceDomain('https://bank.example.test')).toBe(host);
    expect(reduceDomain('http://bank.example.test')).toBe(host);
    expect(reduceDomain('https://bank.example.test:8443')).toBe(host);
    expect(reduceDomain('https://bank.example.test/accounts/basic?x=1#top')).toBe(host);
    expect(reduceDomain('https://www.bank.example.test/')).toBe(host);
    expect(reduceDomain('WWW.Bank.Example.TEST')).toBe(host);
    expect(reduceDomain('HTTPS://WWW.BANK.EXAMPLE.TEST:80/Path/Page')).toBe(host);
  });

  // Requirement 4.4
  it('a sub-domain is not equal to its parent host', () => {
    const parent = reduceDomain('https://bank.example.test/a');
    const sub = reduceDomain('https://online.bank.example.test/a');
    expect(parent).toBe('bank.example.test');
    expect(sub).toBe('online.bank.example.test');
    expect(sub).not.toBe(parent);
    // Only a leading "www." is removed; another label is kept.
    expect(reduceDomain('https://www2.bank.example.test')).not.toBe(parent);
  });

  // Requirements 4.2, 4.6
  it('an empty or unparseable address returns null', () => {
    expect(reduceDomain('')).toBeNull();
    expect(reduceDomain('   ')).toBeNull();
    expect(reduceDomain('https://')).toBeNull();
    expect(reduceDomain('http://:8080/path')).toBeNull();
    expect(reduceDomain('/only/a/path')).toBeNull();
  });
});

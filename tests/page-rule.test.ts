import { describe, it, expect } from 'vitest';
import { RULE_HEADING, RULE_FILE_PATH, readRuleText } from '../src/page/rule.js';

describe('page rule reader', () => {
  it('Req 15.2: a made-up text ending in \\n returns without that one line break, and with spaces, doubled spaces, a line break inside and upper and lower case unchanged (15.7)', () => {
    const body = '  Made Up  text,  with doubled  spaces\nand a second LINE in Mixed case ';
    const r = readRuleText(body + '\n');
    expect(r).toEqual({ ok: true, ruleText: body });
  });

  it('Req 15.2: a text ending in \\r\\n loses only that \\r\\n', () => {
    const body = 'made up line one\r\nmade up line two';
    const r = readRuleText(body + '\r\n');
    expect(r).toEqual({ ok: true, ruleText: body });
  });

  it('Req 15.2: a text ending in two line breaks loses only one', () => {
    const r = readRuleText('made up text\n\n');
    expect(r).toEqual({ ok: true, ruleText: 'made up text\n' });
  });

  it('Req 10.7: an empty text gives ok: false with a message naming the Rule_File and saying it holds no text (10.8)', () => {
    const r = readRuleText('');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toContain('data/accounts/low-cost-rule.txt');
      expect(r.message.toLowerCase()).toContain('no text');
    }
  });

  it('Req 10.7: a text of spaces and line breaks only gives ok: false with a message naming the Rule_File and saying it holds no text (10.8)', () => {
    const r = readRuleText('  \r\n \n\t \n');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toContain('data/accounts/low-cost-rule.txt');
      expect(r.message.toLowerCase()).toContain('no text');
    }
  });

  it('Req 15.1: RULE_HEADING is exactly What "low-cost" means here', () => {
    expect(RULE_HEADING).toBe('What "low-cost" means here');
  });

  it('Req 10.7: RULE_FILE_PATH is data/accounts/low-cost-rule.txt', () => {
    expect(RULE_FILE_PATH).toBe('data/accounts/low-cost-rule.txt');
  });
});

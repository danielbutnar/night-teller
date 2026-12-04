// Task 23, point 1: the closed strip's styles in index.html use the tokens of "The closed strip on dark" of ui-3d.md, "Tokens
// that change" (and, for the light sheet that prints, the tokens of ui.md), and no raw value.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { customProperties } from '../src/page/picture-host.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!.replace(/\/\*[\s\S]*?\*\//g, '');

interface Rule {
  selector: string;
  body: string;
  print: boolean;
}

function rules(): Rule[] {
  const out: Rule[] = [];
  const printAt = css.indexOf('@media print');
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1]!.trim();
    if (selector.startsWith('@')) continue;
    out.push({ selector, body: m[2]!, print: printAt >= 0 && m.index! > printAt });
  }
  return out;
}

const screenRule = (selector: string): Rule => {
  const r = rules().find((x) => !x.print && x.selector === selector);
  if (r === undefined) throw new Error(`no rule for ${selector}`);
  return r;
};

describe('the closed strip styles', () => {
  it('colours the sentence and its count', () => {
    expect(screenRule('.strip-sentence').body).toContain('color: var(--t-strip-sentence)');
    expect(screenRule('.closed-count-sentence').body).toContain('color: var(--t-strip-count)');
  });

  it("colours a year's bar, figure and label", () => {
    const b = screenRule('button.strip-button').body;
    expect(b).toContain('var(--t-strip-bar)');
    expect(b).toContain('color: var(--t-strip-figure)');
    expect(screenRule('button.strip-button:disabled').body).toContain('color: var(--t-strip-label)');
  });

  it('colours the picked year: ground, bar, figure and label', () => {
    const b = screenRule('button.strip-button[aria-pressed="true"]').body;
    expect(b).toContain('background: var(--t-strip-picked-ground)');
    expect(b).toContain('var(--t-strip-picked-bar)');
    expect(b).toContain('color: var(--t-strip-picked-text)');
  });

  it('colours "All" when chosen: ground and ink text', () => {
    const b = screenRule('button.strip-button[data-year="all"][aria-pressed="true"]').body;
    expect(b).toContain('background: var(--t-strip-all-ground)');
    expect(b).toContain('color: var(--t-strip-all-ink)');
  });

  it('prints the sentences in the sheet text and leaves the buttons out', () => {
    const print = rules().filter((r) => r.print);
    const sentences = print.find((r) => r.selector.includes('.strip-sentence'));
    expect(sentences?.body).toContain('color: var(--t-sheet-text)');
    expect(print.find((r) => r.selector === '.strip-buttons')?.body).toContain('display: none');
  });

  it('holds no raw value, and every custom property it reads is written by the page', () => {
    const own = rules().filter((r) => /strip|closed-count/.test(r.selector));
    expect(own.length).toBeGreaterThanOrEqual(6);
    const known = customProperties();
    for (const r of own) {
      expect(r.body, r.selector).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb|hsl|\d(px|rem|em)\b/);
      for (const v of r.body.matchAll(/var\((--[a-z0-9-]+)\)/g)) expect(known[v[1]!], `${r.selector} ${v[1]}`).toBeDefined();
    }
  });
});

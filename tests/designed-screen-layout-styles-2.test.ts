// Three faults seen on screenshots of the built page, held on the built index.html's styles (ui-3d.md, "The layout at 1440 by 810").
// The text of index.html is read as text; no browser is run, so the look at each width is "not run".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { customProperties } from '../src/page/picture-host.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!.replace(/\/\*[\s\S]*?\*\//g, '');

interface Rule {
  selector: string;
  body: string;
  area: 'screen' | 'stacked' | 'print';
}

function rules(): Rule[] {
  const out: Rule[] = [];
  const stackedAt = css.indexOf('@media (max-width');
  const printAt = css.indexOf('@media print');
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1]!.trim();
    if (selector.startsWith('@')) continue;
    const at = m.index!;
    out.push({ selector, body: m[2]!, area: printAt >= 0 && at > printAt ? 'print' : stackedAt >= 0 && at > stackedAt ? 'stacked' : 'screen' });
  }
  return out;
}

const OPEN_DETAILS = 'li.account[data-open="true"] .details';

const declaration = (selector: string, area: Rule['area'], property: string): string | undefined => {
  const r = rules().find((x) => x.area === area && x.selector === selector);
  if (r === undefined) throw new Error(`no ${area} rule for ${selector}`);
  return new RegExp(`(?:^|;|\\s)${property}\\s*:\\s*([^;]+)`).exec(r.body)?.[1]?.trim();
};

describe("the open account's card at 1440 by 810", () => {
  it('starts under the top bar, one inset below it, and not at the top of the window', () => {
    expect(declaration(OPEN_DETAILS, 'screen', 'top')).toBe('calc(var(--m-top-bar-height) + var(--m-list-inset))');
  });

  it('ends one inset above the bottom of the window, as the list does', () => {
    expect(declaration(OPEN_DETAILS, 'screen', 'bottom')).toBe('var(--m-list-inset)');
    expect(declaration(OPEN_DETAILS, 'screen', 'overflow')).toBe('auto');
  });
});

describe('the closed strip at 1440 by 810', () => {
  it('stays at the bottom of the list panel while the rows scroll, on the panel ground', () => {
    expect(declaration('.strip', 'screen', 'position')).toBe('sticky');
    expect(declaration('.strip', 'screen', 'bottom')).toBe('0');
    expect(declaration('.strip', 'screen', 'background')).toBe('var(--t-list-ground)');
    expect(declaration('.strip', 'screen', 'border-top')).toBe('thin solid var(--t-row-divider)');
  });

  it('lets the list panel scroll inside itself, and leaves the strip in the flow when the parts stack and when printed', () => {
    expect(declaration('#answer', 'screen', 'overflow')).toBe('auto');
    expect(declaration('.strip', 'stacked', 'position')).toBe('static');
    expect(declaration('.strip', 'print', 'position')).toBe('static');
  });

  it('uses only tokens, known to the page', () => {
    const known = customProperties();
    for (const p of ['top', 'bottom', 'background', 'border-top']) {
      for (const sel of [OPEN_DETAILS, '.strip']) {
        const v = rules().find((x) => x.area === 'screen' && x.selector === sel && new RegExp(`${p}\\s*:`).test(x.body));
        if (v === undefined) continue;
        for (const m of v.body.matchAll(/var\((--[a-z0-9-]+)\)/g)) expect(known[m[1]!], `${sel} ${m[1]}`).toBeDefined();
      }
    }
  });
});

describe("the open account's card at 1024 by 768 and 768 by 1024", () => {
  it('holds its text to the width of the list column, as the other text blocks are held', () => {
    expect(declaration(OPEN_DETAILS, 'stacked', 'max-width')).toBe('var(--m-list-width)');
  });
});

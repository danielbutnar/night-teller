// Layout faults of the page at desktop width, held on the built index.html's styles (ui.md, "The layout at 1440 by 810" and
// "Components and their states"; ui-3d.md, "The layout at 1440 by 810" and the row "The closed strip on dark"). The text of
// index.html is read as text; no browser is run, so the styles are checked as written, and the look is "not run".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { customProperties } from '../src/page/picture-host.js';
import { STACK_BREAKPOINT } from '../src/picture/measures.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!.replace(/\/\*[\s\S]*?\*\//g, '');

interface Rule {
  selector: string;
  body: string;
  area: 'screen' | 'stacked' | 'print';
}

// Every rule, with the block it stands in: the top level, the stacking media query or the print media query.
function rules(): Rule[] {
  const out: Rule[] = [];
  const stackedAt = css.indexOf('@media (max-width');
  const printAt = css.indexOf('@media print');
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1]!.trim();
    if (selector.startsWith('@')) continue;
    const at = m.index!;
    const area = printAt >= 0 && at > printAt ? 'print' : stackedAt >= 0 && at > stackedAt ? 'stacked' : 'screen';
    out.push({ selector, body: m[2]!, area });
  }
  return out;
}

const rule = (selector: string, area: Rule['area'] = 'screen'): Rule => {
  const r = rules().find((x) => x.area === area && x.selector === selector);
  if (r === undefined) throw new Error(`no ${area} rule for ${selector}`);
  return r;
};

const declaration = (r: Rule, property: string): string | undefined =>
  new RegExp(`(?:^|;|\\s)${property}\\s*:\\s*([^;]+)`).exec(r.body)?.[1]?.trim();

describe('the closed strip: figure above bar, one baseline, "All" without overlap', () => {
  it('keeps every button in one row, so that the bars share one baseline', () => {
    const g = rule('.strip-buttons');
    expect(declaration(g, 'flex-wrap') ?? 'nowrap').toBe('nowrap');
    expect(declaration(g, 'align-items')).toBe('flex-end');
  });

  it('stacks figure, bar and label in that order from the top, the buttons ending at the same line', () => {
    const b = rule('button.strip-button');
    expect(declaration(b, 'flex-direction')).toBe('column');
    expect(declaration(b, 'justify-content')).toBe('flex-end');
    const order = (sel: string): number => Number(declaration(rule(sel), 'order'));
    expect(order('button.strip-button .strip-figure')).toBeLessThan(order('button.strip-button .strip-bar'));
    expect(order('button.strip-button .strip-bar')).toBeLessThan(order('button.strip-button .strip-label'));
  });

  it('gives every label the same height, one line or two, so that the bars stand on one line', () => {
    expect(declaration(rule('button.strip-button .strip-label'), 'min-height')).toMatch(/var\(--t-body-line\)\s*\*\s*2/);
  });

  it('never lets the figure, the bar or the label shrink into one another', () => {
    for (const part of ['figure', 'bar', 'label']) expect(declaration(rule(`button.strip-button .strip-${part}`), 'flex')).toBe('none');
  });

  it('shares the strip out among the buttons, never squeezes a button below its longest word, and never breaks a figure or a label inside a word', () => {
    const b = rule('button.strip-button');
    expect(declaration(b, 'flex')).toBe('1 1 0');
    expect(declaration(b, 'min-width')).toBe('min-content');
    expect(declaration(rule('button.strip-button .strip-figure'), 'white-space')).toBe('nowrap');
    const label = rule('button.strip-button .strip-label');
    expect(declaration(label, 'overflow-wrap')).toBe('normal');
    expect(declaration(label, 'word-break')).toBe('keep-all');
    expect(declaration(label, 'hyphens')).toBe('manual');
  });

  it('keeps the row of buttons inside the strip, with no sideways scroll', () => {
    expect(declaration(rule('.strip-buttons'), 'overflow-x')).toBeUndefined();
    expect(declaration(rule('.strip-buttons'), 'max-width')).toBe('100%');
  });

  it('lets the buttons wrap to another row below the breakpoint, each row on its own baseline', () => {
    const g = rule('.strip-buttons', 'stacked');
    expect(declaration(g, 'flex-wrap')).toBe('wrap');
    expect(declaration(rule('.strip-buttons'), 'align-items')).toBe('flex-end');
    expect(declaration(g, 'align-items') ?? 'flex-end').toBe('flex-end');
  });
});

describe('text blocks keep a column', () => {
  const blocks = ['.from-line', '.rule-text', '.no-trip-line', '.trip-absent', '.trips-none', '.distance-sentence', 'footer.small-print', '.strip-sentence', '.closed-count-sentence', '#disk-notice'];
  it('holds each text block to the width of the list column', () => {
    const own = rules().filter((r) => r.area === 'screen' && r.selector.split(',').some((s) => blocks.includes(s.trim())) && /max-width/.test(r.body));
    const covered = new Set(own.flatMap((r) => r.selector.split(',').map((s) => s.trim())));
    for (const b of blocks) expect(covered.has(b), b).toBe(true);
    for (const r of own) expect(declaration(r, 'max-width')).toBe('var(--m-list-width)');
  });
});

// The page's custom properties resolve a var() to a length; rem is 16 px.
function lengthPx(value: string): number | null {
  const known = customProperties();
  const v = /^var\((--[a-z0-9-]+)\)$/.exec(value);
  const text = v === null ? value : (known[v[1]!] ?? '');
  const px = /^(-?[0-9.]+)px$/.exec(text);
  if (px !== null) return Number(px[1]);
  const rem = /^(-?[0-9.]+)rem$/.exec(text);
  return rem === null ? null : Number(rem[1]) * 16;
}

describe('the page at 1440 by 810, 1024 by 768, 768 by 1024 and 390 by 844', () => {
  it('stacks the parts at every width under the breakpoint, and the widths tested are the two sides of it', () => {
    expect(STACK_BREAKPOINT).toBe(1100);
    expect(css).toMatch(new RegExp(`@media \\(max-width: ${STACK_BREAKPOINT}px\\)`));
  });

  it('gives the picture and the strip a width no larger than their container', () => {
    for (const sel of ['#scene .scene-svg svg', '.strip', '.strip-buttons']) {
      const r = rule(sel);
      expect(`${declaration(r, 'width') ?? ''} ${declaration(r, 'max-width') ?? ''}`, sel).toMatch(/100%/);
    }
    expect(declaration(rule('#scene .scene-svg svg'), 'height')).toBe('100%');
    expect(declaration(rule('#scene', 'stacked'), 'width') ?? 'auto').toMatch(/^(auto|100%)$/);
  });

  it('sets no fixed width over 390 px on any block that stands at 390 px', () => {
    const stacked = new Map<string, Rule>();
    for (const r of rules().filter((x) => x.area === 'stacked')) stacked.set(r.selector, r);
    let checked = 0;
    for (const r of rules().filter((x) => x.area !== 'print')) {
      for (const property of ['width', 'min-width']) {
        // A width of the screen layout that the stacking rule of the same selector sets again is not the one in force at 390.
        const own = r.area === 'stacked' ? r : (stacked.get(r.selector) ?? r);
        const value = declaration(own, property);
        if (value === undefined || value === 'auto' || /%|calc|min\(|fit-content/.test(value)) continue;
        const px = lengthPx(value);
        if (px === null) continue;
        checked++;
        expect(px, `${r.selector} ${property}`).toBeLessThanOrEqual(390);
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('lets long words, such as a page address, break inside the list and the open account, and a row narrow with them', () => {
    expect(declaration(rule('#answer'), 'overflow-wrap')).toBe('anywhere');
    expect(declaration(rule('li.account[data-open="true"] .details'), 'overflow-wrap')).toBe('anywhere');
    expect(declaration(rule('button.row'), 'grid-template-columns')).toMatch(/minmax\(0,\s*1fr\)/);
  });

  it('holds no raw value in the strip, and none in the declarations that limit a width or break a word', () => {
    const known = customProperties();
    const limits = /(?:max-width|min-width|overflow-wrap|min-height|flex|grid-template-columns)\s*:[^;]+/g;
    const checked: string[] = [];
    for (const r of rules()) {
      const own = /strip|closed-count/.test(r.selector) ? [r.body] : (r.body.match(limits) ?? []);
      for (const text of own) {
        checked.push(r.selector);
        for (const v of text.matchAll(/var\((--[a-z0-9-]+)\)/g)) expect(known[v[1]!], `${r.selector} ${v[1]}`).toBeDefined();
        const rest = text.replace(/\bvar\(--[a-z0-9-]+\)/g, '');
        expect(rest, r.selector).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|[0-9.]+(px|rem|em)\b/);
      }
    }
    expect(checked.length).toBeGreaterThanOrEqual(10);
  });
});

// The closed strip's year buttons: each holds a figure, a bar whose height follows its count against the strip's largest, and
// the label (ui.md, "The main part: the answer"; ui-3d.md, "Tokens that change", the closed strip on dark). Made-up strip only.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildStrip } from '../src/page/screen-dom.js';
import type { StripModel } from '../src/page/closed.js';
import { byClass, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

const btn = (pick: string | number, label: string, count: number, barRatio: number) => ({ pick: pick as never, label, count, barRatio, enabled: count > 0, picked: false });

const STRIP: StripModel = {
  sentence: 'Made-up sentence. Pick a year.',
  countSentence: '0 of 6 are in this picture.',
  all: btn('all', 'All', 6, 0),
  buttons: [btn(2019, '2019', 0, 0), btn(2020, '2020', 2, 0.5), btn(2021, '2021', 4, 1)],
};

// The bar's height is written as a multiple of one token length; this reads the multiple back.
const heightOf = (bar: ScreenElement): number => {
  const style = bar.getAttribute('style') ?? '';
  const m = /height:\s*calc\(var\(--[a-z-]+\)\s*\*\s*([0-9.]+)\)/.exec(style);
  return m === null ? 0 : Number(m[1]);
};

describe('the closed strip buttons', () => {
  const doc = new ScreenDocument();
  const strip = buildStrip(doc as unknown as Document, STRIP, () => undefined) as unknown as ScreenElement;
  const years = byClass(strip, 'strip-button').filter((b) => b.getAttribute('data-year') !== 'all');

  it('holds a figure, a bar and a label in each button', () => {
    for (const b of years) {
      expect(byClass(b, 'strip-figure')).toHaveLength(1);
      expect(byClass(b, 'strip-bar')).toHaveLength(1);
      expect(byClass(b, 'strip-label')).toHaveLength(1);
    }
    expect(byClass(years[1]!, 'strip-figure')[0]!.textContent).toBe('2');
    expect(byClass(years[1]!, 'strip-label')[0]!.textContent).toBe('2020');
  });

  it('gives bars of counts 0, 2 and 4 heights in the proportion 0, 1 and 2, and the 0 bar no height', () => {
    const h = years.map((b) => heightOf(byClass(b, 'strip-bar')[0]!));
    expect(h[0]).toBe(0);
    expect(h[1]! * 2).toBeCloseTo(h[2]!, 5);
    expect(h[1]).toBeGreaterThan(0);
    expect(byClass(years[0]!, 'strip-bar')[0]!.getAttribute('style') ?? '').not.toMatch(/calc/);
  });

  it('keeps the text of a button as the label then the count', () => {
    expect(years.map((b) => b.textContent)).toEqual(['2019 0', '2020 2', '2021 4']);
  });
});

describe('the closed strip styles for the bar', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const css = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!;
  it('styles the bar with the strip tokens and no raw value', () => {
    const m = /\.strip-bar\s*\{([^}]*)\}/.exec(css);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('var(--t-strip-bar)');
    expect(m![1]).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\d(px|rem|em)\b/);
  });
  it('colours the picked year\'s bar with the picked bar token', () => {
    expect(css).toMatch(/aria-pressed="true"\]\s*\.strip-bar\s*\{[^}]*var\(--t-strip-picked-bar\)/);
  });
});

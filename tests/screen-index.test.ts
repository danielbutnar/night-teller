// Example tests of the repository's own index.html (designed-screen Requirements 1, 2.3, 2.15, 4.6, 17.1, 19, 22.11).
// Reads index.html as text, and no other file. Written before the page was glued.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { customProperties } from '../src/page/picture-host.js';
import { TOKENS } from '../src/picture/tokens.js';
import { textAnchorFindings } from './page-agency-link.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const styles = html.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi) ?? [];
const css = (styles[0] ?? '').replace(/^<style\b[^>]*>/i, '').replace(/<\/style>$/i, '');
const stripComments = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const code = stripComments(css);

// A raw colour or pixel value in a stylesheet. The prelude of a media query cannot take a variable, so its breakpoint is the
// one value let through, and the scan is shown to find a planted value.
function rawValues(sheet: string): string[] {
  const text = sheet.replace(/@media\s*[^{]*\{/gi, '{');
  const found: string[] = [];
  for (const m of text.matchAll(/#[0-9a-f]{3,8}\b/gi)) found.push(m[0]);
  for (const m of text.matchAll(/\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\s*\(/gi)) found.push(m[0]);
  for (const m of text.matchAll(/(?<![\w-])[+-]?\d*\.?\d+\s*px\b/gi)) found.push(m[0]);
  for (const m of text.matchAll(/(?<![\w-])(?:white|black|red|green|blue|gray|grey|silver|navy|orange|yellow|purple)(?![\w-])/gi)) found.push(m[0]);
  return found;
}

describe('the stylesheet', () => {
  it('Req 1.9, 1.14, 17.1: one `<style>` element holds the stylesheet, its print rules and its `@font-face` rules, and no `<link>` loads a stylesheet', () => {
    expect(styles).toHaveLength(1);
    expect(code).toContain('@media print');
    expect((code.match(/@font-face/g) ?? []).length).toBe(4);
    expect(html.match(/<link\b/gi)).toBeNull();
    expect(html).not.toMatch(/@import/);
    // The stacked layout is in the same element.
    expect(code).toMatch(/@media\s*\(max-width:\s*1100px\)/);
  });

  it('Req 19.2, 19.3, 19.6: every `@font-face` address is relative and under `data/fonts/`, and the font stack names a fallback face', () => {
    const faces = [...code.matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0]);
    expect(faces).toHaveLength(4);
    const addresses = faces.flatMap((f) => [...f.matchAll(/url\(\s*["']?([^)"']*)["']?\s*\)/g)].map((m) => m[1] as string));
    expect(addresses).toHaveLength(4);
    for (const a of addresses) {
      expect(a, a).toMatch(/^data\/fonts\/[A-Za-z0-9_-]+\.woff2$/);
      expect(a).not.toMatch(/^\/|^[a-z][a-z0-9+.-]*:|\.\./i);
    }
    // Every url() of the stylesheet is one of those.
    expect([...code.matchAll(/url\(/g)]).toHaveLength(4);
    // The two stacks end in a generic family, so a missing file gives the browser's own face and no text changes.
    expect(TOKENS.fontBody).toMatch(/,\s*sans-serif$/);
    expect(TOKENS.fontDisplay).toMatch(/,\s*sans-serif$/);
    // The font families of the rules are the first families of the stacks, and the stylesheet reads the stacks as tokens.
    for (const family of ['Barlow', 'Barlow Semi Condensed']) expect(code).toContain(`font-family: "${family}"`);
    expect(code).toContain('var(--t-font-body)');
    expect(code).toContain('var(--t-font-display)');
  });

  it('Req 1.3, 1.4, 1.14: the stylesheet uses only `var(--…)` for colours and sizes, with no raw colour or pixel value, and the scan finds a planted one', () => {
    expect(rawValues(code)).toEqual([]);
    // Every variable the stylesheet reads is one that the page's code writes on the root before the first render.
    const written = new Set(Object.keys(customProperties()));
    const read = [...code.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1] as string);
    expect(read.length).toBeGreaterThan(50);
    for (const name of new Set(read)) expect(written.has(name), name).toBe(true);
    // The scan itself finds each planted fault.
    expect(rawValues('a { color: #ffc857 }')).toEqual(['#ffc857']);
    expect(rawValues('a { margin: 12px }')).toEqual(['12px']);
    expect(rawValues('a { color: rgb(1, 2, 3) }')).not.toEqual([]);
    expect(rawValues('a { color: white }')).toEqual(['white']);
    expect(rawValues('@media (max-width: 1360px) { a { margin: 0 } }')).toEqual([]);
  });
});

describe('the markup', () => {
  it('Req 2.3, 2.15: the ids `postcode` and `reach`, one form and one submit button', () => {
    expect(html.match(/<form\b/gi)).toHaveLength(1);
    expect(html).toMatch(/<input\b[^>]*\bid="postcode"/);
    expect(html).toMatch(/<input\b[^>]*\bid="reach"/);
    expect(html.match(/<input\b/gi)).toHaveLength(2);
    const submits = [...html.matchAll(/<button\b([^>]*)>/gi)].filter((m) => /\btype="submit"/.test(m[1] as string));
    expect(submits).toHaveLength(1);
    expect(html.match(/<button\b/gi)).toHaveLength(1);
    // The form holds both boxes and the button.
    const form = /<form\b[\s\S]*?<\/form>/i.exec(html)![0];
    expect(form).toContain('id="postcode"');
    expect(form).toContain('id="reach"');
    expect(form).toContain('type="submit"');
    // The scene, its controls and the answer have their places.
    for (const id of ['top-bar', 'scene', 'scene-controls', 'answer', 'disk-notice']) expect(html).toContain(`id="${id}"`);
  });

  it('Req 4.6, 22.11: no anchor, no `href`, no image, no frame and no address outside the page\'s own origin in the file; the one anchor is written by the code', () => {
    expect(textAnchorFindings(html, { holdsTrip: false })).toEqual([]);
    expect(html).not.toMatch(/<a[\s>]/i);
    expect(html).not.toMatch(/\bhref\b/i);
    expect(html).not.toMatch(/<(img|iframe|frame|object|embed|svg)\b/i);
    expect(html).not.toMatch(/https?:\/\/|\/\/[a-z0-9.-]+\.[a-z]{2,}/i);
    expect(html).not.toContain('rtcsnv');
    // The only script is the page's own module, by a relative address.
    expect([...html.matchAll(/<script\b[^>]*>/gi)].map((m) => m[0])).toEqual(['<script type="module" src="./dist/page/dom.js">']);
  });

  it('Req 19.5: the page shows no credit for the fonts', () => {
    const shown = html.replace(/<style\b[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, ' ');
    expect(shown).not.toMatch(/barlow|typeface|\bfont|licen[cs]e|\bSIL\b|copyright/i);
  });
});

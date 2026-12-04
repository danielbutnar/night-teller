import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { textAnchorFindings } from './page-agency-link.js';

// Reads the repository's own index.html (root) as text, and no other file.
// Written before task 10.2: these tests fail until index.html exists.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function tags(name: string): string[] {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) ?? [];
}
function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\s${name}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+)))?(?=[\\s>/])`, 'i').exec(tag);
  if (!m) return null;
  return m[1] ?? m[2] ?? m[3] ?? '';
}
function hasAttr(tag: string, name: string): boolean {
  return attr(tag, name) !== null;
}
function inputs(): string[] {
  return tags('input');
}
function inputOfType(type: string): string[] {
  return inputs().filter((t) => (attr(t, 'type') ?? 'text').toLowerCase() === type);
}
function labelFor(id: string): string | null {
  const re = new RegExp(`<label\\b[^>]*\\sfor\\s*=\\s*["']?${id}["']?[^>]*>([\\s\\S]*?)</label>`, 'i');
  const m = re.exec(html);
  return m ? m[1].replace(/<[^>]*>/g, '').trim() : null;
}
function elementText(id: string): string | null {
  const re = new RegExp(`<([a-z0-9]+)\\b[^>]*\\sid\\s*=\\s*["']${id}["'][^>]*>([\\s\\S]*?)</\\1>`, 'i');
  const m = re.exec(html);
  return m ? m[2].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() : null;
}

describe('index.html', () => {
  it('Req 1.1, 1.2, 1.6: one text input and one number input, each with a label for, the reach labelled kilometres', () => {
    expect(inputs().length).toBe(2);
    const text = inputOfType('text');
    const num = inputOfType('number');
    expect(text.length).toBe(1);
    expect(num.length).toBe(1);
    expect(attr(text[0], 'id')).toBe('postcode');
    expect(attr(num[0], 'id')).toBe('reach');
    expect(labelFor('postcode')).toBeTruthy();
    const reachLabel = labelFor('reach');
    expect(reachLabel).toBeTruthy();
    expect(reachLabel!.toLowerCase()).toContain('kilometres');
  });

  it("Req 1.6: the label of the Postcode_Box reads 'Postcode (five digits)'", () => {
    expect(labelFor('postcode')).toBe('Postcode (five digits)');
  });

  it('Req 1.3: the Reach_Box holds the value 10', () => {
    const num = inputOfType('number');
    expect(num.length).toBe(1);
    expect(attr(num[0], 'value')).toBe('10');
  });

  it('Req 1.8, 11.11: a form with a submit button labelled in plain words, saying low-cost accounts if it names accounts', () => {
    expect(tags('form').length).toBeGreaterThanOrEqual(1);
    const m = /<button\b([^>]*)>([\s\S]*?)<\/button>/i.exec(html);
    expect(m).not.toBeNull();
    const type = attr(`<button ${m![1]}>`, 'type');
    expect(type === null || type.toLowerCase() === 'submit').toBe(true);
    const label = m![2].replace(/<[^>]*>/g, '').trim();
    expect(label.length).toBeGreaterThan(0);
    if (/account/i.test(label)) expect(label).toMatch(/low-cost accounts?/i);
    // the button sits inside the first form
    const form = /<form\b[\s\S]*?<\/form>/i.exec(html);
    expect(form).not.toBeNull();
    expect(form![0]).toContain(m![0]);
  });

  it('Req 9.10: neither input has required, pattern, min, max or step', () => {
    for (const t of inputs()) {
      for (const a of ['required', 'pattern', 'min', 'max', 'step']) {
        expect(hasAttr(t, a), `${a} on ${t}`).toBe(false);
      }
    }
  });

  it('Req 12.11, 12.12: neither input has a name attribute, so a submit without the script sends nothing typed', () => {
    expect(inputs().length).toBe(2);
    for (const t of inputs()) {
      expect(hasAttr(t, 'name'), `name on ${t}`).toBe(false);
    }
  });

  it('Req 1.5, 6.2, 6.3: no anchor, href, img, iframe, link, foreign style or script, no form action leaving the origin', () => {
    // bus-reach Req 9.10: index.html holds no Trip, so not even the Agency_Link may stand in it; the script builds it.
    expect(tags('a')).toEqual([]);
    expect(/\shref\s*=/i.test(html)).toBe(false);
    expect(tags('img')).toEqual([]);
    expect(tags('iframe')).toEqual([]);
    expect(tags('link')).toEqual([]);
    for (const s of tags('script')) {
      const src = attr(s, 'src');
      if (src !== null) expect(src).not.toMatch(/^([a-z][a-z0-9+.-]*:|\/\/|\/)/i);
    }
    expect(/@import|url\(\s*["']?(https?:|\/\/)/i.test(html)).toBe(false);
    for (const f of tags('form')) {
      const action = attr(f, 'action');
      if (action !== null) expect(action).not.toMatch(/^([a-z][a-z0-9+.-]*:|\/\/|\/)/i);
    }
  });

  it('bus-reach Req 9.3, 9.6, 9.8, 9.10: a planted Agency_Link or a second anchor in a made-up page text with no Trip is found', () => {
    const agency = '<p><a href="https://www.rtcsnv.com/">RTC</a></p>';
    expect(textAnchorFindings(agency, { holdsTrip: false })).not.toEqual([]);
    expect(textAnchorFindings(agency + '<a href="https://madeup.example/">x</a>', { holdsTrip: true })).not.toEqual([]);
    expect(textAnchorFindings(agency, { holdsTrip: true })).toEqual([]);
    // The real index.html is held to the strict form: it holds no Trip.
    expect(html).not.toContain('rtcsnv');
  });

  it('Req 13.14, 13.15, 13.16, 13.17: the script source is ./dist/page/dom.js and no address begins with a slash or names a scheme or host', () => {
    const scripts = tags('script');
    expect(scripts.length).toBe(1);
    expect(attr(scripts[0], 'src')).toBe('./dist/page/dom.js');
    expect((attr(scripts[0], 'type') ?? '').toLowerCase()).toBe('module');
    const addresses = [...html.matchAll(/\s(?:src|action|data|poster|srcset|formaction)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map(
      (m) => m[1] ?? m[2] ?? '',
    );
    for (const a of addresses) {
      expect(a).not.toMatch(/^\//);
      expect(a).not.toMatch(/^[a-z][a-z0-9+.-]*:/i);
    }
    expect(/https?:\/\/|\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(html)).toBe(false);
  });

  it('Req 13.11: the element disk-notice holds the plain sentence that the page needs the Dev_Server', () => {
    const text = elementText('disk-notice');
    expect(text).not.toBeNull();
    expect(text!.length).toBeGreaterThan(0);
    expect(text!).toMatch(/server|npm run dev/i);
  });

  it('Req 1.1: an element with id answer exists, and the form is the first form', () => {
    expect(elementText('answer')).not.toBeNull();
    const forms = tags('form');
    expect(forms.length).toBeGreaterThanOrEqual(1);
    const formAt = html.search(/<form\b/i);
    expect(formAt).toBeLessThan(html.indexOf('id="postcode"') === -1 ? Infinity : html.indexOf('id="postcode"'));
    expect(formAt).toBeLessThan(html.search(/<[a-z0-9]+\b[^>]*\sid\s*=\s*["']answer["']/i));
  });
});

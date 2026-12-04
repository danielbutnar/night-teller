// The closed strip, the top bar, the lines of a card, the open account's tokens and the stacked labels, held on the built
// index.html's styles and on the made-up document (ui.md, "The layout at 1440 by 810", "Tokens"; ui-3d.md, "The layout at 1440
// by 810", "Tokens that change"). No browser is run, so how each looks at 1440 by 810 and below 1360 is "not run".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAnswerPanel, buildTopBar, cardLine } from '../src/page/screen-dom.js';
import { classifyRows, sheetModel, type ScreenAnswer, type ScreenRow } from '../src/page/screen-model.js';
import { firstState, reduce } from '../src/page/screen-state.js';
import { TRIP_ABSENT_TEXT, type ListedAccountView } from '../src/page/view-model.js';
import { byClass, byTag, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = /<style>([\s\S]*?)<\/style>/.exec(html)![1]!.replace(/\/\*[\s\S]*?\*\//g, '');

interface Rule {
  selector: string;
  body: string;
  area: 'screen' | 'stacked' | 'print';
}

const rules: Rule[] = (() => {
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
})();

const bodyOf = (selector: string, area: Rule['area'] = 'screen'): string => {
  const r = rules.find((x) => x.area === area && x.selector.split(',').map((s) => s.trim()).includes(selector));
  if (r === undefined) throw new Error(`no ${area} rule for ${selector}`);
  return r.body;
};
const declaration = (body: string, property: string): string | undefined =>
  new RegExp(`(?:^|;|\\s)${property}\\s*:\\s*([^;]+)`).exec(body)?.[1]?.trim();

describe('the closed strip: one width for every button, all inside the strip', () => {
  it('shares the strip out equally, with no button wider than its share and no scroll', () => {
    const row = bodyOf('.strip-buttons');
    expect(declaration(row, 'display')).toBe('flex');
    expect(declaration(row, 'flex-wrap')).toBe('nowrap');
    expect(declaration(row, 'overflow-x')).toBeUndefined();
    expect(declaration(row, 'overflow')).toBeUndefined();
    const b = bodyOf('button.strip-button');
    expect(declaration(b, 'flex')).toBe('1 1 0');
    // The least width is the longest word: a four-digit year, or "before", never cut.
    expect(declaration(b, 'min-width')).toBe('min-content');
    expect(declaration(b, 'width')).toBeUndefined();
  });

  it('breaks a label only between words, at every width', () => {
    for (const area of ['screen', 'stacked'] as const) {
      const own = rules.filter((r) => r.area === area && /strip-(label|figure|button)/.test(r.selector));
      for (const r of own) {
        expect(declaration(r.body, 'overflow-wrap') ?? 'normal', r.selector).toBe('normal');
        expect(declaration(r.body, 'word-break') ?? 'keep-all', r.selector).toBe('keep-all');
        expect(declaration(r.body, 'hyphens') ?? 'manual', r.selector).toBe('manual');
        expect(declaration(r.body, 'min-width') ?? 'min-content', r.selector).toBe('min-content');
      }
    }
    expect(declaration(bodyOf('button.strip-button .strip-figure'), 'white-space')).toBe('nowrap');
  });

  it('draws the bar as a block filling the width of its button, standing on the one baseline', () => {
    const bar = bodyOf('button.strip-button .strip-bar');
    expect(declaration(bar, 'align-self')).toBe('stretch');
    expect(declaration(bar, 'background')).toBe('var(--t-strip-bar)');
    expect(declaration(bodyOf('button.strip-button'), 'justify-content')).toBe('flex-end');
    expect(declaration(bodyOf('.strip-buttons'), 'align-items')).toBe('flex-end');
  });

  it('keeps the year and the count at the size of the least text, so that they stay inside the button', () => {
    expect(declaration(bodyOf('button.strip-button'), 'font-size')).toBe('var(--t-text-size-min)');
    expect(declaration(bodyOf('button.strip-button .strip-label'), 'max-width')).toBe('100%');
  });

  it('gives the chosen "All" the ink token for its figure and its label alike', () => {
    const sel = 'button.strip-button[data-year="all"][aria-pressed="true"] .strip-figure';
    expect(declaration(bodyOf(sel), 'color')).toBe('var(--t-strip-all-ink)');
    expect(declaration(bodyOf('button.strip-button[data-year="all"][aria-pressed="true"] .strip-label'), 'color')).toBe('var(--t-strip-all-ink)');
  });
});

describe('the top bar', () => {
  it('holds every control on one line at full width, Print the sheet included', () => {
    const form = bodyOf('#top-bar form');
    expect(declaration(form, 'flex-wrap')).toBe('nowrap');
    expect(declaration(bodyOf('#top-bar form > *'), 'flex')).toBe('none');
    expect(declaration(bodyOf('#top-bar button.print'), 'margin-left')).toBe('auto');
    const doc = new ScreenDocument();
    const bar = buildTopBar(doc as never, { postcodeText: '', reachText: '7', way: 'bus', limitMinutes: 30 }, () => undefined, () => undefined) as never as ScreenElement;
    expect(byClass(bar, 'print').map((b) => b.textContent)).toEqual(['Print the sheet']);
    // The print button is a child of the one form, as the other controls are.
    expect(bar.children).toContain(byClass(bar, 'print')[0]);
  });

  it('keeps the bar one row high, so that the open account, which starts under it, never covers it', () => {
    expect(declaration(bodyOf('li.account[data-open="true"] .details'), 'top')).toBe('calc(var(--m-top-bar-height) + var(--m-list-inset))');
    expect(declaration(bodyOf('#top-bar form'), 'width')).toBe('100%');
  });

  it('puts every label above its control below the breakpoint, for the boxes and for the groups alike', () => {
    expect(declaration(bodyOf('#top-bar form', 'stacked'), 'flex-wrap')).toBe('wrap');
    expect(declaration(bodyOf('#top-bar .field', 'stacked'), 'flex-direction')).toBe('column');
    expect(declaration(bodyOf('#top-bar .group', 'stacked'), 'flex-wrap')).toBe('wrap');
    expect(declaration(bodyOf('#top-bar .group-label', 'stacked'), 'flex-basis')).toBe('100%');
    // The group label that full width hides is shown again.
    expect(declaration(bodyOf('#top-bar .group-label', 'stacked'), 'position')).toBe('static');
  });

  it('wraps each box in a field with its label first', () => {
    const doc = new ScreenDocument();
    const bar = buildTopBar(doc as never, { postcodeText: '', reachText: '7', way: 'bus', limitMinutes: 30 }, () => undefined, () => undefined) as never as ScreenElement;
    const fields = byClass(bar, 'field');
    expect(fields).toHaveLength(2);
    for (const f of fields) expect(f.children.map((c) => (c as ScreenElement).tagName)).toEqual(['label', 'input']);
  });
});

describe("the open account's card", () => {
  it('is a light surface with its labels and values in the two text tokens of ui.md', () => {
    const sheet = bodyOf('li.account[data-open="true"] .details');
    expect(declaration(sheet, 'background')).toBe('var(--t-sheet-ground)');
    expect(declaration(sheet, 'color')).toBe('var(--t-text)');
    expect(declaration(bodyOf('.details .label'), 'color')).toBe('var(--t-text-secondary)');
    for (const sel of ['.details .value', '.details .trip-absent', '.details .no-trip-text']) expect(declaration(bodyOf(sel), 'color'), sel).toBe('var(--t-text)');
    expect(declaration(bodyOf('.details a'), 'color')).toBe('inherit');
  });

  it('holds no label that ends in a question mark and a colon', () => {
    const doc = new ScreenDocument();
    const q = cardLine(doc as never, { label: "Does the bank's page say it meets the standards?", text: 'yes' }) as never as ScreenElement;
    expect(byClass(q, 'label')[0]!.textContent).not.toMatch(/\?:/);
    expect(byClass(q, 'label')[0]!.textContent).toBe("Does the bank's page say it meets the standards? ");
    const plain = cardLine(doc as never, { label: 'Monthly fee', text: '5' }) as never as ScreenElement;
    expect(byClass(plain, 'label')[0]!.textContent).toBe('Monthly fee: ');
  });

  it('gives a line of the list outside the headline block the padding of the lines inside it', () => {
    const body = bodyOf('.answer-panel > .trip-absent');
    expect(declaration(body, 'padding')).toBe('var(--m-list-inset)');
    expect(bodyOf('.headline-block')).toContain('padding: 1rem');
  });
});

const account = (n: number): ListedAccountView => ({
  bankName: { label: "the bank's name, from the bank's own website", text: `Made Up Bank ${n}` },
  accountName: { label: "the low-cost account's name", text: `Made Up Account ${n}` },
  branchAddress: { street: `${n} Made Up Street`, city: 'Madeupville', zip: '00001' },
  bankDistanceKm: `${n}.5`,
  terms: { unread: true, termsNotReadText: "terms not read; see the bank's page" },
  pageAddress: { label: "the address of the low-cost account's page", text: `made-up.example/${n}` },
  dateRead: { label: 'the date that page was read', text: '2026-11-20' },
});

describe('the Trip_Absent_Text', () => {
  it('shows once on the screen, in the list, and not again in the open account', () => {
    const rows: ScreenRow[] = [1, 2].map((n) => ({ rowKey: n, cert: 100 + n, account: account(n), position: { lat: 36.1, lon: -115.1 } }));
    const answer: ScreenAnswer = { postcode: '89169', start: { lat: 36, lon: -115 }, rows, sourceDates: { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' }, ruleText: 'made-up rule words' };
    const classes = classifyRows(rows, null, 'bus', 30);
    const sheet = sheetModel({ answer, classes, openRowKey: 1, record: null, way: 'bus', limitMinutes: 30 });
    const state = reduce(reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: [1, 2] }), { type: 'open-row', rowKey: 1 });
    const doc = new ScreenDocument();
    const el = buildAnswerPanel(doc as never, { state, sheet, classes, ruleText: answer.ruleText, openRow: null, tripAbsentText: TRIP_ABSENT_TEXT, tripsNoneSentence: null }, () => undefined, { open: () => null }) as never as ScreenElement;
    expect(el.textContent.split(TRIP_ABSENT_TEXT).length - 1).toBe(1);
    expect(byClass(el, 'trip-absent')).toHaveLength(1);
    const open = byTag(el, 'li').find((li) => li.getAttribute('data-open') === 'true')!;
    expect(byClass(open, 'details')[0]?.textContent ?? '').not.toContain(TRIP_ABSENT_TEXT);
  });
});

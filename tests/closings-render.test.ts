import { describe, expect, it } from 'vitest';
import { renderClosed } from '../src/closings/render.js';
import type { ClosedBranchView, ClosedView } from '../src/closings/view-model.js';
import { allElements, makePage, type FakeDocument, type FakeElement } from './page-fake-dom.js';

function draw(view: ClosedView): FakeElement {
  const { doc, root } = makePage('closings');
  renderClosed(doc as unknown as Document, root as unknown as HTMLElement, view);
  return root;
}

function b(n: number, over: Partial<ClosedBranchView> = {}): ClosedBranchView {
  return {
    instName: `Made Up Name ${n}`,
    addressLine: `${n} MADE UP ROAD, TESTVILLE 0000${n}`,
    offZip: `0000${n}`,
    closingDate: `2020-0${n}-15`,
    positionNotRecorded: false,
    ...over,
  };
}

function shown(branches: ClosedBranchView[], over: Record<string, unknown> = {}): ClosedView {
  return {
    kind: 'shown',
    branches,
    summary: {
      closedTotalLine: `Branch closings within reach: ${branches.length}`,
      beforeLine: 'before 2019: 1',
      yearLines: [
        { year: 2019, count: 0 },
        { year: 2020, count: 2 },
        { year: 2021, count: 0 },
      ],
    },
    dateLabel: 'FDIC branch history, read on made-up-date',
    noneClosedStatement: null,
    ...over,
  } as ClosedView;
}

const items = (root: FakeElement) => allElements(root).filter((e) => e.tagName === 'li' && e.className === 'closed-branch');
const struck = (el: FakeElement) => allElements(el).filter((e) => e.tagName === 's');

// The text of `el` with the text of every struck-out element inside it taken out.
function textOutsideStruck(el: FakeElement): string {
  let out = '';
  const walk = (node: FakeElement | { textContent: string; children?: unknown }): void => {
    if ('tagName' in node && (node as FakeElement).tagName === 's') return;
    if ('children' in node && Array.isArray(node.children)) {
      for (const c of node.children as Array<FakeElement>) walk(c);
    } else {
      out += node.textContent;
    }
  };
  walk(el);
  return out;
}

describe('closed branches, rendering', () => {
  it('Requirement 5.3 and 5.4: each branch is one list item with its address and date in an s element', () => {
    const root = draw(shown([b(1), b(2)]));
    const lis = items(root);
    expect(lis).toHaveLength(2);
    lis.forEach((li, i) => {
      const n = i + 1;
      const s = struck(li);
      expect(s).toHaveLength(1);
      expect(s[0]?.textContent).toContain(`${n} MADE UP ROAD, TESTVILLE 0000${n}`);
      expect(s[0]?.textContent).toContain(`2020-0${n}-15`);
      expect(li.textContent).toContain(`closed in the FDIC register on 2020-0${n}-15`);
      expect(li.textContent).toContain(`Made Up Name ${n}`);
    });
  });

  it('Requirement 5.6: no address stands outside a struck-out element', () => {
    const root = draw(shown([b(1), b(2)]));
    const outside = textOutsideStruck(root);
    expect(outside).not.toContain('MADE UP ROAD');
    expect(outside).not.toContain('TESTVILLE');
  });

  it('Requirement 5.7: the summary shows the total, then "before 2019", then each year ascending', () => {
    const text = draw(shown([b(1), b(2)])).textContent;
    const at = (s: string) => text.indexOf(s);
    expect(at('Branch closings within reach: 2')).toBeGreaterThanOrEqual(0);
    expect(at('before 2019: 1')).toBeGreaterThan(at('Branch closings within reach: 2'));
    expect(at('2019: 0')).toBeGreaterThan(at('before 2019: 1'));
    expect(at('2020: 2')).toBeGreaterThan(at('2019: 0'));
    expect(at('2021: 0')).toBeGreaterThan(at('2020: 2'));
    expect(text).toContain('FDIC branch history, read on made-up-date');
  });

  it('Requirement 5.8: no limit on the number of branches shown', () => {
    const many = Array.from({ length: 40 }, (_, i) => b(1, { addressLine: `${i} X ROAD` }));
    expect(items(draw(shown(many)))).toHaveLength(40);
  });

  it('Requirement 6.1 and 6.2: the Position_Note stands in the item outside the s element only for a closing without position', () => {
    const root = draw(shown([b(1, { positionNotRecorded: true }), b(2)]));
    const [first, second] = items(root);
    expect(first?.textContent).toContain('position not recorded; placed at the centre of postcode');
    expect(textOutsideStruck(first as FakeElement)).toContain('position not recorded; placed at the centre of postcode');
    expect(struck(first as FakeElement)[0]?.textContent).not.toContain('position not recorded');
    expect(second?.textContent).not.toContain('position not recorded');
  });

  it('Requirement 6.3: no distance, walking time or travel time is shown', () => {
    const text = draw(shown([b(1)])).textContent;
    expect(text).not.toMatch(/\bkm\b|minute|walk|distance/i);
  });

  it('Requirement 6.3: a register field that reads "km" is shown as the field it is, and the System writes no distance beside it', () => {
    // The shrunk counterexample of a property run: INSTNAME "km" is a field of the register, not a distance.
    const root = draw(shown([b(1, { instName: 'km', addressLine: 'ADDR0Z ' })]));
    const system = allElements(root)
      .filter((e) => ['closed-total', 'closed-years', 'closings-date', 'position-note'].includes(e.className))
      .map((e) => e.textContent)
      .join(' ');
    expect(system).not.toMatch(/\bkm\b|minute|walk|distance/i);
    expect(root.textContent).toContain('km');
  });

  it('Requirement 5.5 and 5.10: fields with angle brackets, an ampersand, a script-shaped text and a web address give no anchor and no href', () => {
    const nasty = '<script>alert(1)</script> & <b>x</b> https://example.test/a?b=1&c=2';
    const root = draw(
      shown([b(1, { instName: nasty, addressLine: nasty, closingDate: '2020-01-01' })], { dateLabel: nasty }),
    );
    for (const el of allElements(root)) {
      expect(el.tagName).not.toBe('a');
      expect(el.tagName).not.toBe('script');
      expect('href' in el.attributes).toBe(false);
    }
    expect(root.textContent).toContain(nasty);
  });

  it('Requirement 8.2: an empty list shows the None_Closed_Statement and the summary with 0', () => {
    const root = draw(shown([], { noneClosedStatement: 'none statement', summary: { closedTotalLine: 'Branch closings within reach: 0', beforeLine: 'before 2019: 0', yearLines: [] } }));
    expect(items(root)).toHaveLength(0);
    expect(root.textContent).toContain('none statement');
    expect(root.textContent).toContain('Branch closings within reach: 0');
  });

  it('Requirement 9.2: not-loaded writes the one message', () => {
    const root = draw({ kind: 'not-loaded', message: 'not loaded message' });
    expect(root.textContent).toBe('not loaded message');
    expect(allElements(root).filter((e) => e.tagName === 'p')).toHaveLength(1);
  });

  it('Requirement 9.4: hidden writes nothing and clears what stood there', () => {
    const { doc, root } = makePage('closings');
    renderClosed(doc as unknown as Document, root as unknown as HTMLElement, shown([b(1)]));
    renderClosed(doc as unknown as Document, root as unknown as HTMLElement, { kind: 'hidden' });
    expect(root.children).toHaveLength(0);
    void (doc as FakeDocument);
  });
});

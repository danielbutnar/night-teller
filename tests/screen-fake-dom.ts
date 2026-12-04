// A made-up document for the designed screen's tests (not a test file). It builds on tests/page-fake-dom.ts and adds what the
// screen's builders and the picture host use: listeners and a press, a document element with a style, a place to look up an
// element by selector of the simple forms the code uses, and an innerHTML that is allowed only on the SVG layer of the scene
// and recorded there; on every other element it still throws, so a bank name set as markup fails a test.
import { allElements, FakeDocument, FakeElement } from './page-fake-dom.js';

export type Listener = (event: { type: string; preventDefault(): void; defaultPrevented: boolean }) => unknown;

export class ScreenElement extends FakeElement {
  listeners: Array<{ type: string; fn: Listener }> = [];
  svgMarkup: string[] = [];
  focused = false;
  addEventListener(type: string, fn: Listener): void {
    this.listeners.push({ type, fn });
  }
  // A press: runs every listener of the type, as a browser does.
  fire(type: string): { defaultPrevented: boolean; results: unknown[] } {
    const event = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    const results = this.listeners.filter((l) => l.type === type).map((l) => l.fn(event));
    return { defaultPrevented: event.defaultPrevented, results };
  }
  focus(): void {
    this.focused = true;
  }
  get innerHTML(): string {
    return this.svgMarkup.length === 0 ? '' : (this.svgMarkup[this.svgMarkup.length - 1] as string);
  }
  set innerHTML(v: string) {
    if (this.className !== 'scene-svg') throw new Error('innerHTML must never be set, except for the SVG layer of the scene');
    this.svgMarkup.push(v);
  }
  querySelectorAll(selector: string): ScreenElement[] {
    const m = /^\[([a-z-]+)(?:="([^"]*)")?\]$/.exec(selector);
    if (m === null) throw new Error(`unsupported selector ${selector}`);
    return allElements(this).filter((e) => e !== this && e.hasAttribute(m[1] as string) && (m[2] === undefined || e.getAttribute(m[1] as string) === m[2])) as ScreenElement[];
  }
  querySelector(selector: string): ScreenElement | null {
    const m = /^\[data-row="([^"]*)"\] button$/.exec(selector);
    if (m !== null) {
      const li = allElements(this).find((e) => e.getAttribute('data-row') === m[1]);
      return (li !== undefined ? (allElements(li).find((e) => e.tagName === 'button') as ScreenElement | undefined) : undefined) ?? null;
    }
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

export class ScreenDocument extends FakeDocument {
  readonly documentElement = Object.assign(new ScreenElement('html'), {
    style: { values: {} as Record<string, string>, setProperty(name: string, value: string): void { this.values[name] = value; } },
  });
  override createElement(tag: string): ScreenElement {
    return new ScreenElement(tag);
  }
}

// A page with the elements the screen looks for, by id.
export function makeScreenPage(ids: string[] = ['answer', 'scene', 'scene-controls']): { doc: ScreenDocument; el: Record<string, ScreenElement> } {
  const doc = new ScreenDocument();
  const el: Record<string, ScreenElement> = {};
  for (const id of ids) {
    const e = doc.createElement('div');
    e.id = id;
    doc.body.appendChild(e);
    el[id] = e;
  }
  return { doc, el };
}

export const byClass = (root: FakeElement, className: string): ScreenElement[] =>
  allElements(root).filter((e) => e.className.split(' ').includes(className)) as ScreenElement[];

export const byTag = (root: FakeElement, tag: string): ScreenElement[] => allElements(root).filter((e) => e.tagName === tag) as ScreenElement[];

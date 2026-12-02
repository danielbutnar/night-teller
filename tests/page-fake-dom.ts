// A made-up document for the page's tests (spec: plain-screen). Not a test file, not a package.
// It implements only what src/page/dom.ts uses: createElement, createTextNode, getElementById,
// textContent, children, attributes. Its innerHTML setter throws, so any code that sets it fails.

export class FakeText {
  readonly nodeType = 3;
  parentNode: FakeElement | null = null;
  data: string;
  constructor(data: string) {
    this.data = data;
  }
  get textContent(): string {
    return this.data;
  }
  set textContent(v: string) {
    this.data = v;
  }
}

export type FakeNode = FakeElement | FakeText;

export class FakeElement {
  readonly nodeType = 1;
  readonly tagName: string;
  parentNode: FakeElement | null = null;
  children: FakeNode[] = [];
  attributes: Record<string, string> = {};
  // Plain property: a test finds it with `'href' in el` or by looking at attributes.
  value = '';

  constructor(tagName: string) {
    this.tagName = tagName.toLowerCase();
  }

  get id(): string {
    return this.attributes['id'] ?? '';
  }
  set id(v: string) {
    this.attributes['id'] = v;
  }
  get className(): string {
    return this.attributes['class'] ?? '';
  }
  set className(v: string) {
    this.attributes['class'] = v;
  }

  setAttribute(name: string, value: string): void {
    this.attributes[name] = String(value);
  }
  getAttribute(name: string): string | null {
    return name in this.attributes ? (this.attributes[name] as string) : null;
  }
  hasAttribute(name: string): boolean {
    return name in this.attributes;
  }
  removeAttribute(name: string): void {
    delete this.attributes[name];
  }

  appendChild<T extends FakeNode>(child: T): T {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  append(...nodes: Array<FakeNode | string>): void {
    for (const n of nodes) this.appendChild(typeof n === 'string' ? new FakeText(n) : n);
  }
  replaceChildren(...nodes: Array<FakeNode | string>): void {
    this.children = [];
    this.append(...nodes);
  }
  remove(): void {
    const p = this.parentNode;
    if (p) p.children = p.children.filter((c) => c !== this);
    this.parentNode = null;
  }

  get textContent(): string {
    return this.children.map((c) => c.textContent).join('');
  }
  set textContent(v: string) {
    this.children = [];
    if (v !== '') this.appendChild(new FakeText(v));
  }

  get innerHTML(): string {
    return '';
  }
  set innerHTML(_v: string) {
    throw new Error('innerHTML must never be set');
  }
}

export class FakeDocument {
  readonly body = new FakeElement('body');

  createElement(tag: string): FakeElement {
    return new FakeElement(tag);
  }
  createTextNode(text: string): FakeText {
    return new FakeText(text);
  }
  getElementById(id: string): FakeElement | null {
    const walk = (el: FakeElement): FakeElement | null => {
      if (el.attributes['id'] === id) return el;
      for (const c of el.children) {
        if (c instanceof FakeElement) {
          const f = walk(c);
          if (f) return f;
        }
      }
      return null;
    };
    return walk(this.body);
  }
}

// A document with one empty element of the given id under its body.
export function makePage(rootId = 'answer'): { doc: FakeDocument; root: FakeElement } {
  const doc = new FakeDocument();
  const root = doc.createElement('div');
  root.id = rootId;
  doc.body.appendChild(root);
  return { doc, root };
}

// Every element at or below `el`, in document order.
export function allElements(el: FakeElement): FakeElement[] {
  const out: FakeElement[] = [el];
  for (const c of el.children) if (c instanceof FakeElement) out.push(...allElements(c));
  return out;
}

export function countOccurrences(haystack: string, needle: string): number {
  if (needle === '') return 0;
  let n = 0;
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + needle.length)) n++;
  return n;
}

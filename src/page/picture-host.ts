/// <reference lib="dom" />
// The picture's host (designed-screen design, "Fallback and the host"; Requirements 1.4, 6.3, 7.3, 7.4, 8.2, 8.3, 14.3, 14.4).
// It owns the scene element's two layers (the SVG and the overlays) and the latch, draws a Picture_Input with the module the
// latch names, attaches the one Badge_Report to every badge, and coalesces redraws into one for each frame. The document, the
// clock and the frame function are parameters, so a made-up document, clock and frame queue can drive it.
// The SVG string is set once for each drawing (it holds no bank name: names are in overlays and labels only); every overlay is
// made with textContent, so no bank name is ever markup.
// Status: not run. Nothing here has been seen working in a browser in this repository.
import { composeCity } from '../picture/city.js';
import { composeFlat } from '../picture/flat.js';
import { cityPossible } from '../picture/files.js';
import { afterFirstFrame, moduleFor, startLatch, type Latch } from '../picture/fallback.js';
import * as MEASURES from '../picture/measures.js';
import type { BadgeReport, Overlay, PictureInput, PictureOutput } from '../picture/picture-types.js';
import { TOKENS } from '../picture/tokens.js';
import { listen, make } from './screen-dom.js';

const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/_/g, '-').toLowerCase();

// A number token is a pixel size unless its name says it is a ratio (an opacity, a stop or a factor) or a length in metres.
const isPlainNumber = (name: string): boolean => /(Opacity|Stop|Factor)$/.test(name) || /[a-z]M$/.test(name);

// Every token and every scalar measure, as the CSS custom property that the stylesheet reads: `--t-…` for a token, `--m-…`
// for a measure. A pixel size is written in pixels, so that the stylesheet needs no raw value; the stylesheet uses the ones
// it needs.
export function customProperties(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(TOKENS)) {
    out[`--t-${kebab(name)}`] = typeof value === 'number' ? (isPlainNumber(name) ? String(value) : `${value}px`) : value;
  }
  for (const [name, value] of Object.entries(MEASURES)) if (typeof value === 'number') out[`--m-${kebab(name)}`] = `${value}px`;
  return out;
}

// Writes them on the document's root before the first render (Requirement 1.4).
export function installTokens(root: { style: { setProperty(name: string, value: string): void } }): void {
  for (const [name, value] of Object.entries(customProperties())) root.style.setProperty(name, value);
}

export interface HostDeps {
  doc: Document;
  scene: HTMLElement;
  clock: () => number;
  requestFrame: (callback: () => void) => void;
  report: BadgeReport;
}

export interface PictureHost {
  // Asks for the picture to be drawn in the next frame; presses within one frame give one redraw.
  request(input: PictureInput): void;
  // Takes the picture away: the scene stays at the ground colour.
  clear(): void;
  latch(): Latch;
  lastOutput(): PictureOutput | null;
}

const SVG_NAME_ATTRIBUTE = 'aria-label';

function placeAt(el: HTMLElement, x: number, y: number): void {
  el.setAttribute('style', `left:${Math.round(x)}px;top:${Math.round(y)}px`);
}

function lines(doc: Document, text: string[], className: string): HTMLElement[] {
  return text.map((t) => make(doc, 'span', t, className));
}

function overlayElement(doc: Document, o: Overlay, report: BadgeReport): HTMLElement {
  switch (o.kind) {
    case 'badge': {
      const b = make(doc, 'button', o.text, 'overlay badge');
      b.setAttribute('type', 'button');
      b.setAttribute('aria-label', o.ariaLabel);
      b.setAttribute('data-row', String(o.rowKey));
      if (o.grey) b.setAttribute('data-grey', 'true');
      placeAt(b, o.x, o.y);
      listen(b, 'click', () => report(o.rowKey));
      return b;
    }
    case 'open-flag': {
      const f = make(doc, 'div', undefined, 'overlay open-flag');
      f.setAttribute('data-row', String(o.rowKey));
      f.setAttribute('aria-label', o.ariaLabel);
      if (o.grey) f.setAttribute('data-grey', 'true');
      for (const l of lines(doc, o.text, 'line')) f.appendChild(l);
      placeAt(f, o.x, o.y);
      return f;
    }
    case 'start-flag':
    case 'stop-label':
    case 'closed-flag': {
      const d = make(doc, 'div', undefined, `overlay ${o.kind}`);
      for (const l of lines(doc, o.text, 'line')) d.appendChild(l);
      placeAt(d, o.x, o.y);
      return d;
    }
    case 'ring-label': {
      const r = make(doc, 'div', o.text, 'overlay ring-label');
      placeAt(r, o.x, o.y);
      return r;
    }
  }
}

export function createPictureHost(deps: HostDeps): PictureHost {
  const { doc, scene, clock, requestFrame, report } = deps;
  // While the first drawing runs the scene shows the ground colour: no spinner, no text (Requirement 8.3).
  const svgLayer = make(doc, 'div', undefined, 'scene-svg');
  const overlayLayer = make(doc, 'div', undefined, 'scene-overlays');
  const creditLine = make(doc, 'p', undefined, 'scene-credit');
  scene.appendChild(svgLayer);
  scene.appendChild(overlayLayer);
  scene.appendChild(creditLine);
  scene.setAttribute('data-picture', 'none');

  let latch: Latch = { state: 'unmeasured' };
  let last: PictureOutput | null = null;
  let pending: PictureInput | null = null;
  let scheduled = false;

  function clear(): void {
    svgLayer.innerHTML = '';
    overlayLayer.replaceChildren();
    creditLine.textContent = '';
    svgLayer.removeAttribute(SVG_NAME_ATTRIBUTE);
    scene.setAttribute('data-picture', 'none');
    last = null;
  }

  function show(output: PictureOutput): void {
    svgLayer.innerHTML = output.svg; // the one place a string is set as markup: the SVG, which holds no bank name
    svgLayer.setAttribute('role', 'img');
    svgLayer.setAttribute(SVG_NAME_ATTRIBUTE, output.name);
    overlayLayer.replaceChildren();
    for (const o of output.overlays) overlayLayer.appendChild(overlayElement(doc, o, report));
    creditLine.textContent = output.credit;
    scene.setAttribute('data-picture', output.mode);
    last = output;
  }

  function draw(input: PictureInput): void {
    if (input.streets === null || input.streets.streets.length === 0) {
      clear(); // no street file: the scene stays at the ground colour
      return;
    }
    if (latch.state === 'unmeasured') latch = startLatch(input.streets, input.buildings);
    const mode = moduleFor(latch, input.streets);
    // A page that latched on the city but has no building file for this postcode draws the flat map for this drawing only.
    const useCity = mode === 'city' && cityPossible(input.streets, input.buildings);
    const measuring = latch.state === 'unmeasured' && useCity;
    if (measuring) scene.setAttribute('data-picture', 'drawing');
    const t0 = clock();
    show(useCity ? composeCity(input) : composeFlat(input));
    if (measuring) {
      const before = latch;
      requestFrame(() => {
        latch = afterFirstFrame(before, clock() - t0);
        if (latch.state === 'flat') draw(input); // the flat map in the city's place; the latch never goes back
      });
    }
  }

  function flush(): void {
    scheduled = false;
    const input = pending;
    pending = null;
    if (input !== null) draw(input);
  }

  return {
    request(input: PictureInput): void {
      pending = input;
      if (scheduled) return;
      scheduled = true;
      requestFrame(flush);
    },
    latch: () => latch,
    lastOutput: () => last,
    clear(): void {
      pending = null;
      clear();
    },
  };
}

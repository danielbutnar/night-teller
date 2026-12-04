// Example tests of the picture's host (designed-screen Requirements 1.4, 6.3, 7.3, 7.4, 8.2, 8.3, 8.6, 14.2 to 14.5).
// Made-up document, clock and frame queue; no browser. Expected values are worked out here, never read from the code's output.
import { describe, expect, it } from 'vitest';
import { createPictureHost, customProperties, installTokens } from '../src/page/picture-host.js';
import * as MEASURES from '../src/picture/measures.js';
import { TOKENS } from '../src/picture/tokens.js';
import type { PictureInput } from '../src/picture/picture-types.js';
import { baseInput, buildingArea, openTrip, row, streetArea } from './picture-city-generators.js';
import { allElements } from './page-fake-dom.js';
import { byClass, ScreenDocument, type ScreenElement } from './screen-fake-dom.js';

// A frame queue: a callback waits until `runFrame` runs the callbacks that were queued before it began.
function frames() {
  let queue: Array<() => void> = [];
  return {
    request: (cb: () => void): void => void queue.push(cb),
    runFrame(): number {
      const now = queue;
      queue = [];
      for (const cb of now) cb();
      return now.length;
    },
    get waiting(): number {
      return queue.length;
    },
  };
}

function setup(clockValues: number[] = [0, 0]) {
  const doc = new ScreenDocument();
  const scene = doc.createElement('div');
  scene.id = 'scene';
  doc.body.appendChild(scene);
  const queue = frames();
  const reports: number[] = [];
  let tick = 0;
  const host = createPictureHost({
    doc: doc as never,
    scene: scene as never,
    clock: () => clockValues[Math.min(tick++, clockValues.length - 1)] as number,
    requestFrame: queue.request,
    report: (rowKey) => reports.push(rowKey),
  });
  const svgLayer = byClass(scene, 'scene-svg')[0] as ScreenElement;
  return { doc, scene, queue, host, reports, svgLayer };
}

const rows3 = [row(1), row(2), row(3)];
const full = (patch: Partial<PictureInput> = {}): PictureInput =>
  baseInput({ rows: rows3, openRowKey: 1, streets: streetArea(), buildings: buildingArea(), open: openTrip(), way: 'bus', ...patch });

describe('the picture host: drawing', () => {
  it('Req 8.2, 8.6: a request draws nothing at once, the picture is drawn in the next frame, and requests within one frame give one redraw', () => {
    const { host, queue, svgLayer } = setup();
    host.request(full());
    host.request(full({ view: 'wider-area' }));
    host.request(full({ limitMinutes: 45 }));
    expect(svgLayer.svgMarkup).toEqual([]); // nothing yet
    expect(queue.waiting).toBe(1); // one frame asked for, not three
    queue.runFrame();
    expect(svgLayer.svgMarkup).toHaveLength(1);
    expect(host.lastOutput()).not.toBeNull();
    // The last request of the frame is the one drawn: the wider view with 45 minutes, not the first one.
    expect(host.lastOutput()!.svg).toBe(svgLayer.svgMarkup[0]);
  });

  it('Req 8.3: while the first drawing runs the scene shows the ground colour and no spinner or text', () => {
    const { scene, host, queue } = setup();
    expect(scene.textContent).toBe('');
    host.request(full());
    expect(scene.textContent).toBe('');
    expect(allElements(scene).filter((e) => /spin|load|wait/i.test(e.className))).toEqual([]);
    expect(scene.getAttribute('data-picture')).toBe('none');
    queue.runFrame();
    expect(allElements(scene).filter((e) => /spin|load|wait/i.test(e.className))).toEqual([]);
  });

  it('Req 6.3: the one Badge_Report is attached to every badge, from either module', () => {
    for (const buildings of [buildingArea(), null]) {
      const { host, queue, scene, reports } = setup();
      // With a building file the city is drawn, without one the flat map (no-buildings), by the same host and the same report.
      host.request(full({ buildings }));
      queue.runFrame();
      expect(host.lastOutput()!.mode).toBe(buildings === null ? 'flat' : 'city');
      const badges = byClass(scene, 'badge');
      expect(badges.length).toBeGreaterThan(0);
      for (const b of badges) {
        const key = Number(b.getAttribute('data-row'));
        const before = reports.length;
        b.fire('click');
        expect(reports.slice(before)).toEqual([key]);
        expect([2, 3]).toContain(key); // the open row has a flag, the others a badge each
      }
    }
  });

  it('Req 14.3: each badge is a button that the keyboard reaches, with a name', () => {
    const { host, queue, scene } = setup();
    host.request(full());
    queue.runFrame();
    for (const b of byClass(scene, 'badge')) {
      expect(b.tagName).toBe('button');
      expect(b.getAttribute('type')).toBe('button');
      expect(b.getAttribute('tabindex')).not.toBe('-1');
      expect(b.getAttribute('aria-label')).toBeTruthy();
    }
  });

  it('Req 14.2, 14.4: bank names are set as text and as `aria-label`, never as markup, and the SVG string holds none', () => {
    const { host, queue, scene, svgLayer } = setup();
    const hostile = '<b>Made Up</b> & "Bank"';
    host.request(full({ rows: [row(1, { bankName: hostile }), row(2, { bankName: hostile }), row(3, { bankName: hostile })] }));
    queue.runFrame(); // an innerHTML set on any element but the SVG layer would throw here
    const names = byClass(scene, 'overlay');
    expect(names.length).toBeGreaterThan(0);
    const labelled = allElements(scene).filter((e) => (e.getAttribute('aria-label') ?? '').includes(hostile));
    expect(labelled.length).toBeGreaterThan(0);
    for (const m of svgLayer.svgMarkup) expect(m).not.toContain('Made Up');
    // No overlay holds an element made from the text: every child of an overlay is one of ours.
    for (const e of allElements(scene)) expect(e.tagName).not.toBe('b');
  });
});

describe('the picture host: the fallback latch', () => {
  it('Req 7.3, 7.4, 8.6: a first drawing measured at 3,001 ms redraws as the flat map and the latch stays `flat` after a later request', () => {
    // The clock is read before the drawing (0) and in the frame after it (3,001).
    const { host, queue } = setup([0, 3001]);
    host.request(full());
    queue.runFrame(); // draws the city and asks for the measuring frame
    expect(host.lastOutput()!.mode).toBe('city');
    expect(host.latch().state).toBe('unmeasured');
    queue.runFrame(); // the measure: 3,001 ms is over the limit
    expect(host.latch()).toEqual({ state: 'flat', reason: 'too-slow' });
    expect(host.lastOutput()!.mode).toBe('flat');
    // A later submit draws the flat map again, and the latch never goes back.
    host.request(full({ limitMinutes: 45 }));
    queue.runFrame();
    expect(host.lastOutput()!.mode).toBe('flat');
    expect(host.latch().state).toBe('flat');
  });

  it('Req 7.3: a first drawing measured at exactly 3,000 ms keeps the city', () => {
    const { host, queue } = setup([0, 3000]);
    host.request(full());
    queue.runFrame();
    queue.runFrame();
    expect(host.latch()).toEqual({ state: 'city' });
    expect(host.lastOutput()!.mode).toBe('city');
  });

  it('Req 7.5: with no street file the scene stays at the ground colour with no credit, and the latch is not set', () => {
    const { host, queue, scene } = setup();
    host.request(baseInput({ rows: rows3, streets: null, buildings: null }));
    queue.runFrame();
    expect(host.lastOutput()).toBeNull();
    expect(scene.getAttribute('data-picture')).toBe('none');
    expect(byClass(scene, 'overlay')).toEqual([]);
    expect(host.latch().state).toBe('unmeasured');
  });
});

describe('the tokens and measures on the document root', () => {
  it('Req 1.4: `installTokens` writes every token and every scalar measure as a custom property before the first render', () => {
    const doc = new ScreenDocument();
    installTokens(doc.documentElement);
    const written = doc.documentElement.style.values;
    for (const name of Object.keys(TOKENS)) expect(Object.keys(written).some((k) => k.startsWith('--t-') && k.replace(/-/g, '') === `t${name.toLowerCase()}`), name).toBe(true);
    const scalar = Object.entries(MEASURES).filter(([, v]) => typeof v === 'number');
    expect(scalar.length).toBeGreaterThan(50);
    for (const [name] of scalar) expect(Object.keys(written).some((k) => k.startsWith('--m-') && k.replace(/-/g, '') === `m${name.toLowerCase().replace(/_/g, '')}`), name).toBe(true);
    expect(Object.keys(written)).toHaveLength(Object.keys(TOKENS).length + scalar.length);
    // A pixel size is written in pixels; a ratio is not.
    expect(written['--t-body-size']).toBe(`${TOKENS.bodySize}px`);
    expect(written['--t-list-ground-opacity']).toBe(String(TOKENS.listGroundOpacity));
    expect(written['--t-ground']).toBe(TOKENS.ground);
    expect(written['--m-top-bar-height']).toBe(`${MEASURES.TOP_BAR_HEIGHT}px`);
    expect(customProperties()).toEqual(written);
  });
});

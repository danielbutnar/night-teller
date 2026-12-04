// The Way and Limit controls of the Page (spec: bus-reach Requirement 7, criteria 1 to 4 and 16). Changed 4 December 2026 by
// the spec designed-screen (Requirement 22, criteria 2 and 8): the minutes are 15, 30 and 45, the way is chosen with the two
// Way_Buttons "On foot" and "On foot or by bus", and all of them are visible buttons, not drop-downs. The tests of the old
// `<select>` controls (names: "bus-reach Req 7.1", "7.2", "7.3" and "7.4, 7.16" of the first version of this file) are
// replaced by the tests below, each of the new rule. index.html is read as text; the builders run on a made-up document.
// No browser, no network.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerFor, readBoxes } from '../src/page/dom.js';
import { buildChoiceGroups, buildTopBar, LIMIT_BUTTONS, WAY_BUTTONS } from '../src/page/screen-dom.js';
import { firstState } from '../src/page/screen-state.js';
import { CHOSEN_MINUTES_OPTIONS, DEFAULT_MINUTES, DEFAULT_MODE, offerBranches, type BranchTrips, type Mode } from '../src/page/trips.js';
import { byClass, byTag, ScreenDocument } from './screen-fake-dom.js';
import { FakeElement, makePage } from './page-fake-dom.js';

const html = readFileSync('index.html', 'utf8');
const noop = (): void => undefined;

function topBar() {
  const doc = new ScreenDocument();
  const bar = buildTopBar(doc as never, { postcodeText: '', reachText: '7', way: 'bus', limitMinutes: 30 }, noop, noop);
  return bar as never as FakeElement;
}

describe('the Way_Buttons and the Limit_Buttons', () => {
  it('bus-reach Req 7.1 (amended): the top bar holds the two Way_Buttons and the three Limit_Buttons, each a visible button with a text label, and index.html holds no drop-down', () => {
    const bar = topBar();
    const ways = byClass(bar, 'way-button');
    const limits = byClass(bar, 'limit-button');
    expect(ways.map((b) => b.textContent)).toEqual(['On foot', 'On foot or by bus']);
    expect(limits.map((b) => b.textContent)).toEqual(['15 min', '30 min', '45 min']);
    for (const b of [...ways, ...limits]) {
      expect(b.tagName).toBe('button');
      expect(b.getAttribute('type')).toBe('button');
      expect(b.textContent).not.toBe('');
    }
    // Each group is named for a screen reader.
    const groups = byClass(bar, 'group');
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual(['How you travel', 'Time limit']);
    expect(byTag(bar, 'select')).toEqual([]);
    expect(html.match(/<select\b/g)).toBeNull();
  });

  it('bus-reach Req 7.2 (amended): on opening, "On foot or by bus" and 30 are chosen', () => {
    expect(DEFAULT_MODE).toBe('bus');
    expect(DEFAULT_MINUTES).toBe(30);
    const first = firstState(7);
    expect(first.way).toBe('bus');
    expect(first.limitMinutes).toBe(30);
    const bar = topBar();
    const pressed = (cls: string) => byClass(bar, cls).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);
    expect(pressed('way-button')).toEqual(['On foot or by bus']);
    expect(pressed('limit-button')).toEqual(['30 min']);
    // A made-up document with neither control touched gives the same two boxes' values.
    const { doc } = makePage();
    expect(readBoxes(doc as never)).toEqual({ postcodeText: '', reachRaw: '' });
  });

  it('bus-reach Req 7.3 (amended): the same three values 15, 30 and 45 are offered under each way', () => {
    expect([...CHOSEN_MINUTES_OPTIONS]).toEqual([15, 30, 45]);
    expect(LIMIT_BUTTONS.map((l) => l.minutes)).toEqual([15, 30, 45]);
    expect(WAY_BUTTONS.map((w) => w.label)).toEqual(['On foot', 'On foot or by bus']);
    for (const way of ['foot', 'bus'] as const) {
      const doc = new ScreenDocument();
      const groups = buildChoiceGroups(doc as never, way, 30, noop) as never as FakeElement[];
      const limits = groups.flatMap((g) => byClass(g, 'limit-button')).map((b) => b.textContent);
      expect(limits).toEqual(['15 min', '30 min', '45 min']);
    }
  });

  it('bus-reach Req 7.4, 7.16 (amended): choosing a way or minutes does not change which accounts are in reach, and the Reach_Box still decides that', () => {
    function boxesWith(values: Record<string, string>): ReturnType<typeof readBoxes> {
      const { doc, root } = makePage();
      for (const [id, value] of Object.entries(values)) {
        const el: FakeElement = doc.createElement('input');
        el.id = id;
        el.value = value;
        root.appendChild(el);
      }
      return readBoxes(doc as never);
    }
    const base = { postcode: ' 89169 ', reach: '10' };
    const first = boxesWith(base);
    // The boxes hold the postcode and the reach and nothing of the way or the minutes.
    expect(boxesWith({ ...base, mode: 'foot', minutes: '45' })).toEqual(first);
    expect(boxesWith({ ...base, reach: '25' }).reachRaw).toBe('25');
    // The Answer takes the postcode and the Reach_Box and nothing of the new choices.
    expect(answerFor.length).toBe(3);

    // The accounts in reach are the caller's list; the offer counts the same number of them under every choice.
    const walk = { legs: [], tripMinutes: 600, firstDeparture: null };
    const trips: BranchTrips[] = [
      { cert: 1, trip: walk, walkingJourney: walk },
      { cert: 2, trip: { ...walk, tripMinutes: 3000 }, walkingJourney: { ...walk, tripMinutes: 5000 } },
    ];
    const inReach = [1, 2, 3];
    for (const mode of ['bus', 'foot'] as Mode[]) {
      for (const minutes of CHOSEN_MINUTES_OPTIONS) {
        expect(offerBranches(trips, inReach, mode, minutes).accountsInReach).toBe(3);
      }
    }
  });
});

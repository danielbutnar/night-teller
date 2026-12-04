import { describe, expect, it } from 'vitest';
import { afterFirstFrame, FIRST_DRAW_LIMIT_MS, moduleFor, startLatch } from '../src/picture/fallback.js';
import { buildingArea, streetArea } from './picture-city-generators.js';

describe('the fallback latch', () => {
  it('Req 7.3, 7.9: a first drawing of exactly 3,000 ms keeps the city and one of 3,001 ms gives the flat map', () => {
    expect(FIRST_DRAW_LIMIT_MS).toBe(3000);
    const l = startLatch(streetArea(), buildingArea());
    expect(l).toEqual({ state: 'unmeasured' });
    expect(moduleFor(l, streetArea())).toBe('city');
    const kept = afterFirstFrame(l, 3000);
    expect(kept).toEqual({ state: 'city' });
    expect(moduleFor(kept, streetArea())).toBe('city');
    const slow = afterFirstFrame(l, 3001);
    expect(slow).toEqual({ state: 'flat', reason: 'too-slow' });
    expect(moduleFor(slow, streetArea())).toBe('flat');
  });

  it('Req 7.2: an absent, empty or unreadable building file gives `flat` with the reason `no-buildings`', () => {
    const empty = { ...buildingArea(), buildings: [] };
    for (const b of [null, empty]) {
      const l = startLatch(streetArea(), b);
      expect(l).toEqual({ state: 'flat', reason: 'no-buildings' });
      expect(moduleFor(l, streetArea())).toBe('flat');
    }
  });

  it('Req 7.4: a `flat` latch stays `flat` over later frames and redraws', () => {
    let l = startLatch(streetArea(), null);
    for (const t of [0, 10, 3001, 5]) l = afterFirstFrame(l, t);
    expect(l).toEqual({ state: 'flat', reason: 'no-buildings' });
    let slow = afterFirstFrame(startLatch(streetArea(), buildingArea()), 4000);
    for (const t of [0, 1, 2]) slow = afterFirstFrame(slow, t);
    expect(slow).toEqual({ state: 'flat', reason: 'too-slow' });
    expect(moduleFor(slow, streetArea())).toBe('flat');
  });

  it('Req 7.4: the measure is made once: a `city` latch stays `city` however slow a later frame is', () => {
    const l = afterFirstFrame(startLatch(streetArea(), buildingArea()), 100);
    expect(afterFirstFrame(l, 9000)).toEqual({ state: 'city' });
  });

  it('Req 7.5, 7.9: no street file gives the mode `none`', () => {
    expect(moduleFor(startLatch(null, buildingArea()), null)).toBe('none');
    expect(moduleFor(startLatch(null, null), null)).toBe('none');
    expect(moduleFor({ state: 'city' }, null)).toBe('none');
    expect(moduleFor({ state: 'flat', reason: 'too-slow' }, null)).toBe('none');
  });
});

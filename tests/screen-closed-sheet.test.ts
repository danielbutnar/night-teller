// Example tests of the Strip's part of the sheet (designed-screen Requirement 17, criterion 7, and Requirement 8, criterion 5).
// Made-up Closed_Inputs and a made-up page. Expected texts are written here.
import { describe, expect, it } from 'vitest';
import type { ClosedInput } from '../src/page/closed.js';
import { sheetModel, type ScreenAnswer } from '../src/page/screen-model.js';
import { allElements } from './page-fake-dom.js';
import { openWorld, type MadeUpClosing } from './screen-closed-world.js';
import { byClass } from './screen-fake-dom.js';

const answer: ScreenAnswer = {
  postcode: '89169',
  start: { lat: 36, lon: -115 },
  rows: [],
  sourceDates: { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' },
  ruleText: 'Made-up rule words.',
};
const at = { lat: 36, lon: -115 };
const closed: ClosedInput = {
  branches: [
    { id: 'a', bankName: 'Made Up Bank A', position: at, closedDate: '2015-05-06', year: 2015 },
    { id: 'b', bankName: 'Made Up Bank B', position: at, closedDate: '2020-05-06', year: 2020 },
  ],
  years: [2019, 2020],
};
const base = { answer, classes: [], openRowKey: null, record: null, way: 'bus' as const, limitMinutes: 30 };

describe('the Strip\'s part of the sheet', () => {
  it('Req 17.7, 17.9: with the Closed_Input present the sheet shows the Strip\'s sentence and the count of each button, and with it absent shows none', () => {
    const withIt = sheetModel({ ...base, closed, reachKm: 7 });
    expect(withIt.closedPart).toEqual({
      sentence: '2 branches of these banks have closed within 7 km: the crosses on the map. Pick a year.',
      lines: ['All: 2', 'before 2019: 1', '2019: 0', '2020: 1'],
    });
    expect(sheetModel(base).closedPart).toBeNull();
    expect(sheetModel({ ...base, closed: null, reachKm: 7 }).closedPart).toBeNull();
    const none = sheetModel({ ...base, closed: { branches: [], years: [2019] }, reachKm: 7 });
    expect(none.closedPart).toEqual({ sentence: 'The saved FDIC branch history records no closed branch of these banks within 7 km.', lines: [] });
  });

  it('Req 8.5, 17.6: the sheet model is the same whichever year is picked, since it takes no pick, and holds no count of crosses', () => {
    const a = sheetModel({ ...base, closed, reachKm: 7 });
    const b = sheetModel({ ...base, closed, reachKm: 7 });
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).not.toContain('in this picture');
  });

  it('Req 8.5: the Strip, the closed list and the sheet\'s part are equal for the city and the flat map', async () => {
    const closings: MadeUpClosing[] = [
      { cert: 70001, uninum: 900001, date: '2015-05-06', addr: '11 Gone Street', near: true },
      { cert: 70002, uninum: 900002, date: '2020-02-03', addr: '22 Gone Street', near: true },
    ];
    const text = async (buildings: boolean) => {
      const w = await openWorld(closings, { buildings });
      const mode = byClass(w.scene, 'scene-svg').length > 0 ? w.scene.getAttribute('data-picture') : null;
      const parts = byClass(w.answer, 'strip').map((strip) =>
        allElements(strip).filter((e) => e.className !== 'closed-count-sentence' && e.tagName !== 'p' || e.className === 'strip-sentence').map((e) => e.textContent).join('|'),
      );
      return { mode, parts, list: byClass(w.answer, 'closed-branch').map((li) => li.textContent) };
    };
    const city = await text(true);
    const flat = await text(false);
    expect([city.mode, flat.mode]).toEqual(['city', 'flat']);
    expect(city.parts).toHaveLength(1);
    expect(flat.parts).toEqual(city.parts);
    expect(flat.list).toEqual(city.list);
    expect(city.list).toHaveLength(2);
  });
});

// Example tests of the closed input, the Strip and the closed list model (designed-screen Requirements 15 and 16.1).
// Made-up Closed_Inputs only: no file of closed-branches is read. Expected sentences are written here.
import { describe, expect, it } from 'vitest';
import { closedInputOf, closedListModel, stripModel, type ClosedInput } from '../src/page/closed.js';
import type { ClosedResult } from '../src/closings/compute-closings.js';
import type { ClosingEvent } from '../src/closings/read-closings.js';

const at = { lat: 36, lon: -115 };
const branch = (id: string, year: number, date = `${year}-05-06`) => ({ id, bankName: `Made Up Bank ${id}`, position: at, closedDate: date, year });

const input = (): ClosedInput => ({
  branches: [branch('a', 2015), branch('b', 2019), branch('c', 2019), branch('d', 2021)],
  years: [2019, 2020, 2021],
});

describe('the Strip', () => {
  it('Req 15.2: the buttons are `before 2019` and each year from 2019 to the latest year of the input, each with its count', () => {
    const s = stripModel(input(), 10, 'all', 4)!;
    expect(s.all).toMatchObject({ label: 'All', count: 4, pick: 'all', enabled: true });
    expect(s.buttons.map((b) => [b.label, b.count, b.pick])).toEqual([
      ['before 2019', 1, 'before-2019'],
      ['2019', 2, 2019],
      ['2020', 0, 2020],
      ['2021', 1, 2021],
    ]);
    expect(s.buttons.map((b) => b.barRatio)).toEqual([0.5, 1, 0, 0.5]);
  });

  it('Req 15.2, 15.9: a year with a count of 0 has its button, shown with 0 and not pressable; counts the closed-branches modules gave win', () => {
    const s = stripModel({ ...input(), counts: { before: 1, byYear: [{ year: 2019, count: 2 }, { year: 2020, count: 0 }, { year: 2021, count: 1 }] } }, 10, 'all', 4)!;
    expect(s.buttons.find((b) => b.label === '2020')).toMatchObject({ count: 0, enabled: false, barRatio: 0 });
    const odd = stripModel({ branches: [branch('z', 0)], years: [2019] }, 10, 'all', 1)!;
    expect(odd.buttons[0]).toMatchObject({ label: 'before 2019', count: 1 });
  });

  it('Req 15.3, 15.9: the Strip_Sentence carries the number and the reach in use, with 10 replaced by the Reach_Box value', () => {
    expect(stripModel(input(), 10, 'all', 4)!.sentence).toBe('4 branches of these banks have closed within 10 km: the crosses on the map. Pick a year.');
    expect(stripModel(input(), 7, 'all', 4)!.sentence).toBe('4 branches of these banks have closed within 7 km: the crosses on the map. Pick a year.');
    expect(stripModel({ branches: [branch('a', 2020)], years: [2019, 2020] }, 7, 'all', 1)!.sentence).toBe(
      '1 branch of these banks has closed within 7 km: the cross on the map. Pick a year.',
    );
  });

  it('Req 15.4, 15.9: with no closed branch the none-sentence shows and the buttons are left out', () => {
    const s = stripModel({ branches: [], years: [2019, 2020] }, 7, 'all', 0)!;
    expect(s.sentence).toBe('The saved FDIC branch history records no closed branch of these banks within 7 km.');
    expect(s.all).toBeNull();
    expect(s.buttons).toEqual([]);
  });

  it('Req 15.5, 15.9: the three forms of the Closed_Count_Sentence, with m the crosses drawn and n the count on the chosen button', () => {
    expect(stripModel(input(), 10, 'all', 3)!.countSentence).toBe('3 of 4 are in this picture.');
    expect(stripModel(input(), 10, 2019, 1)!.countSentence).toBe('1 of 2 of that year are in this picture.');
    expect(stripModel(input(), 10, 'before-2019', 0)!.countSentence).toBe('0 of 1 from before 2019 are in this picture.');
  });

  it('Req 15.6, 15.9: the Strip states: all years, before 2019, one year, a year with none, none at all', () => {
    const pressed = (pick: Parameters<typeof stripModel>[2]) => {
      const s = stripModel(input(), 10, pick, 0)!;
      return [s.all, ...s.buttons].filter((b) => b !== null && b.picked).map((b) => b!.label);
    };
    expect(pressed('all')).toEqual(['All']);
    expect(pressed('before-2019')).toEqual(['before 2019']);
    expect(pressed(2019)).toEqual(['2019']);
    expect(pressed(2020)).toEqual(['2020']);
    expect(stripModel(input(), 10, 2020, 0)!.countSentence).toBe('0 of 0 of that year are in this picture.');
    expect(stripModel({ branches: [], years: [] }, 10, 'all', 0)!.countSentence).toBe('0 of 0 are in this picture.');
  });
});

describe('the closed list model and the adapter', () => {
  it('Req 15.1, 16.1: `closedListModel` holds each closed branch once with its bank\'s name, address and YYYY-MM-DD date', () => {
    const closed: ClosedInput = { branches: [{ ...branch('a', 2015), address: '1 Made Up Road, Testville 89169' }], years: [2019] };
    expect(closedListModel(closed)).toEqual([{ text: 'Made Up Bank a 1 Made Up Road, Testville 89169', closedDate: '2015-05-06' }]);
    expect(closedListModel(null)).toEqual([]);
  });

  it('Req 15.1: the adapter takes branches, years and counts from the closed-branches result, with the position of the event or of its postcode', () => {
    const ev = (n: number, year: number, lat?: number): ClosingEvent => ({
      cert: 1, instName: `Bank ${n}`, transNum: n, uninum: n, closingDate: `${year}-01-02`, closingYear: year,
      offAddr: `${n} Road`, offCity: 'Town', offZip: '89169', offLat: lat, offLon: lat === undefined ? undefined : -115,
    });
    const result: ClosedResult = {
      list: [
        { closing: ev(1, 2015, 36.1), distanceKm: 1, positionNotRecorded: false },
        { closing: ev(2, 2020), distanceKm: 2, positionNotRecorded: true },
      ],
      summary: { closedTotal: 2, beforeCount: 1, yearCounts: [{ year: 2019, count: 0 }, { year: 2020, count: 1 }] },
      unplacedCount: 0,
    };
    const out = closedInputOf(result, new Map([['89169', { lat: 36.5, lon: -115.5 }]]))!;
    expect(out.years).toEqual([2019, 2020]);
    expect(out.counts).toEqual({ before: 1, byYear: [{ year: 2019, count: 0 }, { year: 2020, count: 1 }] });
    expect(out.branches.map((b) => b.position)).toEqual([{ lat: 36.1, lon: -115 }, { lat: 36.5, lon: -115.5 }]);
    expect(out.branches[0]).toMatchObject({ bankName: 'Bank 1', closedDate: '2015-01-02', year: 2015, address: '1 Road, Town 89169' });
    expect(closedInputOf(null, new Map())).toBeNull();
  });
});

// Task 11.3: the pure whole-answer test (designed-screen Requirements 7.2, 7.8, 8.5). Made-up values only.
import { describe, expect, it } from 'vitest';
import { composeFlat } from '../src/picture/flat.js';
import {
  cardModel,
  classifyRows,
  headline,
  noTripLine,
  pictureInputFor,
  reachCounts,
  sheetModel,
  smallPrint,
} from '../src/page/screen-model.js';
import { firstState, reduce } from '../src/page/screen-state.js';
import { buildingArea, streetArea } from './picture-city-generators.js';
import { answerOf, branchTrips, DATES, FRAME, RECORD, screenRow } from './screen-flat-fixtures.js';

describe('the whole answer without the building area', () => {
  it('Req 7.8, 8.5: with the building area taken away, the made-up answer\'s list, Headline, open card, small print and sheet model are equal to those with it, and the flat map holds a mark for every row in the picture', () => {
    const rows = [screenRow(1, true), screenRow(2, false), screenRow(3, true), screenRow(4, false)];
    const answer = answerOf(rows);
    // Row 1: 29 minutes in reach; row 2: one second over; row 3: in reach; row 4: no trip.
    const entries = branchTrips(rows.slice(0, 3), [29 * 60, 30 * 60 + 1, 20 * 60]);
    const classes = classifyRows(rows, entries, 'bus', 30);
    const state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: [1, 2, 3, 4] });

    const build = (buildings: ReturnType<typeof buildingArea> | null) => {
      const counts = reachCounts(classes);
      const open = classes.find((c) => c.rowKey === state.openRowKey)!;
      const openRow = rows.find((r) => r.rowKey === state.openRowKey)!;
      return {
        list: classes,
        headline: headline(counts.in, 30),
        noTrip: noTripLine(counts.noTrip),
        card: cardModel({ account: openRow.account, reach: open.reach, trip: open.trip, record: RECORD, way: 'bus' }),
        smallPrint: smallPrint(DATES, RECORD, true),
        sheet: sheetModel({ answer, classes, openRowKey: state.openRowKey, record: RECORD, way: 'bus', limitMinutes: 30 }),
        input: pictureInputFor({ state, answer, classes, record: RECORD, frame: FRAME, streets: streetArea(), buildings }),
      };
    };
    const withB = build(buildingArea());
    const withoutB = build(null);

    expect(withoutB.list).toEqual(withB.list);
    expect(withoutB.headline).toBe(withB.headline);
    expect(withoutB.noTrip).toBe(withB.noTrip);
    expect(withoutB.card).toEqual(withB.card);
    expect(withoutB.smallPrint).toEqual(withB.smallPrint);
    expect(withoutB.sheet).toEqual(withB.sheet);
    // Worked out here: rows 1 and 3 are in reach, so the Headline counts two.
    expect(reachCounts(withoutB.list).in).toBe(2);

    // The flat map needs no building area and holds one mark for every row in the picture (every row with a trip).
    const flat = composeFlat(withoutB.input);
    expect(flat.mode).toBe('flat');
    const markKeys = flat.overlays
      .flatMap((o) => (o.kind === 'badge' || o.kind === 'open-flag' ? [o.rowKey] : []))
      .sort((a, b) => a - b);
    expect(markKeys).toEqual([1, 2, 3]);
    // The building area changes nothing in the flat map.
    expect(composeFlat(withB.input)).toEqual(flat);
  });
});

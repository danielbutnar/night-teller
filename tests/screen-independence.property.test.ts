import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardModel, classifyRows, headline, noTripLine, reachCounts, sheetModel, smallPrint } from '../src/page/screen-model.js';
import { firstState, reduce } from '../src/page/screen-state.js';
import { DATES, RECORD, answerOf, branchTrips, screenRow } from './screen-flat-fixtures.js';

type Mode = 'city' | 'flat' | 'none';
const MODES: Mode[] = ['city', 'flat', 'none'];

const answerArb = fc
  .array(fc.record({ read: fc.boolean(), seconds: fc.option(fc.integer({ min: 60, max: 4000 }), { nil: undefined }) }), { maxLength: 7 })
  .map((specs) => {
    const rows = specs.map((s, i) => screenRow(i + 1, s.read));
    const seconds = specs.map((s) => s.seconds);
    // A trip entry only for the rows that have a time; the rest have no trip.
    const entries = branchTrips(rows, seconds as number[]);
    return { rows, entries };
  });

describe('the screen model does not depend on the picture', () => {
  // Feature: designed-screen, Property 7 (model half): The fallback shows the whole answer.
  // Validates: Requirements 8.5, 8.7
  it('for any answer, state and picture mode the functions of screen-model.ts give equal results', () => {
    fc.assert(
      fc.property(
        answerArb,
        fc.constantFrom(15, 30, 45) as fc.Arbitrary<15 | 30 | 45>,
        fc.constantFrom('foot', 'bus') as fc.Arbitrary<'foot' | 'bus'>,
        fc.boolean(),
        fc.nat(8),
        (data, limit, way, trips, pick) => {
          const answer = answerOf(data.rows);
          const keys = data.rows.map((r) => r.rowKey);
          let state = reduce(firstState(7), { type: 'new-answer', postcode: '89169', reachRaw: '7', rowKeys: keys });
          state = reduce(reduce(state, { type: 'set-way', way }), { type: 'set-limit', minutes: limit });
          if (keys.length > 0) state = reduce(state, { type: 'open-row', rowKey: keys[pick % keys.length]! });

          const run = (_mode: Mode) => {
            const classes = classifyRows(answer.rows, trips ? data.entries : null, state.way, state.limitMinutes);
            const counts = reachCounts(classes);
            const open = classes.find((c) => c.rowKey === state.openRowKey);
            const openRow = answer.rows.find((r) => r.rowKey === state.openRowKey);
            return {
              classes,
              headline: headline(counts.in, state.limitMinutes),
              noTrip: noTripLine(counts.noTrip),
              card: open && openRow ? cardModel({ account: openRow.account, reach: open.reach, trip: open.trip, record: trips ? RECORD : null, way: state.way }) : null,
              smallPrint: smallPrint(DATES, trips ? RECORD : null, trips),
              sheet: sheetModel({ answer, classes, openRowKey: state.openRowKey, record: trips ? RECORD : null, way: state.way, limitMinutes: state.limitMinutes }),
            };
          };
          const reference = run('city');
          for (const mode of MODES) expect(run(mode)).toEqual(reference);
        },
      ),
      { numRuns: 1000 },
    );
  });

  // Feature: designed-screen, Property 7 (model half): the module takes no picture mode and no picture file.
  // Validates: Requirements 8.5, 8.7
  it('screen-model.ts names no picture mode, no picture module and no picture file parser', () => {
    const source = readFileSync('src/page/screen-model.ts', 'utf8');
    const imports = source.split('\n').filter((l) => /^\s*import\b|^\s*}\s*from\b/.test(l));
    for (const l of imports) {
      expect(l).not.toMatch(/picture\/(city|flat|fallback|files)\.js/);
    }
    expect(source).not.toMatch(/PictureMode|decidePicture|moduleFor|parseStreetFile|parseBuildingFile/);
  });
});

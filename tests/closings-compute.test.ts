import { describe, expect, it } from 'vitest';
import { computeClosed, EARLIEST_COUNTED_YEAR } from '../src/closings/compute-closings.js';
import type { ClosingEvent } from '../src/closings/read-closings.js';
import { joinAccounts } from '../src/join/join.js';
import { compute, CENTRE, POSTCODE, inst, row, office } from './answer-generators.js';
import { gazetteerWithZips, ZIP_IN, ZIP_IN_CENTRE, ZIP_OUT, runClosed, type RawRecord } from './closings-generators.js';

// A degree of latitude is R * pi / 180 kilometres along a meridian (a separate calculation from the haversine).
const KM_PER_DEGREE = (6371 * Math.PI) / 180;

function ev(over: Partial<ClosingEvent> = {}): ClosingEvent {
  return {
    cert: 1,
    instName: 'Made Up Name',
    transNum: 1,
    uninum: 1,
    closingDate: '2020-06-15',
    closingYear: 2020,
    offAddr: '1 MADE UP ROAD',
    offCity: 'TESTVILLE',
    offZip: ZIP_IN,
    offLat: CENTRE.lat + 0.1,
    offLon: CENTRE.lon,
    ...over,
  };
}

const rows = [row(1, 1)];
const institutions = [inst(1), inst(2)];
function run(events: ClosingEvent[], reach = 50, latestYear: number | undefined = 2022, theRows = rows) {
  const joined = joinAccounts(theRows, institutions, []);
  return computeClosed(POSTCODE, reach, gazetteerWithZips(), joined, theRows, events, latestYear);
}

function rec(over: RawRecord = {}): RawRecord {
  return {
    TRANSNUM: 1,
    CERT: 1,
    INSTNAME: 'Made Up Name',
    CHANGECODE: 721,
    EFFDATE: '2020-06-15T00:00:00',
    UNINUM: 1,
    OFF_PADDR: '1 MADE UP ROAD',
    OFF_PCITY: 'TESTVILLE',
    OFF_PZIP5: ZIP_IN,
    OFF_LATITUDE: CENTRE.lat + 0.1,
    OFF_LONGITUDE: CENTRE.lon,
    FRM_CERT: null,
    ...over,
  };
}

describe('closed branches, computation', () => {
  it('Requirement 2.1 and 2.2: a code-721 event of a tied institution is a closed branch', () => {
    const r = runClosed({ institutions, tradeNames: [], rows }, 50, [rec()]);
    expect(r.closed.list.map((b) => b.closing.uninum)).toEqual([1]);
  });

  it('Requirement 2.2 and 2.5: a code-721 event of an institution that no row ties to is left out', () => {
    const r = runClosed({ institutions, tradeNames: [], rows }, 50, [rec({ CERT: 2 })]);
    expect(r.closed.list).toEqual([]);
    expect(r.closed.summary.closedTotal).toBe(0);
  });

  it('Requirement 2.4: an event whose FRM_CERT is tied and whose CERT is not is left out', () => {
    const r = runClosed({ institutions, tradeNames: [], rows }, 50, [rec({ CERT: 2, FRM_CERT: 1 })]);
    expect(r.closed.list).toEqual([]);
  });

  it('Requirement 2.1: an event of another code of a tied institution is left out', () => {
    const r = runClosed({ institutions, tradeNames: [], rows }, 50, [rec({ CHANGECODE: 713 })]);
    expect(r.closed.list).toEqual([]);
  });

  it('Requirement 2.5: a table whose only row is Untied gives no closed branch', () => {
    const untiedRows = [row(1, 77)];
    const r = runClosed({ institutions, tradeNames: [], rows: untiedRows }, 50, [rec()]);
    expect(r.joined.get(1)?.outcome).toBe('untied');
    expect(r.closed.list).toEqual([]);
  });

  it('Requirement 3.1 and 3.2: a closing exactly at the Reach is in, one just beyond is out', () => {
    const dist = 0.1 * KM_PER_DEGREE;
    expect(run([ev()], dist).list).toHaveLength(1);
    expect(run([ev()], dist - 0.001).list).toHaveLength(0);
  });

  it('Requirement 3.1: the distance is the straight line with no factor', () => {
    const [b] = run([ev({ offLat: CENTRE.lat + 0.2 })]).list;
    expect(b?.distanceKm).toBeCloseTo(0.2 * KM_PER_DEGREE, 6);
  });

  it('Requirement 3.3: both coordinates finite are the position, even beside a zip of the gazetteer', () => {
    const [b] = run([ev()]).list;
    expect(b?.positionNotRecorded).toBe(false);
    expect(b?.distanceKm).toBeCloseTo(0.1 * KM_PER_DEGREE, 6);
  });

  it('Requirement 3.4: a null latitude is placed at the centre of its own zip', () => {
    const [b] = run([ev({ offLat: undefined })]).list;
    expect(b?.positionNotRecorded).toBe(true);
    expect(b?.distanceKm).toBeCloseTo((ZIP_IN_CENTRE.lat - CENTRE.lat) * KM_PER_DEGREE, 6);
  });

  it('Requirement 3.4: a null longitude is placed at the centre of its own zip', () => {
    const [b] = run([ev({ offLon: undefined })]).list;
    expect(b?.positionNotRecorded).toBe(true);
    expect(b?.distanceKm).toBeCloseTo(0.05 * KM_PER_DEGREE, 6);
  });

  it('Requirement 3.5: a closing with no position and a zip outside the gazetteer is not shown and is counted in unplacedCount', () => {
    const r = run([ev({ offLat: undefined, offLon: undefined, offZip: ZIP_OUT }), ev({ uninum: 2 })]);
    expect(r.list.map((b) => b.closing.uninum)).toEqual([2]);
    expect(r.summary.closedTotal).toBe(1);
    expect(r.unplacedCount).toBe(1);
  });

  it('Requirement 3.6: the Reach in kilometres alone decides, and a centre missing from the gazetteer gives no closing', () => {
    const joined = joinAccounts(rows, institutions, []);
    const r = computeClosed('12345', 50, gazetteerWithZips(), joined, rows, [ev()], 2022);
    expect(r.list).toEqual([]);
  });

  it('Requirement 4.1, 4.3 and 4.4: years 2018, 2019, a year between with none, and the latest year', () => {
    const r = run(
      [
        ev({ uninum: 1, closingDate: '2018-05-05', closingYear: 2018 }),
        ev({ uninum: 2, closingDate: '2019-05-05', closingYear: 2019 }),
        ev({ uninum: 3, closingDate: '2022-05-05', closingYear: 2022 }),
        ev({ uninum: 4, closingDate: '2022-07-05', closingYear: 2022 }),
      ],
      50,
      2022,
    );
    expect(EARLIEST_COUNTED_YEAR).toBe(2019);
    expect(r.summary).toEqual({
      closedTotal: 4,
      beforeCount: 1,
      yearCounts: [
        { year: 2019, count: 1 },
        { year: 2020, count: 0 },
        { year: 2021, count: 0 },
        { year: 2022, count: 2 },
      ],
    });
  });

  it('Requirement 4.1 and 4.5: the year range is the history\'s latest year, with a zero kept, though no closed branch is in it', () => {
    const r = run([ev({ closingDate: '2019-05-05', closingYear: 2019 })], 50, 2021);
    expect(r.summary.yearCounts).toEqual([
      { year: 2019, count: 1 },
      { year: 2020, count: 0 },
      { year: 2021, count: 0 },
    ]);
  });

  it('Requirement 4.7: 2019-01-01 counts in 2019 and 2018-12-31 counts before 2019', () => {
    const r = run(
      [
        ev({ uninum: 1, closingDate: '2019-01-01', closingYear: 2019 }),
        ev({ uninum: 2, closingDate: '2018-12-31', closingYear: 2018 }),
      ],
      50,
      2019,
    );
    expect(r.summary.beforeCount).toBe(1);
    expect(r.summary.yearCounts).toEqual([{ year: 2019, count: 1 }]);
  });

  it('Requirement 4.6: a Closings_Copy with no History_Event gives 0, 0 and no year count', () => {
    const r = runClosed({ institutions, tradeNames: [], rows }, 50, []);
    expect(r.read.latestYear).toBeUndefined();
    expect(r.closed.summary).toEqual({ closedTotal: 0, beforeCount: 0, yearCounts: [] });
    expect(r.closed.list).toEqual([]);
  });

  it('Requirement 4.2: the summary total is the number of branches in the list', () => {
    const r = run([ev({ uninum: 1 }), ev({ uninum: 2, offLat: CENTRE.lat + 5 })], 50);
    expect(r.summary.closedTotal).toBe(r.list.length);
    expect(r.list).toHaveLength(1);
  });

  it('Requirement 5.2: order is by distance, then earlier date, then smaller TRANSNUM', () => {
    const r = run([
      ev({ uninum: 1, offLat: CENTRE.lat + 0.3 }),
      ev({ uninum: 2, offLat: CENTRE.lat + 0.1, closingDate: '2021-01-01', closingYear: 2021, transNum: 5 }),
      ev({ uninum: 3, offLat: CENTRE.lat + 0.1, closingDate: '2020-01-01', closingYear: 2020, transNum: 9 }),
      ev({ uninum: 4, offLat: CENTRE.lat + 0.1, closingDate: '2020-01-01', closingYear: 2020, transNum: 8 }),
    ]);
    expect(r.list.map((b) => b.closing.uninum)).toEqual([4, 3, 2, 1]);
  });

  it('Requirement 7.4: an open office at a closing\'s address leaves the Answer\'s offices as they are and the closing in the list', () => {
    const open = office(1, 77, 0.1); // at the closing's position, an open full-service office of the tied bank
    const answer = compute(rows, institutions, [open], 50);
    expect(answer).toMatchObject({ kind: 'listed' });
    expect(answer.kind === 'listed' ? answer.listed.map((l) => l.nearestOffice.officeNumber) : []).toEqual([77]);
    const closed = run([ev({ offAddr: open.address.street })]);
    expect(closed.list.map((b) => b.closing.offAddr)).toEqual([open.address.street]);
  });
});

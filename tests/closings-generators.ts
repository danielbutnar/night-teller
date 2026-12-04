// Shared generators for the closed-branches property tests (spec: closed-branches). Not a test file.
// Everything is made up: no bank name, no real postcode, no real figure.
import fc from 'fast-check';
import { CENTRE, POSTCODE, makeGazetteer, inst, row } from './answer-generators.js';
import type { AccountRow } from '../src/accounts/read-accounts-table.js';
import type { TradeNameLine } from '../src/accounts/trade-names-table.js';
import type { Institution } from '../src/register/read-register.js';
import type { Office } from '../src/offices/read-offices.js';
import type { GazetteerReadResult } from '../src/gazetteer/read-gazetteer.js';
import { joinAccounts } from '../src/join/join.js';
import { distanceKm } from '../src/distance/great-circle.js';
import { parseClosings } from '../src/closings/read-closings.js';
import type { ClosedBranchView, ClosedView } from '../src/closings/view-model.js';
import { computeClosed } from '../src/closings/compute-closings.js';

export { CENTRE, POSTCODE };
export const ZIP_IN = '00002'; // a postcode that the made-up gazetteer holds
export const ZIP_OUT = '99999'; // a postcode that it does not hold
export const ZIP_IN_CENTRE = { lat: CENTRE.lat + 0.05, lon: CENTRE.lon };

export function gazetteerWithZips(): GazetteerReadResult {
  return makeGazetteer([
    [POSTCODE, CENTRE],
    [ZIP_IN, ZIP_IN_CENTRE],
  ]);
}

export type RawRecord = Record<string, unknown>;

export interface ClosingWorld {
  institutions: Institution[];
  tradeNames: TradeNameLine[];
  rows: AccountRow[];
  offices: Office[];
  records: RawRecord[];
  reaches: number[]; // includes a Reach exactly at the distance of one closing, when one has a position
}

const INSTITUTION_CERTS = [1, 2, 3, 4];
const RECORD_CERTS = [1, 2, 3, 4, 5, 6]; // 5 and 6 are no institution of the register

// How a row ties (or not). Names differ only in case, punctuation or a legal tail.
const rowKindArb = fc.constantFrom('domain', 'upper', 'tail', 'punct', 'trade', 'untied', 'noaddr-untied');

function makeRow(n: number, cert: number, kind: string): { row: AccountRow; trade?: TradeNameLine } {
  const name = inst(cert).name;
  switch (kind) {
    case 'upper':
      return { row: row(n, cert, { pageAddress: '', legalNameOnPage: name.toUpperCase() }) };
    case 'tail':
      return { row: row(n, cert, { pageAddress: '', legalNameOnPage: `${name}, Inc.` }) };
    case 'punct':
      return { row: row(n, cert, { pageAddress: '', legalNameOnPage: name.replace(' ', '-') }) };
    case 'trade':
      return {
        row: row(n, cert, { pageAddress: '', bankNameOnPage: `Trade Name ${n}` }),
        trade: { pageName: `Trade Name ${n}`, registerLegalName: name, whereRead: 'made up' },
      };
    case 'untied':
      return { row: row(n, 77) };
    case 'noaddr-untied':
      return { row: row(n, 77, { pageAddress: '' }) };
    default:
      return { row: row(n, cert) };
  }
}

const rowsArb = fc
  .array(fc.tuple(fc.constantFrom(...INSTITUTION_CERTS), rowKindArb), { maxLength: 5 })
  .map((specs) => {
    const rows: AccountRow[] = [];
    const tradeNames: TradeNameLine[] = [];
    specs.forEach(([cert, kind], i) => {
      const made = makeRow(i + 1, cert, kind);
      rows.push(made.row);
      if (made.trade) tradeNames.push(made.trade);
    });
    return { rows, tradeNames };
  });

const yearDateArb = fc
  .tuple(
    fc.constantFrom(2016, 2018, 2019, 2019, 2020, 2022),
    fc.constantFrom('01-01', '06-15', '12-31'),
    fc.constantFrom('T00:00:00', 'T23:59:59'),
  )
  .map(([y, md, t]) => `${y}-${md}${t}`);

const offsetArb = fc.oneof(
  fc.constantFrom(0, 0.05, 0.1, -0.1, 0.3, 0.6),
  fc.integer({ min: -600, max: 600 }).map((n) => n / 1000),
);

const recordSpecArb = fc.record({
  cert: fc.constantFrom(...RECORD_CERTS),
  code: fc.constantFrom(721, 721, 721, 721, 713, 711),
  eff: yearDateArb,
  dLat: offsetArb,
  dLon: offsetArb,
  position: fc.constantFrom('both', 'both', 'both', 'no-lat', 'no-lon', 'none'),
  zip: fc.constantFrom(ZIP_IN, ZIP_OUT),
  frm: fc.constantFrom(1, 2, 3, 4, 5, 6),
  dup: fc.boolean(),
  openOfficeHere: fc.boolean(),
});

export const closingWorldArb: fc.Arbitrary<ClosingWorld> = fc
  .tuple(rowsArb, fc.array(recordSpecArb, { maxLength: 12 }))
  .map(([{ rows, tradeNames }, specs]) => {
    const records: RawRecord[] = [];
    const offices: Office[] = [];
    specs.forEach((s, i) => {
      const lat = s.position === 'both' || s.position === 'no-lon' ? CENTRE.lat + s.dLat : null;
      const lon = s.position === 'both' || s.position === 'no-lat' ? CENTRE.lon + s.dLon : null;
      const base: RawRecord = {
        TRANSNUM: i + 1,
        CERT: s.cert,
        INSTNAME: `Made Up Name ${s.cert}`,
        CHANGECODE: s.code,
        ORG_ROLE_CDE: 'BR',
        EFFDATE: s.eff,
        UNINUM: 1000 + i,
        OFF_PADDR: `${i + 1} MADE UP ROAD`,
        OFF_PCITY: 'TESTVILLE',
        OFF_PZIP5: s.zip,
        OFF_LATITUDE: s.position === 'no-lat' || s.position === 'none' ? null : lat,
        OFF_LONGITUDE: s.position === 'no-lon' || s.position === 'none' ? null : lon,
        FRM_CERT: s.frm,
        FRM_INSTNAME: `Made Up From ${s.frm}`,
      };
      records.push(base);
      if (s.dup) records.push({ ...base, TRANSNUM: 500 + i }); // one UNINUM, one date, a larger TRANSNUM
      if (s.openOfficeHere && s.position === 'both') {
        offices.push({
          cert: s.cert,
          officeNumber: 9000 + i,
          lat: lat as number,
          lon: lon as number,
          address: { street: `${i + 1} Made Up Rd`, city: 'Testville', zip: s.zip },
          openFullService: true,
        });
      }
    });
    const firstPlaced = records.find((r) => typeof r.OFF_LATITUDE === 'number' && typeof r.OFF_LONGITUDE === 'number');
    const reaches = [1, 10, 50];
    if (firstPlaced) {
      reaches.push(
        distanceKm(CENTRE, { lat: firstPlaced.OFF_LATITUDE as number, lon: firstPlaced.OFF_LONGITUDE as number }),
      );
    }
    return { institutions: INSTITUTION_CERTS.map(inst), tradeNames, rows, offices, records, reaches };
  });

// Reads the records with the reader and computes, as the plain page does: the Join's own result, no tie rule here.
export function runClosed(
  w: Pick<ClosingWorld, 'institutions' | 'tradeNames' | 'rows'>,
  reach: number,
  records: RawRecord[],
) {
  const joined = joinAccounts(w.rows, w.institutions, w.tradeNames);
  const read = parseClosings(JSON.stringify(records));
  const closed = computeClosed(POSTCODE, reach, gazetteerWithZips(), joined, w.rows, read.events, read.latestYear);
  return { joined, read, closed };
}

// A made-up ClosedView of the shown kind. Each address line starts with a marker ADDR<index>Z, so a test finds it.
export const shownViewArb: fc.Arbitrary<ClosedView> = fc
  .tuple(
    fc.array(
      fc.record({
        instName: fc.stringMatching(/^[A-Za-z ]{1,12}$/),
        tail: fc.stringMatching(/^[A-Za-z0-9 ,.<>&]{0,16}$/),
        offZip: fc.stringMatching(/^[0-9]{5}$/),
        closingDate: fc
          .tuple(fc.integer({ min: 1990, max: 2030 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 28 }))
          .map(([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`),
        positionNotRecorded: fc.boolean(),
      }),
      { maxLength: 20 },
    ),
    fc.integer({ min: 0, max: 9 }),
    fc.array(fc.integer({ min: 0, max: 9 }), { maxLength: 6 }),
  )
  .map(([made, before, years]) => {
    const branches: ClosedBranchView[] = made.map((m, i) => ({
      instName: m.instName,
      addressLine: `ADDR${i}Z ${m.tail}`,
      offZip: m.offZip,
      closingDate: m.closingDate,
      positionNotRecorded: m.positionNotRecorded,
    }));
    return {
      kind: 'shown' as const,
      branches,
      summary: {
        closedTotalLine: `Branch closings within reach: ${branches.length}`,
        beforeLine: `before 2019: ${before}`,
        yearLines: years.map((count, i) => ({ year: 2019 + i, count })),
      },
      dateLabel: 'FDIC branch history, read on made-up',
      noneClosedStatement: branches.length === 0 ? 'none statement' : null,
    };
  });

export function shuffleBy<T>(items: readonly T[], keys: readonly number[]): T[] {
  return items
    .map((item, i) => ({ item, k: keys[i % Math.max(keys.length, 1)] ?? 0, i }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((x) => x.item);
}

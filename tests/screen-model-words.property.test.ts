// Feature: designed-screen, Property 20 (words half): every sentence, label and heading that the screen model writes passes the
// word and naming tests of plain-screen and account-terms and the lists of product.md, "Never claimed".
// Validates: Requirements 23.1, 23.2, 23.3, 23.4, 23.5, 23.6, 23.9.
// The word lists are imported from tests/page-words.ts, not copied. Cells and rule text are data and are not scanned;
// the stop names and route labels set into a step are neutral made-up words, so that the scan reads the model's own words.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { ListedAccountView, SourceDatesView } from '../src/page/view-model.js';
import type { TripView, TripsRecord } from '../src/page/trips.js';
import {
  agencyCredit,
  cardModel,
  classifyRows,
  headline,
  noTripLine,
  sheetModel,
  smallPrint,
  underHeadline,
  type ScreenAnswer,
} from '../src/page/screen-model.js';
import { BANNED_WORDS, bare, claims, FORBIDDEN_CLAIMS } from './page-words.js';

const POS = { lat: 36.1, lon: -115.2 };
const NOT_ENDORSED = 'This app is not endorsed by, sponsored by or affiliated with any bank it names.';

function findings(s: string): string[] {
  const low = s.toLowerCase();
  const out = BANNED_WORDS.filter((w) => low.includes(w));
  for (const re of [...FORBIDDEN_CLAIMS, ...claims]) if (re.test(s)) out.push(String(re));
  return [...out, ...bare(s)];
}

const wordArb = fc.constantFrom('Alder', 'Birch', 'Cedar', 'Dune', 'Elm', 'Fir', 'Gum');
const clockArb = fc.integer({ min: 0, max: 23 * 3600 }).map((s) => {
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  return `${h}:${m}:00`;
});

const tripArb: fc.Arbitrary<TripView> = fc
  .record({ ride: fc.boolean(), head: fc.option(wordArb, { nil: null }), a: wordArb, b: wordArb, label: wordArb, t1: clockArb, t2: clockArb, seconds: fc.integer({ min: 60, max: 6000 }) })
  .map(({ ride, head, a, b, label, t1, t2, seconds }) => ({
    legs: ride
      ? [
          { kind: 'walk' as const, startIso: t1, endIso: t2 },
          { kind: 'ride' as const, boardingStopName: a, alightingStopName: b, boardingPosition: POS, alightingPosition: POS, departureIso: t1, arrivalIso: t2, routeLabel: label, headsign: head },
        ]
      : [{ kind: 'walk' as const, startIso: t1, endIso: t2 }],
    tripMinutes: seconds,
    firstDeparture: ride ? t1 : null,
  }));

const account: ListedAccountView = {
  bankName: { label: 'bank', text: 'x' },
  accountName: { label: 'account', text: 'y' },
  branchAddress: { street: 'a', city: 'b', zip: '00001' },
  bankDistanceKm: '1.0',
  terms: { unread: true, termsNotReadText: "terms not read; see the bank's page" },
  pageAddress: { label: 'p', text: 'q' },
  dateRead: { label: 'd', text: 'e' },
};

const dateArb = fc.constantFrom('2026-11-01', '2026-12-04', '2027-01-15');

describe('Property 20 (words half): the screen model\'s own words', () => {
  it('Req 23.1 to 23.5: the Headline, the No_Trip_Line, the line under the Headline and every word of the card pass the word and naming tests', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 40 }), fc.integer({ min: 0, max: 40 }), fc.constantFrom(15, 30, 45), fc.stringMatching(/^[0-9]{5}$/),
        tripArb, fc.constantFrom('in' as const, 'out' as const, 'no-trip' as const), fc.constantFrom('foot' as const, 'bus' as const), fc.boolean(),
        (n, noTrip, limit, postcode, trip, reach, way, withRecord) => {
          const record: TripsRecord | null = withRecord ? { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null } : null;
          const strings: string[] = [headline(n, limit), underHeadline(postcode, '')[0]!];
          const line = noTripLine(noTrip);
          if (line !== null) strings.push(line);
          const card = cardModel({ account, reach, trip: reach === 'no-trip' ? null : trip, record, way });
          strings.push(card.state);
          if (card.absentText !== null) strings.push(card.absentText);
          if (card.noTripText !== null) strings.push(card.noTripText);
          if (card.trip !== null) {
            strings.push(...card.trip.steps.map((s) => s.text), card.trip.dayAndTime.text);
            if (card.trip.firstDepartureText !== null) strings.push(card.trip.firstDepartureText);
            if (card.trip.walkOfferWords !== null) strings.push(card.trip.walkOfferWords);
          }
          for (const s of strings) expect(findings(s), s).toEqual([]);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('Req 23.6, 23.7: the small print and the credit pass the tests, the three dates are in it, and the not-endorsed sentence is in it once', () => {
    fc.assert(
      fc.property(dateArb, dateArb, dateArb, fc.boolean(), (d1, d2, d3, shown) => {
        const dates: SourceDatesView = { registerReadAt: d1, officesReadAt: d2, gazetteerReadAt: d3 };
        const print = smallPrint(dates, { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null }, shown);
        const strings = [...print.sourceLines, print.walkRule, print.notEndorsed];
        if (print.trip !== null) {
          const c = print.trip.credit;
          strings.push(print.trip.dayAndTime.text, c.name, c.linkText, c.line);
        }
        for (const s of strings) expect(findings(s), s).toEqual([]);
        const all = strings.join('\n');
        expect(all.split(NOT_ENDORSED).length - 1).toBe(1);
        for (const d of [d1, d2, d3]) expect(all).toContain(d);
        expect(print.trip === null).toBe(!shown);
      }),
      { numRuns: 100 },
    );
  });

  it('Req 23.1, 23.9: the credit is the one the agency words give and passes the tests', () => {
    const c = agencyCredit();
    for (const s of [c.name, c.linkText, c.line]) expect(findings(s), s).toEqual([]);
    expect(c.linkHref).toBe('https://www.rtcsnv.com/');
  });

  it('Req 23.1 to 23.6: the sheet model\'s own words pass the tests (rows, notes, headline), for any rows', () => {
    fc.assert(
      fc.property(fc.array(tripArb, { maxLength: 4 }), fc.constantFrom('foot' as const, 'bus' as const), fc.constantFrom(15 as const, 30 as const, 45 as const), fc.boolean(), (trips, way, limit, withRecord) => {
        const rows = trips.map((_, i) => ({ rowKey: i + 1, cert: 100 + i, account, position: POS }));
        const answer: ScreenAnswer = { postcode: '89169', start: POS, rows, sourceDates: { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' }, ruleText: '' };
        const record: TripsRecord | null = withRecord ? { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null } : null;
        const entries = trips.map((t, i) => ({ cert: 100 + i, trip: t, walkingJourney: { ...t, legs: [{ kind: 'walk' as const, startIso: '09:15:00', endIso: '10:00:00' }], firstDeparture: null } }));
        const classes = classifyRows(rows, withRecord ? entries : null, way, limit);
        const sheet = sheetModel({ answer, classes, openRowKey: rows[0]?.rowKey ?? null, record, way, limitMinutes: limit });
        const strings = [sheet.headline, sheet.fromLine, ...(sheet.noTripLine === null ? [] : [sheet.noTripLine]), ...(sheet.openNote === null ? [] : [sheet.openNote])];
        for (const r of sheet.rows) strings.push(r.minutesText, ...(r.wayText === null ? [] : [r.wayText]), ...(r.reachNote === null ? [] : [r.reachNote]));
        if (sheet.openTrip !== null) strings.push(...sheet.openTrip.trip.steps.map((s) => s.text));
        for (const s of strings) expect(findings(s), s).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  it('Req 23.2: the scan finds each planted fault', () => {
    for (const w of ['free', 'no fee', 'no minimum', 'certified', 'every account', 'door to door', 'will accept', 'recommend']) {
      expect(findings(`made-up ${w} text`), w).not.toEqual([]);
    }
    expect(findings('1 account in reach')).not.toEqual([]);
  });
});

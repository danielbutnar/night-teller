import { describe, it, expect } from 'vitest';
import { parseAccountsTable } from '../src/accounts/read-accounts-table.js';
import { parseTradeNamesTable } from '../src/accounts/trade-names-table.js';
import { parseRegister } from '../src/register/read-register.js';
import { parseOffices } from '../src/offices/read-offices.js';
import { parseGazetteer } from '../src/gazetteer/read-gazetteer.js';
import { joinAccounts } from '../src/join/join.js';
import { computeAnswer, type Answer } from '../src/answer/answer.js';
import { distanceKm } from '../src/distance/great-circle.js';
import type { Timetable } from '../src/timetable/read-timetable.js';
import { findServedPostcodes, tripsForAnswer } from '../src/timetable/trips-build.js';
import { makeTimetable } from './timetable-writer.js';
import { referenceEarliestArrivals } from './reference-calculator.js';

// Spec: bus-reach, task 13.1. Everything is made up: no bank, no real postcode, no real timetable row.
// Latitude offsets are north of CENTRE; one degree of latitude is about 111 km.

const DAY = '2026-11-24'; // a Tuesday; makeTimetable's service runs Monday to Friday of 2026
const START = 36000; // 10:00
const REACH_KM = 10;

const CENTRE = { lat: 36.17, lon: -115.14 };
const north = (degrees: number) => ({ lat: CENTRE.lat + degrees, lon: CENTRE.lon });

const STOP_A = north(0.0045); // about 500 m from the centre: within the start walk
const STOP_B = north(0.05); // about 5.6 km from the centre
const OFFICE_1 = north(0.0505); // about 55 m from stop B
const OFFICE_2 = north(0.01); // about 1.1 km from the centre, 4.4 km from stop B: reached only on foot
const OFFICE_3 = north(0.2); // about 22 km: beyond the Reach, so never listed
const OFFICE_4 = north(0.051); // about 111 m from stop B

const SOURCE_DATES = {
  registerReadAt: '2001-01-01T01:01:01Z',
  officesReadAt: '2002-02-02T02:02:02Z',
  gazetteerReadAt: '2003-03-03T03:03:03Z',
};
const LEFT_OUT = { offices: 0, gazetteerRows: 0 };

const timetable: Timetable = makeTimetable({
  stops: new Map([
    ['A', { id: 'A', name: 'Made-up Stop A', lat: STOP_A.lat, lon: STOP_A.lon }],
    ['B', { id: 'B', name: 'Made-up Stop B', lat: STOP_B.lat, lon: STOP_B.lon }],
  ]),
  stopTimesByTrip: new Map([
    [
      'T1',
      [
        { tripId: 'T1', stopId: 'A', sequence: 1, arrivalSeconds: 36900, departureSeconds: 36900 },
        { tripId: 'T1', stopId: 'B', sequence: 2, arrivalSeconds: 37500, departureSeconds: 37500 },
      ],
    ],
  ]),
});

// The five saved-file texts, in the formats the existing readers take.
const gazetteerText = [
  'GEOID|INTPTLAT|INTPTLONG',
  `00001|${CENTRE.lat}|${CENTRE.lon}`,
  `00002|${CENTRE.lat + 0.5}|${CENTRE.lon}`, // 55 km from every stop
].join('\n');

const office = (cert: number, uninum: number, p: { lat: number; lon: number }) => ({
  CERT: cert, UNINUM: uninum, LATITUDE: p.lat, LONGITUDE: p.lon,
  ADDRESS: `${uninum} Made-up Street`, CITY: 'Testville', ZIP: '00001', SERVTYPE: 11,
});
const officesText = JSON.stringify([office(1, 101, OFFICE_1), office(2, 102, OFFICE_2), office(3, 103, OFFICE_3), office(4, 104, OFFICE_4)]);

const registerText = JSON.stringify(
  [1, 2, 3, 4].map((c) => ({ NAME: `Madeup Institution ${c}`, CERT: c, WEBADDR: `https://inst${c}.example` })),
);

const COLUMNS = 'row,bank_name_on_page,legal_name_on_page,account_name,page_address,monthly_fee,fee_waived_how,opening_deposit,overdraft_rule,page_says_meets_standards,who_may_open_on_page,date_read';
const accountRow = (n: number, bank: string, address: string) =>
  `${n},${bank},,Made-up Account ${n},${address},fee words,,deposit words,,,,2004-04-10`;
const accountsText = [
  COLUMNS,
  accountRow(1, 'Page Name 1', 'https://inst1.example/a1'),
  accountRow(2, 'Page Name 2', 'https://inst2.example/a2'),
  accountRow(3, 'Page Name 3', 'https://inst3.example/a3'),
  // Tied to institution 4 only through the trade name: the page's address fits no register address.
  accountRow(4, 'Made-up Trade Name', 'https://unrelated.example/a4'),
].join('\n');
const tradeNamesText = ['page_name,register_legal_name,where_read', 'Made-up Trade Name,Madeup Institution 4,made-up'].join('\n');

const gazetteer = parseGazetteer(gazetteerText);
const offices = parseOffices(officesText).offices;
const rows = parseAccountsTable(accountsText).rows;
const joinResults = joinAccounts(rows, parseRegister(registerText), parseTradeNamesTable(tradeNamesText));

function answerFor(postcode: string, reach = REACH_KM): Answer {
  const a = computeAnswer(postcode, reach, gazetteer, joinResults, offices, rows, SOURCE_DATES, LEFT_OUT);
  if (a.kind === 'invalid-postcode' || a.kind === 'invalid-reach') throw new Error('made-up request rejected');
  return a as Answer;
}

function tripsOf(answer: Answer, postcode = '00001') {
  return tripsForAnswer(postcode, answer, CENTRE, timetable, DAY, START);
}

const expectedAt = (office: { lat: number; lon: number }) =>
  referenceEarliestArrivals(timetable, DAY, CENTRE, START, office);

describe('trips-build', () => {
  it('bus-reach Req 6.2, 6.4, 6.9: a Postcode within the Reach of a stop is a Served_Postcode and one above the Reach from every stop is not, and no Trip is computed for it', () => {
    expect(findServedPostcodes(gazetteer, timetable, REACH_KM)).toEqual(['00001']);

    // The Reach equal to the distance to the nearest stop counts; a Reach a metre shorter does not.
    const nearest = distanceKm(CENTRE, STOP_A);
    expect(findServedPostcodes(gazetteer, timetable, nearest)).toEqual(['00001']);
    expect(findServedPostcodes(gazetteer, timetable, nearest - 0.001)).toEqual([]);

    // The command's loop: Trips only for Served_Postcodes. 00002 is above the Reach from every stop.
    const farthest = distanceKm({ lat: CENTRE.lat + 0.5, lon: CENTRE.lon }, STOP_B);
    expect(farthest).toBeGreaterThan(REACH_KM);
    const withTrips: string[] = [];
    for (const postcode of findServedPostcodes(gazetteer, timetable, REACH_KM)) {
      const centre = gazetteer.centres.get(postcode)!;
      const trips = tripsForAnswer(postcode, answerFor(postcode), centre, timetable, DAY, START);
      if (trips.length > 0) withTrips.push(postcode);
    }
    expect(withTrips).toEqual(['00001']);
  });

  it('bus-reach Req 6.3, 6.9: a Trip and a Walking_Journey for each Branch the Answer lists at the Reach, and none for a Branch it does not list', () => {
    const answer = answerFor('00001');
    if (answer.kind !== 'listed') throw new Error('expected a list');
    expect(answer.listed.map((l) => l.cert).sort()).toEqual([1, 2, 4]); // cert 3 is 22 km away

    const trips = tripsOf(answer);
    expect(trips.map((t) => t.cert).sort()).toEqual([1, 2, 4]);
    expect(trips.every((t) => t.postcode === '00001')).toBe(true);
    for (const t of trips) {
      expect(t.journey.legs.length).toBeGreaterThan(0);
      // The Walking_Journey is one walk Leg, and no Journey arrives later than it.
      expect(t.walkingJourney.legs).toHaveLength(1);
      expect(t.walkingJourney.legs[0]!.kind).toBe('walk');
      expect(t.journey.arrivalSeconds).toBeLessThanOrEqual(t.walkingJourney.arrivalSeconds);
    }

    // The Branch beyond the Reach has no Trip; a smaller Reach that lists nothing gives no Trip at all.
    expect(trips.some((t) => t.cert === 3)).toBe(false);
    const none = answerFor('00001', 0.01);
    expect(none.kind).toBe('none-nearby');
    expect(tripsOf(none)).toEqual([]);
    expect(tripsOf(answerFor('00009'))).toEqual([]); // postcode-not-in-gazetteer
  });

  it('bus-reach Req 6.9: an account tied to its Branch only through a trade name has its Trip', () => {
    const answer = answerFor('00001');
    if (answer.kind !== 'listed') throw new Error('expected a list');
    const listed4 = answer.listed.find((l) => l.cert === 4);
    expect(listed4?.row).toBe(4); // row 4 is tied by the trade-name table alone
    const trip4 = tripsOf(answer).find((t) => t.cert === 4);
    expect(trip4).toBeDefined();
    expect(trip4!.journey.legs.some((l) => l.kind === 'ride')).toBe(true);
    expect(trip4!.journey.arrivalSeconds).toBeLessThan(trip4!.walkingJourney.arrivalSeconds);
  });

  it('bus-reach Req 6.3, 6.9: the expected Arrivals are those of the Reference_Calculator, not of the code\'s output', () => {
    const answer = answerFor('00001');
    if (answer.kind !== 'listed') throw new Error('expected a list');
    const trips = tripsOf(answer);
    const officeOf: Record<number, { lat: number; lon: number }> = { 1: OFFICE_1, 2: OFFICE_2, 4: OFFICE_4 };
    for (const t of trips) {
      const expected = expectedAt(officeOf[t.cert]!);
      expect(t.journey.arrivalSeconds).toBe(expected.atDestination);
      expect(t.walkingJourney.arrivalSeconds).toBe(expected.walkingArrival);
    }
    // By hand: the bus reaches stop B at 37500 (10:25:00), so a Branch beside it arrives a little after that;
    // Branch 2, 4.4 km from stop B and 1.1 km from the centre, can only be walked to.
    const arrivalOf = (cert: number) => trips.find((t) => t.cert === cert)!.journey.arrivalSeconds;
    expect(arrivalOf(1)).toBeGreaterThan(37500);
    expect(arrivalOf(1)).toBeLessThan(37560);
    expect(arrivalOf(4)).toBeGreaterThan(37500);
    expect(arrivalOf(4)).toBeLessThan(37700);
    expect(trips.find((t) => t.cert === 2)!.journey.legs.every((l) => l.kind === 'walk')).toBe(true);
  });
});

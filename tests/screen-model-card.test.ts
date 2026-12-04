// Example tests of the open account's card, the small print and the line under the Headline (designed-screen Requirements 3, 4
// and 17). Made-up accounts and trips. Expected values are written here, never read from the code's output.
import { describe, expect, it } from 'vitest';
import type { ListedAccountView, SourceDatesView } from '../src/page/view-model.js';
import type { TripView, TripsRecord } from '../src/page/trips.js';
import { cardModel, smallPrint, underHeadline } from '../src/page/screen-model.js';

const AGENCY_NAME = 'Regional Transportation Commission of Southern Nevada (RTC)';
const AGENCY_HREF = 'https://www.rtcsnv.com/';
const AGENCY_LINE = 'This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.';
const NOT_ENDORSED = 'This app is not endorsed by, sponsored by or affiliated with any bank it names.';

const POS = { lat: 36.1, lon: -115.2 };
const RECORD: TripsRecord = { serviceDay: '2031-03-04', startTime: '09:15', reachKm: 7, feedVersion: null };

const ACCOUNT: ListedAccountView = {
  bankName: { label: "the bank's name, from the bank's own website", text: 'Made Up Bank' },
  accountName: { label: "the low-cost account's name", text: 'Made Up Account' },
  branchAddress: { street: '1 Made Up Street', city: 'Madeupville', zip: '00001' },
  bankDistanceKm: '1.2',
  terms: { unread: true, termsNotReadText: "terms not read; see the bank's page" },
  pageAddress: { label: "the address of the low-cost account's page", text: 'made-up.example/account' },
  dateRead: { label: 'the date that page was read', text: '2026-11-20' },
};

const DATES: SourceDatesView = { registerReadAt: '2026-11-01', officesReadAt: '2026-11-02', gazetteerReadAt: '2026-11-03' };

const BUS_TRIP: TripView = {
  legs: [
    { kind: 'walk', startIso: '09:15:00', endIso: '09:21:10' },
    {
      kind: 'ride',
      boardingStopName: 'Made Up Stop Alpha',
      alightingStopName: 'Made Up Stop Beta',
      boardingPosition: POS,
      alightingPosition: POS,
      departureIso: '09:30:00',
      arrivalIso: '09:52:00',
      routeLabel: '77 Made Up Line',
      headsign: 'Toward Nowhere',
    },
    {
      kind: 'ride',
      boardingStopName: 'Made Up Stop Gamma',
      alightingStopName: 'Made Up Stop Delta',
      boardingPosition: POS,
      alightingPosition: POS,
      departureIso: '09:58:00',
      arrivalIso: '10:10:00',
      routeLabel: '5',
      headsign: null,
    },
    { kind: 'walk', startIso: '10:10:00', endIso: '10:14:00' },
  ],
  tripMinutes: 3540,
  firstDeparture: '09:30:00',
};

const WALK_TRIP: TripView = { legs: [{ kind: 'walk', startIso: '09:15:00', endIso: '10:05:20' }], tripMinutes: 3020, firstDeparture: null };

describe('the card of the open account', () => {
  it('Req 4.1: the card holds each leg with its stops, Route_Labels, the Headsign where the file holds one, and the First_Departure for a trip with a ride', () => {
    const card = cardModel({ account: ACCOUNT, reach: 'in', trip: BUS_TRIP, record: RECORD, way: 'bus' });
    expect(card.trip).not.toBeNull();
    const steps = card.trip!.steps;
    expect(steps.map((s) => s.kind)).toEqual(['walk', 'ride', 'ride', 'walk']);
    expect(steps[0]!.text).toContain('09:15:00');
    expect(steps[0]!.text).toContain('09:21:10');
    for (const word of ['77 Made Up Line', 'Toward Nowhere', 'Made Up Stop Alpha', 'Made Up Stop Beta', '09:30:00', '09:52:00']) {
      expect(steps[1]!.text, word).toContain(word);
    }
    // A ride with no Headsign carries none, and no word of one.
    for (const word of ['5', 'Made Up Stop Gamma', 'Made Up Stop Delta', '09:58:00', '10:10:00']) {
      expect(steps[2]!.text, word).toContain(word);
    }
    expect(steps[2]!.text).not.toContain('null');
    expect(steps[2]!.text).not.toContain('Toward');
    expect(card.trip!.firstDepartureText).toBe('First departure: 09:30:00');
    expect(card.trip!.walkOfferWords).toBeNull();
  });

  it('Req 4.2: a Walking_Journey in the bus way shows `No bus is faster.` and no First_Departure', () => {
    const card = cardModel({ account: ACCOUNT, reach: 'in', trip: WALK_TRIP, record: RECORD, way: 'bus' });
    expect(card.trip!.walkOfferWords).toBe('No bus is faster.');
    expect(card.trip!.firstDepartureText).toBeNull();
    expect(card.trip!.steps.map((s) => s.kind)).toEqual(['walk']);
    // On foot, the same trip is a trip on foot and says nothing of a bus.
    const foot = cardModel({ account: ACCOUNT, reach: 'in', trip: WALK_TRIP, record: RECORD, way: 'foot' });
    expect(foot.trip!.walkOfferWords).toBeNull();
    expect(foot.trip!.firstDepartureText).toBeNull();
  });

  it('Req 4.4, 4.5: the card, the small print and the sheet model each carry the Day_And_Time and the Agency_Credit with a trip', () => {
    const card = cardModel({ account: ACCOUNT, reach: 'in', trip: BUS_TRIP, record: RECORD, way: 'bus' });
    expect(card.trip!.dayAndTime.text).toBe('Day and time: 2031-03-04 09:15');
    expect(card.trip!.credit).toEqual({ name: AGENCY_NAME, linkHref: AGENCY_HREF, linkText: 'The RTC website', line: AGENCY_LINE });
    const print = smallPrint(DATES, RECORD, true);
    expect(print.trip).not.toBeNull();
    expect(print.trip!.dayAndTime.text).toBe('Day and time: 2031-03-04 09:15');
    expect(print.trip!.credit).toEqual({ name: AGENCY_NAME, linkHref: AGENCY_HREF, linkText: 'The RTC website', line: AGENCY_LINE });
  });

  it('Req 4.7: with no trip shown no Agency_Link is carried', () => {
    const none = cardModel({ account: ACCOUNT, reach: 'no-trip', trip: null, record: RECORD, way: 'bus' });
    expect(none.trip).toBeNull();
    expect(none.noTripText).toBe('no trip computed here');
    expect(none.absentText).toBeNull();
    expect(JSON.stringify(none)).not.toContain('rtcsnv');
    const print = smallPrint(DATES, RECORD, false);
    expect(print.trip).toBeNull();
    expect(JSON.stringify(print)).not.toContain('rtcsnv');
    expect(JSON.stringify(print)).not.toContain('Regional Transportation');
  });

  it('Req 4.8: with no usable Trips_File the card carries the Trip_Absent_Text, no trip and no Day_And_Time', () => {
    const card = cardModel({ account: ACCOUNT, reach: 'no-trip', trip: null, record: null, way: 'bus' });
    expect(card.absentText).toBe(
      'The trip is not shown here: the file of computed trips could not be used. See the README for how it is made.',
    );
    expect(card.trip).toBeNull();
    expect(card.noTripText).toBeNull();
    expect(smallPrint(DATES, null, false).trip).toBeNull();
  });

  it('Req 3.4: an open row out of reach gives the card state `open and out of reach`, and one in reach or with no trip gives `open`', () => {
    expect(cardModel({ account: ACCOUNT, reach: 'out', trip: BUS_TRIP, record: RECORD, way: 'bus' }).state).toBe('open and out of reach');
    expect(cardModel({ account: ACCOUNT, reach: 'in', trip: BUS_TRIP, record: RECORD, way: 'bus' }).state).toBe('open');
    expect(cardModel({ account: ACCOUNT, reach: 'no-trip', trip: null, record: RECORD, way: 'bus' }).state).toBe('open');
    // A row out of reach still shows its trip, so that it can be read (Requirement 3.4).
    expect(cardModel({ account: ACCOUNT, reach: 'out', trip: BUS_TRIP, record: RECORD, way: 'bus' }).trip).not.toBeNull();
  });

  it('Req 4.3: the card gives the account as the list shows it, and the branch address', () => {
    const card = cardModel({ account: ACCOUNT, reach: 'in', trip: BUS_TRIP, record: RECORD, way: 'bus' });
    expect(card.account).toBe(ACCOUNT);
    expect(card.branchAddressText).toBe('1 Made Up Street, Madeupville 00001');
  });
});

describe('the small print and the line under the Headline', () => {
  it('Req 17.4, 23.6, 23.7: the small print carries the three source dates and the not-endorsed sentence once', () => {
    for (const shown of [false, true]) {
      const print = smallPrint(DATES, RECORD, shown);
      const text = [...print.sourceLines, print.walkRule, print.notEndorsed].join('\n');
      expect(text).toContain('2026-11-01');
      expect(text).toContain('2026-11-02');
      expect(text).toContain('2026-11-03');
      expect(print.sourceLines).toHaveLength(3);
      expect(print.notEndorsed).toBe(NOT_ENDORSED);
      expect(text.split(NOT_ENDORSED).length - 1).toBe(1);
      expect(print.walkRule).toBe('A walk is the straight line times 1.3, at 4.5 km an hour.');
    }
  });

  it('Req 3.1: the line under the Headline names the postcode and then the rule text once', () => {
    expect(underHeadline('89169', 'made-up rule words')).toEqual(['From the centre of 89169, with no car.', 'made-up rule words']);
  });
});

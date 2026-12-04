import { describe, expect, it } from 'vitest';
import { isCalendarDayActive, isServiceActive } from '../src/timetable/calendar.js';
import { makeTimetable, type CalendarRules } from './timetable-writer.js';

// Made-up calendars only. Weekday index convention (as in tests/timetable-writer.ts): 0 = Sunday ... 6 = Saturday.
// Dates by hand: 2026-11-24 is a Tuesday; 2026-11-25 Wednesday; 2026-11-28 Saturday;
// 2026-01-01 and 2026-12-31 are Thursdays; 2025-12-31 is a Wednesday; 2027-01-05 is a Tuesday; 2027-01-02 is a Saturday.
const MON_TO_FRI = [false, true, true, true, true, true, false];

function rules(partial: Partial<CalendarRules> = {}): CalendarRules {
  return {
    weekly: new Map([['SV1', { weekdays: MON_TO_FRI, startDate: '2026-01-01', endDate: '2026-12-31' }]]),
    added: new Map(),
    removed: new Map(),
    ...partial,
  };
}

describe('timetable calendar', () => {
  it('bus-reach Req 2.7, 2.11: a weekday inside and outside the dates of `calendar.txt`', () => {
    const r = rules();
    expect(isServiceActive(r, 'SV1', '2026-11-24')).toBe(true); // Tuesday inside
    expect(isServiceActive(r, 'SV1', '2026-11-28')).toBe(false); // Saturday inside
    expect(isServiceActive(r, 'SV1', '2026-01-01')).toBe(true); // Thursday, first date
    expect(isServiceActive(r, 'SV1', '2026-12-31')).toBe(true); // Thursday, last date
    expect(isServiceActive(r, 'SV1', '2025-12-31')).toBe(false); // Wednesday, day before start
    expect(isServiceActive(r, 'SV1', '2027-01-05')).toBe(false); // Tuesday, after end
  });

  it('bus-reach Req 2.7, 2.11: a day removed by `calendar_dates.txt` is not active and a day added by it is', () => {
    const r = rules({
      removed: new Map([['SV1', new Set(['2026-11-24'])]]),
      added: new Map([['SV1', new Set(['2026-11-28', '2027-01-02'])]]),
    });
    expect(isServiceActive(r, 'SV1', '2026-11-24')).toBe(false); // Tuesday removed
    expect(isServiceActive(r, 'SV1', '2026-11-25')).toBe(true); // Wednesday untouched
    expect(isServiceActive(r, 'SV1', '2026-11-28')).toBe(true); // Saturday added
    expect(isServiceActive(r, 'SV1', '2027-01-02')).toBe(true); // Saturday added, outside the dates
    expect(isServiceActive(r, 'SV1', '2026-12-05')).toBe(false); // Saturday, not added
  });

  it('bus-reach Req 2.7, 2.11: a Timetable with only `calendar.txt` and one with only `calendar_dates.txt`', () => {
    const onlyCalendar = rules();
    expect(isServiceActive(onlyCalendar, 'SV1', '2026-11-25')).toBe(true);
    expect(isServiceActive(onlyCalendar, 'SV1', '2026-11-29')).toBe(false); // Sunday

    const onlyDates: CalendarRules = {
      weekly: new Map(),
      added: new Map([['SV1', new Set(['2026-11-24'])]]),
      removed: new Map(),
    };
    expect(isServiceActive(onlyDates, 'SV1', '2026-11-24')).toBe(true);
    expect(isServiceActive(onlyDates, 'SV1', '2026-11-25')).toBe(false);
    expect(isServiceActive(onlyDates, 'SV9', '2026-11-24')).toBe(false); // service not named anywhere

    const onlyRemovals: CalendarRules = {
      weekly: new Map(),
      added: new Map(),
      removed: new Map([['SV1', new Set(['2026-11-24'])]]),
    };
    expect(isServiceActive(onlyRemovals, 'SV1', '2026-11-24')).toBe(false);
  });

  it('bus-reach Req 2.4, 2.5, 2.6, 2.8: `isCalendarDayActive` is true for 2026-11-24 and false for 2026-11-25 for a calendar that runs on the first only, and no other day is chosen', () => {
    const timetable = makeTimetable({
      calendar: {
        // Every weekday on, but the dates span the first day only.
        weekly: new Map([['SV1', { weekdays: [true, true, true, true, true, true, true], startDate: '2026-11-24', endDate: '2026-11-24' }]]),
        added: new Map(),
        removed: new Map(),
      },
    });
    expect(isCalendarDayActive(timetable, '2026-11-24')).toBe(true);
    expect(isCalendarDayActive(timetable, '2026-11-25')).toBe(false);
  });
});

// Which services run on a day, from calendar.txt (weekly rules) and calendar_dates.txt (added and removed days).
// Pure: no file access. Days are YYYY-MM-DD text; the weekday is computed in UTC (0 = Sunday ... 6 = Saturday).

export interface CalendarRules {
  weekly: Map<string, { weekdays: boolean[]; startDate: string; endDate: string }>;
  added: Map<string, Set<string>>;
  removed: Map<string, Set<string>>;
}

// Minimal shape of the Timetable this file needs. src/timetable/read-timetable.ts (task 5.2) is not written yet;
// its Timetable has these fields, so it satisfies this type.
export interface CalendarTimetable {
  trips: Map<string, { serviceId: string }>;
  calendar: CalendarRules;
}

function weekdayOf(day: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (match === null) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay();
}

// Removed days win; then added days; then the weekly rule inside its dates (inclusive).
export function isServiceActive(rules: CalendarRules, serviceId: string, day: string): boolean {
  if (rules.removed.get(serviceId)?.has(day)) return false;
  if (rules.added.get(serviceId)?.has(day)) return true;
  const weekly = rules.weekly.get(serviceId);
  if (weekly === undefined) return false;
  if (day < weekly.startDate || day > weekly.endDate) return false;
  const weekday = weekdayOf(day);
  return weekday !== null && weekly.weekdays[weekday] === true;
}

// True when at least one trip's service is active on the day.
export function isCalendarDayActive(timetable: CalendarTimetable, day: string): boolean {
  for (const trip of timetable.trips.values()) {
    if (isServiceActive(timetable.calendar, trip.serviceId, day)) return true;
  }
  return false;
}

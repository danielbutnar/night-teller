import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseTripsSettings } from '../src/timetable/settings.js';

const FILE = 'data/trips-settings.json';

function text(serviceDay: unknown, startTime: unknown, reachKm: unknown): string {
  return JSON.stringify({ serviceDay, startTime, reachKm });
}

describe('trips settings', () => {
  it('bus-reach Req 2.2, 2.9: the Settings_File of the repository holds the Service_Day 2026-11-24, the Start_Time 10:00 and the Reach 10', () => {
    const settings = parseTripsSettings(readFileSync(FILE, 'utf8'));
    expect(settings.serviceDay).toBe('2026-11-24');
    expect(settings.startTime).toBe('10:00');
    expect(settings.reachKm).toBe(10);
  });

  const faults: Array<[string, string | undefined]> = [
    ['missing', undefined],
    ['not valid JSON', '{ not json'],
    ['a day 24/11/2026', text('24/11/2026', '10:00', 10)],
    ['a time 10.00', text('2026-11-24', '10.00', 10)],
    ['a Reach of 0', text('2026-11-24', '10:00', 0)],
    ['a Reach below 0', text('2026-11-24', '10:00', -5)],
    ['a Reach that is text', text('2026-11-24', '10:00', 'ten')],
  ];

  it('bus-reach Req 2.3, 2.10: each fault (missing, not valid JSON, a day `24/11/2026`, a time `10.00`, a Reach of 0, below 0 and text) throws a message that names `data/trips-settings.json`', () => {
    for (const [label, input] of faults) {
      let message: string | undefined;
      try {
        parseTripsSettings(input);
      } catch (e) {
        message = (e as Error).message;
      }
      expect(message, `fault: ${label}`).toBeDefined();
      expect(message, `fault: ${label}`).toContain(FILE);
    }
  });

  it('bus-reach Req 2.1: the parsed settings hold only the three values and the Start_Time is read as seconds since midnight', () => {
    const settings = parseTripsSettings(text('2026-12-01', '07:45', 3.5));
    expect(Object.keys(settings).sort()).toEqual(['reachKm', 'serviceDay', 'startSeconds', 'startTime']);
    expect(settings.serviceDay).toBe('2026-12-01');
    expect(settings.startTime).toBe('07:45');
    expect(settings.reachKm).toBe(3.5);
    expect(settings.startSeconds).toBe(7 * 3600 + 45 * 60);
  });
});

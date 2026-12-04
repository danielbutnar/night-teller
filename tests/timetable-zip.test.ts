import { describe, expect, it } from 'vitest';
import { readZipEntries } from '../src/timetable/zip.js';
import { makeTimetable, writeGtfsEntries, writeZip } from './timetable-writer.js';

describe('bus-reach zip reader', () => {
  it("bus-reach Req 1.7, 1.9: a zip of stored entries and a zip of deflated entries each give back every entry's name and bytes", () => {
    const entries = writeGtfsEntries(makeTimetable({ feedVersion: 'made-up-1' }));
    entries.set('empty.txt', new Uint8Array(0));
    for (const method of ['stored', 'deflate'] as const) {
      const back = readZipEntries(writeZip(entries, { method }));
      expect([...back.keys()].sort()).toEqual([...entries.keys()].sort());
      for (const [name, bytes] of entries) {
        expect(Buffer.from(back.get(name)!).equals(Buffer.from(bytes))).toBe(true);
      }
    }
  });

  it('bus-reach Req 1.7: a zip holding one entry of another compression method throws a message naming the entry', () => {
    const entries = writeGtfsEntries(makeTimetable());
    const zip = writeZip(entries, { method: 'stored', methodByName: new Map([['stop_times.txt', 12]]) });
    expect(() => readZipEntries(zip)).toThrow(/stop_times\.txt/);
  });
});

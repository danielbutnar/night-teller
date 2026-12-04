import { describe, expect, it } from 'vitest';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BASE_URL as CLOSINGS_BASE_URL,
  FIELDS as CLOSINGS_FIELDS,
  DATA_FILE as CLOSINGS_FILE,
  NOTE_FILE as CLOSINGS_NOTE_FILE,
  buildUrl as buildClosingsUrl,
  fetchAll as fetchAllClosings,
  parseAnswer as parseClosingsAnswer,
  saveCopy as saveClosings,
} from '../scripts/fetch-closings.mjs';
const fixture = JSON.parse(
  await readFile(new URL('./fixtures/register-closings-answer.json', import.meta.url), 'utf8'),
);
// A stand-in for fetch that serves pages cut from `rows`. No network.
function fakeRegister(rows: unknown[], total = rows.length, pageSize = rows.length) {
  const asked: string[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const fn = async (url: string) => {
    asked.push(url);
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await Promise.resolve();
    const offset = Number(new URL(url).searchParams.get('offset'));
    inFlight--;
    return {
      ok: true,
      status: 200,
      json: async () => ({ meta: { total }, data: rows.slice(offset, offset + pageSize) }),
    };
  };
  return { fn, asked, maxInFlight: () => maxInFlight };
}
describe('fetch-closings, branch events of the history', () => {
  it('asks the history address, for Nevada, with no key', () => {
    const url = new URL(buildClosingsUrl(0));
    expect(`${url.origin}${url.pathname}`).toBe(CLOSINGS_BASE_URL);
    expect(CLOSINGS_BASE_URL).toBe('https://api.fdic.gov/banks/history');
    expect(url.searchParams.get('filters')).toContain('"NV"');
    expect(url.searchParams.get('fields')).toBe(CLOSINGS_FIELDS.join(','));
    expect(url.searchParams.has('api_key')).toBe(false);
  });
  it('keeps the asked-for fields of each row, with null where the register has none', () => {
    const { total, records } = parseClosingsAnswer(fixture);
    expect(total).toBe(3);
    expect(Object.keys(records[0])).toEqual(CLOSINGS_FIELDS);
    expect(records[0].CERT).toBe(90001);
    expect(records[0].OFF_PADDR).toBe('1 Example Street');
    expect(records[0].OFF_PZIP5).toBe('89169');
    expect(records[0].PROCDATE).toBe('2020-03-13T00:00:00');
    expect(records[0].OFF_LATITUDE).toBe(36.1);
    expect(records[0].OFF_LONGITUDE).toBe(-115.2);
    expect(records[1].OFF_LATITUDE).toBeNull();
    expect(records[1].OFF_LONGITUDE).toBeNull();
    expect(records[0]).not.toHaveProperty('ID');
    expect(records[1].FRM_OFF_PZIP5).toBe('89015');
    expect(records[1].OFF_PADDR).toBeNull();
    expect(records[2].OFF_PADDR).toBeNull();
  });
  it('rejects an answer of another shape', () => {
    expect(() => parseClosingsAnswer({ error: 'x' })).toThrow(/shape/);
    expect(() => parseClosingsAnswer({ meta: { total: 1 }, data: [null] })).toThrow(/row/);
  });
  it('asks again with a new offset until it has all, one request at a time', async () => {
    const reg = fakeRegister(fixture.data, 3, 2);
    const { records, urls } = await fetchAllClosings(reg.fn);
    expect(records.map((r: { CERT: number }) => r.CERT)).toEqual([90001, 90002, 90003]);
    expect(urls).toHaveLength(2);
    expect(reg.asked.map((u) => new URL(u).searchParams.get('offset'))).toEqual(['0', '2']);
    expect(reg.maxInFlight()).toBe(1);
  });
  it('stops at the first refusal and asks nothing else', async () => {
    const asked: string[] = [];
    const fn = async (url: string) => {
      asked.push(url);
      return { ok: false, status: 429, statusText: 'Too Many Requests' };
    };
    await expect(fetchAllClosings(fn)).rejects.toThrow(/429/);
    expect(asked).toHaveLength(1);
  });
  it('stops if the register sends an empty page before the total', async () => {
    const reg = fakeRegister(fixture.data.slice(0, 1), 3);
    await expect(fetchAllClosings(reg.fn)).rejects.toThrow(/empty page/);
  });
  it('saves the records and a note with address, time, requests and count', async () => {
    const result = await fetchAllClosings(fakeRegister(fixture.data).fn);
    const dir = await mkdtemp(join(tmpdir(), 'closings-'));
    await saveClosings(dir, result, new Date('2026-12-03T09:11:00Z'));
    const saved = JSON.parse(await readFile(join(dir, CLOSINGS_FILE), 'utf8'));
    const note = JSON.parse(await readFile(join(dir, CLOSINGS_NOTE_FILE), 'utf8'));
    expect(saved).toHaveLength(3);
    expect(note.addressAsked).toBe(buildClosingsUrl(0));
    expect(note.requestedAt).toBe('2026-12-03T09:11:00.000Z');
    expect(note.recordsReceived).toBe(3);
    expect(note.requestsMade).toBe(1);
  });
});

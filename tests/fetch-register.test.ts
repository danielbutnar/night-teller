import { describe, expect, it } from 'vitest';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BASE_URL,
  DATA_FILE,
  NOTE_FILE,
  buildUrl,
  fetchAll,
  parseAnswer,
  saveCopy,
} from '../scripts/fetch-register.mjs';

const fixture = JSON.parse(
  await readFile(new URL('./fixtures/register-answer.json', import.meta.url), 'utf8'),
);

// A stand-in for fetch that serves pages cut from `rows`, with `total` as the register's count.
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

describe('fetch-register', () => {
  it('asks the register at the stated address for the five fields, active only', () => {
    const url = new URL(buildUrl(0));
    expect(`${url.origin}${url.pathname}`).toBe(BASE_URL);
    expect(url.searchParams.get('fields')).toBe('NAME,CERT,WEBADDR,CITY,STALP');
    expect(url.searchParams.get('filters')).toBe('ACTIVE:1');
  });

  it('keeps only the five fields, with null where the register has none', () => {
    const { total, records } = parseAnswer(fixture);
    expect(total).toBe(3);
    expect(records[0]).toEqual({
      NAME: 'Example Bank One',
      CERT: 90001,
      WEBADDR: 'www.example-one.test',
      CITY: 'Las Vegas',
      STALP: 'NV',
    });
    expect(records[1].WEBADDR).toBeNull();
  });

  it('rejects an answer of another shape', () => {
    expect(() => parseAnswer({ error: 'x' })).toThrow(/shape/);
  });

  it('asks again with a new offset until it has all, one request at a time', async () => {
    const reg = fakeRegister(fixture.data, 3, 2);
    const { records, urls } = await fetchAll(reg.fn);
    expect(records.map((r) => r.CERT)).toEqual([90001, 90002, 90003]);
    expect(urls).toHaveLength(2);
    expect(reg.asked.map((u) => new URL(u).searchParams.get('offset'))).toEqual(['0', '2']);
    expect(reg.maxInFlight()).toBe(1);
  });

  it('stops at the first refusal and asks nothing else', async () => {
    const asked: string[] = [];
    const fn = async (url: string) => {
      asked.push(url);
      return { ok: false, status: 403, statusText: 'Forbidden' };
    };
    await expect(fetchAll(fn)).rejects.toThrow(/403/);
    expect(asked).toHaveLength(1);
  });

  it('stops if the register sends an empty page before the total', async () => {
    const reg = fakeRegister(fixture.data.slice(0, 1), 3);
    await expect(fetchAll(reg.fn)).rejects.toThrow(/empty page/);
  });

  it('fails when a field asked for is empty in every row of the whole download, across pages', async () => {
    const rows = fixture.data.map((r: { data: Record<string, unknown> }) => ({
      data: { ...r.data, STALP: undefined },
    }));
    const reg = fakeRegister(rows, rows.length, 2);
    await expect(fetchAll(reg.fn)).rejects.toThrow(/STALP/);
  });

  it('does not fail when a field is empty in some rows only', async () => {
    const reg = fakeRegister(fixture.data);
    const { records } = await fetchAll(reg.fn);
    expect(records.some((r) => r.WEBADDR === null)).toBe(true);
  });

  it('saves the institutions and a note with address, time and count', async () => {
    const result = await fetchAll(fakeRegister(fixture.data).fn);
    const dir = await mkdtemp(join(tmpdir(), 'register-'));
    const when = new Date('2026-11-20T10:07:00Z');
    await saveCopy(dir, result, when);
    const saved = JSON.parse(await readFile(join(dir, DATA_FILE), 'utf8'));
    const note = JSON.parse(await readFile(join(dir, NOTE_FILE), 'utf8'));
    expect(saved).toHaveLength(3);
    expect(note.addressAsked).toBe(buildUrl(0));
    expect(note.requestedAt).toBe('2026-11-20T10:07:00.000Z');
    expect(note.institutionsReceived).toBe(3);
  });
});

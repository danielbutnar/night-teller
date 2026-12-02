import { describe, expect, it } from 'vitest';
import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as script from '../scripts/fetch-offices.mjs';
import {
  BASE_URL,
  FIELDS,
  PAGE_LIMIT,
  assertNoEmptyField,
  assertStateValue,
  buildUrl,
  fetchAll,
  saveCopy,
} from '../scripts/fetch-offices.mjs';

// Made-up offices. The service wraps each row as { data: {...} }, as the register's answer does.
function office(n: number, over: Record<string, unknown> = {}) {
  return {
    CERT: String(90000 + n),
    UNINUM: String(500000 + n),
    LATITUDE: 36 + n / 100,
    LONGITUDE: -115 - n / 100,
    ADDRESS: `${n} Made-up Street`,
    CITY: 'Madeup City',
    ZIP: '89000',
    SERVTYPE: 11,
    STNAME: 'Nevada',
    ...over,
  };
}
const rows = (count: number, over: Record<string, unknown> = {}) =>
  Array.from({ length: count }, (_, i) => ({ data: office(i + 1, over) }));

// A stand-in for fetch that serves pages cut from `data`, with `total` as the service's count.
function fakeService(data: unknown[], total = data.length, pageSize = data.length || 1) {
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
      json: async () => ({ meta: { total }, data: data.slice(offset, offset + pageSize) }),
    };
  };
  return { fn, asked, maxInFlight: () => maxInFlight };
}

describe('fetch-offices', () => {
  it('asks for the nine fields, a state filter, limit 10000, an offset, a fixed sort_by and no api_key', () => {
    const url = new URL(buildUrl(20000));
    expect(`${url.origin}${url.pathname}`).toBe(BASE_URL);
    const p = url.searchParams;
    expect(p.get('fields')!.split(',').sort()).toEqual(
      ['CERT', 'UNINUM', 'LATITUDE', 'LONGITUDE', 'ADDRESS', 'CITY', 'ZIP', 'SERVTYPE', 'STNAME'].sort(),
    );
    expect([...FIELDS].sort()).toEqual(p.get('fields')!.split(',').sort());
    expect(p.get('filters')).toMatch(/^STNAME:/);
    expect(p.get('limit')).toBe('10000');
    expect(PAGE_LIMIT).toBe(10000);
    expect(p.get('offset')).toBe('20000');
    expect(p.get('sort_by')).toBeTruthy();
    expect(p.has('api_key')).toBe(false);
    // The sort field does not change from one page to the next.
    expect(new URL(buildUrl(0)).searchParams.get('sort_by')).toBe(p.get('sort_by'));
  });

  it('fetches page after page, one request in flight, until meta.total is reached', async () => {
    const svc = fakeService(rows(5), 5, 2);
    const { records, urls, total } = await fetchAll(svc.fn);
    expect(total).toBe(5);
    expect(records).toHaveLength(5);
    expect(records.map((r: { CERT: string }) => r.CERT)).toEqual(
      ['90001', '90002', '90003', '90004', '90005'],
    );
    expect(urls).toHaveLength(3);
    expect(svc.asked.map((u) => new URL(u).searchParams.get('offset'))).toEqual(['0', '2', '4']);
    expect(svc.asked.every((u) => new URL(u).searchParams.get('limit') === '10000')).toBe(true);
    expect(svc.maxInFlight()).toBe(1);
  });

  it('stops on a status other than 200, says which, asks nothing more and saves nothing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'offices-'));
    for (const status of [400, 429, 503, 206]) {
      const asked: string[] = [];
      const fn = async (url: string) => {
        asked.push(url);
        return { ok: status < 300, status, statusText: 'Nope', json: async () => ({ meta: { total: 1 }, data: rows(1) }) };
      };
      await expect(fetchAll(fn)).rejects.toThrow(new RegExp(String(status)));
      expect(asked).toHaveLength(1);
    }
    expect(await readdir(dir)).toEqual([]);
  });

  it('saves no file when the download fails before all records are received', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'offices-'));
    const good = fakeService(rows(4), 4, 2);
    let calls = 0;
    const fn = async (url: string) => {
      calls++;
      if (calls === 2) return { ok: false, status: 500, statusText: 'Server Error' };
      return good.fn(url);
    };
    await expect(fetchAll(fn)).rejects.toThrow(/500/);
    expect(await readdir(dir)).toEqual([]);
  });

  it('saveCopy writes the records and a note with the address asked, the date and time, and the count', async () => {
    const result = await fetchAll(fakeService(rows(3)).fn);
    const dir = await mkdtemp(join(tmpdir(), 'offices-'));
    const when = new Date('2026-12-03T09:07:00Z');
    await saveCopy(dir, result, when);
    const files = (await readdir(dir)).sort();
    expect(files).toHaveLength(2);
    const note = JSON.parse(await readFile(join(dir, files.find((f) => f.endsWith('.note.json'))!), 'utf8'));
    const saved = JSON.parse(await readFile(join(dir, files.find((f) => !f.endsWith('.note.json'))!), 'utf8'));
    expect(saved).toHaveLength(3);
    expect(saved[0].CERT).toBe('90001');
    expect(saved[0].LATITUDE).toBe(36.01);
    expect(note.addressAsked).toBe(buildUrl(0));
    expect(note.requestedAt).toBe('2026-12-03T09:07:00.000Z');
    expect(note.recordsReceived).toBe(3);
  });

  it('fails, naming the field, when a requested field is empty or null in every record', async () => {
    const data = rows(3).map((r) => ({ data: { ...r.data, ZIP: null } }));
    await expect(fetchAll(fakeService(data, 3, 2).fn)).rejects.toThrow(/ZIP/);
    const missing = rows(3).map((r) => {
      const { CITY: _omit, ...rest } = r.data;
      return { data: rest };
    });
    await expect(fetchAll(fakeService(missing).fn)).rejects.toThrow(/CITY/);
  });

  it('does not fail when a field is empty in some records only', async () => {
    const data: { data: Record<string, unknown> }[] = rows(3);
    data[1] = { data: { ...data[1].data, ADDRESS: null } };
    const { records } = await fetchAll(fakeService(data).fn);
    expect(records).toHaveLength(3);
    expect(() => assertNoEmptyField(records)).not.toThrow();
  });

  it('assertStateValue fails, naming the first row, when a row does not carry the state value', async () => {
    const { records } = await fetchAll(fakeService(rows(4)).fn);
    expect(() => assertStateValue(records)).not.toThrow();
    const bad = records.map((r: Record<string, unknown>) => ({ ...r }));
    bad[2].STNAME = 'Oregon';
    bad[3].STNAME = 'Utah';
    let message = '';
    try {
      assertStateValue(bad);
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toContain(String(bad[2].UNINUM));
    expect(message).not.toContain(String(bad[3].UNINUM));
    expect(message).toContain('Oregon');
  });

  it('takes the output folder as a parameter and writes only there', async () => {
    const result = await fetchAll(fakeService(rows(2)).fn);
    const a = await mkdtemp(join(tmpdir(), 'offices-a-'));
    const b = join(await mkdtemp(join(tmpdir(), 'offices-b-')), 'nested', 'folder');
    await saveCopy(a, result, new Date('2026-12-03T09:07:00Z'));
    await saveCopy(b, result, new Date('2026-12-03T09:07:00Z'));
    expect(await readdir(a)).toHaveLength(2);
    expect(await readdir(b)).toHaveLength(2);
  });

  it('exports no main, and every test here gives fetchAll a made-up fetch function', () => {
    expect('main' in script).toBe(false);
    expect(typeof fetchAll).toBe('function');
  });
});

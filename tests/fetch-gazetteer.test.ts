import { describe, expect, it } from 'vitest';
import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import {
  DATA_FILE,
  NOTE_FILE,
  SOURCE_URL,
  fetchAll,
  main,
  saveCopy,
  unzipSingleFile,
} from '../scripts/fetch-gazetteer.mjs';

// Feature: postcode-answer, Requirements 12.2-12.16.
// Every zip is built here, in memory, with Node's own zlib. No package, no network,
// nothing under data/cache/. Every save goes to a temporary folder.

const TEST_URL = 'https://example.test/made-up/gazetteer.zip';
const UNSET_URL = 'ADDRESS_TBD_FROM_CENSUS_PAGE';

interface ZipFile {
  name: string;
  content: Buffer;
  method?: number; // 0 stored, 8 deflate (default), anything else is written as given
  encrypted?: boolean;
}

// Writes a zip: local headers, central directory, end record. `zip64` adds a ZIP64
// end-of-central-directory locator before the end record.
function buildZip(files: ZipFile[], options: { zip64?: boolean } = {}): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const method = f.method ?? 8;
    const stored = method === 0 ? f.content : deflateRawSync(f.content);
    const name = Buffer.from(f.name, 'utf8');
    const flags = f.encrypted ? 1 : 0;
    const crc = crc32(f.content);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(stored.length, 18);
    local.writeUInt32LE(f.content.length, 22);
    local.writeUInt16LE(name.length, 26);
    const localBlock = Buffer.concat([local, name, stored]);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(stored.length, 20);
    central.writeUInt32LE(f.content.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(Buffer.concat([central, name]));
    locals.push(localBlock);
    offset += localBlock.length;
  }
  const centralDir = Buffer.concat(centrals);
  const parts = [...locals, centralDir];
  if (options.zip64) {
    const locator = Buffer.alloc(20);
    locator.writeUInt32LE(0x07064b50, 0);
    parts.push(locator);
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDir.length, 12);
  end.writeUInt32LE(offset, 16);
  parts.push(end);
  return Buffer.concat(parts);
}

// A made-up gazetteer text: a header line and three rows, pipe-delimited, with CRLF line
// ends and a non-ASCII letter so that "unchanged" means byte for byte.
const MADE_UP_TEXT = Buffer.from(
  ['COL_A|COL_B|COL_C', '00001|1.5|-2.5', '00002|3.5|-4.5', '00003|5.5|-6.5', ''].join('\r\n') + 'é\n',
  'utf8',
);
const MADE_UP_NAME = 'made-up-gazetteer.txt';

function zipOf(method: number): Buffer {
  return buildZip([{ name: MADE_UP_NAME, content: MADE_UP_TEXT, method }]);
}

// A stand-in for fetch that serves `body` for the one zip, and counts requests in flight.
function fakeCensus(body: Buffer) {
  const asked: string[] = [];
  let inFlight = 0;
  let maxInFlight = 0;
  const fn = async (url: string) => {
    asked.push(url);
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await Promise.resolve();
    inFlight--;
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength),
    } as Response;
  };
  return { fn, asked, maxInFlight: () => maxInFlight };
}

async function tempDir() {
  return mkdtemp(join(tmpdir(), 'gazetteer-'));
}

describe('fetch-gazetteer: unzipSingleFile', () => {
  it('takes the one text file out unchanged from a deflated entry', () => {
    const out = unzipSingleFile(zipOf(8));
    expect(out.name).toBe(MADE_UP_NAME);
    expect(Buffer.from(out.bytes).equals(MADE_UP_TEXT)).toBe(true);
  });

  it('takes the one text file out unchanged from a stored entry', () => {
    const out = unzipSingleFile(zipOf(0));
    expect(out.name).toBe(MADE_UP_NAME);
    expect(Buffer.from(out.bytes).equals(MADE_UP_TEXT)).toBe(true);
  });

  it('fails on a zip with more than one file and says so', () => {
    const zip = buildZip([
      { name: 'one.txt', content: Buffer.from('a|b\n1|2\n') },
      { name: 'two.txt', content: Buffer.from('c|d\n3|4\n') },
    ]);
    expect(() => unzipSingleFile(zip)).toThrow(/more than one file/i);
  });

  it('fails on a compression method other than deflate or stored and says so', () => {
    const zip = buildZip([{ name: 'one.txt', content: Buffer.from('a|b\n'), method: 12 }]);
    expect(() => unzipSingleFile(zip)).toThrow(/compression method/i);
  });

  it('fails on an encrypted file and says so', () => {
    const zip = buildZip([{ name: 'one.txt', content: Buffer.from('a|b\n'), encrypted: true }]);
    expect(() => unzipSingleFile(zip)).toThrow(/encrypted/i);
  });

  it('reads a valid one-file stored zip whose payload holds the ZIP64 end-record signature bytes', () => {
    const content = Buffer.concat([Buffer.from('a|b\n1|'), Buffer.from([0x50, 0x4b, 0x06, 0x06]), Buffer.from('|2\n')]);
    const zip = buildZip([{ name: 'one.txt', content, method: 0 }]);
    const out = unzipSingleFile(zip);
    expect(out.name).toBe('one.txt');
    expect(Buffer.from(out.bytes).equals(content)).toBe(true);
  });

  it('reads and saves that zip through main', async () => {
    const content = Buffer.concat([Buffer.from('a|b\n1|'), Buffer.from([0x50, 0x4b, 0x06, 0x06]), Buffer.from('|2\n')]);
    const zip = buildZip([{ name: 'one.txt', content, method: 0 }]);
    const dir = await tempDir();
    await main({ sourceUrl: TEST_URL, fetchFn: fakeCensus(zip).fn, dir, now: new Date('2026-12-03T10:07:00Z') });
    expect((await readFile(join(dir, DATA_FILE))).equals(content)).toBe(true);
  });

  it('fails on a ZIP64 record and says so', () => {
    const zip = buildZip([{ name: 'one.txt', content: Buffer.from('a|b\n') }], { zip64: true });
    expect(() => unzipSingleFile(zip)).toThrow(/zip64/i);
  });
});

describe('fetch-gazetteer: failures save nothing', () => {
  const cases: Array<[string, () => Buffer, RegExp]> = [
    [
      'more than one file',
      () =>
        buildZip([
          { name: 'one.txt', content: Buffer.from('a\n') },
          { name: 'two.txt', content: Buffer.from('b\n') },
        ]),
      /more than one file/i,
    ],
    [
      'an unsupported method',
      () => buildZip([{ name: 'one.txt', content: Buffer.from('a\n'), method: 12 }]),
      /compression method/i,
    ],
    [
      'an encrypted file',
      () => buildZip([{ name: 'one.txt', content: Buffer.from('a\n'), encrypted: true }]),
      /encrypted/i,
    ],
    [
      'a ZIP64 record',
      () => buildZip([{ name: 'one.txt', content: Buffer.from('a\n') }], { zip64: true }),
      /zip64/i,
    ],
  ];
  for (const [label, make, pattern] of cases) {
    it(`${label}: main stops, says which, and the output folder stays empty`, async () => {
      const dir = await tempDir();
      const census = fakeCensus(make());
      await expect(main({ sourceUrl: TEST_URL, fetchFn: census.fn, dir })).rejects.toThrow(pattern);
      expect(await readdir(dir)).toEqual([]);
    });
  }
});

describe('fetch-gazetteer: the download', () => {
  it('has one request in flight at a time and asks the given address once', async () => {
    const census = fakeCensus(zipOf(8));
    const result = await fetchAll(census.fn, TEST_URL);
    expect(census.asked).toEqual([TEST_URL]);
    expect(census.maxInFlight()).toBe(1);
    expect(result.name).toBe(MADE_UP_NAME);
    expect(result.urls).toEqual([TEST_URL]);
    expect(Buffer.from(result.text, 'utf8').equals(MADE_UP_TEXT)).toBe(true);
  });

  it('stops at a refusal, says why, asks nothing more and saves nothing', async () => {
    const dir = await tempDir();
    const asked: string[] = [];
    const fn = async (url: string) => {
      asked.push(url);
      return { ok: false, status: 403, statusText: 'Forbidden' } as Response;
    };
    await expect(main({ sourceUrl: TEST_URL, fetchFn: fn, dir })).rejects.toThrow(/403/);
    expect(asked).toHaveLength(1);
    expect(await readdir(dir)).toEqual([]);
  });

  it('stops at an error, says why, asks nothing more and saves nothing', async () => {
    const dir = await tempDir();
    const asked: string[] = [];
    const fn = async (url: string) => {
      asked.push(url);
      throw new Error('connection reset (made up)');
    };
    await expect(main({ sourceUrl: TEST_URL, fetchFn: fn, dir })).rejects.toThrow(/connection reset/);
    expect(asked).toHaveLength(1);
    expect(await readdir(dir)).toEqual([]);
  });

  it('saves nothing when the body stops before the whole file is received', async () => {
    const dir = await tempDir();
    const fn = async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      arrayBuffer: async (): Promise<ArrayBuffer> => {
        throw new Error('stream ended early (made up)');
      },
    } as Response);
    await expect(main({ sourceUrl: TEST_URL, fetchFn: fn, dir })).rejects.toThrow(/ended early/);
    expect(await readdir(dir)).toEqual([]);
  });

  it('saves nothing when the zip arrives cut short', async () => {
    const dir = await tempDir();
    const whole = zipOf(8);
    const census = fakeCensus(whole.subarray(0, whole.length - 30));
    await expect(main({ sourceUrl: TEST_URL, fetchFn: census.fn, dir })).rejects.toThrow();
    expect(await readdir(dir)).toEqual([]);
  });
});

describe('fetch-gazetteer: saveCopy and main write only where they are told', () => {
  it('saveCopy writes the text file unchanged and a note with the five facts', async () => {
    const result = await fetchAll(fakeCensus(zipOf(8)).fn, TEST_URL);
    const dir = await tempDir();
    const when = new Date('2026-12-03T10:07:00Z');
    await saveCopy(dir, result, when);
    const saved = await readFile(join(dir, DATA_FILE));
    const note = JSON.parse(await readFile(join(dir, NOTE_FILE), 'utf8'));
    expect(saved.equals(MADE_UP_TEXT)).toBe(true);
    expect(note.addressAsked).toBe(TEST_URL);
    expect(note.zipAddress).toBe(TEST_URL);
    expect(note.fileInsideZip).toBe(MADE_UP_NAME);
    expect(note.requestedAt).toBe('2026-12-03T10:07:00.000Z');
    // The text has a header line and three data rows; the header is not a row.
    expect(note.rowsReceived).toBe(3);
  });

  it('main saves to the folder passed in, and nowhere else', async () => {
    const dir = await tempDir();
    const census = fakeCensus(zipOf(0));
    await main({ sourceUrl: TEST_URL, fetchFn: census.fn, dir, now: new Date('2026-12-03T10:07:00Z') });
    expect((await readdir(dir)).sort()).toEqual([DATA_FILE, NOTE_FILE].sort());
    expect((await readFile(join(dir, DATA_FILE))).equals(MADE_UP_TEXT)).toBe(true);
  });

  it('the default file names are the ones of Requirement 12.7', () => {
    expect(DATA_FILE).toBe('census-gazetteer.txt');
    expect(NOTE_FILE).toBe('census-gazetteer.note.json');
  });
});

describe('fetch-gazetteer: no source address', () => {
  it('while no source address is set, main stops, says the address is not set, and asks nothing', async () => {
    const dir = await tempDir();
    const asked: string[] = [];
    const fn = async (url: string) => {
      asked.push(url);
      return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) } as Response;
    };
    await expect(main({ sourceUrl: UNSET_URL, fetchFn: fn, dir })).rejects.toThrow(/not set/i);
    expect(asked).toEqual([]);
    expect(await readdir(dir)).toEqual([]);
  });
});

describe('fetch-gazetteer: the source address', () => {
  it('SOURCE_URL is the address Daniel read on 2 December 2026, https, on www2.census.gov', () => {
    expect(SOURCE_URL).toBe(
      'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2026_Gazetteer/2026_Gaz_zcta_national.zip',
    );
    const url = new URL(SOURCE_URL);
    expect(url.protocol).toBe('https:');
    expect(url.host).toBe('www2.census.gov');
  });

  it('main no longer stops for a missing address: it asks SOURCE_URL once', async () => {
    const dir = await tempDir();
    const census = fakeCensus(zipOf(8));
    await main({ fetchFn: census.fn, dir, now: new Date('2026-12-03T10:07:00Z') });
    expect(census.asked).toEqual([SOURCE_URL]);
  });
});

describe('fetch-gazetteer: imports', () => {
  it('imports no package, only Node modules', async () => {
    const source = await readFile(new URL('../scripts/fetch-gazetteer.mjs', import.meta.url), 'utf8');
    const specifiers = [
      ...source.matchAll(/(?:^|\s)import\s+(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm),
      ...source.matchAll(/import\(\s*['"]([^'"]+)['"]\s*\)/g),
      ...source.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g),
    ].map((m) => m[1]);
    expect(specifiers.length).toBeGreaterThan(0);
    for (const s of specifiers) expect(s.startsWith('node:')).toBe(true);
  });
});

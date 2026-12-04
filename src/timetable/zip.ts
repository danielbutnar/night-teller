import { inflateRawSync } from 'node:zlib';

// Reads a zip's central directory and returns each entry's name and bytes.
// Only method 0 (stored) and method 8 (deflate) are supported; any other method throws naming the entry.
// Takes bytes, never a file path.
export function readZipEntries(zipBytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  const decoder = new TextDecoder('utf-8');

  // End of central directory record: signature 0x06054b50, searched backwards (a comment may follow it).
  let end = -1;
  for (let i = zipBytes.length - 22; i >= Math.max(0, zipBytes.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('zip: end of central directory not found');

  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const entries = new Map<string, Uint8Array>();

  for (let n = 0; n < count; n++) {
    if (at + 46 > zipBytes.length || view.getUint32(at, true) !== 0x02014b50) {
      throw new Error(`zip: central directory entry ${n + 1} is malformed`);
    }
    const method = view.getUint16(at + 10, true);
    const compressedSize = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const localOffset = view.getUint32(at + 42, true);
    const name = decoder.decode(zipBytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extraLength + commentLength;

    if (method !== 0 && method !== 8) {
      throw new Error(`zip: entry ${name} uses compression method ${method}; only stored (0) and deflate (8) are read`);
    }
    if (localOffset + 30 > zipBytes.length || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error(`zip: local header of entry ${name} is malformed`);
    }
    const dataStart = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
    const body = zipBytes.subarray(dataStart, dataStart + compressedSize);
    entries.set(name, method === 0 ? Uint8Array.from(body) : new Uint8Array(inflateRawSync(body)));
  }
  return entries;
}

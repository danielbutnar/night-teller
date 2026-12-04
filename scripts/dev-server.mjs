// Dev_Server of the plain page (spec: plain-screen, task 11.2; Requirements 13.3-13.6, 13.18).
// Node built-in modules only. Listens on 127.0.0.1 only. Serves a fixed whitelist of saved files.
import { createServer as createHttpServer } from 'node:http';
import { readFile as fsReadFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// The whitelist. A request path is decoded, normalised, then compared (letter case ignored, for
// deciding only) with these entries. Anything else is refused without any file call. Only the
// three named files of data/accounts/ are reachable; no other file of that folder is.
export const SERVED = [
  { urlPath: '/', filePath: 'index.html' },
  { urlPath: '/index.html', filePath: 'index.html' },
  { prefix: '/dist/', root: 'dist' },
  { prefix: '/data/cache/', root: 'data/cache' },
  { urlPath: '/data/accounts/accounts.csv', filePath: 'data/accounts/accounts.csv' },
  { urlPath: '/data/accounts/trade-names.csv', filePath: 'data/accounts/trade-names.csv' },
  { urlPath: '/data/accounts/low-cost-rule.txt', filePath: 'data/accounts/low-cost-rule.txt' },
  { urlPath: '/data/derived/trips.json', filePath: 'data/derived/trips.json', raw: true },
  // The street files, the building files and the fonts of the designed screen (designed-screen Requirement 20).
  { prefix: '/data/streets/', root: 'data/streets' },
  { prefix: '/data/buildings/', root: 'data/buildings' },
  { prefix: '/data/fonts/', root: 'data/fonts' },
];

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

// Decodes percent escapes until the text stops changing (so a double-encoded path is seen as it
// would be after the last decoding). Returns null for a malformed escape or a NUL character.
function decodeFully(text) {
  let current = text;
  for (let i = 0; i < 5; i++) {
    let next;
    try {
      next = decodeURIComponent(current);
    } catch {
      return null;
    }
    if (next === current) break;
    current = next;
    if (i === 4) return null; // still changing after five rounds: refuse
  }
  return current.includes('\0') ? null : current;
}

// Returns the absolute path to serve, or null (answered 404, no file call).
export function resolveServedPath(requestUrl, root) {
  if (typeof requestUrl !== 'string') return null;
  const cut = requestUrl.search(/[?#]/);
  const rawPath = cut === -1 ? requestUrl : requestUrl.slice(0, cut);
  const decoded = decodeFully(rawPath);
  if (decoded === null) return null;
  const slashed = decoded.replace(/\\/g, '/');
  if (!slashed.startsWith('/')) return null;

  // Resolve "." and ".." segments; climbing above the top is refused.
  const stack = [];
  for (const segment of slashed.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (stack.length === 0) return null;
      stack.pop();
    } else {
      stack.push(segment);
    }
  }
  if (stack.length > 0 && slashed.endsWith('/')) return null;
  const normalised = '/' + stack.join('/');
  const lowered = normalised.toLowerCase();
  const rootAbs = resolve(root);

  for (const entry of SERVED) {
    if (entry.urlPath !== undefined) {
      // A raw entry matches the request path as sent, before any decoding or normalising.
      if ((entry.raw ? rawPath : lowered) === entry.urlPath) return resolve(rootAbs, entry.filePath);
      continue;
    }
    if (lowered.startsWith(entry.prefix) && lowered.length > entry.prefix.length) {
      const remainder = normalised.slice(entry.prefix.length);
      const full = resolve(rootAbs, entry.root, ...remainder.split('/'));
      const base = resolve(rootAbs, entry.root) + sep;
      if (!full.startsWith(base)) return null;
      return full;
    }
  }
  return null;
}

function notFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end('Not found');
}

// Returns an http.Server already asked to listen on 127.0.0.1 only. port 0 = a free port.
// Every read goes through options.readFile(absolutePath); the default is node:fs/promises readFile.
export function createServer(root, options = {}) {
  const readFile = options.readFile ?? fsReadFile;
  const port = options.port ?? 0;
  const server = createHttpServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method not allowed');
      return;
    }
    const path = resolveServedPath(req.url ?? '', root);
    if (path === null) {
      notFound(res);
      return;
    }
    let bytes;
    try {
      bytes = await readFile(path);
    } catch {
      notFound(res);
      return;
    }
    res.writeHead(200, {
      'Content-Type': CONTENT_TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  });
  server.listen(port, '127.0.0.1');
  return server;
}

// Port 5173 unless PORT is set. Stops with a plain message if the port is taken.
export function main() {
  const port = process.env.PORT ? Number(process.env.PORT) : 5173;
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const server = createServer(root, { port });
  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is already in use. Stop the other program, or set PORT to another number.`);
    } else {
      console.error(`The server could not start: ${err && err.message ? err.message : err}`);
    }
    process.exit(1);
  });
  server.on('listening', () => {
    console.log(`Night Teller page: http://127.0.0.1:${server.address().port}`);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}

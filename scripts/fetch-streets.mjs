// Fetches the streets and parks around each demonstration postcode into data/streets/ (spec: designed-screen, Requirement 18).
// Asks only the Overpass address named in scripts/osm-fetch.mjs, one request for each file, one after the other.
// Only Daniel runs it, after reading that address. Never run by a task. Nothing is fetched while a visitor uses the app.
// On any refusal or error it stops, saves nothing and leaves every earlier file as it was.
// Usage: npm run fetch:streets [-- <postcode>]   (with no postcode, both demonstration postcodes)
// Status: not run.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { postcodesFromArgs, realInputs, runKind } from './osm-fetch.mjs';

export const KIND = 'streets';

export async function main(args = process.argv.slice(2)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const postcodes = postcodesFromArgs(args);
  await runKind(KIND, postcodes, {
    fetchFn: (url, init) => fetch(url, init),
    now: new Date(),
    root,
    loadInputs: (postcode) => realInputs(root, postcode),
    log: (line) => console.log(line),
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`fetch:streets stopped. ${err.message}`);
    process.exit(1);
  });
}

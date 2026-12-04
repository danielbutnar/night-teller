// The Trips_Command (spec: bus-reach, task 13.5; `npm run trips`).
// The only code that opens the Timetable_File. Every path is a parameter of run(paths); the CLI passes the repository's own.
// It reads every input first and writes data/derived/trips.json (paths.trips) last, and writes no other file.
// No network, no download. Status: not run on the real timetable in this repository.
import './ts-specifier-hook.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Static imports run before this body, so the sources of src/ are loaded after the hook is registered.
const { parseTripsSettings } = await import('../src/timetable/settings.ts');
const { readZipEntries } = await import('../src/timetable/zip.ts');
const { readTimetable } = await import('../src/timetable/read-timetable.ts');
const { isCalendarDayActive } = await import('../src/timetable/calendar.ts');
const { findServedPostcodes, tripsForAnswer } = await import('../src/timetable/trips-build.ts');
const { tripMinutesSeconds, firstDepartureSeconds } = await import('../src/timetable/search.ts');
const { writeTripsFileText } = await import('../src/timetable/trips-file.ts');
const { computeAnswer } = await import('../src/answer/answer.ts');
const { parseAccountsTable } = await import('../src/accounts/read-accounts-table.ts');
const { parseTradeNamesTable } = await import('../src/accounts/trade-names-table.ts');
const { parseRegister, parseRegisterNote } = await import('../src/register/read-register.ts');
const { parseOffices, parseOfficesNote } = await import('../src/offices/read-offices.ts');
const { parseGazetteer, parseGazetteerNote } = await import('../src/gazetteer/read-gazetteer.ts');
const { joinAccounts } = await import('../src/join/join.ts');

export class RunFailure extends Error {}

const SETTINGS_NAME = 'data/trips-settings.json';

// Reads one text input; a missing or unreadable file fails the run and names that file.
function readText(path, name) {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    throw new RunFailure(`${name}: cannot be read (${error?.code ?? 'unreadable'})`);
  }
}

// Runs a parser on a file's text; whatever it throws is reported with the file's name.
function parseInput(name, parse, text) {
  try {
    return parse(text);
  } catch (error) {
    const message = String(error?.message ?? error);
    throw new RunFailure(message.includes(name) ? message : `${name}: ${message}`);
  }
}

// Seconds since midnight of the Service_Day as HH:MM:SS (hours may pass 24, as the timetable gives them).
function clock(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

// A Journey as the Trips_File's TripView; every figure comes from the Journey, none is added here.
function tripView(journey, startSeconds) {
  const first = firstDepartureSeconds(journey);
  return {
    legs: journey.legs.map((leg) =>
      leg.kind === 'walk'
        ? { kind: 'walk', startIso: clock(leg.startSeconds), endIso: clock(leg.endSeconds) }
        : {
            kind: 'ride',
            boardingStopName: leg.boardingStopName,
            alightingStopName: leg.alightingStopName,
            boardingPosition: leg.boardingPosition,
            alightingPosition: leg.alightingPosition,
            departureIso: clock(leg.departureSeconds),
            arrivalIso: clock(leg.arrivalSeconds),
            routeLabel: leg.routeLabel,
            headsign: leg.headsign,
          },
    ),
    tripMinutes: tripMinutesSeconds(journey, startSeconds),
    firstDeparture: first === null ? null : clock(first),
  };
}

export async function run(paths) {
  const settingsText = (() => {
    try {
      return readFileSync(paths.settings, 'utf8');
    } catch {
      return undefined;
    }
  })();
  let settings;
  try {
    settings = parseTripsSettings(settingsText);
  } catch (error) {
    const message = String(error?.message ?? error);
    throw new RunFailure(message.includes('trips-settings.json') ? message : `${SETTINGS_NAME}: ${message}`);
  }

  let zipBytes;
  try {
    zipBytes = readFileSync(paths.timetable);
  } catch {
    throw new RunFailure('the timetable file is not there (data/timetables/rtcsnv/google_transit.zip): put it in place, then run again');
  }
  const timetableName = 'data/timetables/rtcsnv/google_transit.zip';
  const timetable = (() => {
    try {
      return readTimetable(readZipEntries(new Uint8Array(zipBytes)));
    } catch (error) {
      const message = String(error?.message ?? error);
      throw new RunFailure(/\.txt|\.zip/.test(message) ? message : `${timetableName}: ${message}`);
    }
  })();
  if (!isCalendarDayActive(timetable, settings.serviceDay)) {
    throw new RunFailure(`${SETTINGS_NAME}: the timetable has no service active on ${settings.serviceDay}; no trip is computed and no other day is used`);
  }

  const gazetteerName = 'data/cache/census-gazetteer.txt';
  const officesName = 'data/cache/fdic-offices.json';
  const registerName = 'data/cache/fdic-institutions.json';
  const gazetteer = parseInput(gazetteerName, parseGazetteer, readText(paths.gazetteer, gazetteerName));
  const gazetteerNote = parseInput('data/cache/census-gazetteer.note.json', parseGazetteerNote, readText(paths.gazetteerNote, 'data/cache/census-gazetteer.note.json'));
  const officesRead = parseInput(officesName, parseOffices, readText(paths.offices, officesName));
  const officesNote = parseInput('data/cache/fdic-offices.note.json', parseOfficesNote, readText(paths.officesNote, 'data/cache/fdic-offices.note.json'));
  const institutions = parseInput(registerName, parseRegister, readText(paths.register, registerName));
  const registerNote = parseInput('data/cache/fdic-institutions.note.json', parseRegisterNote, readText(paths.registerNote, 'data/cache/fdic-institutions.note.json'));
  const table = parseInput('data/accounts/accounts.csv', parseAccountsTable, readText(paths.accounts, 'data/accounts/accounts.csv'));
  const tradeNames = parseInput('data/accounts/trade-names.csv', parseTradeNamesTable, readText(paths.tradeNames, 'data/accounts/trade-names.csv'));

  const joinResults = joinAccounts(table.rows, institutions, tradeNames);
  const sourceDates = {
    registerReadAt: registerNote.requestedAt,
    officesReadAt: officesNote.requestedAt,
    gazetteerReadAt: gazetteerNote.requestedAt,
  };
  const leftOut = { offices: officesRead.leftOut, gazetteerRows: gazetteer.leftOut };

  const trips = [];
  for (const postcode of findServedPostcodes(gazetteer, timetable, settings.reachKm)) {
    const answer = computeAnswer(postcode, settings.reachKm, gazetteer, joinResults, officesRead.offices, table.rows, sourceDates, leftOut);
    const centre = gazetteer.centres.get(postcode);
    for (const t of tripsForAnswer(postcode, answer, centre, timetable, settings.serviceDay, settings.startSeconds)) {
      trips.push({
        postcode: t.postcode,
        cert: t.cert,
        trip: tripView(t.journey, settings.startSeconds),
        walkingJourney: tripView(t.walkingJourney, settings.startSeconds),
      });
    }
  }

  const record = {
    serviceDay: settings.serviceDay,
    startTime: settings.startTime,
    reachKm: settings.reachKm,
    feedVersion: timetable.feedVersion === '' ? null : timetable.feedVersion,
  };
  const text = writeTripsFileText(record, trips);
  // Every read has succeeded: only now is the output folder made and the one file written.
  mkdirSync(dirname(paths.trips), { recursive: true });
  writeFileSync(paths.trips, text);
  return { trips: trips.length, path: paths.trips };
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_PATHS = {
  settings: join(ROOT, 'data', 'trips-settings.json'),
  timetable: join(ROOT, 'data', 'timetables', 'rtcsnv', 'google_transit.zip'),
  gazetteer: join(ROOT, 'data', 'cache', 'census-gazetteer.txt'),
  gazetteerNote: join(ROOT, 'data', 'cache', 'census-gazetteer.note.json'),
  offices: join(ROOT, 'data', 'cache', 'fdic-offices.json'),
  officesNote: join(ROOT, 'data', 'cache', 'fdic-offices.note.json'),
  register: join(ROOT, 'data', 'cache', 'fdic-institutions.json'),
  registerNote: join(ROOT, 'data', 'cache', 'fdic-institutions.note.json'),
  accounts: join(ROOT, 'data', 'accounts', 'accounts.csv'),
  tradeNames: join(ROOT, 'data', 'accounts', 'trade-names.csv'),
  trips: join(ROOT, 'data', 'derived', 'trips.json'),
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const result = await run(DEFAULT_PATHS);
    console.log(`trips written: ${result.trips} (data/derived/trips.json)`);
  } catch (error) {
    console.error(error instanceof RunFailure ? error.message : `trips: ${error?.message ?? error}`);
    process.exitCode = 1;
  }
}

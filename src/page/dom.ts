/// <reference lib="dom" />
// The page's DOM glue (specs: plain-screen, bus-reach, designed-screen).
// Every string is set with textContent or a text node. innerHTML is never set here: the only place that sets a string as
// markup is the picture host, for the SVG, which holds no bank name.
// The only link the page makes is the Agency_Link of the open account (bus-reach). The plain screen's part was seen working
// in a browser on 3 December 2026 (docs/kiro/log.md); the trips part and the designed screen are not run.
import {
  DISCLAIMER,
  DISTANCE_SENTENCE,
  NO_TRIPS_SENTENCE,
  TRIP_ABSENT_TEXT,
  type ListedAccountView,
  type ViewModel,
} from './view-model.js';

import { FILE_ORDER, firstFailure } from './loading.js';
import {
  INVALID_POSTCODE_MESSAGE,
  INVALID_REACH_MESSAGE,
  parseReachInput,
  trimPostcodeText,
} from './request.js';
import { readRuleText } from './rule.js';
import { buildTripsSection, buildViewModel, type ShownCell } from './view-model.js';
import { closedOfficeKey, computeAnswer, type LeftOutCounts, type SourceDates } from '../answer/answer.js';
import { parseAccountsTable, type AccountRow } from '../accounts/read-accounts-table.js';
import { parseTradeNamesTable } from '../accounts/trade-names-table.js';
import { parseRegister, parseRegisterNote } from '../register/read-register.js';
import { parseOffices, parseOfficesNote, type Office } from '../offices/read-offices.js';
import { parseGazetteer, parseGazetteerNote, type GazetteerReadResult } from '../gazetteer/read-gazetteer.js';
import { joinAccounts, type JoinResult } from '../join/join.js';
import { readTripsFile, type Mode, type BranchTrips, type TripsFileRead, type TripsRecord } from './trips.js';
import {
  accountItem,
  buildAnswerPanel,
  buildTopBar,
  buildViewButtons,
  make,
  refreshChoices,
  refreshCountSentence,
  refreshViewButtons,
  sourceDatesBlock,
  tripsBlock,
  type Dispatch,
} from './screen-dom.js';
import { classifyRows, pictureInputFor, sheetModel, type RowClass, type ScreenAnswer, type ScreenRow } from './screen-model.js';
import { firstState, reduce, type ScreenAction, type ScreenState } from './screen-state.js';
import { createPictureHost, installTokens, type PictureHost } from './picture-host.js';
import { areaFor, parseBuildingFile, parseStreetFile } from '../picture/files.js';
import { BAND_LEFT, BAND_RIGHT_INSET, STACK_BREAKPOINT } from '../picture/measures.js';
import type { BuildingArea, StreetArea } from '../picture/picture-types.js';
import type { Band } from '../picture/rects.js';
import type { TripsSection } from './view-model.js';
import { parseClosings, parseClosingsNote, type ClosingEvent } from '../closings/read-closings.js';
import { computeClosed, type ClosedResult } from '../closings/compute-closings.js';
import { buildClosedView, type ClosedView } from '../closings/view-model.js';
import { renderClosed } from '../closings/render.js';
import { closedInputOf, pictureClosedOf, stripModel, type ClosedInput } from './closed.js';

// The two closings files (spec: closed-branches). A failure here never fails the page.
export type ClosingsState =
  | { ok: true; events: ClosingEvent[]; latestYear: number | undefined; requestedAt: string }
  | { ok: false; notLoadedPath: string };

// Reads the two closings attempts in loader order; the first that cannot be used names the path.
function buildClosingsState(files: Map<string, string | Error>): ClosingsState {
  const copyPath = FILE_ORDER[9] as string;
  const notePath = FILE_ORDER[10] as string;
  const copyText = files.get(copyPath);
  let read: { events: ClosingEvent[]; latestYear: number | undefined };
  try {
    if (typeof copyText !== 'string') return { ok: false, notLoadedPath: copyPath };
    read = parseClosings(copyText);
  } catch {
    return { ok: false, notLoadedPath: copyPath };
  }
  const noteText = files.get(notePath);
  try {
    if (typeof noteText !== 'string') return { ok: false, notLoadedPath: notePath };
    const note = parseClosingsNote(noteText);
    return { ok: true, events: read.events, latestYear: read.latestYear, requestedAt: note.requestedAt };
  } catch {
    return { ok: false, notLoadedPath: notePath };
  }
}

// Everything parsed once from the eleven files; answerFor reuses it and reads no file.
export type PageState =
  | { ok: false; message: string }
  | {
      ok: true;
      rows: AccountRow[];
      ruleText: string;
      gazetteer: GazetteerReadResult;
      joined: Map<number, JoinResult>;
      offices: Office[];
      sourceDates: SourceDates;
      leftOut: LeftOutCounts;
      // The Trips_File as read (bus-reach). Not run. Missing means unusable.
      tripsRead?: TripsFileRead;
      closings: ClosingsState;
    };

export function buildPageState(files: Map<string, string | Error>, tripsText?: string | Error): PageState {
  const loaded = firstFailure(files);
  if (!loaded.ok) return { ok: false, message: loaded.message };
  const text = (i: number): string => loaded.byPath.get(FILE_ORDER[i] as string) as string;
  try {
    const table = parseAccountsTable(text(0));
    const tradeNames = parseTradeNamesTable(text(1));
    const rule = readRuleText(text(2));
    if (!rule.ok) return { ok: false, message: rule.message };
    const register = parseRegister(text(3));
    const registerNote = parseRegisterNote(text(4));
    const offices = parseOffices(text(5));
    const officesNote = parseOfficesNote(text(6));
    const gazetteer = parseGazetteer(text(7));
    const gazetteerNote = parseGazetteerNote(text(8));
    return {
      ok: true,
      rows: table.rows,
      ruleText: rule.ruleText,
      gazetteer,
      joined: joinAccounts(table.rows, register, tradeNames),
      offices: offices.offices,
      sourceDates: {
        registerReadAt: registerNote.requestedAt,
        officesReadAt: officesNote.requestedAt,
        gazetteerReadAt: gazetteerNote.requestedAt,
      },
      leftOut: { offices: offices.leftOut, gazetteerRows: gazetteer.leftOut },
      tripsRead: readTripsFile(tripsText),
      closings: buildClosingsState(files),
    };
  } catch (e) {
    const own = e instanceof Error ? e.message : String(e);
    return { ok: false, message: `A saved file could not be read, so the low-cost accounts cannot be listed: ${own}` };
  }
}

// The closings of one request (spec: closed-branches), or null when the closings files could not be used.
function closedResultFor(state: PageState & { ok: true }, postcodeText: string, reachRaw: string): ClosedResult | null {
  const closings = state.closings;
  if (!closings.ok) return null;
  return computeClosed(
    trimPostcodeText(postcodeText),
    parseReachInput(reachRaw),
    state.gazetteer,
    state.joined,
    state.rows,
    closings.events,
    closings.latestYear,
  );
}

function closedOfficesOf(result: ClosedResult | null): Set<string> {
  return new Set((result?.list ?? []).map((b) => closedOfficeKey(b.closing.cert, b.closing.uninum)));
}

export function answerFor(state: PageState, postcodeText: string, reachRaw: string): ViewModel {
  if (!state.ok) return { kind: 'load-error', message: state.message, showDisclaimer: false };
  try {
    // The closings are applied first: a branch recorded closed within reach is never offered.
    const closings = state.closings;
    const closedResult = closedResultFor(state, postcodeText, reachRaw);
    const closedOffices = closedOfficesOf(closedResult);
    const outcome = computeAnswer(
      trimPostcodeText(postcodeText),
      parseReachInput(reachRaw),
      state.gazetteer,
      state.joined,
      state.offices,
      state.rows,
      state.sourceDates,
      state.leftOut,
      closedOffices,
    );
    const view = buildViewModel(outcome, state.rows, state.ruleText, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
    // The closed branches ride beside the Answer and never enter its computation. Located_Answer only.
    if (outcome.kind !== 'listed' && outcome.kind !== 'none-nearby') return view;
    if (view.kind !== 'listed' && view.kind !== 'statement') return view;
    const postcode = trimPostcodeText(postcodeText);
    const closed = closings.ok
      ? buildClosedView({
          answerKind: 'located',
          closingsUsable: true,
          result: closedResult as ClosedResult,
          requestedAt: closings.requestedAt,
          notLoadedPath: null,
          postcodeAsTyped: postcode,
          reachAsTyped: reachRaw.trim(),
        })
      : buildClosedView({
          answerKind: 'located',
          closingsUsable: false,
          result: null,
          requestedAt: null,
          notLoadedPath: closings.notLoadedPath,
          postcodeAsTyped: postcode,
          reachAsTyped: reachRaw.trim(),
        });
    return { ...view, closings: closed };
  } catch (e) {
    const own = e instanceof Error ? e.message : String(e);
    return { kind: 'load-error', message: own, showDisclaimer: false };
  }
}

// Addresses are relative to the page. Never built from location.origin.
export function resolveFileUrl(path: string): string {
  return path;
}

export function resolveModuleUrl(path: string): string {
  return path;
}

// One request per FILE_ORDER path, the same every time. A refusal or a non-ok answer is an Error for that path.
export async function loadAllFiles(fetchFn: typeof fetch): Promise<Map<string, string | Error>> {
  const entries = await Promise.all(
    FILE_ORDER.map(async (path): Promise<[string, string | Error]> => {
      try {
        const response = await fetchFn(resolveFileUrl(path));
        if (!response.ok) return [path, new Error(`Request for ${path} failed with status ${response.status}`)];
        return [path, await response.text()];
      } catch (e) {
        return [path, e instanceof Error ? e : new Error(String(e))];
      }
    }),
  );
  return new Map(entries);
}

// The Trips_File is optional (bus-reach Requirement 8): its own request, made after the nine, with its own handling.
// A refusal or a non-ok answer is an Error; the reader treats an Error as an unusable file. Not run.
export const TRIPS_FILE_PATH = 'data/derived/trips.json';

export async function loadTripsFile(fetchFn: typeof fetch): Promise<string | Error> {
  try {
    const response = await fetchFn(resolveFileUrl(TRIPS_FILE_PATH));
    if (!response.ok) return new Error(`Request for ${TRIPS_FILE_PATH} failed with status ${response.status}`);
    return await response.text();
  } catch (e) {
    return e instanceof Error ? e : new Error(String(e));
  }
}

// The two boxes only. The way, the limit, the view and the open row are the Screen_State's, not the boxes'.
export function readBoxes(doc: Document): {
  postcodeText: string;
  reachRaw: string;
} {
  const postcode = doc.getElementById('postcode') as HTMLInputElement | null;
  const reach = doc.getElementById('reach') as HTMLInputElement | null;
  return {
    postcodeText: trimPostcodeText(postcode?.value ?? ''),
    reachRaw: reach?.value ?? '',
  };
}

export function removeDiskNotice(doc: Document, loc: { protocol: string }): void {
  if (loc.protocol !== 'http:' && loc.protocol !== 'https:') return;
  doc.getElementById('disk-notice')?.remove();
}

// The closed branches (spec: closed-branches) stand in a container of their own after the Answer.
// A hidden view, or none, adds nothing.
function appendClosings(doc: Document, root: HTMLElement, view: ClosedView | undefined): void {
  if (view === undefined || view.kind === 'hidden') return;
  const container = make(doc, 'div', undefined, 'closings');
  renderClosed(doc, container, view);
  root.appendChild(container);
}

// The legacy render of the plain screen: the trips block (if given) and the list of accounts, each with all its cells, then
// the distance sentence, the rule and the source dates. The Count_Sentence and the Smallest_Minutes sentence are not in it:
// the screen's Headline replaces them (designed-screen Requirement 22). The interactive screen is `renderScreen`.
export function render(doc: Document, root: HTMLElement, vm: ViewModel, trips?: TripsSection): void {
  root.replaceChildren();
  switch (vm.kind) {
    case 'listed': {
      if (trips !== undefined) root.appendChild(tripsBlock(doc, trips));
      const list = make(doc, 'ul', undefined, 'accounts');
      for (const a of vm.accounts) list.appendChild(accountItem(doc, a));
      root.appendChild(list);
      root.appendChild(make(doc, 'p', DISTANCE_SENTENCE));
      root.appendChild(make(doc, 'h2', vm.ruleHeading));
      root.appendChild(make(doc, 'p', vm.ruleText, 'rule-text'));
      root.appendChild(sourceDatesBlock(doc, vm.sourceDates));
      if (vm.showDisclaimer) root.appendChild(make(doc, 'p', DISCLAIMER, 'disclaimer'));
      appendClosings(doc, root, vm.closings);
      break;
    }
    case 'statement':
      if (trips !== undefined && trips.kind === 'absent') root.appendChild(tripsBlock(doc, trips));
      root.appendChild(make(doc, 'p', vm.statement, 'statement'));
      root.appendChild(sourceDatesBlock(doc, vm.sourceDates));
      appendClosings(doc, root, vm.closings);
      break;
    case 'rejected':
    case 'load-error':
      root.appendChild(make(doc, 'p', vm.message, vm.kind));
      break;
  }
}

// The trips part of an answer for the legacy render: the Trips_File as read, the accounts the Answer lists, and the two
// choices (bus-reach). The accounts in reach come from the Answer; nothing here decides what is in reach. A statement
// outcome whose trips file cannot be used still gets the Trip_Absent_Text (bus-reach Requirement 8.1).
export function tripsSectionFor(
  state: PageState,
  vm: ViewModel,
  boxes: { postcodeText: string; reachRaw: string; mode: Mode; chosenMinutes: number },
): TripsSection | undefined {
  if (!state.ok || (vm.kind !== 'listed' && vm.kind !== 'statement')) return undefined;
  const tripsRead: TripsFileRead = state.tripsRead ?? { ok: false };
  if (!tripsRead.ok) return buildTripsSection(tripsRead, boxes.postcodeText, [], new Map(), boxes.mode, boxes.chosenMinutes);
  if (vm.kind !== 'listed') return undefined;
  try {
    const outcome = computeAnswer(
      trimPostcodeText(boxes.postcodeText),
      parseReachInput(boxes.reachRaw),
      state.gazetteer,
      state.joined,
      state.offices,
      state.rows,
      state.sourceDates,
      state.leftOut,
      closedOfficesOf(closedResultFor(state, boxes.postcodeText, boxes.reachRaw)),
    );
    if (outcome.kind !== 'listed') return undefined;
    const certs: number[] = [];
    const names = new Map<number, ShownCell>();
    outcome.listed.forEach((la, i) => {
      certs.push(la.cert);
      const account = vm.accounts[i];
      if (account !== undefined && !names.has(la.cert)) names.set(la.cert, account.bankName);
    });
    return buildTripsSection(tripsRead, trimPostcodeText(boxes.postcodeText), certs, names, boxes.mode, boxes.chosenMinutes);
  } catch {
    return undefined;
  }
}

// ---- The screen: state, panels and picture (designed-screen) ----

// The postcodes that have a street file and a building file in the repository (design decision D5).
export const DEMONSTRATION_POSTCODES: readonly string[] = ['89169', '89115'];
export const streetFilePath = (postcode: string): string => `data/streets/streets-${postcode}.json`;
export const buildingFilePath = (postcode: string): string => `data/buildings/buildings-${postcode}.json`;

// What the screen shows for one submitted postcode: the answer's rows with their certs and positions, and the trips.
export interface ScreenBuild {
  postcode: string;
  answer: ScreenAnswer;
  branchTrips: BranchTrips[] | null; // null: the Trips_File is absent or unusable
  record: TripsRecord | null;
  tripsNoneSentence: string | null;
  // The closed branches within reach as the closed-branches modules give them; null when the closings could not be used.
  closed: ClosedInput | null;
  closedView: ClosedView | undefined;
  reachKm: number;
}

// Builds the screen's data from the same Answer as `answerFor`. Returns null for any outcome that is not a list.
export function buildScreenData(state: PageState, vm: ViewModel, postcodeText: string, reachRaw: string): ScreenBuild | null {
  if (!state.ok || vm.kind !== 'listed') return null;
  const postcode = trimPostcodeText(postcodeText);
  try {
    const closedResult = closedResultFor(state, postcodeText, reachRaw);
    const outcome = computeAnswer(postcode, parseReachInput(reachRaw), state.gazetteer, state.joined, state.offices, state.rows, state.sourceDates, state.leftOut, closedOfficesOf(closedResult));
    if (outcome.kind !== 'listed') return null;
    const centre = state.gazetteer.centres.get(postcode);
    if (centre === undefined) return null;
    const rows: ScreenRow[] = outcome.listed.map((la, i) => ({
      rowKey: la.row,
      cert: la.cert,
      account: vm.accounts[i] as ListedAccountView,
      position: { lat: la.nearestOffice.lat, lon: la.nearestOffice.lon },
    }));
    const tripsRead: TripsFileRead = state.tripsRead ?? { ok: false };
    const forPostcode = tripsRead.ok ? (tripsRead.byPostcode.get(postcode) ?? []) : null;
    return {
      postcode,
      answer: { postcode, start: { lat: centre.lat, lon: centre.lon }, rows, sourceDates: vm.sourceDates, ruleText: vm.ruleText },
      branchTrips: forPostcode,
      record: tripsRead.ok ? tripsRead.record : null,
      tripsNoneSentence: tripsRead.ok && forPostcode !== null && forPostcode.length === 0 ? NO_TRIPS_SENTENCE(tripsRead.record.reachKm) : null,
      closed: closedInputOf(closedResult, state.gazetteer.centres),
      closedView: vm.closings,
      reachKm: parseReachInput(reachRaw),
    };
  } catch {
    return null;
  }
}

type Win = { open(url: string, target: string, features: string): unknown; print?(): void };

// Writes the answer panel: the Headline, the rows, the open account, the small print. Built with the builders of screen-dom.ts.
export function renderScreen(doc: Document, root: HTMLElement, data: ScreenBuild, screen: ScreenState, dispatch: Dispatch, win: Win, crossesDrawn = 0): RowClass[] {
  const classes = classifyRows(data.answer.rows, data.branchTrips, screen.way, screen.limitMinutes);
  const sheet = sheetModel({ answer: data.answer, classes, openRowKey: screen.openRowKey, record: data.record, way: screen.way, limitMinutes: screen.limitMinutes, closed: data.closed, reachKm: data.reachKm });
  // The strip is shown only while the Closed_Input is present; m is the number of crosses the picture drew.
  const strip = data.closed === null ? null : stripModel(data.closed, data.reachKm, screen.yearPick, crossesDrawn);
  const openRow = data.answer.rows.find((r) => r.rowKey === screen.openRowKey);
  const openClass = classes.find((c) => c.rowKey === screen.openRowKey);
  const panel = buildAnswerPanel(
    doc,
    {
      state: screen,
      sheet,
      classes,
      ruleText: data.answer.ruleText,
      openRow:
        openRow === undefined
          ? null
          : {
              rowKey: openRow.rowKey,
              branchAddress: sheet.rows.find((r) => r.rowKey === openRow.rowKey)?.branchAddressText ?? '',
              position: openRow.position,
              trip: openClass?.trip ?? null,
            },
      tripAbsentText: data.record === null ? TRIP_ABSENT_TEXT : null,
      strip,
      tripsNoneSentence: data.tripsNoneSentence,
    },
    dispatch,
    win,
  );
  root.replaceChildren(panel);
  // The struck-out Closed_List, as `render` writes it, stands after the panel whatever the pick, the view or the picture.
  appendClosings(doc, root, data.closedView);
  return classes;
}

// The environment of the screen's picture and buttons. All of it is handed in, so a made-up one can stand in for it.
export interface ScreenEnv {
  win: Win;
  clock: () => number;
  requestFrame: (callback: () => void) => void;
  // Called once with the function that sends an action to the screen's reducer, so the top bar's buttons can use it.
  bindDispatch?: (dispatch: Dispatch) => void;
}

// Reads the street file and the building file for a postcode that has them. A refusal, a non-ok answer or an unreadable
// file is null, and the screen then has no city and no flat map; the answer is unaffected.
export async function loadPictureFiles(
  fetchFn: typeof fetch,
  postcode: string,
): Promise<{ streets: StreetArea | null; buildings: BuildingArea | null }> {
  const text = async (path: string): Promise<string | null> => {
    try {
      const response = await fetchFn(resolveFileUrl(path));
      return response.ok ? await response.text() : null;
    } catch {
      return null;
    }
  };
  const [streetText, buildingText] = await Promise.all([text(streetFilePath(postcode)), text(buildingFilePath(postcode))]);
  let streets: StreetArea | null = null;
  let buildings: BuildingArea | null = null;
  try {
    if (streetText !== null) streets = areaFor(parseStreetFile(streetText, streetFilePath(postcode)), postcode);
  } catch {
    streets = null;
  }
  try {
    if (buildingText !== null) buildings = areaFor(parseBuildingFile(buildingText, buildingFilePath(postcode)), postcode);
  } catch {
    buildings = null;
  }
  return { streets, buildings };
}

function frameOf(scene: HTMLElement): { scene: { width: number; height: number }; layout: 'overlay' | 'stacked'; band: Band } {
  const width = scene.clientWidth > 0 ? scene.clientWidth : 1440;
  const height = scene.clientHeight > 0 ? scene.clientHeight : 810;
  const stacked = typeof window !== 'undefined' && window.innerWidth < STACK_BREAKPOINT;
  return stacked
    ? { scene: { width, height }, layout: 'stacked', band: { left: 0, right: width } }
    : { scene: { width, height }, layout: 'overlay', band: { left: BAND_LEFT, right: width - BAND_RIGHT_INSET } };
}

function focusRow(root: HTMLElement | null, rowKey: number): void {
  if (root === null || typeof root.querySelector !== 'function') return;
  (root.querySelector(`[data-row="${rowKey}"] button`) as HTMLElement | null)?.focus();
}

const INITIAL_REACH_TEXT = '10';

// Wires the submit and the controls. The submit handler reads the boxes before it first waits, then writes the answer's
// panels at once, and only then reads the picture's files, in the background, for a postcode that has them.
export function wireSubmit(
  doc: Document,
  form: HTMLFormElement,
  state: PageState | Promise<PageState>,
  env?: ScreenEnv,
  fetchFn?: typeof fetch,
): { dispatch: Dispatch } {
  const win: Win = env?.win ?? { open: () => null };
  let screen: ScreenState | null = null;
  let data: ScreenBuild | null = null;
  let files: { streets: StreetArea | null; buildings: BuildingArea | null } = { streets: null, buildings: null };
  let filesFor = '';
  let host: PictureHost | null = null;
  let classes: RowClass[] = [];

  const ready: Promise<PageState> = Promise.resolve(state).then((s) => {
    const reach = s.ok && s.tripsRead?.ok === true ? s.tripsRead.record.reachKm : 10;
    if (screen === null) screen = firstState(reach);
    const reachBox = doc.getElementById('reach') as HTMLInputElement | null;
    if (reachBox !== null && s.ok && s.tripsRead?.ok === true && reachBox.value === INITIAL_REACH_TEXT) reachBox.value = String(reach);
    return s;
  });

  function repaintPicture(): void {
    const sceneEl = doc.getElementById('scene');
    if (env === undefined || sceneEl === null || data === null || screen === null) return;
    if (host === null) {
      host = createPictureHost({
        doc,
        scene: sceneEl,
        clock: env.clock,
        requestFrame: env.requestFrame,
        report: (rowKey) => dispatch({ type: 'badge-pressed', rowKey }),
      });
    }
    const input = pictureInputFor({ state: screen, answer: data.answer, classes, record: data.record, frame: frameOf(sceneEl), streets: files.streets, buildings: files.buildings });
    host.request({ ...input, closed: pictureClosedOf(data.closed, screen.yearPick) });
    // m is known only after the picture is drawn: write the count sentence in the frame after the drawing, and again after the
    // frame in which a slow first drawing may be redrawn as the flat map.
    if (data.closed !== null) {
      const again = (): void => refreshCountSentence(doc.getElementById('answer'), countText());
      env.requestFrame(() => {
        again();
        env.requestFrame(again);
      });
    }
  }

  function countText(): string {
    if (data === null || data.closed === null || screen === null) return '';
    return stripModel(data.closed, data.reachKm, screen.yearPick, host?.lastOutput()?.crossesDrawn ?? 0)?.countSentence ?? '';
  }

  function paintPanels(): void {
    const root = doc.getElementById('answer');
    if (root === null || data === null || screen === null) return;
    classes = renderScreen(doc, root, data, screen, dispatch, win, host?.lastOutput()?.crossesDrawn ?? 0);
  }

  function syncViewButtons(): void {
    const slot = doc.getElementById('scene-controls');
    if (slot === null || screen === null) return;
    // The View_Buttons stand only where there is a picture: with no street file the scene has none (Requirement 7.5, 26.11).
    if (files.streets !== null && files.streets.streets.length > 0) slot.replaceChildren(buildViewButtons(doc, screen.view, dispatch));
    else slot.replaceChildren();
  }

  function dispatch(action: ScreenAction): void {
    if (screen === null) return;
    screen = reduce(screen, action);
    // The panels change at once; the picture is drawn in the next frame, and presses within one frame give one redraw.
    paintPanels();
    refreshChoices(doc.getElementById('search-form'), screen);
    refreshViewButtons(doc.getElementById('scene-controls'), screen);
    repaintPicture();
    if (action.type === 'badge-pressed') focusRow(doc.getElementById('answer'), action.rowKey);
  }

  env?.bindDispatch?.(dispatch);

  form.addEventListener('submit', async (event: Event): Promise<void> => {
    event.preventDefault();
    const boxes = readBoxes(doc);
    const loaded = await ready;
    const root = doc.getElementById('answer');
    if (root === null) return;
    const vm = answerFor(loaded, boxes.postcodeText, boxes.reachRaw);
    const built = buildScreenData(loaded, vm, boxes.postcodeText, boxes.reachRaw);
    if (built === null) {
      data = null;
      render(doc, root, vm);
      host?.clear();
      return;
    }
    data = built;
    screen = reduce(screen ?? firstState(10), {
      type: 'new-answer',
      postcode: built.postcode,
      reachRaw: boxes.reachRaw,
      rowKeys: built.answer.rows.map((r) => r.rowKey),
    });
    // The list, the trip, what each bank's page says and the sheet are written first, before the files of the picture.
    if (filesFor !== built.postcode) files = { streets: null, buildings: null };
    paintPanels();
    syncViewButtons();
    if (env === undefined || fetchFn === undefined || !DEMONSTRATION_POSTCODES.includes(built.postcode)) {
      repaintPicture();
      return;
    }
    if (filesFor === built.postcode) {
      repaintPicture();
      return;
    }
    const wanted = built.postcode;
    // In the background: the answer is already on the page whatever happens to these files.
    void loadPictureFiles(fetchFn, wanted).then((got) => {
      if (data === null || data.postcode !== wanted) return;
      files = got;
      filesFor = wanted;
      syncViewButtons();
      repaintPicture();
    });
  });
  return { dispatch };
}

export function startPage(
  doc: Document,
  form: HTMLFormElement,
  fetchFn: typeof fetch,
  loc: { protocol: string },
  env?: ScreenEnv,
): Promise<PageState> {
  removeDiskNotice(doc, loc);
  // The nine files are requested first, in FILE_ORDER; the Trips_File is requested after them.
  const nine = loadAllFiles(fetchFn);
  const tripsText = loadTripsFile(fetchFn);
  const state = Promise.all([nine, tripsText]).then(([files, trips]) => buildPageState(files, trips));
  wireSubmit(doc, form, state, env, fetchFn);
  return state;
}

// Browser start-up. Does nothing under Node or Vitest, or on a page without the form.
if (typeof document !== 'undefined' && typeof location !== 'undefined') {
  installTokens(document.documentElement);
  let sendAction: Dispatch = () => undefined;
  const env: ScreenEnv = {
    win: window,
    clock: () => performance.now(),
    requestFrame: (cb) => void requestAnimationFrame(() => cb()),
    bindDispatch: (d) => {
      sendAction = d;
    },
  };
  const bar = document.getElementById('top-bar');
  if (bar !== null) {
    bar.replaceChildren(
      buildTopBar(document, { postcodeText: '', reachText: INITIAL_REACH_TEXT, way: 'bus', limitMinutes: 30 }, (a) => sendAction(a), () => window.print()),
    );
  }
  const pageForm = document.querySelector('form');
  if (pageForm !== null) {
    void startPage(document, pageForm, fetch, location, env);
  }
}

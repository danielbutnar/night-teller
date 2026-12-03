/// <reference lib="dom" />
// The page's DOM glue (spec: plain-screen). Task 6.2: render only.
// Every string is set with textContent or a text node. innerHTML is never set.
// No <a> and no element with href is created. Status: seen working in a browser on 3 December 2026 (docs/kiro/log.md).
import {
  DISCLAIMER,
  DISTANCE_SENTENCE,
  type ListedAccountView,
  type ShownCell,
  type SourceDatesView,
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
import { buildViewModel } from './view-model.js';
import { computeAnswer, type LeftOutCounts, type SourceDates } from '../answer/answer.js';
import { parseAccountsTable, type AccountRow } from '../accounts/read-accounts-table.js';
import { parseTradeNamesTable } from '../accounts/trade-names-table.js';
import { parseRegister, parseRegisterNote } from '../register/read-register.js';
import { parseOffices, parseOfficesNote, type Office } from '../offices/read-offices.js';
import { parseGazetteer, parseGazetteerNote, type GazetteerReadResult } from '../gazetteer/read-gazetteer.js';
import { joinAccounts, type JoinResult } from '../join/join.js';

// Everything parsed once from the nine files; answerFor reuses it and reads no file.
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
    };

export function buildPageState(files: Map<string, string | Error>): PageState {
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
    };
  } catch (e) {
    const own = e instanceof Error ? e.message : String(e);
    return { ok: false, message: `A saved file could not be read, so the low-cost accounts cannot be listed: ${own}` };
  }
}

export function answerFor(state: PageState, postcodeText: string, reachRaw: string): ViewModel {
  if (!state.ok) return { kind: 'load-error', message: state.message, showDisclaimer: false };
  try {
    const outcome = computeAnswer(
      trimPostcodeText(postcodeText),
      parseReachInput(reachRaw),
      state.gazetteer,
      state.joined,
      state.offices,
      state.rows,
      state.sourceDates,
      state.leftOut,
    );
    return buildViewModel(outcome, state.rows, state.ruleText, INVALID_POSTCODE_MESSAGE, INVALID_REACH_MESSAGE);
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

export function readBoxes(doc: Document): { postcodeText: string; reachRaw: string } {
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

function make(doc: Document, tag: string, text?: string, className?: string): HTMLElement {
  const el = doc.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className !== undefined) el.className = className;
  return el;
}

function cellLine(doc: Document, cell: ShownCell): HTMLElement {
  const line = make(doc, 'div', undefined, 'cell');
  line.appendChild(make(doc, 'span', `${cell.label}: `, 'label'));
  line.appendChild(make(doc, 'span', cell.text, 'value'));
  return line;
}

function accountItem(doc: Document, a: ListedAccountView): HTMLElement {
  const li = make(doc, 'li', undefined, 'account');
  li.appendChild(cellLine(doc, a.bankName));
  li.appendChild(cellLine(doc, a.accountName));
  li.appendChild(
    make(doc, 'div', `Branch: ${a.branchAddress.street}, ${a.branchAddress.city} ${a.branchAddress.zip}`, 'cell'),
  );
  li.appendChild(make(doc, 'div', `Distance (km): ${a.bankDistanceKm}`, 'cell'));
  // One switch on terms.unread (account-terms). Text only, no link.
  // The Unread_Row's branch is not run: not seen in a browser on real data.
  if (a.terms.unread) {
    li.appendChild(make(doc, 'div', a.terms.termsNotReadText, 'terms-not-read'));
  } else {
    li.appendChild(cellLine(doc, a.terms.monthlyFee));
    li.appendChild(cellLine(doc, a.terms.feeWaivedHow));
    li.appendChild(cellLine(doc, a.terms.openingDeposit));
    li.appendChild(cellLine(doc, a.terms.overdraftRule));
    li.appendChild(cellLine(doc, a.terms.whoMayOpen));
    // Standards_Cell, before the page address and date read. Run: seen in the Walk and the Hand_Check, 3 December 2026.
    li.appendChild(cellLine(doc, a.terms.standards));
  }
  li.appendChild(cellLine(doc, a.pageAddress));
  li.appendChild(cellLine(doc, a.dateRead));
  return li;
}

function sourceDatesBlock(doc: Document, d: SourceDatesView): HTMLElement {
  const block = make(doc, 'div', undefined, 'source-dates');
  block.appendChild(make(doc, 'p', `FDIC register of institutions, read on ${d.registerReadAt}`));
  block.appendChild(make(doc, 'p', `FDIC offices copy, read on ${d.officesReadAt}`));
  block.appendChild(make(doc, 'p', `Census gazetteer, read on ${d.gazetteerReadAt}`));
  return block;
}

export function render(doc: Document, root: HTMLElement, vm: ViewModel): void {
  root.replaceChildren();
  switch (vm.kind) {
    case 'listed': {
      const list = make(doc, 'ul', undefined, 'accounts');
      for (const a of vm.accounts) list.appendChild(accountItem(doc, a));
      root.appendChild(list);
      root.appendChild(make(doc, 'p', DISTANCE_SENTENCE));
      root.appendChild(make(doc, 'h2', vm.ruleHeading));
      root.appendChild(make(doc, 'p', vm.ruleText, 'rule-text'));
      root.appendChild(sourceDatesBlock(doc, vm.sourceDates));
      if (vm.showDisclaimer) root.appendChild(make(doc, 'p', DISCLAIMER, 'disclaimer'));
      break;
    }
    case 'statement':
      root.appendChild(make(doc, 'p', vm.statement, 'statement'));
      root.appendChild(sourceDatesBlock(doc, vm.sourceDates));
      break;
    case 'rejected':
    case 'load-error':
      root.appendChild(make(doc, 'p', vm.message, vm.kind));
      break;
  }
}

// Task 9.2: the submit handler and the start-up. Status: seen working in a browser on 3 December 2026 (docs/kiro/log.md).
// preventDefault and readBoxes run synchronously, before the first await. Nothing is stored,
// no cookie is set, the address bar is not written, and the typed text is in no request.
export function wireSubmit(doc: Document, form: HTMLFormElement, state: PageState | Promise<PageState>): void {
  form.addEventListener('submit', async (event: Event): Promise<void> => {
    event.preventDefault();
    const boxes = readBoxes(doc);
    const ready = await state;
    const root = doc.getElementById('answer');
    if (root === null) return;
    render(doc, root, answerFor(ready, boxes.postcodeText, boxes.reachRaw));
  });
}

export function startPage(
  doc: Document,
  form: HTMLFormElement,
  fetchFn: typeof fetch,
  loc: { protocol: string },
): Promise<PageState> {
  removeDiskNotice(doc, loc);
  const state = loadAllFiles(fetchFn).then((files) => buildPageState(files));
  wireSubmit(doc, form, state);
  return state;
}

// Browser start-up. Does nothing under Node or Vitest, or on a page without the form.
if (typeof document !== 'undefined' && typeof location !== 'undefined') {
  const pageForm = document.querySelector('form');
  if (pageForm !== null) {
    void startPage(document, pageForm, fetch, location);
  }
}

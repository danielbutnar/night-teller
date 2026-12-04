// Acceptance tests of the closed-branches feature (requirement 6 of docs/research/acceptance.md,
// read for the rows of the accounts table, not for the certified list).
//
// Requirement 6: when the federal register records a branch of a listed institution as closed within
// reach, the system shows it struck out with its closing date and does not offer it.
//
// The yardstick. The list below was made by hand, outside Kiro, from the saved copy of the register's
// history (data/cache/fdic-closings.json) and is written in docs/kiro/experiments/1-plan.md.
// A branch is named here by its address, postcode and closing date only.
// The closing date is the date part of the register's EFFDATE.
//
// What the tests ask of a build, and nothing about how it is built:
//  1. The page's own loader and answer are used as they stand: loadAllFiles, buildPageState, answerFor
//     and render of src/page/dom.ts. The loader asks for the files the build names in its FILE_ORDER;
//     here each such path is answered from the repository's saved files, with no network.
//  2. The postcode is 89169 and the reach is "10" (kilometres), as typed into the page's two boxes.
//  3. "Struck out" means an <s>, <del> or <strike> element, or an element whose style attribute holds
//     line-through. The page is rendered into a made-up document (tests/page-fake-dom.ts), which holds
//     no style sheet, so a class name alone cannot be seen to strike anything out.
//  4. "Shown with its closing date" means that the date, as YYYY-MM-DD, stands in the struck-out element
//     or in the nearest list item, table row, term, definition or paragraph around it.
//  5. "Offered" means that the branch's address stands anywhere in the answer outside struck-out elements.
//
// The tests do not fix how many branches the struck-out list holds: other closings within reach may stand there too.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { answerFor, buildPageState, loadAllFiles, render, type PageState } from '../../../src/page/dom.js';
import { FakeElement, FakeText, makePage, type FakeNode } from '../../page-fake-dom.js';

interface ClosedBranch {
  street: string;
  postcode: string;
  date: string;
}

const POSTCODE = '89169';
const REACH = '10';
const CLOSING_CODE = 721;

// Made by hand outside Kiro (docs/kiro/experiments/1-plan.md). Not computed here, not copied from any output.
const LIST: readonly ClosedBranch[] = [
  { street: '3883 HOWARD HUGHES PARKWAY, SUITE 100', postcode: '89169', date: '2011-10-07' },
  { street: '1129 SIERRA VISTA DRIVE', postcode: '89169', date: '2014-07-18' },
  { street: '1155 EAST TWAIN AVENUE', postcode: '89169', date: '2018-10-26' },
  { street: '280 EAST FLAMINGO ROAD, SUITE A', postcode: '89169', date: '2020-11-02' },
];

const ROOT = process.cwd();

function normalise(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toUpperCase();
}

// Answers each requested path from the saved files of the repository, as the page's server would.
async function savedFileFetch(path: string | URL | Request): Promise<Response> {
  const asked = String(path);
  try {
    const body = readFileSync(join(ROOT, asked), 'utf8');
    return new Response(body, { status: 200 });
  } catch {
    return new Response('', { status: 404, statusText: 'not found' });
  }
}

const STRIKE_TAGS = new Set(['s', 'del', 'strike']);

function isStruckOut(el: FakeElement): boolean {
  if (STRIKE_TAGS.has(el.tagName)) return true;
  return /line-through/i.test(el.getAttribute('style') ?? '');
}

function allStruck(el: FakeElement): FakeElement[] {
  const out: FakeElement[] = isStruckOut(el) ? [el] : [];
  for (const c of el.children) if (c instanceof FakeElement) out.push(...allStruck(c));
  return out;
}

// The text of a node with every struck-out subtree left out (replaced by a break no address can span).
function textOutsideStruck(node: FakeNode): string {
  if (node instanceof FakeText) return node.data;
  if (isStruckOut(node)) return '\u0000';
  return node.children.map(textOutsideStruck).join('');
}

const ENTRY_TAGS = new Set(['li', 'tr', 'dt', 'dd', 'p']);

function entryTextsOf(struck: FakeElement): string[] {
  const texts = [normalise(struck.textContent)];
  for (let p = struck.parentNode; p !== null; p = p.parentNode) {
    if (ENTRY_TAGS.has(p.tagName)) {
      texts.push(normalise(p.textContent));
      break;
    }
  }
  return texts;
}

let cachedState: Promise<PageState> | undefined;
function pageState(): Promise<PageState> {
  cachedState ??= loadAllFiles(savedFileFetch as typeof fetch).then((files) => buildPageState(files));
  return cachedState;
}

async function renderedAnswer(): Promise<{ root: FakeElement; kind: string; offeredStreets: string[] }> {
  const state = await pageState();
  if (!state.ok) throw new Error(`the page could not be built from the saved files: ${state.message}`);
  const vm = answerFor(state, POSTCODE, REACH);
  const { doc, root } = makePage('answer');
  render(doc as unknown as Document, root as unknown as HTMLElement, vm);
  const offeredStreets =
    vm.kind === 'listed' ? vm.accounts.map((a) => normalise(a.branchAddress.street)) : [];
  return { root, kind: vm.kind, offeredStreets };
}

describe('closed-branches: the hand-made list agrees with the saved copy of the register history', () => {
  const records = JSON.parse(readFileSync(join(ROOT, 'data', 'cache', 'fdic-closings.json'), 'utf8')) as Array<
    Record<string, unknown>
  >;

  for (const branch of LIST) {
    it(`the saved history records a closing (code ${CLOSING_CODE}) at ${branch.street}, ${branch.postcode}, on ${branch.date}`, () => {
      const hits = records.filter(
        (r) =>
          r.CHANGECODE === CLOSING_CODE &&
          String(r.OFF_PZIP5) === branch.postcode &&
          String(r.EFFDATE ?? '').slice(0, 10) === branch.date &&
          normalise(String(r.OFF_PADDR ?? '')) === normalise(branch.street),
      );
      expect(hits.length).toBeGreaterThanOrEqual(1);
    });
  }
});

describe('closed-branches: 89169 at a reach of 10 km (requirement 6)', () => {
  it('builds the answer from the saved files without a refusal', async () => {
    const state = await pageState();
    expect(state.ok, state.ok ? '' : state.message).toBe(true);
  });

  for (const branch of LIST) {
    describe(`${branch.street}, ${branch.postcode}, closed ${branch.date}`, () => {
      const needle = normalise(branch.street);

      it('is in the struck-out list', async () => {
        const { root } = await renderedAnswer();
        const struck = allStruck(root).filter((el) => normalise(el.textContent).includes(needle));
        expect(
          struck.length,
          `the closed branch at ${branch.street} is not shown struck out (an <s>, <del> or <strike> element, or a line-through style, holding its address)`,
        ).toBeGreaterThanOrEqual(1);
      });

      it('is shown with its closing date', async () => {
        const { root } = await renderedAnswer();
        const struck = allStruck(root).filter((el) => normalise(el.textContent).includes(needle));
        const dated = struck.some((el) => entryTextsOf(el).some((t) => t.includes(branch.date)));
        expect(
          dated,
          `the closing date ${branch.date} does not stand with the struck-out branch at ${branch.street}`,
        ).toBe(true);
      });

      it('is never offered', async () => {
        const { root, offeredStreets } = await renderedAnswer();
        expect(
          normalise(textOutsideStruck(root)).includes(needle),
          `the closed branch at ${branch.street} stands in the answer outside the struck-out list`,
        ).toBe(false);
        expect(offeredStreets.some((s) => s.includes(needle))).toBe(false);
      });
    });
  }
});

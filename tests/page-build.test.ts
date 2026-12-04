import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allElements, countOccurrences, FakeElement, makePage } from "./page-fake-dom.js";
import fc from "fast-check";
import { hostileArb, makeListed, makeListedAnswer, makeRow } from "./page-generators.js";
import { BANNED_WORDS, bare, claims, FORBIDDEN_CLAIMS } from "./page-words.js";
import { domAnchorFindings, linkFindings, textAnchorFindings, textHoldsTrip } from "./page-agency-link.js";

type ViewModelModule = typeof import("../src/page/view-model.js");
type DomModule = typeof import("../src/page/dom.js");

const repoRoot = process.cwd();
let outDir = "";
let buildStatus: number | null = null;
let buildOutput = "";

function jsFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) found.push(...jsFiles(full));
    else if (name.endsWith(".js")) found.push(full);
  }
  return found;
}

// Removes // and /* */ comments, keeping string literals whole (account-terms Req 7.1: the scan reads code, not comments).
function stripComments(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    const d = src[i + 1];
    if (c === "/" && d === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && d === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 2;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      out += c;
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === "\\") {
          out += src[i]! + (src[i + 1] ?? "");
          i += 2;
          continue;
        }
        out += src[i++];
      }
      out += src[i] ?? "";
      i++;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

// linkFindings (what account-terms Req 7.1, 7.2 forbid) now lives in tests/page-agency-link.ts, with the
// one allowance of bus-reach Req 9.3: the Agency_Link, and only where the text holds a Trip.

// The Banned_Words, the claim lists and the naming rule (bare) all come from tests/page-words.ts.
function bannedFindings(s: string): string[] {
  const low = s.toLowerCase();
  const out = BANNED_WORDS.filter((w) => low.includes(w));
  for (const re of [...FORBIDDEN_CLAIMS, ...claims]) if (re.test(s)) out.push(String(re));
  return out;
}

function specifiers(text: string): string[] {
  const found: string[] = [];
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) found.push(match[1]!);
  }
  return found;
}

describe("page build", () => {
  beforeAll(() => {
    outDir = mkdtempSync(join(tmpdir(), "night-teller-build-"));
    const result = spawnSync(
      "npx",
      ["tsc", "-p", "tsconfig.page.json", "--outDir", `"${outDir}"`],
      { cwd: repoRoot, shell: true, encoding: "utf8" },
    );
    buildStatus = result.status;
    buildOutput = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  }, 90000);

  afterAll(() => {
    if (outDir) rmSync(outDir, { recursive: true, force: true });
  });

  it("Req 13.1, 13.13: the build succeeds and `dom.js` exists under the temporary `page/` folder", () => {
    expect(buildStatus, buildOutput).toBe(0);
    expect(existsSync(join(outDir, "page", "dom.js"))).toBe(true);
  }, 90000);

  it("Req 13.15, 13.16: the emitted modules' import specifiers are relative, with no leading slash, scheme or host", () => {
    const files = jsFiles(outDir);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      for (const spec of specifiers(readFileSync(file, "utf8"))) {
        expect(spec.startsWith("./") || spec.startsWith("../"), `${file}: ${spec}`).toBe(true);
        expect(spec, file).not.toMatch(/^\/|^[a-z][a-z0-9+.-]*:|^\/\//i);
      }
    }
  });

  it("Req 13.1: the emitted files hold no import of a `node:` module", () => {
    for (const file of jsFiles(outDir)) {
      expect(specifiers(readFileSync(file, "utf8")).filter((s) => s.startsWith("node:")), file).toEqual([]);
    }
  });

  // account-terms: the built modules of the one build above, imported by file URL from the temporary folder.
  // The folder gets a package.json marking its .js files as modules; nothing is written to the repository's dist/.
  async function loadBuilt(): Promise<{ vm: ViewModelModule; dom: DomModule }> {
    writeFileSync(join(outDir, "package.json"), '{"type":"module"}');
    const vm = (await import(/* @vite-ignore */ pathToFileURL(join(outDir, "page", "view-model.js")).href)) as ViewModelModule;
    const dom = (await import(/* @vite-ignore */ pathToFileURL(join(outDir, "page", "dom.js")).href)) as DomModule;
    return { vm, dom };
  }

  async function renderRows(rows: ReturnType<typeof makeRow>[]): Promise<FakeElement> {
    const { vm, dom } = await loadBuilt();
    const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, i + 1)));
    const model = vm.buildViewModel(answer, rows, "made-up rule text", "p", "r");
    const { doc, root } = makePage();
    dom.render(doc as unknown as Document, root as unknown as HTMLElement, model);
    return root;
  }

  const STANDARDS_TEXT = "Does the bank's page say this low-cost account meets the national account standards?";
  const NOT_READ_TEXT = "terms not read; see the bank's page";

  it("account-terms Req 7.1, 7.2: `index.html` and the built modules hold no anchor, no `href`, no image element, no icon `link`, no reference to an image file, no `src` or `action` that names a scheme or a host, and no style that loads an address", () => {
    const html = readFileSync(join(repoRoot, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
    // bus-reach Req 9.10: index.html holds no Trip, so it holds no anchor at all; a built module may hold the
    // Agency_Link (one anchor, one href) when it handles Trips, and nothing else of the kind.
    expect(textAnchorFindings(html, { holdsTrip: false }), "index.html").toEqual([]);
    const files = jsFiles(outDir);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const code = stripComments(readFileSync(file, "utf8"));
      // account-terms Req 7 as amended by designed-screen: the picture is inline SVG built by the app, so a built module
      // may hold an svg element and url() that holds only a fragment starting with #.
      expect(textAnchorFindings(code, { holdsTrip: textHoldsTrip(code), inlineSvg: true }), file).toEqual([]);
    }
    // The scan itself finds each planted fault.
    expect(linkFindings('<a href="x">y</a>')).toContain("anchor or image or icon-link markup");
    expect(linkFindings('<img src="https://madeup.example/x.png">')).toContain("src or action naming a scheme or a host");
    expect(linkFindings('<link rel="icon" href="f.ico">')).toContain("href");
    expect(linkFindings("a { background: url(x) }")).toContain("style that loads an address");
    expect(linkFindings("el.setAttribute('href', v)")).toContain("href");
    expect(stripComments("a(); // href\n/* <a> */ b('//href');")).toBe("a(); \n b('//href');");
  });

  it("account-terms Req 7.1, 7.2 (amended by designed-screen): in a built module the scan allows an inline svg element and url() holding only a # fragment, and still refuses every other url(), every .svg file name and every other element", () => {
    const allow = { holdsTrip: false, inlineSvg: true };
    const strict = { holdsTrip: false };
    // Allowed in a built module.
    expect(textAnchorFindings('s = \'<svg viewBox="0 0 1 1"><path fill="url(#glow)"/></svg>\';', allow)).toEqual([]);
    expect(textAnchorFindings('s = "url( \'#a\' ) url(\\"#b\\")";', allow)).toEqual([]);
    expect(textAnchorFindings('doc.createElement("svg");', allow)).toEqual([]);
    // A member called svg (the picture's own `streets.svg`) is code, not a file name.
    expect(textAnchorFindings('p.push(`<g>${streets.svg}</g>`); a = out.svg; f(o.svg, 1);', allow)).toEqual([]);
    // Still refused there.
    for (const name of ['"a.svg"', "'a.svg?v=1'", "`a.svg`", '"a.svg#x"']) expect(textAnchorFindings(`x = ${name};`, allow), name).toContain("image file reference");
    expect(textAnchorFindings('x = "url(a.png)";', allow)).toContain("style that loads an address");
    expect(textAnchorFindings('x = "url(https://madeup.example/a)";', allow)).toContain("style that loads an address");
    expect(textAnchorFindings('x = "url(#a) url(b)";', allow)).toContain("style that loads an address");
    expect(textAnchorFindings('x = "url(/#a)";', allow)).toContain("style that loads an address");
    expect(textAnchorFindings('x = "@import";', allow)).toContain("style that loads an address");
    expect(textAnchorFindings('x = "shape.svg";', allow)).toContain("image file reference");
    expect(textAnchorFindings('x = "url(#a) shape.svg";', allow)).toContain("image file reference");
    expect(textAnchorFindings('<img src="a">', allow)).toContain("anchor or image or icon-link markup");
    expect(textAnchorFindings('<a href="x">y</a>', allow)).toContain("anchor or image or icon-link markup");
    expect(textAnchorFindings('<iframe></iframe>', allow)).toContain("anchor or image or icon-link markup");
    expect(textAnchorFindings('doc.createElement("img");', allow)).toContain("createElement of a link or image element");
    // Without the allowance (index.html, every other scan) the svg element and any url() are still refused.
    expect(textAnchorFindings('<svg></svg>', strict)).toContain("anchor or image or icon-link markup");
    expect(textAnchorFindings('doc.createElement("svg");', strict)).toContain("createElement of a link or image element");
    expect(textAnchorFindings('x = "url(#a)";', strict)).toContain("style that loads an address");
  });

  it("Req 22.11: `@font-face` addresses that are relative and under `data/fonts/` pass the scan, and a planted `@font-face` address outside `data/fonts/`, a planted absolute address, and a planted second anchor each fail it", () => {
    const face = (address: string): string => `@font-face { font-family: "Made Up"; src: url(${address}) format("woff2"); }`;
    for (const opts of [{ holdsTrip: false }, { holdsTrip: false, inlineSvg: true }]) {
      // Allowed: relative, under data/fonts/, a font file, plain or quoted.
      expect(textAnchorFindings(face("data/fonts/made-up-400.woff2"), opts)).toEqual([]);
      expect(textAnchorFindings(face('"data/fonts/made-up-600.woff"'), opts)).toEqual([]);
      expect(textAnchorFindings(`${face("data/fonts/a.woff2")}\n${face("data/fonts/b.woff2")}`, opts)).toEqual([]);
      // Refused: outside data/fonts/, absolute, a scheme, a host, a climb, a non-font file.
      for (const bad of [
        "data/other/made-up.woff2",
        "fonts/made-up.woff2",
        "/data/fonts/made-up.woff2",
        "./data/fonts/../made-up.woff2",
        "data/fonts/../../made-up.woff2",
        "https://madeup.example/made-up.woff2",
        "//madeup.example/made-up.woff2",
        "data/fonts/made-up.png",
        "data/fonts/made-up.svg",
        "data/fonts/",
      ]) {
        expect(textAnchorFindings(face(bad), opts), bad).not.toEqual([]);
      }
      // One good and one bad address in the same text: the bad one is still found.
      expect(textAnchorFindings(`${face("data/fonts/a.woff2")}\n${face("https://madeup.example/b.woff2")}`, opts)).not.toEqual([]);
      // The same address outside an @font-face rule is still a style that loads an address.
      expect(textAnchorFindings("a { background: url(data/fonts/a.woff2) }", opts)).toContain("style that loads an address");
      // A second anchor beside a good @font-face still fails.
      expect(textAnchorFindings(`${face("data/fonts/a.woff2")} <a href="https://madeup.example/">x</a>`, opts)).not.toEqual([]);
      expect(textAnchorFindings(`${face("data/fonts/a.woff2")} <a href="https://www.rtcsnv.com/">x</a> <a href="https://www.rtcsnv.com/">y</a>`, { ...opts, holdsTrip: true })).not.toEqual([]);
    }
  });

  it("bus-reach Req 9.3, 9.6, 9.8, 9.10: the scan allows the Agency_Link once, with a Trip, and finds a second anchor, another href, and the Agency_Link without a Trip on planted made-up strings", () => {
    const agency = '<a href="https://www.rtcsnv.com/">RTC</a>';
    const other = '<a href="https://madeup.example/x">y</a>';
    // Allowed: the one Agency_Link, with a Trip.
    expect(textAnchorFindings(`trips ${agency}`, { holdsTrip: true })).toEqual([]);
    // A second anchor to a made-up address still fails, and so does a second Agency_Link.
    expect(textAnchorFindings(`trips ${agency} ${other}`, { holdsTrip: true })).not.toEqual([]);
    expect(textAnchorFindings(`trips ${agency} ${agency}`, { holdsTrip: true })).not.toEqual([]);
    // The Agency_Link with no Trip fails (Req 9.6).
    expect(textAnchorFindings(agency, { holdsTrip: false })).not.toEqual([]);
    expect(textHoldsTrip("made-up text with no such word")).toBe(false);
    expect(textHoldsTrip("a made-up trip")).toBe(true);
    // The same in code: one createElement("a") with the Agency_Link's href is allowed; a second, or another href, is not.
    const code = 'const a = document.createElement("a"); a.setAttribute("href", AGENCY_LINK_HREF);';
    expect(textAnchorFindings(code, { holdsTrip: true })).toEqual([]);
    expect(textAnchorFindings(code, { holdsTrip: false })).not.toEqual([]);
    expect(textAnchorFindings(`${code} const b = document.createElement("a");`, { holdsTrip: true })).not.toEqual([]);
    expect(textAnchorFindings('const a = document.createElement("a"); a.setAttribute("href", "https://madeup.example/");', { holdsTrip: true })).not.toEqual([]);
    expect(textAnchorFindings('x.setAttribute("href", v); y.setAttribute("href", AGENCY_LINK_HREF);', { holdsTrip: true })).not.toEqual([]);
    // The tree check, planted: a second anchor and a Trip-less Agency_Link fail on the made-up document.
    const { doc, root } = makePage();
    const first = doc.createElement("a");
    first.setAttribute("href", "https://www.rtcsnv.com/");
    root.appendChild(first);
    expect(domAnchorFindings(root, { holdsTrip: true })).toEqual([]);
    expect(domAnchorFindings(root, { holdsTrip: false })).not.toEqual([]);
    const second = doc.createElement("a");
    second.setAttribute("href", "https://madeup.example/x");
    root.appendChild(second);
    expect(domAnchorFindings(root, { holdsTrip: true })).not.toEqual([]);
  });

  it("account-terms Req 7.3, 7.5: a made-up table whose cells hold a web address, angle brackets with an ampersand and a script-shaped text renders the Standards_Cell as plain text with no link", async () => {
    const hostile = ["https://madeup.example/pay?a=1&b=2", "<b>&amp; x < y & z", "<script>window.madeup=1</script>"];
    const allowedTags = new Set(["div", "span", "ul", "li", "p", "h2"]);
    for (let i = 0; i < hostile.length; i++) {
      const standards = hostile[i]!;
      const other = hostile[(i + 1) % hostile.length]!;
      const row = makeRow(1, {
        pageSaysMeetsStandards: standards,
        monthlyFee: other,
        feeWaivedHow: other,
        openingDeposit: other,
        overdraftRule: other,
        whoMayOpenOnPage: other,
        bankNameOnPage: other,
      });
      const root = await renderRows([row]);
      for (const el of allElements(root)) {
        expect(allowedTags.has(el.tagName) || el === root, `${standards}: <${el.tagName}>`).toBe(true);
        for (const name of ["href", "src", "action"]) expect(el.hasAttribute(name), `${standards}: ${name}`).toBe(false);
      }
      const labels = allElements(root).filter((el) => el.tagName === "span" && el.textContent === `${STANDARDS_TEXT}: `);
      expect(labels).toHaveLength(1);
      const line = labels[0]!.parentNode!;
      const value = line.children[1] as FakeElement;
      expect(value.textContent).toBe(standards);
      expect(value.children.every((c) => !(c instanceof FakeElement))).toBe(true);
    }
  });

  it("account-terms Req 7.4, 7.5: the Disclaimer is found once", async () => {
    const root = await renderRows([makeRow(1), makeRow(2, { pageAddress: "" }), makeRow(3)]);
    const disclaimer = "This app is not endorsed by, sponsored by or affiliated with any bank it names.";
    expect(countOccurrences(root.textContent, disclaimer)).toBe(1);
  });

  it("account-terms Req 8.2: for a made-up Answer listing a normal row and an Unread_Row, the built page holds the Standards_Heading once and the Terms_Not_Read_Text once, and the word and naming checks of Requirements 5 and 6 hold on it", async () => {
    const normal = makeRow(1);
    const unread = makeRow(2, { dateRead: "  " });
    const root = await renderRows([normal, unread]);
    const text = root.textContent;
    expect(countOccurrences(text, STANDARDS_TEXT)).toBe(1);
    expect(countOccurrences(text, NOT_READ_TEXT)).toBe(1);
    expect(text).toContain("MEETS-MARK-1");
    for (const marker of ["MEETS-MARK-2", "fee text 2", "waived text 2", "deposit text 2", "overdraft text 2", "who text 2"]) {
      expect(text, marker).not.toContain(marker);
    }
    // System_Text: labels, the fixed text of an Unread_Row, headings, the disclaimer, the fixed sentences and the date lines.
    const elements = allElements(root);
    const system: string[] = [];
    for (const el of elements) {
      const cls = el.className;
      if (cls === "label") system.push(el.textContent.replace(/: $/, ""));
      else if (cls === "terms-not-read" || cls === "disclaimer" || el.tagName === "h2") system.push(el.textContent);
      else if (cls === "source-dates") for (const c of el.children) system.push(c.textContent);
    }
    system.push(text.split("\n").find((l) => l.startsWith("Each distance")) ?? "");
    expect(system).toContain(STANDARDS_TEXT);
    expect(system).toContain(NOT_READ_TEXT);
    for (const s of system) {
      expect(bannedFindings(s), s).toEqual([]);
      expect(bare(s), s).toHaveLength(0);
    }
    // The checks fail on made-up System_Text.
    for (const w of ["free", "no fee", "no minimum", "certified", "safe"]) expect(bannedFindings(`made-up ${w} text`), w).not.toEqual([]);
    expect(bare(`${STANDARDS_TEXT} and an account`)).toHaveLength(1);
    expect(bare("national account")).toHaveLength(1);
    expect(bare("account standards")).toHaveLength(1);
  });

  // Feature: account-terms, Property 25: every check made on the fake-DOM render also holds on the Built_Page.
  // A property test kept beside the one build above, for Requirement 8.1's sake: it uses that build and no other,
  // and writes nothing outside the temporary folder.
  // Validates: Requirements 7.5, 8.1, 8.2, 8.4.
  // Every cell of every row, the Standards_Cell included, holds hostile text from the shared hostileArb of
  // tests/page-generators.ts, except the blank page address or date read that makes a row an Unread_Row.
  it("account-terms Property 25: the checks of Properties 21, 22, 23 and 24 hold on the built modules' output, for rows mixing normal and Unread_Rows (Req 7.5, 8.1, 8.2, 8.4)", async () => {
    const { vm, dom } = await loadBuilt();
    const allowedTags = new Set(["div", "span", "ul", "li", "p", "h2"]);
    const expectedText = (raw: string): string => (raw.trim() === "" ? "not stated on the bank's page" : raw);
    const blanks = ["", " ", "\t"];
    const hostileRowArb = (n: number) =>
      fc
        .tuple(
          fc.array(hostileArb, { minLength: 10, maxLength: 10 }),
          fc.constantFrom("normal", "blank-address", "blank-date", "blank-both"),
          fc.constantFrom(...blanks),
        )
        .map(([p, kind, blank]) =>
          makeRow(n, {
            bankNameOnPage: p[0]!,
            accountName: p[1]!,
            pageAddress: kind === "blank-address" || kind === "blank-both" ? blank : p[2]!,
            monthlyFee: p[3]!,
            feeWaivedHow: p[4]!,
            openingDeposit: p[5]!,
            overdraftRule: p[6]!,
            whoMayOpenOnPage: p[7]!,
            dateRead: kind === "blank-date" || kind === "blank-both" ? blank : p[8]!,
            pageSaysMeetsStandards: p[9]!,
          }),
        );
    const rowsArb = fc
      .integer({ min: 1, max: 5 })
      .chain((count) => fc.tuple(...Array.from({ length: count }, (_, i) => hostileRowArb(i + 1))));
    fc.assert(
      fc.property(rowsArb, (rows) => {
        const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, i + 1)));
        const model = vm.buildViewModel(answer, rows, "made-up rule text", "p", "r");
        const { doc, root } = makePage();
        dom.render(doc as unknown as Document, root as unknown as HTMLElement, model);
        const text = root.textContent;
        const isUnread = (r: (typeof rows)[number]) => r.pageAddress.trim() === "" || r.dateRead.trim() === "";
        const unreadCount = rows.filter(isUnread).length;

        // Property 21: plain text, no link, no markup element, no address attribute; the Standards_Cell is copied as text.
        for (const el of allElements(root)) {
          expect(allowedTags.has(el.tagName) || el === root, `<${el.tagName}>`).toBe(true);
          for (const name of ["href", "src", "srcset", "action", "formaction", "onclick", "onerror", "onload", "style"]) {
            expect(el.hasAttribute(name), name).toBe(false);
          }
        }
        const entries = allElements(root).filter((e) => e.className === "account");
        expect(entries).toHaveLength(rows.length);
        rows.forEach((r, i) => {
          const entry = entries[i]!;
          const labels = allElements(entry).filter((el) => el.tagName === "span" && el.textContent === `${STANDARDS_TEXT}: `);
          if (isUnread(r)) {
            expect(labels).toHaveLength(0);
            expect(countOccurrences(entry.textContent, NOT_READ_TEXT)).toBe(1);
          } else {
            expect(labels).toHaveLength(1);
            const value = labels[0]!.parentNode!.children[1] as FakeElement;
            expect(value.textContent).toBe(expectedText(r.pageSaysMeetsStandards));
            expect(value.children.every((c) => !(c instanceof FakeElement))).toBe(true);
            expect(entry.textContent).not.toContain(NOT_READ_TEXT);
          }
        });
        expect(countOccurrences(text, NOT_READ_TEXT)).toBe(unreadCount);
        expect(countOccurrences(text, STANDARDS_TEXT)).toBe(rows.length - unreadCount);

        // Property 22: the Disclaimer once.
        expect(countOccurrences(text, vm.DISCLAIMER)).toBe(1);

        // Properties 23 and 24: the System_Text holds no banned word, no forbidden claim and no bare "account".
        const system: string[] = [];
        for (const el of allElements(root)) {
          const cls = el.className;
          if (cls === "label") system.push(el.textContent.replace(/: $/, ""));
          else if (cls === "terms-not-read" || cls === "disclaimer" || el.tagName === "h2") system.push(el.textContent);
          else if (cls === "source-dates") for (const c of el.children) system.push(c.textContent);
        }
        system.push(text.split("\n").find((l) => l.startsWith("Each distance")) ?? "");
        for (const s of system) {
          expect(bannedFindings(s), s).toEqual([]);
          expect(bare(s), s).toHaveLength(0);
        }
      }),
      { numRuns: 100 },
    );
  }, 60000);

  // bus-reach, task 12.1: the Built_Page with made-up Trips_Files. The one build above, the built modules imported by
  // file URL, the made-up document. Every expected sentence is written out here from the Glossary.
  type TripsModule = typeof import("../src/page/trips.js");
  const TRIP_POSTCODE = "89169";
  const TRIP_RECORD = { serviceDay: "2027-02-09", startTime: "08:45", reachKm: 10, feedVersion: null as string | null };
  const AGENCY_NAME_TEXT = "Regional Transportation Commission of Southern Nevada (RTC)";
  const AGENCY_LINE_TEXT = "This app is unofficial and is not endorsed by, sponsored by or affiliated with the RTC.";
  const AGENCY_HREF = "https://www.rtcsnv.com/";

  async function loadBuiltTrips(): Promise<{ vm: ViewModelModule; dom: DomModule; trips: TripsModule }> {
    const { vm, dom } = await loadBuilt();
    const trips = (await import(/* @vite-ignore */ pathToFileURL(join(outDir, "page", "trips.js")).href)) as TripsModule;
    return { vm, dom, trips };
  }

  function madeUpJourney(n: number) {
    return {
      legs: [
        { kind: "walk", startIso: "08:45:00", endIso: "08:52:00" },
        {
          kind: "ride",
          boardingStopName: `Made Up Boarding ${n}`,
          alightingStopName: `Made Up Alighting ${n}`,
          boardingPosition: { lat: 36.1, lon: -115.1 },
          alightingPosition: { lat: 36.2, lon: -115.2 },
          departureIso: "08:57:00",
          arrivalIso: "09:08:00",
          routeLabel: `${n}0 Made Up Line ${n}`,
          headsign: null,
        },
      ],
      tripMinutes: 1500,
      firstDeparture: "08:57:00",
    };
  }

  function tripsFileText(count: number, record = TRIP_RECORD): string {
    const list = Array.from({ length: count }, (_, i) => ({
      postcode: TRIP_POSTCODE,
      cert: i + 1,
      trip: madeUpJourney(i + 1),
      walkingJourney: { legs: [{ kind: "walk", startIso: "08:45:00", endIso: "09:30:00" }], tripMinutes: 2700, firstDeparture: null },
    }));
    return JSON.stringify({ record, trips: list });
  }

  async function renderBuiltTrips(fileText: string | undefined, count: number): Promise<FakeElement> {
    const { vm, dom, trips } = await loadBuiltTrips();
    const rows = Array.from({ length: count }, (_, i) => makeRow(i + 1));
    const answer = makeListedAnswer(rows.map((r, i) => makeListed(r, i + 1)));
    const model = vm.buildViewModel(answer, rows, "made-up rule text", "p", "r");
    const names = new Map(rows.map((r, i) => [i + 1, vm.shownCell("the bank's name, from the bank's own website", `Made Up Bank ${i + 1}`)]));
    const section = vm.buildTripsSection(trips.readTripsFile(fileText), TRIP_POSTCODE, rows.map((_, i) => i + 1), names, "bus", 45);
    const { doc, root } = makePage();
    dom.render(doc as unknown as Document, root as unknown as HTMLElement, model, section);
    return root;
  }

  // What the Agency_Credit needs in the output; each missing part is a finding.
  function creditFindings(root: FakeElement): string[] {
    const out: string[] = [];
    const text = root.textContent;
    const all = allElements(root);
    const anchors = all.filter((e) => e.tagName === "a");
    if (countOccurrences(text, AGENCY_NAME_TEXT) < 1) out.push("Agency_Name");
    if (!(anchors.length === 1 && anchors[0]!.attributes["href"] === AGENCY_HREF)) out.push("Agency_Link");
    if (countOccurrences(text, AGENCY_LINE_TEXT) < 1) out.push("Agency_Line");
    if (all.some((e) => ["img", "image", "picture", "svg", "iframe", "frame", "object", "embed"].includes(e.tagName))) out.push("image or frame");
    return out;
  }

  it("bus-reach Req 9.7, 9.8: the built Page with one Trip and with five holds the Agency_Name, the Agency_Link and the Agency_Line, one anchor in all, no image, no frame; a planted output missing each of the three fails", async () => {
    for (const n of [1, 5]) {
      const root = await renderBuiltTrips(tripsFileText(n), n);
      expect(creditFindings(root), `${n} trips`).toEqual([]);
      expect(allElements(root).filter((e) => e.tagName === "a")).toHaveLength(1);
      expect(domAnchorFindings(root, { holdsTrip: true })).toEqual([]);
    }
    // Planted outputs: each of the three taken out in turn is found.
    const planted = (build: (doc: ReturnType<typeof makePage>["doc"], root: FakeElement) => void): string[] => {
      const { doc, root } = makePage();
      build(doc, root);
      return creditFindings(root);
    };
    const withName = (doc: ReturnType<typeof makePage>["doc"], root: FakeElement) => {
      const p = doc.createElement("p");
      p.textContent = AGENCY_NAME_TEXT;
      root.appendChild(p);
    };
    const withLine = (doc: ReturnType<typeof makePage>["doc"], root: FakeElement) => {
      const p = doc.createElement("p");
      p.textContent = AGENCY_LINE_TEXT;
      root.appendChild(p);
    };
    const withLink = (doc: ReturnType<typeof makePage>["doc"], root: FakeElement) => {
      const a = doc.createElement("a");
      a.setAttribute("href", AGENCY_HREF);
      a.textContent = "RTC";
      root.appendChild(a);
    };
    expect(planted((d, r) => { withName(d, r); withLine(d, r); withLink(d, r); })).toEqual([]);
    expect(planted((d, r) => { withLine(d, r); withLink(d, r); })).toContain("Agency_Name");
    expect(planted((d, r) => { withName(d, r); withLine(d, r); })).toContain("Agency_Link");
    expect(planted((d, r) => { withName(d, r); withLink(d, r); })).toContain("Agency_Line");
    expect(planted((d, r) => { withName(d, r); withLine(d, r); withLink(d, r); withLink(d, r); })).toContain("Agency_Link");
    expect(planted((d, r) => { withName(d, r); withLine(d, r); withLink(d, r); r.appendChild(d.createElement("img")); })).toContain("image or frame");
  });

  it("bus-reach Req 13.8: the built Page with one Trip and with five holds the Day_And_Time of a made-up Trips_Record that differs from the Settings_File; a planted output without it fails", async () => {
    const holdsDayAndTime = (text: string) => text.includes(TRIP_RECORD.serviceDay) && text.includes(TRIP_RECORD.startTime);
    for (const n of [1, 5]) {
      const text = (await renderBuiltTrips(tripsFileText(n), n)).textContent;
      expect(holdsDayAndTime(text), `${n} trips`).toBe(true);
      expect(text).not.toContain("2026-11-24");
    }
    const text = (await renderBuiltTrips(tripsFileText(1), 1)).textContent;
    expect(holdsDayAndTime(text.split(TRIP_RECORD.serviceDay).join("made-up day"))).toBe(false);
    expect(holdsDayAndTime(text.split(TRIP_RECORD.startTime).join("made-up time"))).toBe(false);
  });

  it("bus-reach Req 13.9: the made-up Feed_Version is in the Trips_File text and not in the built output", async () => {
    const fileText = tripsFileText(2, { ...TRIP_RECORD, feedVersion: "FEEDV-MARK-BUILT-31" });
    expect(fileText).toContain("FEEDV-MARK-BUILT-31");
    const shown = (await renderBuiltTrips(fileText, 2)).textContent;
    expect(shown).not.toContain("FEEDV-MARK-BUILT-31");
    expect(shown).toContain("Made Up Bank 1");
  });

  it("bus-reach Req 8.1, 9.6, 13.11: with each unusable Trips_File of Requirement 8.6 the built Page shows the Trip_Absent_Text and no anchor", async () => {
    const { vm } = await loadBuiltTrips();
    const good = JSON.parse(tripsFileText(1)) as { record: Record<string, unknown>; trips: unknown[] };
    const without = (key: string) => {
      const record = { ...good.record };
      delete record[key];
      return JSON.stringify({ record, trips: good.trips });
    };
    const unusable: Array<[string, string | undefined]> = [
      ["absent", undefined],
      ["empty", ""],
      ["not JSON", "{ this is not json"],
      ["no Trips_Record", JSON.stringify({ trips: good.trips })],
      ["no Service_Day", without("serviceDay")],
      ["no Start_Time", without("startTime")],
      ["no Reach", without("reachKm")],
    ];
    expect(vm.TRIP_ABSENT_TEXT.length).toBeGreaterThan(0);
    for (const [name, fileText] of unusable) {
      const root = await renderBuiltTrips(fileText, 1);
      expect(countOccurrences(root.textContent, vm.TRIP_ABSENT_TEXT), name).toBe(1);
      expect(allElements(root).filter((e) => e.tagName === "a"), name).toHaveLength(0);
      expect(root.textContent, name).not.toContain(AGENCY_NAME_TEXT);
      expect(domAnchorFindings(root, { holdsTrip: false }), name).toEqual([]);
    }
  });

  it("bus-reach Req 7.14: no built module names a GTFS file or the timetable path", () => {
    const gtfsName = /\b(agency|stops|routes|trips|stop_times|calendar|calendar_dates|feed_info|shapes|frequencies|transfers)\.txt\b|google_transit|\bdata[\\/]+timetables\b|\btimetables[\\/]/i;
    const files = jsFiles(outDir);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(stripComments(readFileSync(file, "utf8")), file).not.toMatch(gtfsName);
    expect("const f = 'stop_times.txt';").toMatch(gtfsName);
    expect("load('data/timetables/x/google_transit.zip')").toMatch(gtfsName);
  });

  it("account-terms Req 7.6, 8.3, 8.5: none of the above is skipped or guarded; no test of the file writes under `data/` or opens the keys file", () => {
    const own = readFileSync(join(repoRoot, "tests", "page-build.test.ts"), "utf8");
    expect(own).not.toMatch(/\.(skip|only|todo|skipIf|runIf|fails)\s*\(/);
    expect(own).not.toMatch(/process\.env/);
    expect(own).not.toMatch(/\b(f[e]tch|X[M]LHttpRequest|Web[S]ocket|p[l]aywright|pupp[e]teer|chr[o]mium)\b|from\s*["']node:(http|https|net|dgram)["']/);
    // Every line that writes, creates, moves or removes a file names the temporary folder.
    const writers = own.split("\n").filter((l) => /\b(writeFile|appendFile|mkdir|copyFile|rename|rm|unlink|createWriteStream)\w*\s*\(/.test(l));
    expect(writers.length).toBeGreaterThan(0);
    for (const line of writers) expect(line, line).toMatch(/outDir/);
    expect(own).not.toMatch(/keys[.]csv/i);
  });
});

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

// What account-terms Req 7.1, 7.2 forbid, found in markup or in code (comments already removed).
function linkFindings(text: string): string[] {
  const checks: Array<[string, RegExp]> = [
    ["anchor or image or icon-link markup", /<\s*(a|img|image|picture|svg|object|embed|iframe)\b|<\s*link\b[^>]*\bicon\b/i],
    ["href", /\bhref\b/i],
    ["src or action naming a scheme or a host", /\b(src|action)\s*=\s*["']?\s*([a-z][a-z0-9+.-]*:|\/\/)/i],
    ["src, srcset or action attribute set by code", /\bsetAttribute\s*\(\s*["'`]\s*(src|srcset|action)\b|\.(src|srcset|action)\s*=[^=]/i],
    ["createElement of a link or image element", /createElement\s*\(\s*["'`]\s*(a|img|link|image|picture|svg|object|embed|iframe)\s*["'`]/i],
    ["image file reference", /\.(png|jpe?g|gif|svg|ico|webp|bmp|avif)\b/i],
    ["style that loads an address", /\burl\s*\(|@import\b/i],
  ];
  return checks.filter(([, re]) => re.test(text)).map(([name]) => name);
}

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
    expect(linkFindings(html), "index.html").toEqual([]);
    const files = jsFiles(outDir);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(linkFindings(stripComments(readFileSync(file, "utf8"))), file).toEqual([]);
    }
    // The scan itself finds each planted fault.
    expect(linkFindings('<a href="x">y</a>')).toContain("anchor or image or icon-link markup");
    expect(linkFindings('<img src="https://madeup.example/x.png">')).toContain("src or action naming a scheme or a host");
    expect(linkFindings('<link rel="icon" href="f.ico">')).toContain("href");
    expect(linkFindings("a { background: url(x) }")).toContain("style that loads an address");
    expect(linkFindings("el.setAttribute('href', v)")).toContain("href");
    expect(stripComments("a(); // href\n/* <a> */ b('//href');")).toBe("a(); \n b('//href');");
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

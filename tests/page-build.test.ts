import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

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
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
const gitignore = readFileSync(".gitignore", "utf8");

describe("page scripts and package", () => {
  it("Req 13.2: `.gitignore` names `dist/`", () => {
    const lines = gitignore.split(/\r?\n/).map((l) => l.trim());
    expect(lines).toContain("dist/");
  });

  it("Req 13.7: `package.json` `dependencies` and `devDependencies` hold no package beyond `@types/node`, `fast-check`, `typescript` and `vitest`, and no DOM-testing or browser-test package", () => {
    const allowed = ["@types/node", "fast-check", "typescript", "vitest"];
    const names = [
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
    ];
    for (const name of names) {
      expect(allowed).toContain(name);
    }
    const banned = /jsdom|happy-dom|puppeteer|playwright|selenium|cypress|testing-library|webdriver|linkedom/i;
    for (const name of names) {
      expect(name).not.toMatch(banned);
    }
  });

  it("Req 13.8: `build` is `tsc -p tsconfig.page.json` and `dev` is `node scripts/dev-server.mjs`, and the scripts `check`, `test`, `test:examples`, `test:props`, `accept`, `fetch:offices` and `fetch:gazetteer` are present and not changed from the values the test names", () => {
    const expected: Record<string, string> = {
      build: "tsc -p tsconfig.page.json",
      dev: "node scripts/dev-server.mjs",
      check: "tsc --noEmit",
      test: 'vitest run && node --test "scripts/hooks/*.nodetest.mjs" "tests/hooks/*.test.mjs"',
      "test:examples": 'vitest run --exclude "**/*.property.test.ts"',
      "test:props": "vitest run --passWithNoTests .property.test.ts",
      accept:
        "node scripts/accept.mjs && node tests/acceptance/postcode-answer/run.mjs && node tests/acceptance/bus-reach/run.mjs",
      "fetch:offices": "node scripts/fetch-offices.mjs",
      "fetch:gazetteer": "node scripts/fetch-gazetteer.mjs",
    };
    for (const [name, value] of Object.entries(expected)) {
      expect(pkg.scripts?.[name], `script ${name}`).toBe(value);
    }
  });
});
